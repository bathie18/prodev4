#!/usr/bin/env python3
"""
PRODEV4 - Recalage et harmonisation des couches sources en WGS 84 (EPSG:4326).

Diagnostic des couches livrées :
  * limites_quartiers : coordonnées réelles en WGS 84 / UTM zone 28N (EPSG:32628).
    -> simple reprojection vers EPSG:4326.
  * pt_rmq : le .prj annonce UTM 28N mais les coordonnées (x ~ 300..1050,
    y ~ -600..-340) sont des coordonnées PIXEL (numérisation sur une image non
    géoréférencée). -> géoréférencement par transformation de Helmert
    (similitude 4 paramètres : échelle, rotation, translation) calée sur des
    points d'appui dont la position réelle est connue, puis reprojection.

Points d'appui (positions publiques des établissements, WGS 84) :
  1 Groupe Scolaire Sileye Guissé   -17.4243661, 14.7644969
  2 École PAZ unité 04              -17.4215817, 14.7650526
  4 Pharmacie Chérif                -17.4207829, 14.7662426
  5 Marché U3                       -17.4244773, 14.7657116

Résultat du calage : 0,727 m/pixel, rotation -0,32°, résidus 0,4 à 6,3 m
(du même ordre que la précision des positions de référence).
Le point 3 (Chez Cris Serras) est positionné par la transformation.

Usage : python3 scripts/recalage_couches.py   (depuis la racine du dépôt)
Dépendances : pip install pyshp pyproj numpy
"""
import json
from pathlib import Path

import numpy as np
import shapefile
from pyproj import Transformer

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source"
OUT = ROOT / "data"
SHP_OUT = OUT / "shp"
SHP_OUT.mkdir(exist_ok=True)

WGS84_PRJ = ('GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",'
             '6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],'
             'UNIT["Degree",0.0174532925199433]]')

utm_to_ll = Transformer.from_crs(32628, 4326, always_xy=True)
ll_to_utm = Transformer.from_crs(4326, 32628, always_xy=True)

GCP = {  # id -> (lon, lat)
    1: (-17.4243661, 14.7644969),
    2: (-17.4215817, 14.7650526),
    4: (-17.4207829, 14.7662426),
    5: (-17.4244773, 14.7657116),
}

CATEGORIES = {
    1: ("enseignement", "École"),
    2: ("enseignement", "École"),
    3: ("lieu_vie", "Lieu de vie / commerce"),
    4: ("sante", "Pharmacie"),
    5: ("marche", "Marché"),
}


def r6(v):
    return round(v, 7)


def write_prj(path):
    path.with_suffix(".prj").write_text(WGS84_PRJ)
    path.with_suffix(".cpg").write_text("UTF-8")


# ---------------------------------------------------------------- limites
lim = shapefile.Reader(str(SRC / "limites_quartiers"), encoding="utf-8")
lim_features = []
w = shapefile.Writer(str(SHP_OUT / "limites_quartiers_4326"), shapeType=shapefile.POLYGON, encoding="utf-8")
w.field("id_zone", "C", 20)
w.field("nom", "C", 80)
w.field("quartiers", "C", 80)
w.field("commune", "C", 80)
for shp, rec in zip(lim.shapes(), lim.records()):
    ring = [[r6(c) for c in utm_to_ll.transform(x, y)] for x, y in shp.points]
    props = {
        "id_zone": "parc_ass_u3u4",
        "nom": "Périmètre PRODEV4 - Unités 03 et 04",
        "quartiers": "Unité 03 ; Unité 04",
        "commune": "Parcelles Assainies",
        "source": rec["Name"],
    }
    lim_features.append({"type": "Feature", "properties": props,
                         "geometry": {"type": "Polygon", "coordinates": [ring]}})
    w.poly([ring])
    w.record(props["id_zone"], props["nom"], props["quartiers"], props["commune"])
w.close()
write_prj(SHP_OUT / "limites_quartiers_4326")

# ---------------------------------------------------------------- points
pts = shapefile.Reader(str(SRC / "pt_rmq"), encoding="utf-8")
pix = {rec["id"]: (shp.points[0], rec["nom"]) for shp, rec in zip(pts.shapes(), pts.records())}

A, B = [], []
for k, ll in GCP.items():
    (x, y), _ = pix[k]
    X, Y = ll_to_utm.transform(*ll)
    A += [[x, -y, 1, 0], [y, x, 0, 1]]
    B += [X, Y]
a, b, c, d = np.linalg.lstsq(np.array(A), np.array(B), rcond=None)[0]


def helmert(x, y):
    return a * x - b * y + c, b * x + a * y + d


print(f"Helmert : échelle {np.hypot(a, b):.4f} m/px, rotation {np.degrees(np.arctan2(b, a)):.3f}°")

pt_features = []
w = shapefile.Writer(str(SHP_OUT / "pt_rmq_4326"), shapeType=shapefile.POINT, encoding="utf-8")
w.field("id", "N", 10)
w.field("nom", "C", 80)
w.field("categorie", "C", 30)
w.field("type", "C", 40)
w.field("residu_m", "N", 10, 1)
for k, ((x, y), nom) in sorted(pix.items()):
    X, Y = helmert(x, y)
    lon, lat = utm_to_ll.transform(X, Y)
    res = None
    if k in GCP:
        gx, gy = ll_to_utm.transform(*GCP[k])
        res = round(float(np.hypot(X - gx, Y - gy)), 1)
    cat, typ = CATEGORIES.get(k, ("autre", "Autre"))
    print(f"  {k} {nom:32s} {lon:.6f} {lat:.6f}  résidu={res}")
    pt_features.append({"type": "Feature",
                        "properties": {"id": k, "nom": nom, "categorie": cat, "type": typ, "residu_m": res},
                        "geometry": {"type": "Point", "coordinates": [r6(lon), r6(lat)]}})
    w.point(lon, lat)
    w.record(k, nom, cat, typ, res)
w.close()
write_prj(SHP_OUT / "pt_rmq_4326")


def dump(name, feats):
    fc = {"type": "FeatureCollection", "name": name,
          "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
          "features": feats}
    (OUT / f"{name}.geojson").write_text(json.dumps(fc, ensure_ascii=False, indent=1))


dump("limites_quartiers", lim_features)
dump("points_remarquables", pt_features)
print("OK -> data/*.geojson et data/shp/*_4326.shp")
