#!/usr/bin/env python3
"""
PRODEV4 - Génération d'un référentiel urbain FICTIF mais réaliste.

Objectif : illustrer la structure complète des couches (bâti, voirie, poteaux
et lampadaires, réseaux, ouvrages, bus, stationnement, zones inondables,
caméras Qsafe, équipements) en attendant la campagne de collecte terrain
ou la récupération des données auprès de la mairie.

La trame reproduit l'organisation des Parcelles Assainies : îlots
rectangulaires de parcelles d'environ 12 m x 16 m, desservis par une grille
de rues, orientée selon le grand côté du périmètre PRODEV4.

TOUTES les entités produites portent donnees_fictives = true et
source = 'FICTIF - à collecter'.

Sorties :
  data/referentiel/*.geojson        (site web, mode démonstration)
  database/08_referentiel_fictif.sql (base PostGIS)

Usage : python3 scripts/generer_referentiel_fictif.py
Dépendances : pip install shapely pyproj
"""
import json
import warnings
import math
import random
from datetime import date, timedelta
from pathlib import Path

from pyproj import Transformer
import shapely
from shapely import affinity
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box, mapping, shape
from shapely.ops import transform, unary_union

warnings.filterwarnings("ignore", category=DeprecationWarning)
random.seed(2604)

def decale(g, d):
    """Décalage parallèle (d > 0 : à gauche du sens de la ligne)."""
    return shapely.offset_curve(g, d)

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "referentiel"
OUT.mkdir(parents=True, exist_ok=True)
SQL = ROOT / "database" / "08_referentiel_fictif.sql"

to_utm = Transformer.from_crs(4326, 32628, always_xy=True).transform
to_ll = Transformer.from_crs(32628, 4326, always_xy=True).transform
SOURCE = "FICTIF - à collecter"

# ------------------------------------------------------------------ cadre
zone_ll = shape(json.loads((ROOT / "data/limites_quartiers.geojson").read_text())["features"][0]["geometry"])
zone = transform(to_utm, zone_ll)
pts_ll = json.loads((ROOT / "data/points_remarquables.geojson").read_text())["features"]
reels = [(f["properties"], transform(to_utm, shape(f["geometry"]))) for f in pts_ll]

# repère local : u le long du grand côté sud, v perpendiculaire
p_a, p_b = (239089.2056, 1633522.9627), (239709.5910, 1633741.4309)
theta = math.degrees(math.atan2(p_b[1] - p_a[1], p_b[0] - p_a[0]))
loc = lambda g: affinity.rotate(affinity.translate(g, -p_a[0], -p_a[1]), -theta, origin=(0, 0))
glob = lambda g: affinity.translate(affinity.rotate(g, theta, origin=(0, 0)), p_a[0], p_a[1])
zl = loc(zone)
interieur = zl.buffer(-1.0)
umin, vmin, umax, vmax = zl.bounds

LARG_PARC, PROF_PARC = 12.0, 16.0
N_PARC = 6
RUE_U, RUE_V = 8.0, 7.0
BLOC_U, BLOC_V = N_PARC * LARG_PARC, 2 * PROF_PARC
PER_U, PER_V = BLOC_U + RUE_U, BLOC_V + RUE_V
U0, V0 = umin + 2, 9.0                       # bande de 9 m le long de l'axe principal (sud)

# séparation fictive Unité 03 (ouest) / Unité 04 (est) sur une rue nord-sud
u_marche = loc(reels[4][1]).x
u_paz = loc(reels[1][1]).x
k_split = round(((u_marche + u_paz) / 2 - U0 + RUE_U / 2) / PER_U)
U_SPLIT = U0 + k_split * PER_U - RUE_U / 2
quart = lambda u: "parc_ass_03" if u < U_SPLIT else "parc_ass_04"
pref = lambda q: "PA3" if q == "parc_ass_03" else "PA4"

def d_aleatoire(a="2025-06-01", b="2026-11-30"):
    d0, d1 = date.fromisoformat(a), date.fromisoformat(b)
    return (d0 + timedelta(days=random.randint(0, (d1 - d0).days))).isoformat()

def choix(poids):
    return random.choices(list(poids), weights=list(poids.values()))[0]

def ll(g):
    return transform(to_ll, glob(g))

def r7(o):
    if isinstance(o, float):
        return round(o, 6)
    if isinstance(o, (list, tuple)):
        return [r7(x) for x in o]
    if isinstance(o, dict):
        return {k: r7(v) for k, v in o.items()}
    return o

couches = {}

def ajouter(nom, geom_local, props):
    g = ll(geom_local)
    props = {**props, "donnees_fictives": True}
    couches.setdefault(nom, []).append({"type": "Feature", "properties": props, "geometry": r7(mapping(g))})

# ------------------------------------------------------------------ quartiers (fictifs)
for q, part in (("parc_ass_03", box(umin - 50, vmin - 50, U_SPLIT, vmax + 50)),
                ("parc_ass_04", box(U_SPLIT, vmin - 50, umax + 50, vmax + 50))):
    ajouter("quartiers", zl.intersection(part), {"id_quart": q, "nom_quart": "Unité " + q[-2:],
            "comm_quart": "Golf Sud", "source": SOURCE})

# ------------------------------------------------------------------ îlots et parcelles
ilots, parcelles = [], []
i_ilot = {"parc_ass_03": 0, "parc_ass_04": 0}
ku = 0
while U0 + ku * PER_U < umax:
    kv = 0
    while V0 + kv * PER_V < vmax:
        u1, v1 = U0 + ku * PER_U, V0 + kv * PER_V
        bloc = box(u1, v1, u1 + BLOC_U, v1 + BLOC_V)
        dedans = []
        for ip in range(N_PARC):
            for row in range(2):
                p = box(u1 + ip * LARG_PARC, v1 + row * PROF_PARC, u1 + (ip + 1) * LARG_PARC, v1 + (row + 1) * PROF_PARC)
                if interieur.contains(p):
                    dedans.append((ip, row, p))
        if len(dedans) >= 2:
            q = quart(bloc.centroid.x)
            i_ilot[q] += 1
            code_ilot = f"U{q[-2:]}-I{i_ilot[q]:02d}"
            emprise = unary_union([p for *_, p in dedans]).envelope
            ilots.append({"code": code_ilot, "q": q, "geom": emprise, "ku": ku, "kv": kv})
            for ip, row, p in dedans:
                parcelles.append({"ilot": code_ilot, "q": q, "ip": ip, "row": row, "geom": p})
        kv += 1
    ku += 1

