#!/usr/bin/env python3
"""
Génère docs/dictionnaire-donnees.md à partir de la base PostGIS installée :
tables, champs, types, obligations, valeurs autorisées (contraintes CHECK et
nomenclatures du schéma ref), descriptions.

Usage : python3 scripts/generer_dictionnaire.py "postgresql://user:mdp@hote:5432/prodev4"
Dépendance : pip install psycopg[binary]
"""
import re
import sys
from pathlib import Path

import psycopg

DSN = sys.argv[1] if len(sys.argv) > 1 else "dbname=prodev4"
OUT = Path(__file__).resolve().parent.parent / "docs" / "dictionnaire-donnees.md"

TABLES = [
    ("geo.quartier", "Quartiers", "Limites et chefferie des unités (U03, U04)."),
    ("geo.ilot", "Îlots", "Blocs de parcelles délimités par les rues : unité de répartition des enquêteurs."),
    ("geo.batiment", "Bâti", "Emprise de chaque construction, quel que soit son usage."),
    ("geo.voirie", "Voirie", "Tronçons de voies, des axes principaux aux ruelles et pistes."),
    ("geo.poteau_electrique", "Poteaux et lampadaires", "Supports du réseau électrique et de l'éclairage public."),
    ("geo.reseau_troncon", "Réseaux (tronçons)", "Lignes électriques, éclairage, eaux usées, eaux pluviales, eau potable, télécoms."),
    ("geo.reseau_ouvrage", "Réseaux (ouvrages)", "Regards, avaloirs, transformateurs, bornes fontaines…"),
    ("geo.transport_ligne", "Lignes de bus", "Structure volontairement simple."),
    ("geo.transport_arret", "Arrêts de bus", "Structure volontairement simple ; lien aux lignes par geo.transport_ligne_arret."),
    ("geo.stationnement", "Parkings et garages", "Parkings, garages mécaniques, stations de taxis et de clandos."),
    ("geo.zone_inondable", "Zones inondables", "Secteurs où l'eau stagne après les pluies, avec niveau d'aléa et exposition."),
    ("geo.equipement", "Équipements", "Écoles, daaras, santé, sport, parcs, bancs, points de collecte…"),
    ("geo.camera", "Caméras Qsafe", "Parc de vidéoprotection du programme Quartier sûr."),
    ("geo.parcelle", "Parcellaire", "Parcelles cadastrales ; titre foncier et superficie à l'acte à obtenir auprès des Domaines."),
    ("geo.arbre", "Arbres plantés", "Patrimoine arboré planté par PRODEV4 et ses partenaires, pour suivre le taux de survie."),
    ("geo.etablissement_scolaire", "Fiches des établissements scolaires", "Effectifs, classes et équipements des écoles, daaras et cases des tout-petits (complète geo.equipement)."),
    ("menage.domicile", "Domiciles (recensement)", "Fiche de recensement par villa. Données personnelles : accès restreint."),
]

