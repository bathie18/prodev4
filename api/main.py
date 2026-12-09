"""
PRODEV4 - API de la plateforme (FastAPI + PostGIS) - V2

Public
  GET  /api/sante
  GET  /api/couches                         liste des couches publiques
  GET  /api/couches/{nom}                   couche publique (GeoJSON)
  GET  /api/signalements                    signalements publics (GeoJSON)
  POST /api/signalements                    déposer un signalement (anonyme ou connecté)
  GET  /api/signalements/suivi/{reference}  suivre un signalement
  POST /api/signalements/{id}/soutien       « je l'ai constaté aussi »
  POST /api/photos                          envoyer une photo (signalement, annonce)
  GET  /api/types-signalement
  GET  /api/evenements | /api/programmes | /api/stats
  GET  /api/annonces                        annonces publiées
  GET  /api/phototheque                     albums et photos
Compte
  POST /api/auth/inscription | /api/auth/connexion
  GET  /api/moi | /api/moi/signalements | /api/moi/annonces | /api/moi/demandes
  POST /api/annonces                        publier une annonce (soumise à modération)
  POST /api/demandes                        démarche PRODEV4 (inscription programme, bénévolat...)
Administration (selon le profil)
  GET   /api/admin/tableau-de-bord
  GET   /api/admin/signalements             PATCH /api/admin/signalements/{id}
  GET   /api/admin/annonces                 PATCH /api/admin/annonces/{id}
  GET   /api/admin/demandes                 PATCH /api/admin/demandes/{id}
  GET   /api/admin/cameras                  GET/POST /api/admin/incidents
  GET   /api/admin/utilisateurs             PATCH /api/admin/utilisateurs/{id}
  GET   /api/admin/journal
"""
import io
import json
import os
import secrets
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import AsyncConnectionPool
from pydantic import BaseModel, Field

DSN = os.environ.get("DATABASE_URL", "postgresql://prodev4_api:changeme@localhost:5432/prodev4")
ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",")]
SECRET = os.environ.get("JWT_SECRET") or secrets.token_hex(32)
DUREE_SESSION_H = int(os.environ.get("SESSION_HEURES", "12"))
MEDIA_DIR = Path(os.environ.get("MEDIA_DIR", "./media"))
MEDIA_URL = os.environ.get("MEDIA_URL", "/media")
TAILLE_MAX = 8 * 1024 * 1024
MEDIA_DIR.mkdir(parents=True, exist_ok=True)

COUCHES = {
    "zone_intervention": "Périmètre PRODEV4", "quartiers": "Quartiers", "ilots": "Îlots",
    "equipements": "Équipements et lieux", "batiments": "Bâti", "voirie": "Voirie",
    "reseaux": "Réseaux", "ouvrages": "Ouvrages des réseaux", "eclairage": "Poteaux et lampadaires",
    "transport_lignes": "Lignes de bus", "transport_arrets": "Arrêts de bus", "stationnement": "Parkings et garages",
    "zones_inondables": "Zones inondables", "cameras": "Caméras Qsafe", "arbres": "Arbres plantés",
    "parcelles": "Parcellaire", "ecoles": "Écoles et daaras", "signalements": "Signalements",
    "evenements": "Agenda", "stats_quartier": "Statistiques par quartier",
}

pool = AsyncConnectionPool(DSN, open=False, kwargs={"row_factory": dict_row})


@asynccontextmanager
async def lifespan(_app):
    await pool.open()
    yield
    await pool.close()


app = FastAPI(title="API PRODEV4", version="2.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST", "PATCH"], allow_headers=["*"])
app.mount(MEDIA_URL, StaticFiles(directory=MEDIA_DIR), name="media")


# ----------------------------------------------------------------- utilitaires
async def lignes(sql, params=()):
    async with pool.connection() as cn:
        cur = await cn.execute(sql, params)
        return await cur.fetchall() if cur.description else []


async def une(sql, params=()):
    r = await lignes(sql, params)
    return r[0] if r else None


async def geojson(vue, where="", params=()):
    r = await une(f"""SELECT json_build_object('type','FeatureCollection','features',
                      coalesce(json_agg(ST_AsGeoJSON(t.*, 'geom', 6)::json), '[]'::json)) AS fc
                      FROM (SELECT * FROM api.{vue} {where}) t""", params)
    return r["fc"]