for il in ilots:
    ajouter("ilots", il["geom"], {"id_ilot": il["code"], "id_quart": il["q"], "source": SOURCE})

# ------------------------------------------------------------------ BÂTI
# parcelles réservées : terrain de sport + aire de jeux (îlot entier) et jardin Toll mi
ilot_sport = min(ilots, key=lambda i: Point(i["geom"].centroid).distance(Point((U_SPLIT + umax) / 2, (vmin + vmax) / 2 + 60)))
terrain = ilot_sport["geom"]
parc_jardin = random.choice([p for p in parcelles if p["ilot"] != ilot_sport["code"]])

speciaux = {}   # index parcelle -> (type, nom)
reels_loc = [(pr, loc(g)) for pr, g in reels]
TYPES_REELS = {"enseignement": "ENSEIGNEMENT", "sante": "COMMERCE", "marche": "MARCHE", "lieu_vie": "COMMERCE"}
for pr, pt in reels_loc:
    i = min(range(len(parcelles)), key=lambda k: parcelles[k]["geom"].distance(pt))
    speciaux[i] = (TYPES_REELS[pr["categorie"]], pr["nom"])
libres = [i for i, p in enumerate(parcelles) if i not in speciaux and p["ilot"] != ilot_sport["code"] and p is not parc_jardin]
random.shuffle(libres)
for nom in ("Mosquée de l'Unité 03", "Mosquée de l'Unité 04"):
    speciaux[libres.pop()] = ("RELIGIEUX", nom)
speciaux[libres.pop()] = ("DAARA", "Daara Serigne Fallou (fictif)")
speciaux[libres.pop()] = ("SANTE", "Poste de santé de quartier (fictif)")
speciaux[libres.pop()] = ("ENSEIGNEMENT", "Case des tout-petits (fictif)")
for _ in range(3):
    speciaux[libres.pop()] = ("RUINE", None)
for _ in range(6):
    speciaux[libres.pop()] = ("CHANTIER", None)
for _ in range(14):
    speciaux[libres.pop()] = ("NU", None)       # parcelle non bâtie

num_villa = {"parc_ass_03": 100, "parc_ass_04": 100}
batiments = []
for i, p in enumerate(parcelles):
    if p["ilot"] == ilot_sport["code"] or p is parc_jardin:
        continue
    typ, nom = speciaux.get(i, ("HABITATION", None))
    if typ == "NU":
        continue
    x0, y0, x1, y1 = p["geom"].bounds
    # implantation : retrait côté rue (avant), léger retrait arrière
    if p["row"] == 0:
        emp = box(x0 + .3, y0 + 1.5, x1 - .3, y1 - .8)
    else:
        emp = box(x0 + .3, y0 + .8, x1 - .3, y1 - 1.5)
    if typ == "CHANTIER":
        emp = affinity.scale(emp, .8, .75)
    q = p["q"]
    num_villa[q] += 1
    nv = str(num_villa[q])
    niv = {"RUINE": 0, "CHANTIER": choix({0: 3, 1: 2})}.get(typ, choix({0: 18, 1: 34, 2: 30, 3: 13, 4: 5}))
    commerce = typ == "HABITATION" and random.random() < .22
    etat = {"RUINE": "MAUVAIS", "CHANTIER": "INCONNU"}.get(typ, choix({"BON": 45, "MOYEN": 40, "MAUVAIS": 15}))
    annee = random.randint(1975, 2024) if typ != "CHANTIER" else None
    logements = 0 if typ in ("RUINE", "CHANTIER", "RELIGIEUX", "MARCHE") else max(1, niv + random.randint(0, 2)) if typ == "HABITATION" else 0
    batiments.append({
        "code_bat": f"{p['ilot']}-P{p['ip'] + 1}{'AB'[p['row']]}",
        "id_quart": q, "id_ilot": p["ilot"], "num_villa": nv,
        "type_bat": typ, "usage_secondaire": "COMMERCE" if commerce else None,
        "nom": nom,
        "statut_occupation": {"RUINE": "ABANDONNE", "CHANTIER": "EN_CHANTIER"}.get(typ, choix({"OCCUPE": 85, "PARTIELLEMENT_OCCUPE": 10, "VACANT": 5})),
        "nb_logements": logements,
        "nb_menages_estime": logements + (random.randint(0, 2) if logements else 0),
        "presence_commerce": commerce or typ in ("COMMERCE", "MARCHE"),
        "nb_niveaux": niv, "hauteur_m": round(3.2 * (niv + 1) + (1.2 if niv else 0.6), 1),
        "type_toiture": "TERRASSE_BETON" if niv or random.random() < .7 else choix({"TOLE": 3, "MIXTE": 1}),
        "materiau_murs": choix({"PARPAING_CIMENT": 94, "BRIQUE": 4, "AUTRE": 2}),
        "annee_construction": annee, "etat": etat,
        "fissures_visibles": etat == "MAUVAIS" or random.random() < .08,
        "raccord_electricite": typ not in ("RUINE", "CHANTIER") and random.random() < .96,
        "raccord_eau": typ not in ("RUINE", "CHANTIER") and random.random() < .9,
        "assainissement": "INCONNU" if typ in ("RUINE", "CHANTIER") else choix({"TOUT_A_LEGOUT": 62, "FOSSE_SEPTIQUE": 30, "PUISARD": 6, "AUCUN": 2}),
        "acces_pmr": random.random() < .12,
        "expose_inondation": None,
        "source": SOURCE, "mode_releve": "FICTIF", "releve_par": None, "date_releve": d_aleatoire(),
        "fiabilite": "A_VERIFIER", "_geom": emp,
    })

