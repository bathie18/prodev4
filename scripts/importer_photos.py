#!/usr/bin/env python3
"""
PRODEV4 - Import des photos dans la photothèque.

1. Rangez vos photos dans un dossier par album :
     photos_a_importer/
       set-settal-novembre-2026/
         album.json        (facultatif : {"titre": "...", "description": "...", "date": "2026-11-21", "programme": "SET_SETTAL"})
         IMG_0001.jpg
         IMG_0002.jpg
       tournee-ecoq-2026/
         ...
2. Lancez :  python3 scripts/importer_photos.py photos_a_importer
3. Le script :
   - redimensionne chaque photo (1600 px max) et crée une vignette (480 px) ;
   - SUPPRIME les métadonnées EXIF (dont la position GPS du téléphone) ;
   - corrige l'orientation ;
   - met à jour data/phototheque.json (les légendes existantes sont conservées).
4. Complétez les légendes dans data/phototheque.json, puis publiez.

Options :
  --exemples   génère des visuels d'exemple (à remplacer par les vraies photos)

Dépendance : pip install pillow
Droit à l'image : ne publiez que des photos dont les personnes reconnaissables ont donné leur accord.
"""
import json
import sys
from datetime import date
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "assets" / "photos"
INDEX = ROOT / "data" / "phototheque.json"
EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic"}


def charger_index():
    if INDEX.exists():
        return json.loads(INDEX.read_text(encoding="utf-8"))
    return {"albums": []}


def sauver_index(idx):
    idx["albums"].sort(key=lambda a: a.get("date") or "", reverse=True)
    INDEX.write_text(json.dumps(idx, ensure_ascii=False, indent=2), encoding="utf-8")


def traiter(src: Path, album: str, n: int):
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    out = DEST / album
    out.mkdir(parents=True, exist_ok=True)
    nom = f"{album}-{n:03d}.jpg"
    grande = im.copy()
    grande.thumbnail((1600, 1600))
    grande.save(out / nom, "JPEG", quality=84, optimize=True, progressive=True)   # sans EXIF
    vign = ImageOps.fit(im, (480, 360))
    vign.save(out / ("v-" + nom), "JPEG", quality=78, optimize=True)
    return {"fichier": f"assets/photos/{album}/{nom}", "vignette": f"assets/photos/{album}/v-{nom}",
            "largeur": grande.width, "hauteur": grande.height, "legende": "", "credit": "PRODEV4"}


def importer(dossier: Path):
    idx = charger_index()
    for rep in sorted(p for p in dossier.iterdir() if p.is_dir()):
        slug = rep.name.lower().replace(" ", "-")
        meta = json.loads((rep / "album.json").read_text(encoding="utf-8")) if (rep / "album.json").exists() else {}
        album = next((a for a in idx["albums"] if a["slug"] == slug), None)
        if album is None:
            album = {"slug": slug, "titre": meta.get("titre", rep.name.replace("-", " ").capitalize()),
                     "description": meta.get("description", ""), "date": meta.get("date", date.today().isoformat()),
                     "programme": meta.get("programme"), "photos": []}
            idx["albums"].append(album)
        album["photos"] = [p for p in album["photos"] if not p.get("exemple")]
        album.pop("exemple", None)
        deja = {p["fichier"] for p in album["photos"]}
        fichiers = sorted(f for f in rep.iterdir() if f.suffix.lower() in EXT)
        n0 = len(album["photos"])
        for i, f in enumerate(fichiers, 1):
            p = traiter(f, slug, n0 + i)
            if p["fichier"] not in deja:
                album["photos"].append(p)
        album["couverture"] = album["photos"][0]["vignette"] if album["photos"] else None
        print(f"{slug}: {len(fichiers)} photo(s) importée(s)")
    sauver_index(idx)
    print("data/phototheque.json mis à jour. Pensez à compléter les légendes.")


def exemples():
    albums = [
        ("set-settal-novembre-2026", "Sét Séttal de novembre", "2026-11-21", "SET_SETTAL", (47, 125, 79)),
        ("tournee-ecoq-2026", "Tournée EcoQ à l'Unité 03", "2026-10-17", "TOURNEE_ECOQ", (15, 138, 138)),
        ("reunion-habitants-2026", "Réunion des habitants", "2026-09-12", None, (30, 77, 43)),
        ("toll-mi-premiers-bacs", "Toll mi : premiers bacs potagers", "2026-08-30", "TOLL_MI", (111, 191, 68)),
    ]
    idx = {"_note": "Visuels d'EXEMPLE : remplacez-les avec scripts/importer_photos.py", "albums": []}
    try:
        police = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 54)
        petite = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30)
    except OSError:
        police = petite = ImageFont.load_default()
    for slug, titre, d, prog, (r, g, b) in albums:
        out = DEST / slug
        out.mkdir(parents=True, exist_ok=True)
        photos = []
        for n in range(1, 5):
            im = Image.new("RGB", (1200, 900), (r, g, b))
            dr = ImageDraw.Draw(im)
            for k in range(0, 1200, 60):   # motif de trame (rappel des îlots)
                dr.line([(k, 0), (k - 400, 900)], fill=(min(255, r + 18), min(255, g + 18), min(255, b + 18)), width=18)
            dr.rectangle([60, 640, 1140, 840], fill=(255, 255, 255))
            dr.text((90, 665), titre, font=police, fill=(24, 33, 26))
            dr.text((90, 750), f"Photo d'exemple {n}/4 : à remplacer", font=petite, fill=(90, 96, 90))
            nom = f"{slug}-{n:03d}.jpg"
            im.save(out / nom, "JPEG", quality=70)
            ImageOps.fit(im, (480, 360)).save(out / ("v-" + nom), "JPEG", quality=70)
            photos.append({"fichier": f"assets/photos/{slug}/{nom}", "vignette": f"assets/photos/{slug}/v-{nom}",
                           "largeur": 1200, "hauteur": 900, "legende": f"{titre} : visuel d'exemple {n}",
                           "credit": "PRODEV4", "exemple": True})
        idx["albums"].append({"slug": slug, "titre": titre, "description": "Album d'exemple en attendant les photos de l'activité.",
                              "date": d, "programme": prog, "couverture": photos[0]["vignette"], "exemple": True, "photos": photos})
    sauver_index(idx)
    print("Visuels d'exemple générés.")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--exemples":
        exemples()
    elif len(sys.argv) > 1:
        importer(Path(sys.argv[1]))
    else:
        print(__doc__)
