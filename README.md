# PRODEV4 : plateforme web et cartographique

**S'unir, bâtir, embellir.**
PRODEV4 est l'association citoyenne de l'Unité 04 des Parcelles Assainies (Dakar). Cette plateforme présente le projet et ses programmes, et donne aux habitants une carte du quartier où ils peuvent signaler les problèmes du cadre de vie. Elle s'appuie sur une base de données géographique PostgreSQL/PostGIS.

- Site : https://bathie18.github.io/prodev4/ (une fois GitHub Pages activé)
- Dépôt provisoire : `bathie18/prodev4`, à migrer vers le compte PRODEV4

## Contenu de la plateforme

| Page | Rôle |
|---|---|
| `index.html` | Accueil : ambition, credo, ingénierie de quartier, aperçu des programmes, prochains rendez-vous |
| `projets.html` | Les 13 programmes, filtrables par avancement et thématique, avec le matériel médical recherché |
| `agenda.html` | Événements à venir et passés, filtre par programme, ajout à son agenda (.ics), lien vers la carte |
| `carte.html` | Portail cartographique : périmètre, équipements, signalements, agenda, référentiel urbain, recherche, dépôt de signalement |

## Deux modes de fonctionnement

1. **Démonstration (GitHub Pages)** : `API_URL` vide dans `assets/js/config.js`. Les données viennent de `data/*.geojson` et `data/*.json`, et les signalements restent dans le navigateur du visiteur.
2. **Connecté** : `API_URL` pointe vers l'API (voir Docker ci-dessous). Les couches, l'agenda et les signalements sont lus et écrits dans PostGIS.

## Données géographiques et recalage

Toutes les couches sont stockées et diffusées en **WGS 84 (EPSG:4326)**. Les calculs de surface et de longueur se font en WGS 84 / UTM 28N (EPSG:32628).

| Couche source | Constat | Traitement |
|---|---|---|
| `limites_quartiers` | Coordonnées réelles en UTM 28N | Reprojection vers EPSG:4326 |
| `pt_rmq` | Le `.prj` annonce UTM 28N, mais les coordonnées (x de 300 à 1 050, y de −600 à −340) sont des **pixels** issus d'une numérisation sur image non géoréférencée | Géoréférencement par transformation de Helmert sur 4 points d'appui, puis reprojection |

Résultat du calage de `pt_rmq` : 0,727 m/pixel, rotation de −0,32°, résidus de 0,4 à 6,3 m. Les 5 points tombent dans le périmètre. Le script `scripts/recalage_couches.py` refait tout le traitement et produit :

- `data/limites_quartiers.geojson`, `data/points_remarquables.geojson` (site web)
- `data/shp/limites_quartiers_4326.shp`, `data/shp/pt_rmq_4326.shp` (QGIS)

Les fichiers d'origine sont conservés dans `data/source/`.

> Le périmètre fourni regroupe les Unités 03 et 04 en un seul polygone. Les limites de chaque unité restent à numériser dans `geo.quartier.geom`.

## Base de données PostgreSQL/PostGIS

Les scripts de `database/` s'exécutent dans l'ordre :

| Script | Contenu |
|---|---|
| `01_schemas_nomenclatures.sql` | Extensions, schémas, listes de valeurs (types de maison, commerces, tranches de salaire, classes de voie, réseaux, équipements, signalements…) |
| `02_referentiel_geographique.sql` | Commune, quartiers, zone d'intervention, îlots, bâti, voirie, réseaux, poteaux et lampadaires, lignes et arrêts de bus, stationnement, zones inondables, équipements, statistiques de population |
| `03_domiciles_menages.sql` | Table des domiciles (fiche de recensement complète), locaux commerciaux, vue `v_fiche_domicile` |
| `04_vie_citoyenne.sql` | Signalements (référence automatique, historique des statuts), programmes, besoins en matériel, inscriptions et distributions (boutique solidaire, kit scolaire, ticket santé), agenda, partenaires |
| `05_api_publique_roles.sql` | Vues publiques du schéma `api`, fonction de dépôt de signalement, rôles |
| `06_donnees_initiales.sql` | Données initiales, **générées** par `scripts/generer_donnees_sql.py` depuis `data/` |

Organisation en schémas : `ref` (nomenclatures), `geo` (référentiel), `menage` (données personnelles), `citoyen` (vie associative), `api` (vues publiques).

**Protection des données personnelles** : le schéma `menage` (noms des propriétaires, effectifs, revenus) n'est jamais exposé au web. Le public ne voit que `api.stats_quartier`, agrégée et masquée en dessous de 5 domiciles enquêtés. Le champ `consentement` trace l'accord de chaque ménage. La loi sénégalaise n° 2008-12 sur les données à caractère personnel impose une déclaration auprès de la CDP avant toute collecte.

Installation directe :

```bash
./database/00_installer.sh prodev4
```

Pour ajouter un champ de la fiche ménage, modifiez `03_domiciles_menages.sql`. Pour ajouter un programme ou un événement, modifiez `data/programmes.json` ou `data/agenda.json`, puis lancez `python3 scripts/generer_donnees_sql.py`.

## Pile serveur (Docker)

```bash
cp .env.exemple .env       # puis changer les mots de passe
docker compose up -d
```

| Service | Adresse | Rôle |
|---|---|---|
| PostGIS | `localhost:5432` | Base `prodev4` (connexion QGIS possible) |
| API PRODEV4 | http://localhost:8000/docs | Couches GeoJSON, signalements, agenda, programmes, statistiques |
| pg_featureserv | http://localhost:9000 | OGC API Features sur les vues `api` |
| pg_tileserv | http://localhost:7800 | Tuiles vectorielles |
| Site | http://localhost:8080 | Plateforme web |

Pour brancher le site sur l'API, renseignez `API_URL` dans `assets/js/config.js`.

## Publier sur GitHub Pages

Settings > Pages > Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.

## Pistes d'évolution

- Numériser le bâti, la voirie, l'éclairage et les zones inondables (QGIS connecté à PostGIS ou relevés QField)
- Interface de modération des signalements pour l'équipe PRODEV4 (QGIS ou back-office web)
- Formulaire de recensement mobile hors ligne (QField / ODK) alimentant `menage.domicile`
- Envoi de photos avec les signalements (stockage objet)
- Tableau de bord des indicateurs par programme