# ------------------------------------------------------------------ VOIRIE
voies = []
def voie(line, classe, code, nom, extra=None):
    g = line.intersection(zl.buffer(.5))
    if g.is_empty or g.length < 15:
        return
    q = quart(g.centroid.x)
    base = {
        "AXE_PRINCIPAL": dict(statut_juridique="NATIONALE", gestionnaire="AGEROUTE (à confirmer)", largeur_chaussee_m=10.0, largeur_emprise_m=20.0, nb_voies=4, revetement="BITUME", trottoirs="DEUX_COTES", caniveau="COUVERT", vitesse_limite_kmh=50, stationnement="ANARCHIQUE"),
        "VOIE_SECONDAIRE": dict(statut_juridique="COMMUNALE", gestionnaire="Commune de Golf Sud", largeur_chaussee_m=7.0, largeur_emprise_m=12.0, nb_voies=2, revetement="BITUME", trottoirs=choix({"DEUX_COTES": 2, "UN_COTE": 1}), caniveau="OUVERT", vitesse_limite_kmh=30, stationnement="AUTORISE"),
        "RUE_DESSERTE": dict(statut_juridique="COMMUNALE", gestionnaire="Commune de Golf Sud", largeur_chaussee_m=5.0, largeur_emprise_m=8.0, nb_voies=2, revetement=choix({"PAVE": 5, "BITUME": 3, "SABLE": 3}), trottoirs=choix({"AUCUN": 3, "UN_COTE": 2}), caniveau=choix({"AUCUN": 2, "OUVERT": 1}), vitesse_limite_kmh=30, stationnement=choix({"AUTORISE": 3, "ANARCHIQUE": 2})),
        "RUELLE": dict(statut_juridique="COMMUNALE", gestionnaire="Commune de Golf Sud", largeur_chaussee_m=3.5, largeur_emprise_m=5.0, nb_voies=1, revetement=choix({"SABLE": 3, "PAVE": 1}), trottoirs="AUCUN", caniveau="AUCUN", vitesse_limite_kmh=20, stationnement="INTERDIT"),
    }[classe]
    revet = base["revetement"]
    voies.append({
        "code_voie": code, "nom_voie": nom, "nom_usage": None, "classe": classe, "id_quart": q, **base,
        "sens_circulation": "DOUBLE" if classe != "RUELLE" else choix({"UNIQUE_DIRECT": 1, "PIETON": 1}),
        "etat": choix({"BON": 30, "MOYEN": 45, "MAUVAIS": 25}) if revet != "SABLE" else choix({"MOYEN": 1, "MAUVAIS": 2}),
        "trottoirs_encombres": base["trottoirs"] != "AUCUN" and random.random() < .6,
        "eclairee": classe in ("AXE_PRINCIPAL", "VOIE_SECONDAIRE") or random.random() < .55,
        "ralentisseurs": random.choice([0, 0, 1, 2]) if classe in ("VOIE_SECONDAIRE", "RUE_DESSERTE") else 0,
        "ensablement": "FORT" if revet == "SABLE" else choix({"AUCUN": 3, "LEGER": 2}),
        "inondable": False,
        "date_derniere_refection": d_aleatoire("2012-01-01", "2025-12-31") if revet in ("BITUME", "PAVE") else None,
        "source": SOURCE, "mode_releve": "FICTIF", "date_releve": d_aleatoire(), "fiabilite": "A_VERIFIER",
        **(extra or {}), "_geom": g,
    })

voie(LineString([(umin - 20, 3.5), (umax + 20, 3.5)]), "AXE_PRINCIPAL", "AXE-01", "Axe principal (nom à confirmer)")
n_rue = {"PA3": 0, "PA4": 0}
# rues est-ouest (entre rangées d'îlots)
kv = 1
while V0 + kv * PER_V - RUE_V / 2 < vmax:
    v = V0 + kv * PER_V - RUE_V / 2
    classe = "VOIE_SECONDAIRE" if kv % 3 == 0 else "RUE_DESSERTE"
    for a, b, pf in ((umin - 20, U_SPLIT, "PA3"), (U_SPLIT, umax + 20, "PA4")):
        n_rue[pf] += 1
        voie(LineString([(a, v), (b, v)]), classe, f"{pf}-{n_rue[pf]:02d}", f"Rue {pf}-{n_rue[pf]:02d}")
    kv += 1
# rues nord-sud (entre colonnes d'îlots)
ku = 0
while U0 + ku * PER_U - RUE_U / 2 < umax:
    u = U0 + ku * PER_U - RUE_U / 2
    pf = pref(quart(u + .1))
    classe = "VOIE_SECONDAIRE" if abs(u - U_SPLIT) < 1 else ("RUELLE" if ku % 4 == 3 else "RUE_DESSERTE")
    n_rue[pf] += 1
    voie(LineString([(u, 0), (u, vmax + 20)]), classe, f"{pf}-{n_rue[pf]:02d}", f"Rue {pf}-{n_rue[pf]:02d}")
    ku += 1

# ------------------------------------------------------------------ ZONES INONDABLES (avant pour croiser)
zones = []
centres = [(U_SPLIT - 95, 70, 48, 30, "FORT", "Cuvette de l'Unité 03 (fictif)", "POINT_BAS"),
           (U_SPLIT + 120, 120, 60, 34, "MOYEN", "Dépression centre Unité 04 (fictif)", "RESEAU_SATURE"),
           (umin + 90, 40, 38, 22, "TRES_FORT", "Point bas axe principal ouest (fictif)", "MULTIPLE"),
           (umax - 110, 40, 44, 26, "FAIBLE", "Bas-côté axe principal est (fictif)", "OBSTRUCTION")]
for cu, cv, ru, rv, alea, nom, cause in centres:
    ell = affinity.scale(Point(cu, cv).buffer(1, 48), ru, rv).intersection(zl)
    if ell.is_empty:
        continue
    exposes = [b for b in batiments if b["_geom"].intersects(ell)]
    rang = {"FAIBLE": 1, "MOYEN": 2, "FORT": 3, "TRES_FORT": 4}
    for b in exposes:
        if not b["expose_inondation"] or rang[alea] > rang[b["expose_inondation"]]:
            b["expose_inondation"] = alea
    for vo in voies:
        if vo["_geom"].intersects(ell):
            vo["inondable"] = True
    zones.append({
        "nom": nom, "niveau_alea": alea,
        "hauteur_max_cm": {"FAIBLE": 15, "MOYEN": 35, "FORT": 60, "TRES_FORT": 90}[alea],
        "duree_stagnation_j": {"FAIBLE": 1, "MOYEN": 4, "FORT": 10, "TRES_FORT": 21}[alea],
        "frequence": "CHAQUE_HIVERNAGE" if rang[alea] >= 3 else "FORTES_PLUIES",
        "cause": cause, "annee_reference": 2024,
        "nb_batiments_exposes": len(exposes),
        "population_exposee_estimee": sum(8 * max(1, b["nb_menages_estime"] or 1) for b in exposes),
        "mesures_existantes": choix({"Pompage par les habitants": 2, "Aucune": 2, "Remblai partiel de la chaussée": 1}),
        "mesures_proposees": "Curage des caniveaux avant l'hivernage, avaloirs supplémentaires, étude de bassin de rétention",
        "source": SOURCE, "fiabilite": "A_VERIFIER", "_geom": ell,
    })

