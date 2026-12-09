-- =====================================================================
-- PRODEV4 - Base de données géographique (PostgreSQL 14+ / PostGIS 3+)
-- 01 - Extensions, schémas et nomenclatures
-- Système de référence de stockage : WGS 84 (EPSG:4326)
-- Calculs métriques : WGS 84 / UTM 28N (EPSG:32628) via ST_Transform
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()

-- Organisation en schémas
CREATE SCHEMA IF NOT EXISTS ref;       -- nomenclatures / listes de valeurs
CREATE SCHEMA IF NOT EXISTS geo;       -- référentiel géographique du quartier
CREATE SCHEMA IF NOT EXISTS menage;    -- recensement des domiciles (données personnelles, NON publiées)
CREATE SCHEMA IF NOT EXISTS citoyen;   -- signalements, agenda, projets, programmes
CREATE SCHEMA IF NOT EXISTS api;       -- vues publiques exposées sur le web

COMMENT ON SCHEMA menage IS 'Données personnelles (noms, effectifs, revenus). Accès restreint aux agents habilités PRODEV4. Jamais exposé au public.';
COMMENT ON SCHEMA api    IS 'Vues publiques (anonymisées/agrégées) consommées par la plateforme web, pg_featureserv et pg_tileserv.';

-- ---------------------------------------------------------------------
-- Fonction utilitaire : horodatage de mise à jour
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION ref.maj_date_modif() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.date_modif := now();
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------
-- Nomenclatures (listes de valeurs modifiables sans toucher au code)
-- ---------------------------------------------------------------------
CREATE TABLE ref.type_domicile (
  code      text PRIMARY KEY,
  libelle   text NOT NULL,
  nb_etages smallint
);
INSERT INTO ref.type_domicile VALUES
 ('RDC','Rez-de-chaussée (plain-pied)',0),
 ('TERRASSE','Terrasse',0),
 ('R+1','R+1',1),('R+2','R+2',2),('R+3','R+3',3),('R+4','R+4',4),('R+5+','R+5 et plus',5),
 ('BARAQUE','Baraque / construction précaire',0);

CREATE TABLE ref.type_commerce (
  code    text PRIMARY KEY,
  libelle text NOT NULL
);
INSERT INTO ref.type_commerce VALUES
 ('BOUTIQUE','Boutique'),('BOULANGERIE','Boulangerie'),('EPICERIE','Épicerie'),
 ('PHARMACIE','Pharmacie'),('MULTISERVICES','Multiservices'),('TAILLEUR','Tailleur / couture'),
 ('COIFFURE','Salon de coiffure'),('MENUISERIE','Menuiserie'),('QUINCAILLERIE','Quincaillerie'),
 ('RESTAURATION','Restauration / dibiterie'),('TELECOM','Télécom / transfert d''argent'),
 ('MECANIQUE','Garage / mécanique'),('CANTINE','Cantine (local commercial)'),('AUTRE','Autre');

CREATE TABLE ref.tranche_salaire (
  code     text PRIMARY KEY,
  libelle  text NOT NULL,
  min_fcfa integer,
  max_fcfa integer,
  ordre    smallint
);
INSERT INTO ref.tranche_salaire VALUES
 ('T1','Moins de 50 000 FCFA',0,49999,1),
 ('T2','50 000 - 100 000 FCFA',50000,100000,2),
 ('T3','100 000 - 200 000 FCFA',100000,200000,3),
 ('T4','200 000 - 300 000 FCFA',200000,300000,4),
 ('T5','Plus de 300 000 FCFA',300000,NULL,5);

CREATE TABLE ref.type_batiment (
  code    text PRIMARY KEY,
  libelle text NOT NULL
);
INSERT INTO ref.type_batiment VALUES
 ('HABITATION','Habitation'),('ENSEIGNEMENT','Enseignement (école, collège, lycée)'),
 ('DAARA','Daara'),('SANTE','Santé (poste, centre, clinique)'),('INDUSTRIEL','Industriel / artisanal'),
 ('ADMINISTRATIF','Administratif'),('MARCHE','Marché'),('COMMERCE','Commerce'),
 ('RELIGIEUX','Site religieux (mosquée, église)'),('HOTEL','Hôtel / hébergement'),
 ('SPORT','Équipement sportif couvert'),('CULTUREL','Culturel / associatif'),
 ('RUINE','Bâtiment en ruine / abandonné'),('CHANTIER','En construction'),('AUTRE','Autre');

CREATE TABLE ref.classe_voie (
  code    text PRIMARY KEY,
  libelle text NOT NULL,
  ordre   smallint
);
INSERT INTO ref.classe_voie VALUES
 ('AXE_PRINCIPAL','Axe principal / route nationale',1),
 ('VOIE_SECONDAIRE','Voie secondaire',2),
 ('VOIE_TERTIAIRE','Voie tertiaire / collectrice',3),
 ('RUE_DESSERTE','Rue de desserte',4),
 ('RUELLE','Ruelle / passage',5),
 ('PISTE','Piste',6),
 ('CHEMIN_PIETON','Cheminement piéton',7);