DESCRIPTIONS = {
    "code_bat": "Code unique : îlot + parcelle (ex. U04-I07-P3A)", "id_quart": "Quartier (geo.quartier)", "id_ilot": "Îlot (geo.ilot)",
    "num_villa": "Numéro de villa (adresse)", "type_bat": "Usage principal", "usage_secondaire": "Usage secondaire (ex. commerce au RDC)",
    "nom": "Nom de l'établissement ou du lieu", "statut_occupation": "Occupation du bâtiment", "nb_logements": "Nombre de logements",
    "nb_menages_estime": "Nombre de ménages estimé", "presence_commerce": "Présence d'un local commercial", "nb_niveaux": "Étages au-dessus du RDC (0 = plain-pied)",
    "hauteur_m": "Hauteur en mètres", "type_toiture": "Type de toiture", "materiau_murs": "Matériau des murs", "annee_construction": "Année de construction",
    "etat": "État général", "fissures_visibles": "Fissures visibles en façade", "raccord_electricite": "Raccordé à l'électricité", "raccord_eau": "Raccordé à l'eau",
    "assainissement": "Mode d'assainissement", "acces_pmr": "Accessible aux personnes à mobilité réduite", "expose_inondation": "Aléa inondation (calculé)",
    "source": "Origine de la donnée", "mode_releve": "Méthode de relevé", "releve_par": "Enquêteur", "date_releve": "Date du relevé",
    "fiabilite": "Niveau de fiabilité", "donnees_fictives": "Vrai si donnée d'exemple à remplacer", "photo_url": "Photo", "geom": "Géométrie (WGS 84)",
    "surface_m2": "Surface en m² (calculée)", "date_modif": "Dernière modification (automatique)", "code_voie": "Code de la voie (ex. PA4-12)",
    "nom_voie": "Nom officiel", "nom_usage": "Nom employé par les habitants", "classe": "Classe de voie", "statut_juridique": "Statut juridique",
    "gestionnaire": "Gestionnaire", "largeur_chaussee_m": "Largeur de chaussée (m)", "largeur_emprise_m": "Largeur d'emprise, façade à façade (m)",
    "nb_voies": "Nombre de voies de circulation", "sens_circulation": "Sens de circulation", "revetement": "Revêtement", "trottoirs": "Trottoirs",
    "trottoirs_encombres": "Trottoirs occupés (commerces, sable, véhicules)", "caniveau": "Caniveau", "eclairee": "Voie éclairée",
    "ralentisseurs": "Nombre de ralentisseurs", "vitesse_limite_kmh": "Vitesse limite (km/h)", "stationnement": "Stationnement",
    "ensablement": "Ensablement", "inondable": "Voie inondable", "date_derniere_refection": "Date de la dernière réfection", "longueur_m": "Longueur (m, calculée)",
    "num_poteau": "Numéro peint ou plaque", "type_support": "Type de support", "usage": "Usage du poteau", "lampadaire": "Porte un lampadaire",
    "nb_foyers": "Nombre de foyers lumineux", "type_lampe": "Technologie de lampe", "puissance_w": "Puissance (W)", "alimentation": "Alimentation",
    "etat_fonctionnement": "Fonctionnement constaté", "etat_support": "État du support", "incline": "Poteau incliné", "cables_pendants": "Câbles pendants (danger)",
    "branchements_sauvages": "Branchements sauvages", "date_pose": "Date de pose", "date_derniere_verif": "Dernière vérification", "id_voie": "Voie desservie",
    "code_troncon": "Code du tronçon", "type_reseau": "Type de réseau", "mode_pose": "Mode de pose", "materiau": "Matériau", "section_mm2": "Section du câble (mm²)",
    "tension_v": "Tension (V)", "diametre_mm": "Diamètre (mm)", "pente_pct": "Pente (%)", "annee_pose": "Année de pose", "obstrue": "Obstrué / ensablé",
    "date_dernier_curage": "Date du dernier curage", "code_ouvrage": "Code de l'ouvrage", "nature": "Nature de l'ouvrage", "puissance_kva": "Puissance (kVA)",
    "profondeur_m": "Profondeur (m)", "couvercle": "État du couvercle", "date_controle": "Date du contrôle", "id_ligne": "Identifiant de ligne",
    "operateur": "Opérateur", "numero": "Numéro de ligne", "nom_ligne": "Nom de la ligne", "terminus_a": "Terminus A", "terminus_b": "Terminus B",
    "couleur": "Couleur d'affichage", "frequence_min": "Fréquence de passage (min)", "nom_arret": "Nom de l'arrêt", "abri": "Abri", "banc": "Banc", "eclaire": "Éclairé",
    "type_stat": "Type", "exploitant": "Exploitant", "telephone": "Téléphone", "capacite": "Capacité", "vehicules": "Véhicules accueillis",
    "payant": "Payant", "tarif_fcfa": "Tarif (FCFA)", "tarif_unite": "Unité de tarif", "horaires": "Horaires", "gardiennage": "Gardiennage",
    "activite": "Activité (garages)", "nuisances": "Nuisances constatées", "niveau_alea": "Niveau d'aléa", "hauteur_max_cm": "Hauteur d'eau maximale (cm)",
    "duree_stagnation_j": "Durée de stagnation (jours)", "frequence": "Fréquence", "cause": "Cause principale", "annee_reference": "Année de l'épisode de référence",
    "nb_batiments_exposes": "Bâtiments exposés (calculé)", "population_exposee_estimee": "Habitants exposés (estimation)",
    "mesures_existantes": "Mesures existantes", "mesures_proposees": "Mesures proposées", "id_source": "Identifiant d'origine", "type_equip": "Type d'équipement",
    "adresse": "Adresse", "description": "Description", "precision_m": "Précision de position (m)", "code_camera": "Code caméra", "type_camera": "Type de caméra",
    "orientation_deg": "Orientation (degrés, 0 = nord)", "angle_champ_deg": "Angle de champ (degrés)", "portee_m": "Portée (m)", "vision_nocturne": "Vision nocturne",
    "statut": "Statut", "flux_url": "Adresse du flux vidéo (jamais publique)", "derniere_connexion": "Dernière connexion", "zone_couverte": "Zone couverte",
    "nom_quart": "Nom du quartier", "comm_quart": "Commune", "nom_chef_quart": "Chef de quartier", "adr_chef_quart": "Adresse du chef de quartier",
    "tel_chef_quart": "Téléphone du chef de quartier", "regie_quartier": "Régie de quartier", "id_commune": "Commune",
    "id_dom": "Identifiant unique du domicile", "type_dom": "Type de maison", "proprio": "Nom et prénom du propriétaire", "location": "Habitation (en partie) louée",
    "locataires": "Présence de locataires", "nbr_residants": "Personnes vivant dans la maison", "nbr_locataires": "Nombre de locataires",
    "nbr_enfants": "Enfants", "nbr_femmes": "Femmes", "nbr_hommes": "Hommes", "nbr_pers_active": "Personnes qui travaillent", "nbr_etudiants": "Étudiants",
    "nbr_bac": "Candidats au BAC", "nbr_bfem": "Candidats au BFEM", "nbr_cm2": "Élèves de CM2", "nbr_avec_activite_rem": "Activité rémunérée avec employeur",
    "salaire_moyen": "Tranche de revenu moyen", "consentement": "Accord du ménage pour l'enquête", "enqueteur": "Enquêteur", "date_enquete": "Date d'enquête",
    "observations": "Observations", "id_bat": "Bâtiment lié", "type_commerce": "Type de commerce",
}