def erreur_pg(e, defaut):
    diag = getattr(e, "diag", None)
    etat = getattr(diag, "sqlstate", None)
    if etat in ("23503", "23514", "22P02", "22007"):   # valeur hors nomenclature, contrainte, format
        champ = getattr(diag, "column_name", None) or getattr(diag, "constraint_name", None) or ""
        raise HTTPException(422, f"Valeur non autorisée{' (' + champ + ')' if champ else ''} : vérifiez le formulaire.")
    msg = getattr(diag, "message_primary", None) if etat == "P0001" else None   # messages métier en français (RAISE EXCEPTION)
    raise HTTPException(422, msg or defaut)


async def journal(uid, action, objet=None, details=None):
    await lignes("INSERT INTO auth.journal (id_utilisateur, action, objet, details) VALUES (%s,%s,%s,%s)",
                 (uid, action, objet, Jsonb(details) if details else None))


# ----------------------------------------------------------------- authentification
bearer = HTTPBearer(auto_error=False)


def creer_jeton(u):
    exp = datetime.now(timezone.utc) + timedelta(hours=DUREE_SESSION_H)
    return jwt.encode({"sub": str(u["id_utilisateur"]), "nom": u["nom_complet"], "profil": u["profil"],
                       "perm": u["permissions"], "statut": u.get("statut_compte"), "exp": exp}, SECRET, algorithm="HS256")