CREATE TABLE ref.type_reseau (
  code    text PRIMARY KEY,
  libelle text NOT NULL
);
INSERT INTO ref.type_reseau VALUES
 ('ELEC_BT','Électricité basse tension'),('ELEC_MT','Électricité moyenne tension'),
 ('ECLAIRAGE','Éclairage public'),('ASS_EU','Assainissement eaux usées'),
 ('ASS_EP','Assainissement eaux pluviales'),('EAU_POTABLE','Eau potable'),
 ('TELECOM','Télécommunications / fibre');

CREATE TABLE ref.type_equipement (
  code      text PRIMARY KEY,
  libelle   text NOT NULL,
  famille   text NOT NULL,
  icone     text
);
INSERT INTO ref.type_equipement VALUES
 ('ECOLE','École élémentaire','enseignement','school'),
 ('COLLEGE','Collège / lycée','enseignement','school'),
 ('DAARA','Daara','enseignement','book'),
 ('PRESCOLAIRE','Case des tout-petits / maternelle','enseignement','child'),
 ('PHARMACIE','Pharmacie','sante','pharmacy'),
 ('POSTE_SANTE','Poste / centre de santé','sante','hospital'),
 ('MARCHE','Marché','commerce','market'),
 ('MOSQUEE','Mosquée','culte','mosque'),
 ('EGLISE','Église','culte','church'),
 ('TERRAIN_SPORT','Terrain / plateau sportif','sport_loisir','sport'),
 ('AIRE_JEUX','Aire de jeux','sport_loisir','playground'),
 ('PARC','Parc / espace vert','sport_loisir','park'),
 ('JARDIN','Jardin / potager','sport_loisir','garden'),
 ('BANC','Banc public','mobilier','bench'),
 ('POINT_EAU','Borne fontaine / point d''eau','mobilier','water'),
 ('BAC_ORDURES','Bac / point de collecte des déchets','mobilier','trash'),
 ('CAMERA','Caméra de vidéoprotection (Qsafe)','securite','camera'),
 ('ADMINISTRATION','Service administratif','administratif','townhall'),
 ('MAISON_JEUNES','Maison des jeunes et de la culture (MJCQ)','sport_loisir','youth'),
 ('CASERNE_POMPIERS','Caserne / poste de sapeurs-pompiers','securite','fire'),
 ('COMMISSARIAT','Commissariat / poste de police ou de gendarmerie','securite','police'),
 ('POSTE_VEILLE','Poste de veille citoyenne (Qsafe / ASP)','securite','shield'),
 ('LIEU_VIE','Lieu de vie / commerce de proximité','commerce','shop'),
 ('AUTRE','Autre','autre','pin');

CREATE TABLE ref.type_signalement (
  code    text PRIMARY KEY,
  libelle text NOT NULL,
  service text,           -- service destinataire suggéré
  couleur text
);
INSERT INTO ref.type_signalement VALUES
 ('DEPOT_SAUVAGE','Dépôt sauvage d''ordures','UCG / Mairie','#8d5524'),
 ('ENCOMBRANT','Objet encombrant sur la voie','Mairie','#b5651d'),
 ('LAMPADAIRE','Lampadaire défectueux','Éclairage public (AGEROUTE / Mairie)','#f2b705'),
 ('BATIMENT_RUINE','Bâtiment en ruine / dangereux','Mairie - urbanisme','#6d4c41'),
 ('INONDATION','Eaux stagnantes / inondation','ONAS / Mairie','#1e88e5'),
 ('ASSAINISSEMENT','Regard ou canalisation bouché(e)','ONAS','#00838f'),
 ('VOIRIE','Nid-de-poule / voirie dégradée','Mairie','#757575'),
 ('SECURITE','Problème de sécurité (Qsafe)','Comité Qsafe','#c62828'),
 ('ESPACE_VERT','Espace vert / arbre à entretenir','PRODEV4 - Toll mi','#2e7d32'),
 ('AUTRE','Autre','PRODEV4','#455a64');

CREATE TABLE ref.statut_signalement (
  code    text PRIMARY KEY,
  libelle text NOT NULL,
  ordre   smallint
);
INSERT INTO ref.statut_signalement VALUES
 ('NOUVEAU','Nouveau',1),('VALIDE','Validé par la modération',2),
 ('TRANSMIS','Transmis au service compétent',3),('EN_COURS','Intervention en cours',4),
 ('RESOLU','Résolu',5),('REJETE','Rejeté / doublon',6);

CREATE TABLE ref.niveau_alea (
  code    text PRIMARY KEY,
  libelle text NOT NULL,
  ordre   smallint
);
INSERT INTO ref.niveau_alea VALUES
 ('FAIBLE','Faible',1),('MOYEN','Moyen',2),('FORT','Fort',3),('TRES_FORT','Très fort',4);

CREATE TABLE ref.etat (
  code    text PRIMARY KEY,
  libelle text NOT NULL
);
INSERT INTO ref.etat VALUES
 ('BON','Bon état'),('MOYEN','État moyen'),('MAUVAIS','Mauvais état'),
 ('HORS_SERVICE','Hors service'),('INCONNU','Inconnu');