# ------------------------------------------------------------------ POTEAUX ET LAMPADAIRES
poteaux = []
def jalonner(line, pas, decalage):
    off = decale(line, decalage) if decalage else line
    if off.is_empty:
        return []
    lignes = getattr(off, "geoms", [off])
    pts = []
    for l in lignes:
        d = pas / 2
        while d < l.length:
            pts.append(l.interpolate(d))
            d += pas
    return pts

n_pot = 0
for vo in voies:
    for l in getattr(vo["_geom"], "geoms", [vo["_geom"]]):
        pas = 32 if vo["classe"] in ("AXE_PRINCIPAL", "VOIE_SECONDAIRE") else 38
        dec = vo["largeur_chaussee_m"] / 2 + 1.2
        for pt in jalonner(l, pas, dec):
            if not zl.buffer(2).contains(pt):
                continue
            n_pot += 1
            lamp = vo["eclairee"] and random.random() < (.85 if vo["classe"] in ("AXE_PRINCIPAL", "VOIE_SECONDAIRE") else .55)
            solaire = lamp and random.random() < .18
            fonct = choix({"ALLUME": 68, "ETEINT": 20, "CLIGNOTANT": 6, "ALLUME_JOUR": 6}) if lamp else None
            poteaux.append({
                "num_poteau": f"P-{n_pot:04d}",
                "type_support": "CANDELABRE" if vo["classe"] == "AXE_PRINCIPAL" else choix({"BETON": 80, "BOIS": 12, "METAL": 8}),
                "hauteur_m": 10.0 if vo["classe"] == "AXE_PRINCIPAL" else choix({8.0: 3, 9.0: 2, 7.0: 1}),
                "usage": "ECLAIRAGE" if vo["classe"] == "AXE_PRINCIPAL" else ("MIXTE" if lamp else "DISTRIBUTION"),
                "gestionnaire": "SENELEC" if not lamp else choix({"Commune": 2, "SENELEC": 1, "AGEROUTE": 1 if vo["classe"] == "AXE_PRINCIPAL" else 0}),
                "lampadaire": lamp, "nb_foyers": (2 if vo["classe"] == "AXE_PRINCIPAL" else 1) if lamp else 0,
                "type_lampe": (choix({"LED": 6, "SODIUM": 3, "INCONNU": 1}) if not solaire else "LED") if lamp else None,
                "puissance_w": (choix({60: 3, 100: 3, 150: 2, 250: 1}) if not solaire else 40) if lamp else None,
                "alimentation": ("SOLAIRE_AUTONOME" if solaire else "RESEAU") if lamp else None,
                "etat_fonctionnement": fonct,
                "etat_support": choix({"BON": 55, "MOYEN": 33, "MAUVAIS": 12}),
                "incline": random.random() < .06, "cables_pendants": random.random() < .05,
                "branchements_sauvages": random.random() < .09,
                "date_pose": d_aleatoire("1990-01-01", "2024-12-31"),
                "date_derniere_verif": d_aleatoire("2024-01-01", "2026-11-30") if random.random() < .5 else None,
                "code_voie": vo["code_voie"], "source": SOURCE, "date_releve": d_aleatoire(), "fiabilite": "A_VERIFIER",
                "_geom": pt,
            })

# ------------------------------------------------------------------ RÉSEAUX
troncons, ouvrages = [], []
n_tr = 0
def troncon(line, typ, **a):
    global n_tr
    for l in getattr(line, "geoms", [line]):
        if l.length < 10:
            continue
        n_tr += 1
        troncons.append({"code_troncon": f"{typ}-{n_tr:03d}", "type_reseau": typ, **a,
                         "annee_pose": a.get("annee_pose") or random.randint(1978, 2020),
                         "source": SOURCE, "date_releve": d_aleatoire(), "fiabilite": "A_VERIFIER", "_geom": l})

for vo in voies:
    g = vo["_geom"]
    dec = vo["largeur_chaussee_m"] / 2 + 1.2
    if vo["classe"] == "AXE_PRINCIPAL":
        troncon(decale(g, -(dec + 2)), "ELEC_MT", gestionnaire="SENELEC", mode_pose="SOUTERRAIN",
                materiau="Câble alu 3x150 mm²", section_mm2=150, tension_v=30000, etat="BON", code_voie=vo["code_voie"])
        troncon(decale(g, dec), "ECLAIRAGE", gestionnaire="AGEROUTE (à confirmer)", mode_pose="SOUTERRAIN",
                materiau="Câble cuivre 4x16 mm²", section_mm2=16, tension_v=400, etat="MOYEN", code_voie=vo["code_voie"])
    else:
        troncon(decale(g, dec), "ELEC_BT", gestionnaire="SENELEC", mode_pose="AERIEN",
                materiau="Câble alu torsadé", section_mm2=choix({35: 2, 54.6: 2, 70: 1}), tension_v=400,
                etat=choix({"BON": 4, "MOYEN": 4, "MAUVAIS": 2}), code_voie=vo["code_voie"])
    if vo["classe"] in ("AXE_PRINCIPAL", "VOIE_SECONDAIRE", "RUE_DESSERTE"):
        troncon(g, "ASS_EU", gestionnaire="ONAS", mode_pose="CONDUITE_ENTERREE",
                materiau=choix({"Béton": 2, "PVC": 1}), diametre_mm=400 if vo["classe"] == "AXE_PRINCIPAL" else choix({200: 2, 250: 2, 300: 1}),
                pente_pct=round(random.uniform(.3, 1.2), 2), etat=choix({"BON": 3, "MOYEN": 4, "MAUVAIS": 3}),
                obstrue=random.random() < .18, date_dernier_curage=d_aleatoire("2023-01-01", "2026-09-30"), code_voie=vo["code_voie"])
    if vo["caniveau"] in ("OUVERT", "COUVERT"):
        troncon(decale(g, -(vo["largeur_chaussee_m"] / 2 + .3)), "ASS_EP", gestionnaire="ONAS / Commune",
                mode_pose="CANIVEAU_COUVERT" if vo["caniveau"] == "COUVERT" else "CANIVEAU_OUVERT",
                materiau="Béton", diametre_mm=None, pente_pct=round(random.uniform(.2, .8), 2),
                etat=choix({"BON": 2, "MOYEN": 4, "MAUVAIS": 4}), obstrue=random.random() < .35 or vo["inondable"],
                date_dernier_curage=d_aleatoire("2022-06-01", "2026-07-15"), code_voie=vo["code_voie"])