async def utilisateur_optionnel(c: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if not c:
        return None
    try:
        return jwt.decode(c.credentials, SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expirée : reconnectez-vous.")


async def utilisateur(u=Depends(utilisateur_optionnel)):
    if not u:
        raise HTTPException(401, "Connexion requise.")
    return u


def autorise(u, permission):
    return "*" in u["perm"] or permission in u["perm"]


def exige(permission):
    async def dep(u=Depends(utilisateur)):
        if not autorise(u, permission):
            raise HTTPException(403, "Votre profil ne permet pas cette action.")
        return u
    return dep


class Inscription(BaseModel):
    nom_complet: str = Field(..., min_length=3, max_length=120)
    email: str | None = Field(None, max_length=160)
    telephone: str | None = Field(None, max_length=30)
    mot_de_passe: str = Field(..., min_length=8, max_length=128)
    id_quart: str | None = None
    num_villa: str | None = Field(None, max_length=20)


class Connexion(BaseModel):
    identifiant: str
    mot_de_passe: str


@app.post("/api/auth/inscription", status_code=201)
async def inscription(i: Inscription):
    if not (i.email or i.telephone):
        raise HTTPException(422, "Indiquez un e-mail ou un numéro de téléphone.")
    try:
        await lignes("SELECT auth.creer_utilisateur(%s,%s,%s,%s,'RESIDENT',%s,%s)",
                     (i.nom_complet, i.mot_de_passe, i.email, i.telephone, i.id_quart, i.num_villa))
    except Exception as e:
        if "unique" in str(e).lower():
            raise HTTPException(409, "Un compte existe déjà avec cet e-mail ou ce téléphone.")
        erreur_pg(e, "Inscription impossible.")
    r = await connexion(Connexion(identifiant=i.email or i.telephone, mot_de_passe=i.mot_de_passe))
    r["message"] = "Compte créé. Il sera activé après validation par l'équipe PRODEV4 ; en attendant, vous pouvez signaler et faire des demandes."
    return r


@app.post("/api/auth/connexion")
async def connexion(c: Connexion):
    try:
        u = await une("SELECT * FROM auth.verifier(%s,%s)", (c.identifiant.strip(), c.mot_de_passe))
    except Exception as e:
        erreur_pg(e, "Connexion impossible.")
    if not u:
        raise HTTPException(401, "Identifiant ou mot de passe incorrect.")
    return {"jeton": creer_jeton(u),
            "utilisateur": {"nom": u["nom_complet"], "profil": u["profil"], "permissions": u["permissions"],
                            "statut_compte": u["statut_compte"]}}


@app.get("/api/moi")
async def moi(u=Depends(utilisateur)):
    return await une("""SELECT u.id_utilisateur, u.nom_complet, u.email, u.telephone, u.profil, p.libelle AS profil_libelle,
                        p.permissions, u.statut_compte, u.id_quart, u.num_villa, u.date_creation
                        FROM auth.utilisateur u JOIN ref.profil p ON p.code = u.profil WHERE u.id_utilisateur = %s""", (u["sub"],))


@app.get("/api/moi/signalements")
async def mes_signalements(u=Depends(utilisateur)):
    return await geojson("signalements",
                         "WHERE id_sig IN (SELECT id_sig FROM citoyen.signalement WHERE id_auteur = %s) ORDER BY date_creation DESC",
                         (u["sub"],))


@app.get("/api/moi/annonces")
async def mes_annonces(u=Depends(utilisateur)):
    return await lignes("SELECT reference, type_annonce, titre, prix_fcfa, statut, motif_refus, date_creation, date_expiration "
                        "FROM citoyen.annonce WHERE id_auteur = %s ORDER BY date_creation DESC", (u["sub"],))


@app.get("/api/moi/demandes")
async def mes_demandes(u=Depends(utilisateur)):
    return await lignes("SELECT reference, type_demande, statut, reponse, date_creation FROM citoyen.demande "
                        "WHERE id_auteur = %s ORDER BY date_creation DESC", (u["sub"],))


# ----------------------------------------------------------------- public
@app.get("/api/sante")
async def sante():
    await lignes("SELECT 1")
    return {"statut": "ok"}


@app.get("/api/couches")
async def liste_couches():
    return [{"nom": k, "libelle": v, "url": f"/api/couches/{k}"} for k, v in COUCHES.items()]


@app.get("/api/couches/{nom}")
async def couche(nom: str):
    if nom not in COUCHES:  # liste blanche : le nom n'est jamais injecté librement dans le SQL
        raise HTTPException(404, "Couche inconnue")
    return await geojson(nom)


@app.get("/api/signalements")
async def signalements():
    return await geojson("signalements", "ORDER BY date_creation DESC")


@app.get("/api/signalements/suivi/{reference}")
async def suivi(reference: str):
    r = await une("SELECT * FROM api.suivre_signalement(%s)", (reference,))
    if not r:
        raise HTTPException(404, "Aucun signalement ne porte cette référence. Vérifiez-la sur votre reçu.")
    return r


class NouveauSignalement(BaseModel):
    type_sig: str = Field(..., max_length=40)
    description: str = Field(..., min_length=5, max_length=2000)
    lon: float = Field(..., ge=-18, le=-17)
    lat: float = Field(..., ge=14, le=15.5)
    titre: str | None = Field(None, max_length=120)
    adresse: str | None = Field(None, max_length=200)
    photos: list[str] = Field(default_factory=list, max_length=4)
    contact_nom: str | None = Field(None, max_length=120)
    contact_tel: str | None = Field(None, max_length=30)


def photos_valides(urls):
    for p in urls:
        if not p.startswith(MEDIA_URL + "/") or ".." in p:
            raise HTTPException(422, "Photo non reconnue : envoyez-la d'abord via /api/photos.")
    return urls


@app.post("/api/signalements", status_code=201)
async def creer_signalement(s: NouveauSignalement, u=Depends(utilisateur_optionnel)):
    photos = photos_valides(s.photos)
    try:
        r = await une("SELECT * FROM api.creer_signalement(%s,%s,%s,%s,%s,%s,NULL,%s,%s,%s,%s)",
                      (s.type_sig, s.description, s.lon, s.lat, s.titre, s.adresse, s.contact_nom, s.contact_tel,
                       photos, u["sub"] if u else None))
    except Exception as e:
        erreur_pg(e, "Signalement refusé")
    return {"id_sig": str(r["id_sig"]), "reference": r["reference"]}


@app.post("/api/signalements/{id_sig}/soutien")
async def soutenir(id_sig: uuid.UUID):
    r = await une("SELECT api.soutenir_signalement(%s) AS n", (id_sig,))
    if r["n"] is None:
        raise HTTPException(404, "Signalement introuvable")
    return {"nb_soutiens": r["n"]}


@app.post("/api/photos", status_code=201)
async def envoyer_photo(fichier: UploadFile = File(...)):
    """Ré-encode l'image en JPEG (1600 px max) : supprime EXIF/GPS et neutralise tout contenu non-image."""
    donnees = await fichier.read(TAILLE_MAX + 1)
    if len(donnees) > TAILLE_MAX:
        raise HTTPException(413, "Photo trop lourde (8 Mo maximum).")
    try:
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(donnees))).convert("RGB")
    except Exception:
        raise HTTPException(422, "Ce fichier n'est pas une image lisible (JPEG, PNG ou WebP).")
    im.thumbnail((1600, 1600))
    sous = datetime.now().strftime("%Y/%m")
    (MEDIA_DIR / sous).mkdir(parents=True, exist_ok=True)
    nom = f"{sous}/{uuid.uuid4().hex}.jpg"
    im.save(MEDIA_DIR / nom, "JPEG", quality=82, optimize=True)
    return {"url": f"{MEDIA_URL}/{nom}", "largeur": im.width, "hauteur": im.height}


@app.get("/api/types-signalement")
async def types_signalement():
    return await lignes("SELECT code, libelle, service, couleur FROM ref.type_signalement ORDER BY libelle")


