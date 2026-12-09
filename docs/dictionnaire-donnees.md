# Dictionnaire des données PRODEV4

Généré automatiquement depuis la base PostGIS par `scripts/generer_dictionnaire.py`. Ne pas modifier à la main.

**Système de référence** : WGS 84 (EPSG:4326). Les surfaces et longueurs sont calculées en WGS 84 / UTM 28N (EPSG:32628).

**Métadonnées communes de collecte** : `source`, `mode_releve`, `releve_par`, `date_releve`, `fiabilite`, `donnees_fictives`. Toute entité marquée `donnees_fictives = true` est un exemple à remplacer lors de la campagne de collecte ou par les données de la mairie et des régies de quartier.

## Sommaire

- [Quartiers](#quartiers) : `geo.quartier`
- [Îlots](#ilots) : `geo.ilot`
- [Bâti](#bati) : `geo.batiment`
- [Voirie](#voirie) : `geo.voirie`
- [Poteaux et lampadaires](#poteaux-et-lampadaires) : `geo.poteau_electrique`
- [Réseaux (tronçons)](#reseaux-tron-ons) : `geo.reseau_troncon`
- [Réseaux (ouvrages)](#reseaux-ouvrages) : `geo.reseau_ouvrage`
- [Lignes de bus](#lignes-de-bus) : `geo.transport_ligne`
- [Arrêts de bus](#arrets-de-bus) : `geo.transport_arret`
- [Parkings et garages](#parkings-et-garages) : `geo.stationnement`
- [Zones inondables](#zones-inondables) : `geo.zone_inondable`
- [Équipements](#equipements) : `geo.equipement`
- [Caméras Qsafe](#cameras-qsafe) : `geo.camera`
- [Parcellaire](#parcellaire) : `geo.parcelle`
- [Arbres plantés](#arbres-plantes) : `geo.arbre`
- [Fiches des établissements scolaires](#fiches-des-etablissements-scolaires) : `geo.etablissement_scolaire`
- [Domiciles (recensement)](#domiciles-recensement) : `menage.domicile`

## Quartiers

Table `geo.quartier`. Limites et chefferie des unités (U03, U04).

Géométrie : **MULTIPOLYGON**. Entités en base : 2 (dont 2 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_quart` | texte | oui | Quartier (geo.quartier) |  |
| `nom_quart` | texte | oui | Nom du quartier |  |
| `comm_quart` | texte | oui | Commune |  |
| `id_commune` | texte |  | Commune |  |
| `nom_chef_quart` | texte |  | Chef de quartier |  |
| `adr_chef_quart` | texte |  | Adresse du chef de quartier |  |
| `tel_chef_quart` | texte |  | Téléphone du chef de quartier |  |
| `regie_quartier` | texte |  | Régie de quartier |  |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie |  | Géométrie (WGS 84) |  |
| `surface_ha` | décimal | calculé |  |  |
| `date_modif` | date-heure |  | Dernière modification (automatique) |  |

## Îlots

Table `geo.ilot`. Blocs de parcelles délimités par les rues : unité de répartition des enquêteurs.

Géométrie : **MULTIPOLYGON**. Entités en base : 111 (dont 111 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_ilot` | texte | oui | Îlot (geo.ilot) |  |
| `id_quart` | texte |  | Quartier (geo.quartier) |  |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie |  | Géométrie (WGS 84) |  |

## Bâti

Table `geo.batiment`. Emprise de chaque construction, quel que soit son usage.

Géométrie : **MULTIPOLYGON**. Entités en base : 1178 (dont 1178 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_bat` | entier | oui | Bâtiment lié |  |
| `code_bat` | texte |  | Code unique : îlot + parcelle (ex. U04-I07-P3A) |  |
| `id_quart` | texte |  | Quartier (geo.quartier) |  |
| `id_ilot` | texte |  | Îlot (geo.ilot) |  |
| `num_villa` | texte |  | Numéro de villa (adresse) |  |
| `plaque_adresse` | texte |  |  | `POSEE`, `ABSENTE`, `DEGRADEE`, `INCONNU` |
| `type_bat` | texte | oui | Usage principal | `ADMINISTRATIF` Administratif, `AUTRE` Autre, `CHANTIER` En construction, `COMMERCE` Commerce, `CULTUREL` Culturel / associatif, `DAARA` Daara, `ENSEIGNEMENT` Enseignement (école, collège, lycée), `HABITATION` Habitation, `HOTEL` Hôtel / hébergement, `INDUSTRIEL` Industriel / artisanal, `MARCHE` Marché, `RELIGIEUX` Site religieux (mosquée, église), `RUINE` Bâtiment en ruine / abandonné, `SANTE` Santé (poste, centre, clinique), `SPORT` Équipement sportif couvert |
| `usage_secondaire` | texte |  | Usage secondaire (ex. commerce au RDC) | `ADMINISTRATIF` Administratif, `AUTRE` Autre, `CHANTIER` En construction, `COMMERCE` Commerce, `CULTUREL` Culturel / associatif, `DAARA` Daara, `ENSEIGNEMENT` Enseignement (école, collège, lycée), `HABITATION` Habitation, `HOTEL` Hôtel / hébergement, `INDUSTRIEL` Industriel / artisanal, `MARCHE` Marché, `RELIGIEUX` Site religieux (mosquée, église), `RUINE` Bâtiment en ruine / abandonné, `SANTE` Santé (poste, centre, clinique), `SPORT` Équipement sportif couvert |
| `nom` | texte |  | Nom de l'établissement ou du lieu |  |
| `statut_occupation` | texte |  | Occupation du bâtiment | `OCCUPE`, `PARTIELLEMENT_OCCUPE`, `VACANT`, `EN_CHANTIER`, `ABANDONNE` |
| `nb_logements` | entier |  | Nombre de logements | ≥ 0 |
| `nb_menages_estime` | entier |  | Nombre de ménages estimé | ≥ 0 |
| `presence_commerce` | oui/non |  | Présence d'un local commercial |  |
| `nb_niveaux` | entier |  | Étages au-dessus du RDC (0 = plain-pied) |  |
| `hauteur_m` | décimal |  | Hauteur en mètres |  |
| `type_toiture` | texte |  | Type de toiture | `TERRASSE_BETON`, `TOLE`, `TUILES`, `MIXTE`, `AUTRE` |
| `materiau_murs` | texte |  | Matériau des murs | `PARPAING_CIMENT`, `BRIQUE`, `BANCO`, `BOIS`, `METAL`, `AUTRE` |
| `annee_construction` | entier |  | Année de construction |  |
| `etat` | texte |  | État général | `BON` Bon état, `HORS_SERVICE` Hors service, `INCONNU` Inconnu, `MAUVAIS` Mauvais état, `MOYEN` État moyen |
| `fissures_visibles` | oui/non |  | Fissures visibles en façade |  |
| `raccord_electricite` | oui/non |  | Raccordé à l'électricité |  |
| `raccord_eau` | oui/non |  | Raccordé à l'eau |  |
| `assainissement` | texte |  | Mode d'assainissement | `TOUT_A_LEGOUT`, `FOSSE_SEPTIQUE`, `PUISARD`, `AUCUN`, `INCONNU` |
| `acces_pmr` | oui/non |  | Accessible aux personnes à mobilité réduite |  |
| `expose_inondation` | texte |  | Aléa inondation (calculé) | `FAIBLE` Faible, `FORT` Fort, `MOYEN` Moyen, `TRES_FORT` Très fort |
| `source` | texte |  | Origine de la donnée |  |
| `mode_releve` | texte |  | Méthode de relevé | `TERRAIN`, `PHOTO_INTERPRETATION`, `CADASTRE`, `MAIRIE`, `OSM`, `FICTIF` |
| `releve_par` | texte |  | Enquêteur |  |
| `date_releve` | date |  | Date du relevé |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `photo_url` | texte |  | Photo |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |
| `surface_m2` | décimal | calculé | Surface en m² (calculée) |  |
| `date_modif` | date-heure |  | Dernière modification (automatique) |  |

## Voirie

Table `geo.voirie`. Tronçons de voies, des axes principaux aux ruelles et pistes.

Géométrie : **MULTILINESTRING**. Entités en base : 35 (dont 35 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_voie` | entier | oui | Voie desservie |  |
| `code_voie` | texte |  | Code de la voie (ex. PA4-12) |  |
| `nom_voie` | texte |  | Nom officiel |  |
| `nom_usage` | texte |  | Nom employé par les habitants |  |
| `classe` | texte | oui | Classe de voie | `AXE_PRINCIPAL` Axe principal / route nationale, `CHEMIN_PIETON` Cheminement piéton, `PISTE` Piste, `RUELLE` Ruelle / passage, `RUE_DESSERTE` Rue de desserte, `VOIE_SECONDAIRE` Voie secondaire, `VOIE_TERTIAIRE` Voie tertiaire / collectrice |
| `statut_juridique` | texte |  | Statut juridique | `NATIONALE`, `DEPARTEMENTALE`, `COMMUNALE`, `PRIVEE`, `NON_CLASSEE` |
| `gestionnaire` | texte |  | Gestionnaire |  |
| `id_quart` | texte |  | Quartier (geo.quartier) |  |
| `largeur_chaussee_m` | décimal |  | Largeur de chaussée (m) |  |
| `largeur_emprise_m` | décimal |  | Largeur d'emprise, façade à façade (m) |  |
| `nb_voies` | entier |  | Nombre de voies de circulation |  |
| `sens_circulation` | texte |  | Sens de circulation | `DOUBLE`, `UNIQUE_DIRECT`, `UNIQUE_INVERSE`, `PIETON` |
| `revetement` | texte |  | Revêtement | `BITUME`, `PAVE`, `BETON`, `SABLE`, `LATERITE`, `AUTRE` |
| `etat` | texte |  | État général | `BON` Bon état, `HORS_SERVICE` Hors service, `INCONNU` Inconnu, `MAUVAIS` Mauvais état, `MOYEN` État moyen |
| `trottoirs` | texte |  | Trottoirs | `AUCUN`, `UN_COTE`, `DEUX_COTES` |
| `trottoirs_encombres` | oui/non |  | Trottoirs occupés (commerces, sable, véhicules) |  |
| `caniveau` | texte |  | Caniveau | `AUCUN`, `OUVERT`, `COUVERT` |
| `eclairee` | oui/non |  | Voie éclairée |  |
| `ralentisseurs` | entier |  | Nombre de ralentisseurs |  |
| `vitesse_limite_kmh` | entier |  | Vitesse limite (km/h) |  |
| `stationnement` | texte |  | Stationnement | `INTERDIT`, `AUTORISE`, `ANARCHIQUE` |
| `ensablement` | texte |  | Ensablement | `AUCUN`, `LEGER`, `FORT` |
| `inondable` | oui/non |  | Voie inondable |  |
| `date_derniere_refection` | date |  | Date de la dernière réfection |  |
| `source` | texte |  | Origine de la donnée |  |
| `mode_releve` | texte |  | Méthode de relevé | `TERRAIN`, `PHOTO_INTERPRETATION`, `CADASTRE`, `MAIRIE`, `OSM`, `FICTIF` |
| `date_releve` | date |  | Date du relevé |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |
| `longueur_m` | décimal | calculé | Longueur (m, calculée) |  |

## Poteaux et lampadaires

Table `geo.poteau_electrique`. Supports du réseau électrique et de l'éclairage public.

Géométrie : **POINT**. Entités en base : 363 (dont 363 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_poteau` | entier | oui |  |  |
| `num_poteau` | texte |  | Numéro peint ou plaque |  |
| `type_support` | texte |  | Type de support | `BETON`, `BOIS`, `METAL`, `CANDELABRE`, `FACADE` |
| `hauteur_m` | décimal |  | Hauteur en mètres |  |
| `usage` | texte |  | Usage du poteau | `DISTRIBUTION`, `ECLAIRAGE`, `MIXTE` |
| `gestionnaire` | texte |  | Gestionnaire |  |
| `lampadaire` | oui/non | oui | Porte un lampadaire |  |
| `nb_foyers` | entier |  | Nombre de foyers lumineux |  |
| `type_lampe` | texte |  | Technologie de lampe | `LED`, `SODIUM`, `MERCURE`, `HALOGENE`, `INCONNU` |
| `puissance_w` | entier |  | Puissance (W) |  |
| `alimentation` | texte |  | Alimentation | `RESEAU`, `SOLAIRE_AUTONOME`, `HYBRIDE` |
| `etat_fonctionnement` | texte |  | Fonctionnement constaté | `ALLUME`, `ETEINT`, `CLIGNOTANT`, `ALLUME_JOUR`, `SANS_LAMPE` |
| `etat_support` | texte |  | État du support | `BON` Bon état, `HORS_SERVICE` Hors service, `INCONNU` Inconnu, `MAUVAIS` Mauvais état, `MOYEN` État moyen |
| `incline` | oui/non |  | Poteau incliné |  |
| `cables_pendants` | oui/non |  | Câbles pendants (danger) |  |
| `branchements_sauvages` | oui/non |  | Branchements sauvages |  |
| `date_pose` | date |  | Date de pose |  |
| `date_derniere_verif` | date |  | Dernière vérification |  |
| `id_voie` | entier |  | Voie desservie |  |
| `source` | texte |  | Origine de la donnée |  |
| `date_releve` | date |  | Date du relevé |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `photo_url` | texte |  | Photo |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |

## Réseaux (tronçons)

Table `geo.reseau_troncon`. Lignes électriques, éclairage, eaux usées, eaux pluviales, eau potable, télécoms.

Géométrie : **MULTILINESTRING**. Entités en base : 88 (dont 88 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_troncon` | entier | oui |  |  |
| `code_troncon` | texte |  | Code du tronçon |  |
| `type_reseau` | texte | oui | Type de réseau | `ASS_EP` Assainissement eaux pluviales, `ASS_EU` Assainissement eaux usées, `EAU_POTABLE` Eau potable, `ECLAIRAGE` Éclairage public, `ELEC_BT` Électricité basse tension, `ELEC_MT` Électricité moyenne tension, `TELECOM` Télécommunications / fibre |
| `gestionnaire` | texte |  | Gestionnaire |  |
| `mode_pose` | texte |  | Mode de pose | `AERIEN`, `SOUTERRAIN`, `CANIVEAU_OUVERT`, `CANIVEAU_COUVERT`, `CONDUITE_ENTERREE` |
| `materiau` | texte |  | Matériau |  |
| `section_mm2` | décimal |  | Section du câble (mm²) |  |
| `tension_v` | entier |  | Tension (V) |  |
| `diametre_mm` | entier |  | Diamètre (mm) |  |
| `pente_pct` | décimal |  | Pente (%) |  |
| `annee_pose` | entier |  | Année de pose |  |
| `etat` | texte |  | État général | `BON` Bon état, `HORS_SERVICE` Hors service, `INCONNU` Inconnu, `MAUVAIS` Mauvais état, `MOYEN` État moyen |
| `obstrue` | oui/non |  | Obstrué / ensablé |  |
| `date_dernier_curage` | date |  | Date du dernier curage |  |
| `id_voie` | entier |  | Voie desservie |  |
| `source` | texte |  | Origine de la donnée |  |
| `date_releve` | date |  | Date du relevé |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |
| `longueur_m` | décimal | calculé | Longueur (m, calculée) |  |

## Réseaux (ouvrages)

Table `geo.reseau_ouvrage`. Regards, avaloirs, transformateurs, bornes fontaines…

Géométrie : **POINT**. Entités en base : 421 (dont 421 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_ouvrage` | entier | oui |  |  |
| `code_ouvrage` | texte |  | Code de l'ouvrage |  |
| `type_reseau` | texte | oui | Type de réseau | `ASS_EP` Assainissement eaux pluviales, `ASS_EU` Assainissement eaux usées, `EAU_POTABLE` Eau potable, `ECLAIRAGE` Éclairage public, `ELEC_BT` Électricité basse tension, `ELEC_MT` Électricité moyenne tension, `TELECOM` Télécommunications / fibre |
| `nature` | texte | oui | Nature de l'ouvrage | `TRANSFORMATEUR`, `COFFRET`, `ARMOIRE_ECLAIRAGE`, `REGARD`, `AVALOIR`, `BOUCHE_EGOUT`, `STATION_POMPAGE`, `VANNE`, `BORNE_FONTAINE`, `CHAMBRE_TELECOM` |
| `gestionnaire` | texte |  | Gestionnaire |  |
| `puissance_kva` | entier |  | Puissance (kVA) |  |
| `profondeur_m` | décimal |  | Profondeur (m) |  |
| `couvercle` | texte |  | État du couvercle | `PRESENT`, `CASSE`, `ABSENT` |
| `etat` | texte |  | État général | `BON` Bon état, `HORS_SERVICE` Hors service, `INCONNU` Inconnu, `MAUVAIS` Mauvais état, `MOYEN` État moyen |
| `obstrue` | oui/non |  | Obstrué / ensablé |  |
| `date_controle` | date |  | Date du contrôle |  |
| `source` | texte |  | Origine de la donnée |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |

## Lignes de bus

Table `geo.transport_ligne`. Structure volontairement simple.

Géométrie : **MULTILINESTRING**. Entités en base : 2 (dont 2 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_ligne` | texte | oui | Identifiant de ligne |  |
| `operateur` | texte |  | Opérateur |  |
| `numero` | texte |  | Numéro de ligne |  |
| `nom_ligne` | texte |  | Nom de la ligne |  |
| `terminus_a` | texte |  | Terminus A |  |
| `terminus_b` | texte |  | Terminus B |  |
| `couleur` | texte |  | Couleur d'affichage |  |
| `frequence_min` | entier |  | Fréquence de passage (min) |  |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie |  | Géométrie (WGS 84) |  |

## Arrêts de bus

Table `geo.transport_arret`. Structure volontairement simple ; lien aux lignes par geo.transport_ligne_arret.

Géométrie : **POINT**. Entités en base : 5 (dont 5 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_arret` | entier | oui |  |  |
| `nom_arret` | texte |  | Nom de l'arrêt |  |
| `abri` | oui/non |  | Abri |  |
| `banc` | oui/non |  | Banc |  |
| `eclaire` | oui/non |  | Éclairé |  |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |

## Parkings et garages

Table `geo.stationnement`. Parkings, garages mécaniques, stations de taxis et de clandos.

Géométrie : **GEOMETRY**. Entités en base : 8 (dont 8 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_stat` | entier | oui |  |  |
| `type_stat` | texte | oui | Type | `PARKING`, `GARAGE_MECANIQUE`, `GARAGE_PRIVE`, `GARE_ROUTIERE`, `STATION_TAXI`, `STATION_CLANDO`, `STATIONNEMENT_RUE` |
| `nom` | texte |  | Nom de l'établissement ou du lieu |  |
| `exploitant` | texte |  | Exploitant |  |
| `telephone` | texte |  | Téléphone |  |
| `capacite` | entier |  | Capacité |  |
| `vehicules` | texte |  | Véhicules accueillis | `VOITURES`, `DEUX_ROUES`, `POIDS_LOURDS`, `TAXIS`, `MIXTE` |
| `revetement` | texte |  | Revêtement | `BITUME`, `PAVE`, `BETON`, `SABLE`, `LATERITE`, `AUTRE` |
| `payant` | oui/non |  | Payant |  |
| `tarif_fcfa` | entier |  | Tarif (FCFA) |  |
| `tarif_unite` | texte |  | Unité de tarif | `HEURE`, `JOUR`, `NUIT`, `MOIS` |
| `horaires` | texte |  | Horaires |  |
| `gardiennage` | oui/non |  | Gardiennage |  |
| `eclaire` | oui/non |  | Éclairé |  |
| `activite` | texte |  | Activité (garages) |  |
| `nuisances` | texte |  | Nuisances constatées |  |
| `etat` | texte |  | État général | `BON` Bon état, `HORS_SERVICE` Hors service, `INCONNU` Inconnu, `MAUVAIS` Mauvais état, `MOYEN` État moyen |
| `source` | texte |  | Origine de la donnée |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |

## Zones inondables

Table `geo.zone_inondable`. Secteurs où l'eau stagne après les pluies, avec niveau d'aléa et exposition.

Géométrie : **MULTIPOLYGON**. Entités en base : 4 (dont 4 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_zi` | entier | oui |  |  |
| `nom` | texte |  | Nom de l'établissement ou du lieu |  |
| `niveau_alea` | texte | oui | Niveau d'aléa | `FAIBLE` Faible, `FORT` Fort, `MOYEN` Moyen, `TRES_FORT` Très fort |
| `hauteur_max_cm` | entier |  | Hauteur d'eau maximale (cm) |  |
| `duree_stagnation_j` | entier |  | Durée de stagnation (jours) |  |
| `frequence` | texte |  | Fréquence | `CHAQUE_HIVERNAGE`, `FORTES_PLUIES`, `EXCEPTIONNELLE` |
| `cause` | texte |  | Cause principale | `POINT_BAS`, `RESEAU_SATURE`, `REMONTEE_NAPPE`, `OBSTRUCTION`, `RUISSELLEMENT`, `MULTIPLE` |
| `annee_reference` | entier |  | Année de l'épisode de référence |  |
| `nb_batiments_exposes` | entier |  | Bâtiments exposés (calculé) |  |
| `population_exposee_estimee` | entier |  | Habitants exposés (estimation) |  |
| `mesures_existantes` | texte |  | Mesures existantes |  |
| `mesures_proposees` | texte |  | Mesures proposées |  |
| `source` | texte |  | Origine de la donnée |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |
| `surface_m2` | décimal | calculé | Surface en m² (calculée) |  |

## Équipements

Table `geo.equipement`. Écoles, daaras, santé, sport, parcs, bancs, points de collecte…

Géométrie : **POINT**. Entités en base : 23 (dont 18 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_equip` | entier | oui |  |  |
| `id_source` | entier |  | Identifiant d'origine |  |
| `nom` | texte | oui | Nom de l'établissement ou du lieu |  |
| `type_equip` | texte | oui | Type d'équipement | `ADMINISTRATION` Service administratif, `AIRE_JEUX` Aire de jeux, `AUTRE` Autre, `BAC_ORDURES` Bac / point de collecte des déchets, `BANC` Banc public, `CAMERA` Caméra de vidéoprotection (Qsafe), `CASERNE_POMPIERS` Caserne / poste de sapeurs-pompiers, `COLLEGE` Collège / lycée, `COMMISSARIAT` Commissariat / poste de police ou de gendarmerie, `DAARA` Daara, `ECOLE` École élémentaire, `EGLISE` Église, `JARDIN` Jardin / potager, `LIEU_VIE` Lieu de vie / commerce de proximité, `MAISON_JEUNES` Maison des jeunes et de la culture (MJCQ), `MARCHE` Marché, `MOSQUEE` Mosquée, `PARC` Parc / espace vert, `PHARMACIE` Pharmacie, `POINT_EAU` Borne fontaine / point d'eau, `POSTE_SANTE` Poste / centre de santé, `POSTE_VEILLE` Poste de veille citoyenne (Qsafe / ASP), `PRESCOLAIRE` Case des tout-petits / maternelle, `TERRAIN_SPORT` Terrain / plateau sportif |
| `id_quart` | texte |  | Quartier (geo.quartier) |  |
| `adresse` | texte |  | Adresse |  |
| `telephone` | texte |  | Téléphone |  |
| `horaires` | texte |  | Horaires |  |
| `gestionnaire` | texte |  | Gestionnaire |  |
| `capacite` | entier |  | Capacité |  |
| `etat` | texte |  | État général | `BON` Bon état, `HORS_SERVICE` Hors service, `INCONNU` Inconnu, `MAUVAIS` Mauvais état, `MOYEN` État moyen |
| `description` | texte |  | Description |  |
| `photo_url` | texte |  | Photo |  |
| `precision_m` | décimal |  | Précision de position (m) |  |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |
| `date_modif` | date-heure |  | Dernière modification (automatique) |  |

## Caméras Qsafe

Table `geo.camera`. Parc de vidéoprotection du programme Quartier sûr.

Géométrie : **POINT**. Entités en base : 8 (dont 8 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_camera` | entier | oui |  |  |
| `code_camera` | texte | oui | Code caméra |  |
| `nom` | texte |  | Nom de l'établissement ou du lieu |  |
| `type_camera` | texte |  | Type de caméra | `FIXE`, `DOME`, `PTZ`, `LECTURE_PLAQUE` |
| `orientation_deg` | entier |  | Orientation (degrés, 0 = nord) |  |
| `angle_champ_deg` | entier |  | Angle de champ (degrés) |  |
| `portee_m` | entier |  | Portée (m) |  |
| `vision_nocturne` | oui/non |  | Vision nocturne |  |
| `alimentation` | texte |  | Alimentation | `RESEAU`, `SOLAIRE`, `HYBRIDE` |
| `statut` | texte | oui | Statut | `EN_PROJET`, `EN_LIGNE`, `HORS_LIGNE`, `MAINTENANCE` |
| `flux_url` | texte |  | Adresse du flux vidéo (jamais publique) |  |
| `date_pose` | date |  | Date de pose |  |
| `derniere_connexion` | date-heure |  | Dernière connexion |  |
| `zone_couverte` | texte |  | Zone couverte |  |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |

## Parcellaire

Table `geo.parcelle`. Parcelles cadastrales ; titre foncier et superficie à l'acte à obtenir auprès des Domaines.

Géométrie : **MULTIPOLYGON**. Entités en base : 1205 (dont 1205 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_parcelle` | entier | oui |  |  |
| `code_parcelle` | texte |  |  |  |
| `id_quart` | texte |  | Quartier (geo.quartier) |  |
| `id_ilot` | texte |  | Îlot (geo.ilot) |  |
| `num_lot` | texte |  |  |  |
| `titre_foncier` | texte |  |  |  |
| `statut_foncier` | texte |  |  | `TITRE_FONCIER`, `BAIL`, `PERMIS_OCCUPER`, `DELIBERATION`, `INCONNU` |
| `superficie_acte_m2` | décimal |  |  |  |
| `usage` | texte |  | Usage du poteau | `BATI`, `NON_BATI`, `EQUIPEMENT`, `ESPACE_PUBLIC` |
| `source` | texte |  | Origine de la donnée |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |
| `surface_m2` | décimal | calculé | Surface en m² (calculée) |  |
| `date_modif` | date-heure |  | Dernière modification (automatique) |  |

## Arbres plantés

Table `geo.arbre`. Patrimoine arboré planté par PRODEV4 et ses partenaires, pour suivre le taux de survie.

Géométrie : **POINT**. Entités en base : 235 (dont 235 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_arbre` | entier | oui |  |  |
| `code_arbre` | texte |  |  |  |
| `id_quart` | texte |  | Quartier (geo.quartier) |  |
| `espece` | texte |  |  |  |
| `campagne` | texte |  |  |  |
| `date_plantation` | date |  |  |  |
| `partenaire` | texte |  |  |  |
| `parrain` | texte |  |  |  |
| `protection` | texte |  |  | `AUCUNE`, `PNEU`, `GRILLAGE`, `MURET` |
| `etat` | texte | oui | État général | `VIVANT`, `FRAGILE`, `MORT`, `REMPLACE`, `ABATTU` |
| `hauteur_m` | décimal |  | Hauteur en mètres |  |
| `tronc_peint` | oui/non |  |  |  |
| `date_derniere_visite` | date |  |  |  |
| `observations` | texte |  | Observations |  |
| `source` | texte |  | Origine de la donnée |  |
| `fiabilite` | texte |  | Niveau de fiabilité | `A_VERIFIER`, `FAIBLE`, `MOYENNE`, `BONNE`, `CERTIFIEE` |
| `donnees_fictives` | oui/non | oui | Vrai si donnée d'exemple à remplacer |  |
| `geom` | géométrie | oui | Géométrie (WGS 84) |  |
| `date_modif` | date-heure |  | Dernière modification (automatique) |  |

## Fiches des établissements scolaires

Table `geo.etablissement_scolaire`. Effectifs, classes et équipements des écoles, daaras et cases des tout-petits (complète geo.equipement).

Géométrie : **aucune**. Entités en base : 4 (dont 0 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_equip` | entier | oui |  |  |
| `statut` | texte |  | Statut | `PUBLIC`, `PRIVE_LAIC`, `PRIVE_CONFESSIONNEL`, `COMMUNAUTAIRE` |
| `niveaux` | texte |  |  |  |
| `nb_classes` | entier |  |  |  |
| `effectif_total` | entier |  |  |  |
| `effectif_filles` | entier |  |  |  |
| `nb_enseignants` | entier |  |  |  |
| `toilettes_fonctionnelles` | entier |  |  |  |
| `point_eau` | oui/non |  |  |  |
| `electricite` | oui/non |  |  |  |
| `bibliotheque` | oui/non |  |  |  |
| `aire_de_jeux` | oui/non |  |  |  |
| `cantine` | oui/non |  |  |  |
| `annee_scolaire` | texte |  |  |  |
| `date_modif` | date-heure |  | Dernière modification (automatique) |  |

## Domiciles (recensement)

Table `menage.domicile`. Fiche de recensement par villa. Données personnelles : accès restreint.

Géométrie : **POINT**. Entités en base : 0 (dont 0 fictives).

| Champ | Type | Obligatoire | Description | Valeurs autorisées |
|---|---|---|---|---|
| `id_dom` | entier | oui | Identifiant unique du domicile |  |
| `id_quart` | texte | oui | Quartier (geo.quartier) |  |
| `id_bat` | entier |  | Bâtiment lié |  |
| `num_villa` | texte | oui | Numéro de villa (adresse) |  |
| `type_dom` | texte |  | Type de maison | `BARAQUE` Baraque / construction précaire, `R+1` R+1, `R+2` R+2, `R+3` R+3, `R+4` R+4, `R+5+` R+5 et plus, `RDC` Rez-de-chaussée (plain-pied), `TERRASSE` Terrasse |
| `annee_construction` | entier |  | Année de construction |  |
| `presence_commerce` | character | oui | Présence d'un local commercial | `O`, `N` |
| `type_commerce` | texte |  | Type de commerce | `AUTRE` Autre, `BOULANGERIE` Boulangerie, `BOUTIQUE` Boutique, `CANTINE` Cantine (local commercial), `COIFFURE` Salon de coiffure, `EPICERIE` Épicerie, `MECANIQUE` Garage / mécanique, `MENUISERIE` Menuiserie, `MULTISERVICES` Multiservices, `PHARMACIE` Pharmacie, `QUINCAILLERIE` Quincaillerie, `RESTAURATION` Restauration / dibiterie, `TAILLEUR` Tailleur / couture, `TELECOM` Télécom / transfert d'argent |
| `proprio` | texte |  | Nom et prénom du propriétaire |  |
| `location` | character |  | Habitation (en partie) louée | `O`, `N` |
| `locataires` | character |  | Présence de locataires | `O`, `N` |
| `nbr_residants` | entier |  | Personnes vivant dans la maison | ≥ 0 |
| `nbr_locataires` | entier |  | Nombre de locataires | ≥ 0 |
| `nbr_enfants` | entier |  | Enfants | ≥ 0 |
| `nbr_femmes` | entier |  | Femmes | ≥ 0 |
| `nbr_hommes` | entier |  | Hommes | ≥ 0 |
| `nbr_pers_active` | entier |  | Personnes qui travaillent | ≥ 0 |
| `nbr_etudiants` | entier |  | Étudiants | ≥ 0 |
| `nbr_bac` | entier |  | Candidats au BAC | ≥ 0 |
| `nbr_bfem` | entier |  | Candidats au BFEM | ≥ 0 |
| `nbr_cm2` | entier |  | Élèves de CM2 | ≥ 0 |
| `nbr_avec_activite_rem` | entier |  | Activité rémunérée avec employeur | ≥ 0 |
| `salaire_moyen` | texte |  | Tranche de revenu moyen | `T1` Moins de 50 000 FCFA, `T2` 50 000 - 100 000 FCFA, `T3` 100 000 - 200 000 FCFA, `T4` 200 000 - 300 000 FCFA, `T5` Plus de 300 000 FCFA |
| `nbr_chomeurs` | entier |  |  | ≥ 0 |
| `nbr_handicap` | entier |  |  | ≥ 0 |
| `consentement` | oui/non | oui | Accord du ménage pour l'enquête |  |
| `enqueteur` | texte |  | Enquêteur |  |
| `date_enquete` | date |  | Date d'enquête |  |
| `observations` | texte |  | Observations |  |
| `geom` | géométrie |  | Géométrie (WGS 84) |  |
| `date_modif` | date-heure |  | Dernière modification (automatique) |  |