n_ouv = 0
for t in troncons:
    if t["type_reseau"] in ("ASS_EU", "ASS_EP"):
        pas = 40 if t["type_reseau"] == "ASS_EU" else 55
        for pt in jalonner(t["_geom"], pas, 0):
            n_ouv += 1
            eu = t["type_reseau"] == "ASS_EU"
            ouvrages.append({"code_ouvrage": f"{'RG' if eu else 'AV'}-{n_ouv:04d}", "type_reseau": t["type_reseau"],
                             "nature": "REGARD" if eu else "AVALOIR", "gestionnaire": t["gestionnaire"],
                             "puissance_kva": None, "profondeur_m": round(random.uniform(1.2, 2.8), 2) if eu else round(random.uniform(.4, .9), 2),
                             "couvercle": choix({"PRESENT": 80, "CASSE": 12, "ABSENT": 8}),
                             "etat": choix({"BON": 4, "MOYEN": 4, "MAUVAIS": 2}), "obstrue": random.random() < (.15 if eu else .3),
                             "date_controle": d_aleatoire("2024-01-01", "2026-11-30"), "source": SOURCE, "fiabilite": "A_VERIFIER", "_geom": pt})
# transformateurs et armoire d'éclairage
inters = []
for a in voies:
    for b in voies:
        if a is not b and a["_geom"].intersects(b["_geom"]):
            x = a["_geom"].intersection(b["_geom"])
            if x.geom_type == "Point":
                inters.append(x)
inters = list({(round(p.x), round(p.y)): p for p in inters}.values())
random.shuffle(inters)
for i, p in enumerate(inters[:3]):
    ouvrages.append({"code_ouvrage": f"TR-{i + 1:02d}", "type_reseau": "ELEC_MT", "nature": "TRANSFORMATEUR", "gestionnaire": "SENELEC",
                     "puissance_kva": choix({160: 1, 250: 2, 400: 1}), "profondeur_m": None, "couvercle": None,
                     "etat": choix({"BON": 3, "MOYEN": 1}), "obstrue": None, "date_controle": d_aleatoire("2024-01-01", "2026-11-30"),
                     "source": SOURCE, "fiabilite": "A_VERIFIER", "_geom": affinity.translate(p, 6, 6)})
for i, p in enumerate(inters[3:5]):
    ouvrages.append({"code_ouvrage": f"BF-{i + 1:02d}", "type_reseau": "EAU_POTABLE", "nature": "BORNE_FONTAINE", "gestionnaire": "SEN'EAU",
                     "puissance_kva": None, "profondeur_m": None, "couvercle": None, "etat": choix({"BON": 1, "MAUVAIS": 1}), "obstrue": None,
                     "date_controle": d_aleatoire(), "source": SOURCE, "fiabilite": "A_VERIFIER", "_geom": affinity.translate(p, -5, 5)})

# ------------------------------------------------------------------ BUS (simple)
axe = next(v for v in voies if v["classe"] == "AXE_PRINCIPAL")["_geom"]
v_sec = max((v for v in voies if v["classe"] == "VOIE_SECONDAIRE" and v["_geom"].length > 150), key=lambda v: v["_geom"].length)["_geom"]
lignes_bus = [
    {"id_ligne": "DDD_FICTIF_1", "operateur": "Dakar Dem Dikk", "numero": "D1", "nom_ligne": "Ligne D1 (fictive)",
     "terminus_a": "Terminus Parcelles", "terminus_b": "Centre-ville", "couleur": "#1565c0", "frequence_min": 15,
     "_geom": decale(axe, 2.5)},
    {"id_ligne": "AFTU_FICTIF_2", "operateur": "AFTU (Tata)", "numero": "T2", "nom_ligne": "Ligne T2 (fictive)",
     "terminus_a": "Unité 03", "terminus_b": "Marché", "couleur": "#ef6c00", "frequence_min": 10,
     "_geom": unary_union([decale(axe, -(2.5)), v_sec])},
]
arrets = []
for i, d in enumerate((.15, .5, .85)):
    arrets.append({"nom_arret": f"Arrêt Axe {i + 1} (fictif)", "abri": i != 2, "banc": i != 2, "eclaire": True,
                   "lignes": ["DDD_FICTIF_1", "AFTU_FICTIF_2"], "_geom": affinity.translate(axe.interpolate(d, normalized=True), 0, 7)})
for i, d in enumerate((.3, .75)):
    arrets.append({"nom_arret": f"Arrêt Voie secondaire {i + 1} (fictif)", "abri": False, "banc": i == 0, "eclaire": i == 0,
                   "lignes": ["AFTU_FICTIF_2"], "_geom": affinity.translate(v_sec.interpolate(d, normalized=True), 0, 5)})

# ------------------------------------------------------------------ STATIONNEMENT
marche_loc = reels_loc[4][1]
ecole_loc = reels_loc[0][1]
stat = [
    {"type_stat": "PARKING", "nom": "Parking du marché U3 (fictif)", "exploitant": "Commune", "capacite": 40, "vehicules": "MIXTE",
     "revetement": "LATERITE", "payant": True, "tarif_fcfa": 200, "tarif_unite": "JOUR", "horaires": "7h-20h", "gardiennage": True,
     "eclaire": False, "activite": None, "nuisances": "Débordement sur la voie aux heures de marché", "etat": "MOYEN",
     "_geom": box(marche_loc.x + 8, -2, marche_loc.x + 48, 6.5).intersection(zl)},
    {"type_stat": "STATION_TAXI", "nom": "Station taxis et clandos (fictif)", "exploitant": "Regroupement des chauffeurs", "capacite": 15,
     "vehicules": "TAXIS", "revetement": "SABLE", "payant": False, "tarif_fcfa": None, "tarif_unite": None, "horaires": "6h-23h",
     "gardiennage": False, "eclaire": True, "activite": None, "nuisances": "Stationnement en double file", "etat": "MAUVAIS",
     "_geom": affinity.translate(axe.interpolate(.62, normalized=True), 0, 6)},
    {"type_stat": "PARKING", "nom": "Parking de l'école (fictif)", "exploitant": "Établissement scolaire", "capacite": 12,
     "vehicules": "VOITURES", "revetement": "SABLE", "payant": False, "tarif_fcfa": None, "tarif_unite": None, "horaires": "Heures de classe",
     "gardiennage": False, "eclaire": False, "activite": None, "nuisances": None, "etat": "MOYEN",
     "_geom": affinity.translate(ecole_loc, 14, -6)},
]
for i, d in enumerate((.08, .33, .58, .9)):
    act = ["Mécanique générale", "Tôlerie-peinture", "Vulcanisation", "Électricité auto"][i]
    stat.append({"type_stat": "GARAGE_MECANIQUE", "nom": f"Garage {act.split()[0]} (fictif)", "exploitant": None, "capacite": random.randint(3, 8),
                 "vehicules": "MIXTE", "revetement": "SABLE", "payant": None, "tarif_fcfa": None, "tarif_unite": None, "horaires": "8h-19h",
                 "gardiennage": False, "eclaire": False, "activite": act,
                 "nuisances": choix({"Huiles usagées au sol": 2, "Véhicules en réparation sur la chaussée": 2, "Bruit": 1}), "etat": "MOYEN",
                 "_geom": affinity.translate(axe.interpolate(d, normalized=True), 0, 8.5)})