@app.get("/api/evenements")
async def evenements():
    return await geojson("evenements", "ORDER BY date_debut")


@app.get("/api/programmes")
async def programmes():
    return await lignes("SELECT * FROM api.programmes ORDER BY ordre")


@app.get("/api/stats")
async def stats():
    r = await une("""SELECT (SELECT json_agg(to_jsonb(t) - 'geom') FROM api.stats_quartier t) AS quartiers,
                            (SELECT json_agg(b) FROM api.bilan_signalements b) AS signalements,
                            (SELECT to_json(s) FROM api.synthese_referentiel s) AS referentiel""")
    return json.loads(json.dumps(r, default=str))


@app.get("/api/annonces")
async def annonces():
    return await lignes("SELECT * FROM api.annonces ORDER BY date_publication DESC")


class NouvelleAnnonce(BaseModel):
    type_annonce: str = Field(..., pattern="^(COMMERCE|VENTE|SERVICE|RECHERCHE)$")
    rubrique: str
    titre: str = Field(..., min_length=4, max_length=90)
    description: str = Field(..., min_length=10, max_length=1500)
    prix_fcfa: int | None = Field(None, ge=0, le=100_000_000)
    prix_negociable: bool = False
    etat_article: str | None = None
    nom_contact: str = Field(..., min_length=2, max_length=80)
    telephone: str = Field(..., min_length=7, max_length=30)
    whatsapp: bool = True
    adresse: str | None = Field(None, max_length=120)
    horaires: str | None = Field(None, max_length=120)
    photos: list[str] = Field(default_factory=list, max_length=4)


@app.post("/api/annonces", status_code=201)
async def publier_annonce(a: NouvelleAnnonce, u=Depends(exige("annonce.creer"))):
    photos = photos_valides(a.photos)
    try:
        r = await une("""INSERT INTO citoyen.annonce (type_annonce, rubrique, titre, description, prix_fcfa, prix_negociable,
                         etat_article, nom_contact, telephone, whatsapp, adresse, horaires, photos, id_auteur)
                         VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING reference""",
                      (a.type_annonce, a.rubrique, a.titre, a.description, a.prix_fcfa, a.prix_negociable, a.etat_article,
                       a.nom_contact, a.telephone, a.whatsapp, a.adresse, a.horaires, photos, u["sub"]))
    except Exception as e:
        erreur_pg(e, "Annonce refusée")
    return {"reference": r["reference"], "statut": "EN_ATTENTE"}


@app.get("/api/phototheque")
async def phototheque():
    return await lignes("""SELECT a.*, coalesce((SELECT json_agg(p ORDER BY p.ordre) FROM api.photos p WHERE p.album = a.slug), '[]') AS photos
                           FROM api.albums a ORDER BY a.date_album DESC NULLS LAST""")


class NouvelleDemande(BaseModel):
    type_demande: str
    nom: str = Field(..., min_length=2, max_length=120)
    telephone: str = Field(..., min_length=7, max_length=30)
    email: str | None = Field(None, max_length=160)
    id_quart: str | None = None
    num_villa: str | None = Field(None, max_length=20)
    nb_personnes: int | None = Field(None, ge=1, le=60)
    message: str | None = Field(None, max_length=1500)


@app.post("/api/demandes", status_code=201)
async def demande(d: NouvelleDemande, u=Depends(utilisateur_optionnel)):
    try:
        r = await une("""INSERT INTO citoyen.demande (type_demande, nom, telephone, email, id_quart, num_villa, nb_personnes, message, id_auteur)
                         VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING reference""",
                      (d.type_demande, d.nom, d.telephone, d.email, d.id_quart, d.num_villa, d.nb_personnes, d.message,
                       u["sub"] if u else None))
    except Exception as e:
        erreur_pg(e, "Demande refusée")
    return {"reference": r["reference"]}


# ----------------------------------------------------------------- administration
@app.get("/api/admin/tableau-de-bord")
async def tableau_de_bord(u=Depends(exige("tableau_de_bord.lire"))):
    r = await une("""SELECT
      (SELECT json_object_agg(statut, n) FROM (SELECT statut, count(*) n FROM citoyen.signalement GROUP BY statut) x) AS signalements_par_statut,
      (SELECT count(*) FROM citoyen.signalement WHERE date_creation > now() - interval '30 days') AS signalements_30j,
      (SELECT round(avg(EXTRACT(epoch FROM date_resolution - date_creation)/86400)::numeric,1)
         FROM citoyen.signalement WHERE statut='RESOLU') AS delai_moyen_j,
      (SELECT count(*) FROM citoyen.annonce WHERE statut='EN_ATTENTE') AS annonces_en_attente,
      (SELECT count(*) FROM citoyen.demande WHERE statut IN ('RECUE','EN_COURS')) AS demandes_ouvertes,
      (SELECT json_object_agg(statut, n) FROM (SELECT statut, count(*) n FROM geo.camera GROUP BY statut) c) AS cameras,
      (SELECT count(*) FROM auth.utilisateur WHERE actif) AS comptes_actifs,
      (SELECT to_json(s) FROM api.synthese_referentiel s) AS referentiel""")
    return json.loads(json.dumps(r, default=str))


