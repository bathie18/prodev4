#!/usr/bin/env python3
"""
Génère database/07_donnees_initiales.sql à partir des fichiers du dossier data/
(source unique pour le site web et la base) :
  - limites_quartiers.geojson  -> geo.commune, geo.quartier, geo.zone_intervention
  - points_remarquables.geojson -> geo.equipement
  - programmes.json             -> citoyen.programme, citoyen.besoin_materiel
  - agenda.json                 -> citoyen.evenement

Usage : python3 scripts/generer_donnees_sql.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "database" / "07_donnees_initiales.sql"


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return "ARRAY[" + ",".join(q(x) for x in v) + "]::text[]" if v else "NULL"
    return "'" + str(v).replace("'", "''") + "'"


def gj(geom):
    return f"ST_SetSRID(ST_GeomFromGeoJSON({q(json.dumps(geom))}),4326)"


TYPE_EQUIP = {"enseignement": "ECOLE", "sante": "PHARMACIE", "marche": "MARCHE", "lieu_vie": "LIEU_VIE"}

lines = ["-- =====================================================================",
         "-- PRODEV4 - 06 - Données initiales (GÉNÉRÉ par scripts/generer_donnees_sql.py)",
         "-- =====================================================================",
         "BEGIN;", ""]

# Référentiel territorial
lines += [
    "-- Les Unités 01 à 06 des Parcelles Assainies relèvent de la commune de Golf Sud",
    "-- (département de Guédiawaye, arrondissement de Sam Notaire, région de Dakar).",
    "INSERT INTO geo.commune (id_commune, nom_commune, departement, region) VALUES",
    "  ('golf_sud', 'Golf Sud', 'Guédiawaye', 'Dakar') ON CONFLICT DO NOTHING;",
    "INSERT INTO geo.quartier (id_quart, nom_quart, comm_quart, id_commune) VALUES",
    "  ('parc_ass_03', 'Unité 03', 'Golf Sud', 'golf_sud'),",
    "  ('parc_ass_04', 'Unité 04', 'Golf Sud', 'golf_sud') ON CONFLICT DO NOTHING;",
    "-- NB : les limites individuelles des Unités 03 et 04 restent à numériser (geom NULL).",
    "",
]
lim = json.loads((DATA / "limites_quartiers.geojson").read_text())
for f in lim["features"]:
    p = f["properties"]
    lines.append(
        "INSERT INTO geo.zone_intervention (id_zone, nom, quartiers, source, geom) VALUES "
        f"({q(p['id_zone'])}, {q(p['nom'])}, ARRAY['parc_ass_03','parc_ass_04'], {q(p.get('source'))}, "
        f"ST_Multi({gj(f['geometry'])}));")
lines.append("")

pts = json.loads((DATA / "points_remarquables.geojson").read_text())
for f in pts["features"]:
    p = f["properties"]
    lines.append(
        "INSERT INTO geo.equipement (id_source, nom, type_equip, precision_m, description, geom) VALUES "
        f"({p['id']}, {q(p['nom'])}, {q(TYPE_EQUIP.get(p['categorie'], 'AUTRE'))}, {q(p.get('residu_m'))}, "
        f"'Point remarquable recalé depuis pt_rmq', {gj(f['geometry'])});")
lines.append("")

progs = json.loads((DATA / "programmes.json").read_text())["programmes"]
for i, p in enumerate(progs, 1):
    lines.append(
        "INSERT INTO citoyen.programme (code, nom, sous_titre, pole, statut, frequence, description, objectifs, public_cible, ordre) VALUES "
        f"({q(p['code'])}, {q(p['nom'])}, {q(p.get('sous_titre'))}, {q(p['pole'])}, {q(p['statut'])}, "
        f"{q(p.get('frequence'))}, {q(p.get('description'))}, {q(p.get('objectifs', []))}, {q(p.get('public_cible'))}, {i});")
    for b in p.get("besoins", []):
        lines.append(
            "INSERT INTO citoyen.besoin_materiel (code_prog, designation, quantite_visee, priorite) VALUES "
            f"({q(p['code'])}, {q(b['designation'])}, {b['quantite']}, {b['priorite']});")
lines.append("")

evts = json.loads((DATA / "agenda.json").read_text())["evenements"]
for e in evts:
    geom = f"ST_SetSRID(ST_MakePoint({e['coords'][0]},{e['coords'][1]}),4326)" if e.get("coords") else "NULL"
    lines.append(
        "INSERT INTO citoyen.evenement (slug, titre, code_prog, categorie, date_debut, date_fin, lieu, resume, geom) VALUES "
        f"({q(e['slug'])}, {q(e['titre'])}, {q(e.get('code_prog'))}, {q(e['categorie'])}, {q(e['date_debut'])}, "
        f"{q(e.get('date_fin'))}, {q(e.get('lieu'))}, {q(e.get('resume'))}, {geom});")

lines.append("")

# Petites annonces de démonstration (publiées)
ann = json.loads((DATA / "annonces.json").read_text())["annonces"]
for a in ann:
    lines.append(
        "INSERT INTO citoyen.annonce (reference, type_annonce, rubrique, titre, description, prix_fcfa, prix_negociable, etat_article, "
        "nom_contact, telephone, whatsapp, adresse, horaires, statut) VALUES "
        f"({q(a['reference'])}, {q(a['type_annonce'])}, {q(a['rubrique'])}, {q(a['titre'])}, {q(a['description'])}, "
        f"{q(a.get('prix_fcfa'))}, {q(a.get('prix_negociable', False))}, {q(a.get('etat_article'))}, {q(a['nom_contact'])}, "
        f"{q(a['telephone'])}, {q(a.get('whatsapp', True))}, {q(a.get('adresse'))}, {q(a.get('horaires'))}, 'PUBLIEE');")
lines.append("")

# Photothèque
pht = json.loads((DATA / "phototheque.json").read_text())["albums"]
for i, a in enumerate(pht, 1):
    lines.append(
        "INSERT INTO citoyen.album (slug, titre, description, date_album, code_prog, couverture, ordre) VALUES "
        f"({q(a['slug'])}, {q(a['titre'])}, {q(a.get('description'))}, {q(a.get('date'))}, {q(a.get('programme'))}, {q(a.get('couverture'))}, {i});")
    for j, ph in enumerate(a["photos"], 1):
        lines.append(
            "INSERT INTO citoyen.photo (album, fichier, vignette, legende, credit, largeur, hauteur, ordre) VALUES "
            f"({q(a['slug'])}, {q(ph['fichier'])}, {q(ph.get('vignette'))}, {q(ph.get('legende'))}, {q(ph.get('credit'))}, "
            f"{q(ph.get('largeur'))}, {q(ph.get('hauteur'))}, {j});")
lines.append("")

# Signalements d'exemple
sig = json.loads((DATA / "signalements_demo.geojson").read_text())["features"]
for f in sig:
    p = f["properties"]
    lon, lat = f["geometry"]["coordinates"]
    lines.append(
        "INSERT INTO citoyen.signalement (reference, type_sig, titre, description, statut, commentaire_moderation, nb_soutiens, "
        "date_creation, date_resolution, source, geom) VALUES "
        f"({q(p['reference'])}, {q(p['type_sig'])}, {q(p['titre'])}, {q(p['description'])}, {q(p['statut'])}, "
        f"{q(p.get('commentaire_moderation'))}, {p['nb_soutiens']}, {q(p['date_creation'])}, {q(p.get('date_resolution'))}, "
        f"'TERRAIN', ST_SetSRID(ST_MakePoint({lon},{lat}),4326));")

lines += ["", "COMMIT;", ""]
OUT.write_text("\n".join(lines), encoding="utf-8")
print(f"OK -> {OUT.relative_to(ROOT)} ({len(lines)} lignes)")