stat.append({"type_stat": "GARAGE_PRIVE", "nom": "Garage collectif d'immeuble (fictif)", "exploitant": "Copropriété", "capacite": 6,
             "vehicules": "VOITURES", "revetement": "BETON", "payant": True, "tarif_fcfa": 15000, "tarif_unite": "MOIS", "horaires": "24h/24",
             "gardiennage": True, "eclaire": True, "activite": None, "nuisances": None, "etat": "BON",
             "_geom": random.choice(batiments)["_geom"].centroid})
for s in stat:
    s.update({"source": SOURCE, "fiabilite": "A_VERIFIER", "telephone": None})

# ------------------------------------------------------------------ CAMÉRAS QSAFE
cams = []
pts_cam = sorted(inters, key=lambda p: (p.x, p.y))
choisis = [pts_cam[int(i * (len(pts_cam) - 1) / 7)] for i in range(8)]
for i, p in enumerate(choisis):
    statut = choix({"EN_LIGNE": 5, "HORS_LIGNE": 1, "MAINTENANCE": 1, "EN_PROJET": 2})
    cams.append({"code_camera": f"QS-CAM-{i + 1:02d}", "nom": f"Carrefour {i + 1} (fictif)",
                 "type_camera": choix({"DOME": 3, "FIXE": 3, "PTZ": 2}), "orientation_deg": random.randrange(0, 360, 15),
                 "angle_champ_deg": choix({90: 2, 110: 2, 360: 1}), "portee_m": choix({30: 1, 50: 2, 80: 1}),
                 "vision_nocturne": True, "alimentation": choix({"RESEAU": 2, "SOLAIRE": 1, "HYBRIDE": 1}), "statut": statut,
                 "date_pose": None if statut == "EN_PROJET" else d_aleatoire("2026-01-01", "2026-10-30"),
                 "zone_couverte": "Intersection et abords", "_geom": affinity.translate(p, 3, 3)})

# ------------------------------------------------------------------ ÉQUIPEMENTS FICTIFS
equip = [
    {"nom": "Terrain de football de quartier (fictif)", "type_equip": "TERRAIN_SPORT", "_geom": terrain.centroid,
     "description": "Terrain en sable, utilisé pour les navétanes et les olympiades", "capacite": None},
    {"nom": "Aire de jeux pour enfants (fictif)", "type_equip": "AIRE_JEUX", "_geom": affinity.translate(terrain.centroid, BLOC_U / 2 - 8, 0),
     "description": "Toboggan et balançoires, à rénover", "capacite": None},
    {"nom": "Jardin partagé Toll mi (fictif)", "type_equip": "JARDIN", "_geom": parc_jardin["geom"].centroid,
     "description": "Parcelle pilote du programme Toll mi", "capacite": None},
]
for nom_spec in ("Mosquée de l'Unité 03", "Mosquée de l'Unité 04", "Daara Serigne Fallou (fictif)", "Poste de santé de quartier (fictif)", "Case des tout-petits (fictif)"):
    b = next(b for b in batiments if b["nom"] == nom_spec)
    t = {"RELIGIEUX": "MOSQUEE", "DAARA": "DAARA", "SANTE": "POSTE_SANTE", "ENSEIGNEMENT": "PRESCOLAIRE"}[b["type_bat"]]
    equip.append({"nom": nom_spec + ("" if "fictif" in nom_spec else " (fictif)"), "type_equip": t, "_geom": b["_geom"].centroid, "description": None, "capacite": None})
for i, p in enumerate(random.sample(inters, 6)):
    equip.append({"nom": f"Banc public {i + 1} (fictif)", "type_equip": "BANC", "_geom": affinity.translate(p, -4, 4), "description": None, "capacite": None})
for i, p in enumerate(random.sample(inters, 4)):
    equip.append({"nom": f"Point de collecte des déchets {i + 1} (fictif)", "type_equip": "BAC_ORDURES", "_geom": affinity.translate(p, 4, -4),
                  "description": "Bac de 660 L, collecte UCG", "capacite": 660})
for e in equip:
    e.update({"etat": choix({"BON": 2, "MOYEN": 2, "MAUVAIS": 1}), "source": SOURCE})


# ------------------------------------------------------------------ AJOUTS (dossier PRODEV4 2019-2021)
# Flux aléatoire séparé : les couches ci-dessus restent identiques d'une version à l'autre.
rng = random.Random(2021)
ch = lambda poids: rng.choices(list(poids), weights=list(poids.values()))[0]

# Plaques d'adresse (campagne d'adressage des 25-26 décembre 2021)
for b in batiments:
    b["plaque_adresse"] = ch({"POSEE": 72, "ABSENTE": 18, "DEGRADEE": 10}) if b["type_bat"] == "HABITATION" else "INCONNU"

# Parcellaire fictif (cadastre à obtenir auprès des Domaines)
bat_par_code = {b["code_bat"] for b in batiments}
parcellaire = []
for p in parcelles:
    code = f"{p['ilot']}-P{p['ip'] + 1}{'AB'[p['row']]}"
    usage = "BATI" if code in bat_par_code else ("ESPACE_PUBLIC" if p["ilot"] == ilot_sport["code"] or p is parc_jardin else "NON_BATI")
    parcellaire.append({"code_parcelle": code, "id_quart": p["q"], "id_ilot": p["ilot"], "num_lot": None,
                        "titre_foncier": None, "statut_foncier": ch({"TITRE_FONCIER": 3, "BAIL": 5, "INCONNU": 2}),
                        "superficie_acte_m2": LARG_PARC * PROF_PARC, "usage": usage, "source": SOURCE, "fiabilite": "A_VERIFIER",
                        "_geom": p["geom"]})