@app.get("/api/admin/signalements")
async def admin_signalements(statut: str | None = None, u=Depends(exige("signalement.lire_tout"))):
    return await lignes("""SELECT s.id_sig, s.reference, s.type_sig, t.libelle AS type_libelle, t.service, s.titre, s.description,
                           s.adresse, s.photos, s.statut, s.commentaire_moderation, s.contact_nom, s.contact_tel, s.nb_soutiens,
                           s.id_quart, s.date_creation, s.date_resolution, ST_X(s.geom) AS lon, ST_Y(s.geom) AS lat
                           FROM citoyen.signalement s JOIN ref.type_signalement t ON t.code = s.type_sig
                           WHERE %s::text IS NULL OR s.statut = %s ORDER BY s.date_creation DESC LIMIT 500""", (statut, statut))


class MajStatut(BaseModel):
    statut: str
    commentaire: str | None = Field(None, max_length=1000)


@app.patch("/api/admin/signalements/{id_sig}")
async def moderer_signalement(id_sig: uuid.UUID, m: MajStatut, u=Depends(utilisateur)):
    moderateur = autorise(u, "signalement.moderer")
    if not (moderateur or autorise(u, "signalement.traiter")):
        raise HTTPException(403, "Votre profil ne permet pas cette action.")
    if not moderateur and m.statut not in ("EN_COURS", "RESOLU"):
        raise HTTPException(403, "Un partenaire peut passer un signalement en cours ou résolu uniquement.")
    try:
        r = await une("""UPDATE citoyen.signalement SET statut = %s, commentaire_moderation = coalesce(%s, commentaire_moderation),
                         traite_par = %s WHERE id_sig = %s RETURNING reference""", (m.statut, m.commentaire, u["sub"], id_sig))
    except Exception as e:
        erreur_pg(e, "Statut invalide")
    if not r:
        raise HTTPException(404, "Signalement introuvable")
    await journal(u["sub"], "signalement.statut", r["reference"], {"statut": m.statut})
    return {"reference": r["reference"], "statut": m.statut}


@app.get("/api/admin/annonces")
async def admin_annonces(statut: str | None = None, u=Depends(exige("annonce.moderer"))):
    return await lignes("""SELECT id_annonce, reference, type_annonce, rubrique, titre, description, prix_fcfa, nom_contact, telephone,
                           adresse, photos, statut, motif_refus, date_creation FROM citoyen.annonce
                           WHERE %s::text IS NULL OR statut = %s ORDER BY date_creation DESC LIMIT 500""", (statut, statut))


class MajAnnonce(BaseModel):
    statut: str = Field(..., pattern="^(PUBLIEE|REFUSEE|RETIREE|EXPIREE)$")
    motif_refus: str | None = Field(None, max_length=300)


@app.patch("/api/admin/annonces/{id_annonce}")
async def moderer_annonce(id_annonce: uuid.UUID, m: MajAnnonce, u=Depends(exige("annonce.moderer"))):
    r = await une("UPDATE citoyen.annonce SET statut = %s, motif_refus = %s WHERE id_annonce = %s RETURNING reference",
                  (m.statut, m.motif_refus, id_annonce))
    if not r:
        raise HTTPException(404, "Annonce introuvable")
    await journal(u["sub"], "annonce." + m.statut.lower(), r["reference"])
    return {"reference": r["reference"], "statut": m.statut}


@app.get("/api/admin/demandes")
async def admin_demandes(u=Depends(exige("demande.traiter"))):
    return await lignes("SELECT * FROM citoyen.demande ORDER BY date_creation DESC LIMIT 500")


class MajDemande(BaseModel):
    statut: str = Field(..., pattern="^(EN_COURS|ACCEPTEE|REFUSEE|CLOSE)$")
    reponse: str | None = Field(None, max_length=1000)


