# PRODEV4 : plateforme web et cartographique

**S'unir, bâtir, embellir.**
PRODEV4 (Projet de développement de l'Unité 04) est l'association citoyenne de l'Unité 04 des Parcelles Assainies, commune de Golf Sud (département de Guédiawaye, Dakar). La plateforme présente le projet et ses programmes, donne aux habitants une carte détaillée du quartier où signaler les problèmes, et outille l'équipe pour piloter son action. Elle s'appuie sur une base PostgreSQL/PostGIS.

- Site : https://bathie18.github.io/prodev4/
- Dépôt provisoire : `bathie18/prodev4`, à migrer vers le compte PRODEV4

## Les briques de la plateforme

| Page | Contenu |
|---|---|
| `index.html` | Accueil : ambition, credo, services, chiffres clés du quartier, programmes, prochains rendez-vous |
| `projets.html` | Les 13 programmes, filtrables, avec le matériel médical recherché |
| `agenda.html` | Rendez-vous à venir et passés, ajout à son agenda (.ics), lien vers la carte |
| `carte.html` | Portail cartographique : 15 couches (bâti, voirie, lampadaires, réseaux, ouvrages, bus, parkings, zones inondables, caméras…), fiches attributaires, recherche, **signalement avec photos**, **suivi par référence** |
| `annonces.html` | **Petites annonces** : commerces du quartier, articles à vendre (avec prix), services. Publication soumise à validation |
| `phototheque.html` | **Photothèque** par album et programme, visionneuse plein écran (clavier et balayage) |
| `demarches.html` | **Démarches** : inscriptions en ligne aux programmes PRODEV4 et fiches d'orientation administratives |
| `connexion.html`, `espace.html` | **Espace membres et administration** selon le profil |

### Profils

| Profil | Ce qu'il peut faire |
|---|---|
| Résident | Signaler, publier des annonces, faire des demandes, suivre son activité |
| Agent de terrain | + consulter tous les signalements, collecte du référentiel et du recensement |
| Opérateur Qsafe | Supervision des caméras, journal des rondes et incidents |
| Gestionnaire PRODEV4 | Tableau de bord, modération des signalements et des annonces, traitement des demandes, Qsafe |
| Partenaire mairie / régie | Reçoit les signalements transmis et les passe en cours puis résolus |
| Administrateur | Tout, plus la validation des inscriptions, l'attribution des profils, la suspension des comptes et le journal d'activité |

**Inscriptions** : un résident qui crée son compte peut aussitôt signaler et faire des demandes ; la publication d'annonces est ouverte après validation de son inscription par un administrateur (rubrique « Comptes et inscriptions »).

**Mise à jour des fiches** : sur la carte, un clic sur un objet (bâtiment, lampadaire, voie, réseau, ouvrage, arrêt, parking, zone inondable, équipement) ouvre sa fiche. Les profils autorisés (agent de terrain, gestionnaire, administrateur ; opérateur Qsafe pour les caméras) voient un bouton « Modifier la fiche ». La date du relevé, l'auteur et le niveau de fiabilité sont enregistrés ; la case « Vérifié sur le terrain » retire la mention fictive. Côté serveur, seuls les champs autorisés de chaque couche sont modifiables et chaque modification est tracée dans le journal.

## Deux modes de fonctionnement

1. **Démonstration (GitHub Pages)** : `API_URL` vide dans `assets/js/config.js`. Les données viennent de `data/`. Signalements, annonces, demandes et décisions de modération sont conservés dans le navigateur. La page de connexion propose de choisir un profil pour tester chaque rôle.
2. **Connecté** : `API_URL` pointe vers l'API. Comptes réels (mots de passe bcrypt, verrouillage après 5 échecs), droits vérifiés côté serveur, photos stockées sur le serveur.

## Données géographiques

Toutes les couches sont en **WGS 84 (EPSG:4326)**. Les calculs métriques se font en UTM 28N (EPSG:32628).

### Recalage des couches d'origine

| Couche | Constat | Traitement |
|---|---|---|
| `limites_quartiers` | Coordonnées réelles en UTM 28N | Reprojection vers EPSG:4326 |
| `pt_rmq` | Coordonnées en **pixels** (numérisation sur image non géoréférencée) malgré un `.prj` UTM 28N | Transformation de Helmert sur 4 points d'appui (0,727 m/pixel, résidus de 0,4 à 6,3 m), puis reprojection |

Script : `scripts/recalage_couches.py`. Fichiers d'origine conservés dans `data/source/`.

### Référentiel urbain fictif

En attendant la campagne de collecte et les données de la mairie, `scripts/generer_referentiel_fictif.py` produit un référentiel **fictif mais réaliste**, calé sur la trame des Parcelles Assainies (îlots de parcelles de 12 m × 16 m) et orienté selon le périmètre réel : 1 178 bâtiments, 35 voies, 363 poteaux, 88 tronçons de réseaux, 421 ouvrages, 2 lignes et 5 arrêts de bus, 8 parkings et garages, 4 zones inondables, 8 caméras, 18 équipements, 1 205 parcelles, 235 arbres plantés (100 en 2019 puis 135, positions fictives) et 4 fiches d'écoles. Le découpage Unité 03 / Unité 04 est lui aussi fictif.

Chaque entité porte `donnees_fictives = true` et la mention apparaît partout sur le site. Pour purger avant la mise en service : `DELETE FROM geo.<table> WHERE donnees_fictives;`

La structure complète de chaque couche est décrite dans **[docs/dictionnaire-donnees.md](docs/dictionnaire-donnees.md)** (champs, types, valeurs autorisées), généré depuis la base par `scripts/generer_dictionnaire.py`.

## Base de données PostgreSQL/PostGIS

| Script | Contenu |
|---|---|
| `01_schemas_nomenclatures.sql` | Schémas et listes de valeurs |
| `02_referentiel_geographique.sql` | Quartiers, îlots, bâti, voirie, réseaux, ouvrages, poteaux, bus, stationnement, zones inondables, équipements, caméras, population |
| `03_domiciles_menages.sql` | Fiche de recensement par domicile (données personnelles) |
| `04_vie_citoyenne.sql` | Signalements (photos, historique), programmes, agenda, annonces, photothèque, demandes, journal Qsafe |
| `05_utilisateurs_securite.sql` | Comptes, profils et permissions, journal d'audit |
| `06_api_publique_roles.sql` | Vues publiques du schéma `api`, fonctions, rôles |
| `07_donnees_initiales.sql` | Données initiales (générées par `scripts/generer_donnees_sql.py`) |
| `08_referentiel_fictif.sql` | Référentiel fictif (généré par `scripts/generer_referentiel_fictif.py`) |

Installation directe : `./database/00_installer.sh prodev4`

**Protection des données** : le schéma `menage` et les demandes ne sont jamais exposés au public ; les statistiques publiées sont agrégées (au moins 5 domiciles). Les coordonnées des déclarants de signalements ne sont visibles que par l'équipe. L'URL des flux vidéo n'est jamais publique. Les photos envoyées sont ré-encodées, ce qui supprime leurs métadonnées EXIF, dont la position GPS. Avant toute collecte de données personnelles, faire une déclaration auprès de la CDP (loi n° 2008-12).

## Ajouter vos photos à la photothèque

**En mode connecté** : espace gestionnaire, rubrique « Photothèque » : créer un album puis déposer plusieurs photos à la fois, directement depuis le navigateur (redimensionnement et suppression des métadonnées faits par le serveur).

**Sur la version de démonstration** (GitHub Pages), avec le script :

```bash
# 1. un dossier par album, avec un album.json facultatif :
#    {"titre": "Sét Séttal de novembre", "date": "2026-11-21", "programme": "SET_SETTAL", "description": "..."}
photos_a_importer/set-settal-novembre-2026/IMG_0001.jpg ...
# 2. import : redimensionnement, vignettes, suppression des EXIF/GPS, mise à jour de data/phototheque.json
python3 scripts/importer_photos.py photos_a_importer
# 3. compléter les légendes dans data/phototheque.json, puis publier
```

Les albums d'exemple sont remplacés automatiquement par l'import. Ne publiez que des photos dont les personnes reconnaissables ont donné leur accord.

## Pile serveur (Docker)

```bash
cp .env.exemple .env       # puis remplacer toutes les valeurs
docker compose up -d
```

| Service | Adresse | Rôle |
|---|---|---|
| PostGIS | `localhost:5432` | Base `prodev4` (connexion QGIS / QField) |
| API PRODEV4 | http://localhost:8000/docs | Couches, signalements, photos, annonces, comptes, administration |
| pg_featureserv | http://localhost:9000 | OGC API Features sur les vues publiques |
| pg_tileserv | http://localhost:7800 | Tuiles vectorielles |
| Site | http://localhost:8080 | Plateforme web |

Le premier administrateur est créé à l'installation à partir de `ADMIN_EMAIL` et `ADMIN_PASSWORD`. Pour brancher le site, renseigner `API_URL` dans `assets/js/config.js`.

## Mise en production

Feuille de route complète (décisions, formalités CDP, infrastructure, mise en service, compléments, lancement) : **[docs/mise-en-production.md](docs/mise-en-production.md)**.

## Publier sur GitHub Pages

Settings > Pages > Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.

## Pistes d'évolution

- Campagne de collecte avec QField (formulaires générés depuis PostGIS) et intégration des données de la mairie et des régies de quartier
- Notifications par SMS ou WhatsApp lors du changement de statut d'un signalement
- Raccordement des flux vidéo Qsafe (passerelle RTSP vers HLS ou WebRTC)
- Back-office d'édition de l'agenda et de la photothèque depuis l'espace gestionnaire
- Tableau de bord public des indicateurs par programme