# Arbres plantés : 100 en 2019 (Journée de l'environnement, Camp Climat et 1twito 1arbre ; plus de 80 % arrivés à maturité)
# puis 135 plants (2e phase, Journée nationale de l'Arbre, avec l'ONG Nebeday). Positions FICTIVES le long des rues.
ESPECES = {"Neem": 5, "Filao": 2, "Cocotier": 2, "Flamboyant": 2, "Moringa": 2, "Acacia": 1, "Manguier": 1}
rues = [v["_geom"] for v in voies if v["classe"] in ("RUE_DESSERTE", "VOIE_SECONDAIRE")]
slots = []
for g in rues:
    for cote in (-3.2, 3.2):
        off = decale(g, cote)
        if off.is_empty or off.geom_type != "LineString":
            continue
        n = int(off.length // 14)
        slots += [off.interpolate(i * 14 + 7) for i in range(n)]
rng.shuffle(slots)
slots = [p for p in slots if zl.buffer(-2).contains(p)]
arbres = []
def planter(n, annee, campagne, date_p, partenaire, survie):
    for i in range(n):
        etat = "VIVANT" if rng.random() < survie else ch({"MORT": 3, "FRAGILE": 1})
        arbres.append({"code_arbre": f"ARB-{annee}-{i + 1:03d}", "espece": ch(ESPECES), "campagne": campagne, "date_plantation": date_p,
                       "partenaire": partenaire, "parrain": None, "protection": ch({"PNEU": 5, "GRILLAGE": 2, "AUCUNE": 2}),
                       "etat": etat, "hauteur_m": None if etat == "MORT" else round(rng.uniform(2.5, 6) if annee == "2019" else rng.uniform(1, 3.5), 1),
                       "tronc_peint": rng.random() < .6, "date_derniere_visite": None, "observations": None,
                       "source": SOURCE, "fiabilite": "A_VERIFIER", "_geom": slots.pop()})
planter(100, "2019", "Journée de l'environnement 2019", None, "Camp Climat sn, 1twito 1arbre", .83)
planter(135, "PH2", "Journée nationale de l'Arbre (2e phase)", None, "ONG Nebeday", .7)

# ------------------------------------------------------------------ export GeoJSON
def exporter(nom, objets):
    feats = []
    for o in objets:
        props = {k: v for k, v in o.items() if not k.startswith("_")}
        props["donnees_fictives"] = True
        feats.append({"type": "Feature", "properties": props, "geometry": r7(mapping(ll(o["_geom"])))})
    fc = {"type": "FeatureCollection", "name": nom, "donnees_fictives": True, "features": feats}
    (OUT / f"{nom}.geojson").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")))
    return len(feats)

stats = {
    "batiments": exporter("batiments", batiments),
    "voirie": exporter("voirie", voies),
    "eclairage": exporter("eclairage", poteaux),
    "reseaux": exporter("reseaux", troncons),
    "ouvrages": exporter("ouvrages", ouvrages),
    "transport_lignes": exporter("transport_lignes", lignes_bus),
    "transport_arrets": exporter("transport_arrets", arrets),
    "stationnement": exporter("stationnement", stat),
    "zones_inondables": exporter("zones_inondables", zones),
    "cameras": exporter("cameras", cams),
    "equipements_fictifs": exporter("equipements_fictifs", equip),
    "arbres": exporter("arbres", arbres),
    "parcelles": exporter("parcelles", parcellaire),
}
(OUT / "quartiers.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": couches["quartiers"]}, ensure_ascii=False))
(OUT / "ilots.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": couches["ilots"]}, ensure_ascii=False))

# ------------------------------------------------------------------ export SQL
def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return "ARRAY[" + ",".join(q(x) for x in v) + "]::text[]"
    return "'" + str(v).replace("'", "''") + "'"

def geo(g, multi=False):
    wkt = ll(g).wkt
    expr = f"ST_GeomFromText('{wkt}',4326)"
    return f"ST_Multi({expr})" if multi else expr

L = ["-- =====================================================================",
     "-- PRODEV4 - 07 - Référentiel urbain FICTIF (GÉNÉRÉ par scripts/generer_referentiel_fictif.py)",
     "-- Toutes les lignes ont donnees_fictives = true : à remplacer après la campagne de collecte.",
     "-- Purge : DELETE FROM geo.<table> WHERE donnees_fictives;",
     "-- =====================================================================", "BEGIN;", ""]

for f in couches["quartiers"]:
    gj = q(json.dumps(f["geometry"]))
    L.append(f"UPDATE geo.quartier SET geom = ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON({gj}),4326)), "
             f"donnees_fictives = true WHERE id_quart = {q(f['properties']['id_quart'])};")
for il in ilots:
    L.append(f"INSERT INTO geo.ilot (id_ilot, id_quart, donnees_fictives, geom) VALUES ({q(il['code'])}, {q(il['q'])}, true, {geo(il['geom'], True)});")

def inserer(table, objets, cols, multi=False, extra=None):
    for o in objets:
        vals = [q(o.get(c)) for c in cols]
        ex_cols, ex_vals = (extra(o) if extra else ([], []))
        L.append(f"INSERT INTO {table} ({', '.join(cols + ex_cols)}, donnees_fictives, geom) VALUES "
                 f"({', '.join(vals + ex_vals)}, true, {geo(o['_geom'], multi)});")
    L.append("")

cols_bat = ["code_bat", "id_quart", "id_ilot", "num_villa", "plaque_adresse", "type_bat", "usage_secondaire", "nom", "statut_occupation", "nb_logements",
            "nb_menages_estime", "presence_commerce", "nb_niveaux", "hauteur_m", "type_toiture", "materiau_murs", "annee_construction",
            "etat", "fissures_visibles", "raccord_electricite", "raccord_eau", "assainissement", "acces_pmr", "source", "mode_releve",
            "date_releve", "fiabilite"]