@app.patch("/api/admin/demandes/{id_demande}")
async def traiter_demande(id_demande: uuid.UUID, m: MajDemande, u=Depends(exige("demande.traiter"))):
    r = await une("""UPDATE citoyen.demande SET statut=%s, reponse=coalesce(%s, reponse), traite_par=%s, date_modif=now()
                     WHERE id_demande=%s RETURNING reference""", (m.statut, m.reponse, u["sub"], id_demande))
    if not r:
        raise HTTPException(404, "Demande introuvable")
    await journal(u["sub"], "demande.statut", r["reference"], {"statut": m.statut})
    return {"reference": r["reference"], "statut": m.statut}


@app.get("/api/admin/cameras")
async def admin_cameras(u=Depends(exige("camera.superviser"))):
    r = await une("""SELECT json_build_object('type','FeatureCollection','features',
                       coalesce(json_agg(ST_AsGeoJSON(c.*, 'geom', 6)::json),'[]')) fc
                     FROM (SELECT id_camera, code_camera, nom, type_camera, orientation_deg, angle_champ_deg, portee_m,
                                  vision_nocturne, alimentation, statut, flux_url, date_pose, derniere_connexion,
                                  zone_couverte, donnees_fictives, geom
                           FROM geo.camera ORDER BY code_camera) c""")
    return r["fc"]


@app.get("/api/admin/incidents")
async def incidents(u=Depends(exige("camera.superviser"))):
    return await lignes("""SELECT i.id_incident, i.date_evt, i.nature, i.gravite, i.description, i.suite_donnee, c.code_camera,
                           ST_X(i.geom) lon, ST_Y(i.geom) lat
                           FROM citoyen.incident_securite i LEFT JOIN geo.camera c USING (id_camera)
                           ORDER BY i.date_evt DESC LIMIT 200""")


class NouvelIncident(BaseModel):
    nature: str
    gravite: int = Field(1, ge=1, le=3)
    description: str = Field(..., min_length=5, max_length=1500)
    code_camera: str | None = None
    suite_donnee: str | None = None


@app.post("/api/admin/incidents", status_code=201)
async def nouvel_incident(i: NouvelIncident, u=Depends(exige("incident.creer"))):
    try:
        r = await une("""INSERT INTO citoyen.incident_securite (nature, gravite, description, id_camera, suite_donnee, operateur, geom)
                         SELECT %s, %s, %s, c.id_camera, %s, %s, c.geom FROM (SELECT 1) x
                         LEFT JOIN geo.camera c ON c.code_camera = %s RETURNING id_incident""",
                      (i.nature, i.gravite, i.description, i.suite_donnee, u["sub"], i.code_camera))
    except Exception as e:
        erreur_pg(e, "Incident refusé")
    await journal(u["sub"], "incident.creer", str(r["id_incident"]))
    return r


@app.get("/api/admin/utilisateurs")
async def utilisateurs(u=Depends(exige("*"))):
    return await lignes("""SELECT id_utilisateur, nom_complet, email, telephone, profil, statut_compte, id_quart, num_villa, actif,
                           date_creation, derniere_connexion FROM auth.utilisateur
                           ORDER BY (statut_compte = 'EN_ATTENTE') DESC, date_creation DESC""")


class MajUtilisateur(BaseModel):
    profil: str | None = None
    actif: bool | None = None
    statut_compte: str | None = Field(None, pattern="^(EN_ATTENTE|VALIDE|SUSPENDU)$")


@app.patch("/api/admin/utilisateurs/{uid}")
async def maj_utilisateur(uid: uuid.UUID, m: MajUtilisateur, u=Depends(exige("*"))):
    if str(uid) == u["sub"] and (m.statut_compte == "SUSPENDU" or m.actif is False or (m.profil and m.profil != "ADMINISTRATEUR")):
        raise HTTPException(422, "Vous ne pouvez pas suspendre votre propre compte ni retirer vos droits d'administrateur.")
    try:
        r = await une("""UPDATE auth.utilisateur SET profil = coalesce(%s, profil), actif = coalesce(%s, actif),
                         statut_compte = coalesce(%s, statut_compte),
                         valide_par = CASE WHEN %s = 'VALIDE' THEN %s::uuid ELSE valide_par END,
                         date_validation = CASE WHEN %s = 'VALIDE' THEN now() ELSE date_validation END
                         WHERE id_utilisateur = %s RETURNING nom_complet, profil, statut_compte, actif""",
                      (m.profil, m.actif, m.statut_compte, m.statut_compte, u["sub"], m.statut_compte, uid))
    except Exception as e:
        erreur_pg(e, "Profil inconnu")
    if not r:
        raise HTTPException(404, "Compte introuvable")
    await journal(u["sub"], "compte.modifier", str(uid), m.model_dump(exclude_none=True))
    return r