with psycopg.connect(DSN) as cn:
    cur = cn.cursor()
    refs = {}
    for (t,) in cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='ref' AND table_type='BASE TABLE'").fetchall():
        cols = [c for (c,) in cur.execute("SELECT column_name FROM information_schema.columns WHERE table_schema='ref' AND table_name=%s ORDER BY ordinal_position", (t,))]
        if "code" in cols and "libelle" in cols:
            refs[t] = [f"`{c}` {l}" for c, l in cur.execute(f"SELECT code, libelle FROM ref.{t} ORDER BY 1").fetchall()]

    md = ["# Dictionnaire des données PRODEV4", "",
          "Généré automatiquement depuis la base PostGIS par `scripts/generer_dictionnaire.py`. Ne pas modifier à la main.", "",
          "**Système de référence** : WGS 84 (EPSG:4326). Les surfaces et longueurs sont calculées en WGS 84 / UTM 28N (EPSG:32628).", "",
          "**Métadonnées communes de collecte** : `source`, `mode_releve`, `releve_par`, `date_releve`, `fiabilite`, `donnees_fictives`. "
          "Toute entité marquée `donnees_fictives = true` est un exemple à remplacer lors de la campagne de collecte "
          "ou par les données de la mairie et des régies de quartier.", "", "## Sommaire", ""]
    md += [f"- [{titre}](#{re.sub(r'[^a-z0-9]+', '-', titre.lower().replace('â','a').replace('é','e').replace('î','i').replace('ê','e')).strip('-')}) : `{t}`" for t, titre, _ in TABLES]

    for t, titre, desc in TABLES:
        sch, tab = t.split(".")
        n = cur.execute(f"SELECT count(*), count(*) FILTER (WHERE donnees_fictives) FROM {t}" if tab not in ("domicile", "etablissement_scolaire") else f"SELECT count(*), 0 FROM {t}").fetchone()
        gtype = cur.execute("SELECT type FROM geometry_columns WHERE f_table_schema=%s AND f_table_name=%s", (sch, tab)).fetchone()
        md += ["", f"## {titre}", "", f"Table `{t}`. {desc}", "",
               f"Géométrie : **{gtype[0] if gtype else 'aucune'}**. Entités en base : {n[0]} (dont {n[1]} fictives).", "",
               "| Champ | Type | Obligatoire | Description | Valeurs autorisées |", "|---|---|---|---|---|"]
        checks = {}
        for (defn,) in cur.execute("""SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid
                                      JOIN pg_namespace n ON n.oid=r.relnamespace WHERE n.nspname=%s AND r.relname=%s AND c.contype='c'""", (sch, tab)):
            m = re.match(r"CHECK \(\(\(?(\w+)\)?(?:::text)? = ANY \(ARRAY\[(.+)\]\)\)\)", defn)
            if m:
                checks[m.group(1)] = ", ".join(f"`{v}`" for v in re.findall(r"'([^']+)'", m.group(2)))
            m2 = re.match(r"CHECK \(\(\(?(\w+)\)? >= (\d+)\)\)", defn)
            if m2:
                checks.setdefault(m2.group(1), "≥ " + m2.group(2))
        fks = dict(cur.execute("""SELECT a.attname, cf.relname FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid
                                  JOIN pg_namespace n ON n.oid=r.relnamespace JOIN pg_attribute a ON a.attrelid=r.oid AND a.attnum=c.conkey[1]
                                  JOIN pg_class cf ON cf.oid=c.confrelid JOIN pg_namespace nf ON nf.oid=cf.relnamespace
                                  WHERE n.nspname=%s AND r.relname=%s AND c.contype='f' AND nf.nspname='ref'""", (sch, tab)).fetchall())
        for col, typ, nul, gen in cur.execute("""SELECT column_name, CASE WHEN data_type='USER-DEFINED' THEN udt_name ELSE data_type END,
                                                 is_nullable, is_generated FROM information_schema.columns
                                                 WHERE table_schema=%s AND table_name=%s ORDER BY ordinal_position""", (sch, tab)).fetchall():
            valeurs = checks.get(col, "")
            if col in fks and fks[col] in refs:
                valeurs = ", ".join(refs[fks[col]])
            if col == "fiabilite":
                valeurs = "`A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE`"
            oblig = "calculé" if gen == "ALWAYS" else ("oui" if nul == "NO" else "")
            typ = {"character varying": "texte", "text": "texte", "boolean": "oui/non", "smallint": "entier", "integer": "entier", "bigint": "entier",
                   "numeric": "décimal", "date": "date", "timestamp with time zone": "date-heure", "uuid": "uuid", "geometry": "géométrie", "ARRAY": "liste"}.get(typ, typ)
            md.append(f"| `{col}` | {typ} | {oblig} | {DESCRIPTIONS.get(col, '')} | {valeurs} |")

OUT.parent.mkdir(exist_ok=True)
OUT.write_text("\n".join(md) + "\n", encoding="utf-8")
print(f"OK -> {OUT}")