inserer("geo.batiment", batiments, cols_bat, True)
cols_voie = ["code_voie", "nom_voie", "classe", "statut_juridique", "gestionnaire", "id_quart", "largeur_chaussee_m", "largeur_emprise_m",
             "nb_voies", "sens_circulation", "revetement", "etat", "trottoirs", "trottoirs_encombres", "caniveau", "eclairee",
             "ralentisseurs", "vitesse_limite_kmh", "stationnement", "ensablement", "inondable", "date_derniere_refection", "source",
             "mode_releve", "date_releve", "fiabilite"]
inserer("geo.voirie", voies, cols_voie, True)
voie_ref = lambda o: (["id_voie"], [f"(SELECT id_voie FROM geo.voirie WHERE code_voie = {q(o['code_voie'])} LIMIT 1)"])
cols_pot = ["num_poteau", "type_support", "hauteur_m", "usage", "gestionnaire", "lampadaire", "nb_foyers", "type_lampe", "puissance_w",
            "alimentation", "etat_fonctionnement", "etat_support", "incline", "cables_pendants", "branchements_sauvages", "date_pose",
            "date_derniere_verif", "source", "date_releve", "fiabilite"]
inserer("geo.poteau_electrique", poteaux, cols_pot, False, voie_ref)
cols_tr = ["code_troncon", "type_reseau", "gestionnaire", "mode_pose", "materiau", "section_mm2", "tension_v", "diametre_mm", "pente_pct",
           "annee_pose", "etat", "obstrue", "date_dernier_curage", "source", "date_releve", "fiabilite"]
inserer("geo.reseau_troncon", troncons, cols_tr, True, voie_ref)
cols_ouv = ["code_ouvrage", "type_reseau", "nature", "gestionnaire", "puissance_kva", "profondeur_m", "couvercle", "etat", "obstrue",
            "date_controle", "source", "fiabilite"]
inserer("geo.reseau_ouvrage", ouvrages, cols_ouv)
inserer("geo.transport_ligne", lignes_bus, ["id_ligne", "operateur", "numero", "nom_ligne", "terminus_a", "terminus_b", "couleur", "frequence_min"], True)
for a in arrets:
    L.append(f"WITH a AS (INSERT INTO geo.transport_arret (nom_arret, abri, banc, eclaire, donnees_fictives, geom) VALUES "
             f"({q(a['nom_arret'])}, {q(a['abri'])}, {q(a['banc'])}, {q(a['eclaire'])}, true, {geo(a['_geom'])}) RETURNING id_arret) "
             f"INSERT INTO geo.transport_ligne_arret (id_ligne, id_arret) SELECT l, a.id_arret FROM a, unnest({q(a['lignes'])}) l;")
L.append("")
inserer("geo.stationnement", stat, ["type_stat", "nom", "exploitant", "capacite", "vehicules", "revetement", "payant", "tarif_fcfa",
                                     "tarif_unite", "horaires", "gardiennage", "eclaire", "activite", "nuisances", "etat", "source", "fiabilite"])
inserer("geo.zone_inondable", zones, ["nom", "niveau_alea", "hauteur_max_cm", "duree_stagnation_j", "frequence", "cause", "annee_reference",
                                       "population_exposee_estimee", "mesures_existantes", "mesures_proposees", "source", "fiabilite"], True)
inserer("geo.camera", cams, ["code_camera", "nom", "type_camera", "orientation_deg", "angle_champ_deg", "portee_m", "vision_nocturne",
                              "alimentation", "statut", "date_pose", "zone_couverte"])
inserer("geo.equipement", equip, ["nom", "type_equip", "description", "capacite", "etat"])
inserer("geo.parcelle", parcellaire, ["code_parcelle", "id_quart", "id_ilot", "num_lot", "titre_foncier", "statut_foncier",
                                       "superficie_acte_m2", "usage", "source", "fiabilite"], True)
inserer("geo.arbre", arbres, ["code_arbre", "espece", "campagne", "date_plantation", "partenaire", "parrain", "protection", "etat",
                               "hauteur_m", "tronc_peint", "date_derniere_visite", "observations", "source", "fiabilite"])
L += ["-- fiches scolaires FICTIVES (effectifs à collecter auprès des directions d'école / IEF)"]
for nom, st, niv, ncl, eff, fil, ens, wc, eau, elec, bib, jeux, cant in (
        ("Groupe Scolaire Sileye Guissé", "PUBLIC", "CI-CM2", 12, 540, 281, 14, 4, True, True, False, False, False),
        ("Ecole PAZ unité 04", "PUBLIC", "CI-CM2", 10, 430, 219, 11, 3, True, True, True, False, True),
        ("Daara Serigne Fallou (fictif)", "COMMUNAUTAIRE", "Daara", 3, 85, 20, 3, 1, False, True, False, False, False),
        ("Case des tout-petits (fictif)", "PUBLIC", "Préscolaire", 3, 90, 47, 4, 2, True, True, False, True, True)):
    L.append(f"INSERT INTO geo.etablissement_scolaire (id_equip, statut, niveaux, nb_classes, effectif_total, effectif_filles, nb_enseignants, "
             f"toilettes_fonctionnelles, point_eau, electricite, bibliotheque, aire_de_jeux, cantine, annee_scolaire) "
             f"SELECT id_equip, {q(st)}, {q(niv)}, {ncl}, {eff}, {fil}, {ens}, {wc}, {q(eau)}, {q(elec)}, {q(bib)}, {q(jeux)}, {q(cant)}, '2026-2027' "
             f"FROM geo.equipement WHERE nom = {q(nom)} ON CONFLICT DO NOTHING;")
L.append("")
L += ["-- rattachement au quartier des entités chargées avant le découpage U3/U4",
      "UPDATE geo.equipement e SET id_quart = q.id_quart FROM geo.quartier q WHERE e.id_quart IS NULL AND ST_Intersects(q.geom, e.geom);",
      "UPDATE citoyen.signalement s SET id_quart = q.id_quart FROM geo.quartier q WHERE s.id_quart IS NULL AND ST_Intersects(q.geom, s.geom);",
      "SELECT geo.calculer_exposition_inondation();", "", "COMMIT;", ""]
SQL.write_text("\n".join(L), encoding="utf-8")

print(f"Repère : angle {theta:.2f}°, séparation U3/U4 à u = {U_SPLIT:.0f} m")
for k, v in stats.items():
    print(f"  {k:22s} {v:5d}")
print(f"  îlots                  {len(ilots):5d}")
print(f"-> data/referentiel/*.geojson et {SQL.relative_to(ROOT)}")