# ----------------------------------------------------------------- modification du référentiel
# couche -> (table, clé primaire, permission, champs modifiables, colonnes de métadonnées présentes)
REFERENTIEL = {
    "batiments": ("geo.batiment", "id_bat", "referentiel.editer",
                  ["num_villa", "plaque_adresse", "type_bat", "usage_secondaire", "nom", "statut_occupation", "nb_niveaux", "nb_logements", "nb_menages_estime",
                   "annee_construction", "type_toiture", "materiau_murs", "etat", "fissures_visibles", "raccord_electricite", "raccord_eau",
                   "assainissement", "acces_pmr"], ["date_releve", "releve_par"]),
    "voirie": ("geo.voirie", "id_voie", "referentiel.editer",
               ["nom_voie", "nom_usage", "classe", "revetement", "etat", "largeur_chaussee_m", "sens_circulation", "trottoirs",
                "trottoirs_encombres", "caniveau", "eclairee", "ralentisseurs", "stationnement", "ensablement", "inondable",
                "date_derniere_refection"], ["date_releve"]),
    "eclairage": ("geo.poteau_electrique", "id_poteau", "referentiel.editer",
                  ["num_poteau", "type_support", "lampadaire", "etat_fonctionnement", "type_lampe", "puissance_w", "alimentation",
                   "etat_support", "incline", "cables_pendants", "branchements_sauvages", "gestionnaire", "date_derniere_verif"], ["date_releve"]),
    "reseaux": ("geo.reseau_troncon", "id_troncon", "referentiel.editer",
                ["gestionnaire", "mode_pose", "materiau", "diametre_mm", "etat", "obstrue", "date_dernier_curage"], ["date_releve"]),
    "ouvrages": ("geo.reseau_ouvrage", "id_ouvrage", "referentiel.editer", ["couvercle", "etat", "obstrue", "profondeur_m", "date_controle"], []),
    "stationnement": ("geo.stationnement", "id_stat", "referentiel.editer",
                      ["nom", "exploitant", "telephone", "capacite", "payant", "tarif_fcfa", "tarif_unite", "horaires", "gardiennage",
                       "eclaire", "nuisances", "etat"], []),
    "zones_inondables": ("geo.zone_inondable", "id_zi", "referentiel.editer",
                         ["nom", "niveau_alea", "hauteur_max_cm", "duree_stagnation_j", "frequence", "cause", "mesures_existantes",
                          "mesures_proposees"], []),
    "transport_arrets": ("geo.transport_arret", "id_arret", "referentiel.editer", ["nom_arret", "abri", "banc", "eclaire"], []),
    "equipements": ("geo.equipement", "id_equip", "referentiel.editer",
                    ["nom", "adresse", "telephone", "horaires", "gestionnaire", "etat", "description"], []),
    "arbres": ("geo.arbre", "id_arbre", "referentiel.editer",
               ["espece", "etat", "protection", "hauteur_m", "tronc_peint", "parrain", "date_derniere_visite", "observations"], []),
    "cameras": ("geo.camera", "code_camera", "camera.superviser",
                ["nom", "statut", "type_camera", "orientation_deg", "angle_champ_deg", "portee_m", "vision_nocturne", "flux_url"], []),
}


@app.patch("/api/admin/referentiel/{couche}/{cle}")
async def modifier_entite(couche: str, cle: str, valeurs: dict, u=Depends(utilisateur)):
    if couche not in REFERENTIEL:
        raise HTTPException(404, "Couche inconnue")
    table, pk, perm, champs, meta = REFERENTIEL[couche]
    if not autorise(u, perm):
        raise HTTPException(403, "Votre profil ne permet pas de modifier cette couche.")
    autorises = set(champs) | ({"fiabilite", "donnees_fictives"} if couche != "cameras" else set())
    maj = {k: (None if v == "" else v) for k, v in valeurs.items() if k in autorises}   # liste blanche des colonnes
    if not maj:
        raise HTTPException(422, "Aucun champ modifiable fourni.")
    sets = [f"{k} = %s" for k in maj]
    params = list(maj.values())
    if "date_releve" in meta:
        sets.append("date_releve = current_date")
    if "releve_par" in meta:
        sets.append("releve_par = %s"); params.append(u["nom"])
    cle_val = cle if pk == "code_camera" else int(cle) if cle.isdigit() else None
    if cle_val is None:
        raise HTTPException(422, "Identifiant invalide.")
    try:
        r = await une(f"UPDATE {table} SET {', '.join(sets)} WHERE {pk} = %s RETURNING {pk}", (*params, cle_val))
    except Exception as e:
        erreur_pg(e, "Valeur refusée par la base")
    if not r:
        raise HTTPException(404, "Entité introuvable")
    if couche in ("batiments", "zones_inondables"):
        await lignes("SELECT geo.calculer_exposition_inondation()")
    await journal(u["sub"], "referentiel." + couche, str(cle), maj)
    return {"couche": couche, "cle": cle, "modifie": list(maj)}


