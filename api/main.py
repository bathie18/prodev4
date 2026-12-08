"""
PRODEV4 - API de la plateforme (FastAPI + PostGIS)

Points d'accès :
  GET  /api/sante                         état du service
  GET  /api/couches                       liste des couches publiques
  GET  /api/couches/{nom}                 couche publique en GeoJSON (vue du schéma api)
  GET  /api/signalements                  signalements publics (GeoJSON)
  POST /api/signalements                  déposer un signalement
  POST /api/signalements/{id}/soutien     « je l'ai constaté aussi »
  GET  /api/types-signalement             nomenclature
  GET  /api/evenements                    agenda
  GET  /api/programmes                    programmes et projets
  GET  /api/stats                         statistiques agrégées par quartier
"""
import json
import os
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool
from pydantic import BaseModel, Field

DSN = os.environ.get("DATABASE_URL", "postgresql://prodev4_lecteur:changeme@localhost:5432/prodev4")
ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",")]

# Couches publiques exposées (vue du schéma api -> libellé)
COUCHES = {
    "zone_intervention": "Périmètre PRODEV4",
    "quartiers": "Quartiers",
    "equipements": "Équipements et points remarquables",
    "batiments": "Bâti",
    "voirie": "Voirie",
    "reseaux": "Réseaux",
    "eclairage": "Poteaux et lampadaires",
    "transport_lignes": "Lignes de bus",
    "transport_arrets": "Arrêts de bus",
    "stationnement": "Parkings et garages",
    "zones_inondables": "Zones inondables",
    "signalements": "Signalements",
    "evenements": "Agenda",
    "stats_quartier": "Statistiques par quartier",
}

pool = AsyncConnectionPool(DSN, open=False, kwargs={"row_factory": dict_row})


@asynccontextmanager
async def lifespan(_app):
    await pool.open()
    yield
    await pool.close()


app = FastAPI(title="API PRODEV4", version="1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"])


async def geojson(vue: str, where: str = "", params: tuple = ()):
    sql = f"""
      SELECT json_build_object(
        'type','FeatureCollection',
        'features', coalesce(json_agg(ST_AsGeoJSON(t.*, 'geom', 7)::json), '[]'::json)
      ) AS fc
      FROM (SELECT * FROM api.{vue} {where}) t"""
    async with pool.connection() as cn:
        row = await (await cn.execute(sql, params)).fetchone()
    return row["fc"]


async def lignes(sql: str, params: tuple = ()):
    async with pool.connection() as cn:
        return await (await cn.execute(sql, params)).fetchall()


@app.get("/api/sante")
async def sante():
    await lignes("SELECT 1")
    return {"statut": "ok"}


@app.get("/api/couches")
async def liste_couches():
    return [{"nom": k, "libelle": v, "url": f"/api/couches/{k}"} for k, v in COUCHES.items()]


@app.get("/api/couches/{nom}")
async def couche(nom: str):
    if nom not in COUCHES:  # liste blanche : pas d'injection possible via le nom
        raise HTTPException(404, "Couche inconnue")
    return await geojson(nom)


@app.get("/api/signalements")
async def signalements():
    return await geojson("signalements", "ORDER BY date_creation DESC")


class NouveauSignalement(BaseModel):
    type_sig: str = Field(..., max_length=40)
    description: str = Field(..., min_length=5, max_length=2000)
    lon: float = Field(..., ge=-18, le=-17)
    lat: float = Field(..., ge=14, le=15.5)
    titre: str | None = Field(None, max_length=120)
    adresse: str | None = Field(None, max_length=200)
    photo_url: str | None = Field(None, max_length=500)
    contact_nom: str | None = Field(None, max_length=120)
    contact_tel: str | None = Field(None, max_length=30)


@app.post("/api/signalements", status_code=201)
async def creer_signalement(s: NouveauSignalement):
    try:
        rows = await lignes(
            "SELECT * FROM api.creer_signalement(%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (s.type_sig, s.description, s.lon, s.lat, s.titre, s.adresse, s.photo_url, s.contact_nom, s.contact_tel))
    except Exception as e:  # message métier renvoyé par PostgreSQL (hors périmètre, type inconnu)
        msg = getattr(getattr(e, "diag", None), "message_primary", None) or "Signalement refusé"
        raise HTTPException(422, msg)
    return {"id_sig": str(rows[0]["id_sig"]), "reference": rows[0]["reference"]}


@app.post("/api/signalements/{id_sig}/soutien")
async def soutenir(id_sig: uuid.UUID):
    rows = await lignes("SELECT api.soutenir_signalement(%s) AS n", (id_sig,))
    if rows[0]["n"] is None:
        raise HTTPException(404, "Signalement introuvable")
    return {"nb_soutiens": rows[0]["n"]}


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
    rows = await lignes("""SELECT s.*, (SELECT json_agg(b) FROM api.bilan_signalements b) AS signalements
                           FROM (SELECT json_agg(to_jsonb(t) - 'geom') AS quartiers FROM api.stats_quartier t) s""")
    return json.loads(json.dumps(rows[0], default=str))