# ----------------------------------------------------------------- gestion de la photothèque
class NouvelAlbum(BaseModel):
    slug: str = Field(..., pattern="^[a-z0-9-]{3,60}$")
    titre: str = Field(..., min_length=3, max_length=120)
    description: str | None = Field(None, max_length=600)
    date_album: str | None = None
    code_prog: str | None = None


@app.post("/api/admin/albums", status_code=201)
async def creer_album(a: NouvelAlbum, u=Depends(exige("phototheque.editer"))):
    try:
        await lignes("INSERT INTO citoyen.album (slug, titre, description, date_album, code_prog) VALUES (%s,%s,%s,%s,%s)",
                     (a.slug, a.titre, a.description, a.date_album, a.code_prog))
    except Exception as e:
        if "unique" in str(e).lower() or "duplicate" in str(e).lower():
            raise HTTPException(409, "Un album porte déjà cet identifiant.")
        erreur_pg(e, "Album refusé")
    await journal(u["sub"], "album.creer", a.slug)
    return {"slug": a.slug}


@app.post("/api/admin/albums/{slug}/photos", status_code=201)
async def ajouter_photo(slug: str, fichier: UploadFile = File(...), legende: str | None = Form(None), u=Depends(exige("phototheque.editer"))):
    if not await une("SELECT 1 AS ok FROM citoyen.album WHERE slug = %s", (slug,)):
        raise HTTPException(404, "Album introuvable")
    donnees = await fichier.read(TAILLE_MAX * 3 + 1)
    if len(donnees) > TAILLE_MAX * 3:
        raise HTTPException(413, "Photo trop lourde (24 Mo maximum).")
    try:
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(donnees))).convert("RGB")
    except Exception:
        raise HTTPException(422, "Ce fichier n'est pas une image lisible.")
    dossier = MEDIA_DIR / "phototheque" / slug
    dossier.mkdir(parents=True, exist_ok=True)
    nom = uuid.uuid4().hex[:12]
    grande = im.copy(); grande.thumbnail((1600, 1600))
    grande.save(dossier / f"{nom}.jpg", "JPEG", quality=84, optimize=True, progressive=True)   # EXIF supprimés
    ImageOps.fit(im, (480, 360)).save(dossier / f"v-{nom}.jpg", "JPEG", quality=78, optimize=True)
    base = f"{MEDIA_URL}/phototheque/{slug}"
    r = await une("""INSERT INTO citoyen.photo (album, fichier, vignette, legende, credit, largeur, hauteur, ordre)
                     VALUES (%s,%s,%s,%s,'PRODEV4',%s,%s,(SELECT coalesce(max(ordre),0)+1 FROM citoyen.photo WHERE album=%s))
                     RETURNING id_photo""", (slug, f"{base}/{nom}.jpg", f"{base}/v-{nom}.jpg", legende, grande.width, grande.height, slug))
    await lignes("UPDATE citoyen.album SET couverture = %s WHERE slug = %s AND couverture IS NULL", (f"{base}/v-{nom}.jpg", slug))
    return {"id_photo": r["id_photo"], "fichier": f"{base}/{nom}.jpg"}


class MajPhoto(BaseModel):
    publie: bool | None = None
    legende: str | None = Field(None, max_length=300)


@app.patch("/api/admin/photos/{id_photo}")
async def maj_photo(id_photo: int, m: MajPhoto, u=Depends(exige("phototheque.editer"))):
    r = await une("UPDATE citoyen.photo SET publie = coalesce(%s, publie), legende = coalesce(%s, legende) WHERE id_photo = %s RETURNING id_photo",
                  (m.publie, m.legende, id_photo))
    if not r:
        raise HTTPException(404, "Photo introuvable")
    return r


@app.get("/api/admin/journal")
async def lire_journal(u=Depends(exige("*"))):
    return await lignes("""SELECT j.date_evt, u.nom_complet, j.action, j.objet, j.details FROM auth.journal j
                           LEFT JOIN auth.utilisateur u USING (id_utilisateur) ORDER BY j.date_evt DESC LIMIT 300""")
