-- =====================================================================
-- PRODEV4 - 02 - Référentiel géographique (structure détaillée)
-- Limites, bâti, voirie, réseaux, éclairage, mobilité, stationnement,
-- zones inondables, équipements, vidéoprotection, population.
--
-- Chaque couche porte un bloc commun de MÉTADONNÉES DE COLLECTE :
--   source, mode_releve, releve_par, date_releve, fiabilite, donnees_fictives
-- donnees_fictives = true : donnée d'exemple à remplacer lors de la
-- campagne de collecte terrain ou de la récupération auprès de la mairie.
-- =====================================================================

-- Contrôle commun des métadonnées
CREATE OR REPLACE FUNCTION ref.fiabilite_ok(f text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$ SELECT f IN ('A_VERIFIER','FAIBLE','MOYENNE','BONNE','CERTIFIEE') $$;

-- ---------------------------------------------------------------------
-- Limites territoriales
-- ---------------------------------------------------------------------
CREATE TABLE geo.commune (
  id_commune  text PRIMARY KEY,                 -- ex. 'parc_ass'
  nom_commune text NOT NULL,
  departement text,
  region      text,
  nom_maire   text,
  site_web    text,
  geom        geometry(MultiPolygon,4326)
);

CREATE TABLE geo.quartier (
  id_quart        text PRIMARY KEY,             -- ex. 'parc_ass_04'
  nom_quart       text NOT NULL,                -- ex. 'Unité 04'
  comm_quart      text NOT NULL,                -- nom de la commune
  id_commune      text REFERENCES geo.commune,
  nom_chef_quart  text,
  adr_chef_quart  text,
  tel_chef_quart  text,
  regie_quartier  text,                         -- régie de quartier partenaire de la mairie
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom            geometry(MultiPolygon,4326),
  surface_ha      numeric GENERATED ALWAYS AS (round((ST_Area(ST_Transform(geom,32628))/10000)::numeric,2)) STORED,
  date_modif      timestamptz DEFAULT now()
);

CREATE TABLE geo.zone_intervention (
  id_zone    text PRIMARY KEY,
  nom        text NOT NULL,
  quartiers  text[],
  source     text,
  geom       geometry(MultiPolygon,4326) NOT NULL,
  surface_ha numeric GENERATED ALWAYS AS (round((ST_Area(ST_Transform(geom,32628))/10000)::numeric,2)) STORED
);

CREATE TABLE geo.ilot (
  id_ilot   text PRIMARY KEY,                   -- ex. 'U04-I07'
  id_quart  text REFERENCES geo.quartier,
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom      geometry(MultiPolygon,4326)
);

-- ---------------------------------------------------------------------
-- BÂTI
-- ---------------------------------------------------------------------
CREATE TABLE geo.batiment (
  id_bat              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_bat            text UNIQUE,                     -- ex. 'U04-I07-P03'
  id_quart            text REFERENCES geo.quartier,
  id_ilot             text REFERENCES geo.ilot,
  num_villa           text,                            -- numéro de villa (adresse)
  plaque_adresse      text CHECK (plaque_adresse IN ('POSEE','ABSENTE','DEGRADEE','INCONNU')),  -- plaque numérotée (campagne d'adressage PRODEV4, déc. 2021)
  -- usage
  type_bat            text NOT NULL DEFAULT 'HABITATION' REFERENCES ref.type_batiment,
  usage_secondaire    text REFERENCES ref.type_batiment,   -- ex. commerce au RDC
  nom                 text,                            -- nom de l'établissement le cas échéant
  statut_occupation   text CHECK (statut_occupation IN ('OCCUPE','PARTIELLEMENT_OCCUPE','VACANT','EN_CHANTIER','ABANDONNE')),
  nb_logements        smallint CHECK (nb_logements >= 0),
  nb_menages_estime   smallint CHECK (nb_menages_estime >= 0),
  presence_commerce   boolean,
  -- construction
  nb_niveaux          smallint CHECK (nb_niveaux BETWEEN 0 AND 20),   -- 0 = RDC seul
  hauteur_m           numeric(4,1),
  type_toiture        text CHECK (type_toiture IN ('TERRASSE_BETON','TOLE','TUILES','MIXTE','AUTRE')),
  materiau_murs       text CHECK (materiau_murs IN ('PARPAING_CIMENT','BRIQUE','BANCO','BOIS','METAL','AUTRE')),
  annee_construction  smallint CHECK (annee_construction BETWEEN 1950 AND 2100),
  etat                text REFERENCES ref.etat,
  fissures_visibles   boolean,
  -- desserte
  raccord_electricite boolean,
  raccord_eau         boolean,
  assainissement      text CHECK (assainissement IN ('TOUT_A_LEGOUT','FOSSE_SEPTIQUE','PUISARD','AUCUN','INCONNU')),
  acces_pmr           boolean,                         -- accès personnes à mobilité réduite
  -- risques
  expose_inondation   text REFERENCES ref.niveau_alea, -- calculé depuis geo.zone_inondable
  -- métadonnées de collecte
  source              text,
  mode_releve         text CHECK (mode_releve IN ('TERRAIN','PHOTO_INTERPRETATION','CADASTRE','MAIRIE','OSM','FICTIF')),
  releve_par          text,
  date_releve         date,
  fiabilite           text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives    boolean NOT NULL DEFAULT false,
  photo_url           text,
  geom                geometry(MultiPolygon,4326) NOT NULL,
  surface_m2          numeric GENERATED ALWAYS AS (round(ST_Area(ST_Transform(geom,32628))::numeric,1)) STORED,
  date_modif          timestamptz DEFAULT now()
);

-- ---------------------------------------------------------------------
-- VOIRIE (des axes principaux aux pistes)
-- ---------------------------------------------------------------------
CREATE TABLE geo.voirie (
  id_voie              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_voie            text,                           -- ex. 'PA4-12'
  nom_voie             text,
  nom_usage            text,                           -- nom couramment employé par les habitants
  classe               text NOT NULL REFERENCES ref.classe_voie,
  statut_juridique     text CHECK (statut_juridique IN ('NATIONALE','DEPARTEMENTALE','COMMUNALE','PRIVEE','NON_CLASSEE')),
  gestionnaire         text,                           -- Commune, AGEROUTE...
  id_quart             text REFERENCES geo.quartier,
  -- géométrie de la chaussée
  largeur_chaussee_m   numeric(4,1),
  largeur_emprise_m    numeric(4,1),
  nb_voies             smallint,
  sens_circulation     text CHECK (sens_circulation IN ('DOUBLE','UNIQUE_DIRECT','UNIQUE_INVERSE','PIETON')),
  -- état et équipement
  revetement           text CHECK (revetement IN ('BITUME','PAVE','BETON','SABLE','LATERITE','AUTRE')),
  etat                 text REFERENCES ref.etat,
  trottoirs            text CHECK (trottoirs IN ('AUCUN','UN_COTE','DEUX_COTES')),
  trottoirs_encombres  boolean,                        -- occupation par commerces, sable, véhicules
  caniveau             text CHECK (caniveau IN ('AUCUN','OUVERT','COUVERT')),
  eclairee             boolean,
  ralentisseurs        smallint DEFAULT 0,
  vitesse_limite_kmh   smallint,
  stationnement        text CHECK (stationnement IN ('INTERDIT','AUTORISE','ANARCHIQUE')),
  ensablement          text CHECK (ensablement IN ('AUCUN','LEGER','FORT')),
  inondable            boolean,
  date_derniere_refection date,
  -- métadonnées de collecte
  source               text,
  mode_releve          text CHECK (mode_releve IN ('TERRAIN','PHOTO_INTERPRETATION','CADASTRE','MAIRIE','OSM','FICTIF')),
  date_releve          date,
  fiabilite            text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives     boolean NOT NULL DEFAULT false,
  geom                 geometry(MultiLineString,4326) NOT NULL,
  longueur_m           numeric GENERATED ALWAYS AS (round(ST_Length(ST_Transform(geom,32628))::numeric,1)) STORED
);

-- ---------------------------------------------------------------------
-- RÉSEAUX (électricité, éclairage, assainissement, eau, télécom)
-- ---------------------------------------------------------------------
CREATE TABLE geo.reseau_troncon (
  id_troncon      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_troncon    text,
  type_reseau     text NOT NULL REFERENCES ref.type_reseau,
  gestionnaire    text,                               -- SENELEC, ONAS, SEN'EAU, Commune...
  mode_pose       text CHECK (mode_pose IN ('AERIEN','SOUTERRAIN','CANIVEAU_OUVERT','CANIVEAU_COUVERT','CONDUITE_ENTERREE')),
  materiau        text,                               -- cuivre, alu torsadé, PVC, béton, fonte...
  section_mm2     numeric(6,1),                       -- câbles électriques
  tension_v       integer,                            -- 230/400 (BT), 30000 (MT)
  diametre_mm     integer,                            -- conduites
  pente_pct       numeric(4,2),                       -- écoulements gravitaires
  annee_pose      smallint,
  etat            text REFERENCES ref.etat,
  obstrue         boolean,                            -- assainissement : bouché / ensablé
  date_dernier_curage date,
  id_voie         bigint REFERENCES geo.voirie ON DELETE SET NULL,
  source          text,
  date_releve     date,
  fiabilite       text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom            geometry(MultiLineString,4326) NOT NULL,
  longueur_m      numeric GENERATED ALWAYS AS (round(ST_Length(ST_Transform(geom,32628))::numeric,1)) STORED
);

CREATE TABLE geo.reseau_ouvrage (
  id_ouvrage      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_ouvrage    text,
  type_reseau     text NOT NULL REFERENCES ref.type_reseau,
  nature          text NOT NULL CHECK (nature IN ('TRANSFORMATEUR','COFFRET','ARMOIRE_ECLAIRAGE','REGARD','AVALOIR','BOUCHE_EGOUT','STATION_POMPAGE','VANNE','BORNE_FONTAINE','CHAMBRE_TELECOM')),
  gestionnaire    text,
  puissance_kva   integer,                            -- transformateurs
  profondeur_m    numeric(4,2),                       -- regards
  couvercle       text CHECK (couvercle IN ('PRESENT','CASSE','ABSENT')),
  etat            text REFERENCES ref.etat,
  obstrue         boolean,
  date_controle   date,
  source          text,
  fiabilite       text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom            geometry(Point,4326) NOT NULL
);

-- ---------------------------------------------------------------------
-- POTEAUX ÉLECTRIQUES ET LAMPADAIRES
-- ---------------------------------------------------------------------
CREATE TABLE geo.poteau_electrique (
  id_poteau          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  num_poteau         text,                            -- numéro peint / plaque
  type_support       text CHECK (type_support IN ('BETON','BOIS','METAL','CANDELABRE','FACADE')),
  hauteur_m          numeric(4,1),
  usage              text CHECK (usage IN ('DISTRIBUTION','ECLAIRAGE','MIXTE')),
  gestionnaire       text,                            -- SENELEC, Commune, AGEROUTE...
  -- éclairage
  lampadaire         boolean NOT NULL DEFAULT false,
  nb_foyers          smallint,
  type_lampe         text CHECK (type_lampe IN ('LED','SODIUM','MERCURE','HALOGENE','INCONNU')),
  puissance_w        smallint,
  alimentation       text CHECK (alimentation IN ('RESEAU','SOLAIRE_AUTONOME','HYBRIDE')),
  etat_fonctionnement text CHECK (etat_fonctionnement IN ('ALLUME','ETEINT','CLIGNOTANT','ALLUME_JOUR','SANS_LAMPE')),
  -- support
  etat_support       text REFERENCES ref.etat,
  incline            boolean,
  cables_pendants    boolean,                         -- danger
  branchements_sauvages boolean,
  date_pose          date,
  date_derniere_verif date,
  id_voie            bigint REFERENCES geo.voirie ON DELETE SET NULL,
  source             text,
  date_releve        date,
  fiabilite          text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives   boolean NOT NULL DEFAULT false,
  photo_url          text,
  geom               geometry(Point,4326) NOT NULL
);

-- ---------------------------------------------------------------------
-- MOBILITÉ : lignes et arrêts de bus (structure volontairement simple)
-- ---------------------------------------------------------------------
CREATE TABLE geo.transport_ligne (
  id_ligne     text PRIMARY KEY,                     -- ex. 'DDD_23'
  operateur    text,                                 -- Dakar Dem Dikk, AFTU, BRT...
  numero       text,
  nom_ligne    text,
  terminus_a   text,
  terminus_b   text,
  couleur      text,
  frequence_min smallint,
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom         geometry(MultiLineString,4326)
);

CREATE TABLE geo.transport_arret (
  id_arret   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom_arret  text,
  abri       boolean,
  banc       boolean,
  eclaire    boolean,
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom       geometry(Point,4326) NOT NULL
);

CREATE TABLE geo.transport_ligne_arret (
  id_ligne text   REFERENCES geo.transport_ligne ON DELETE CASCADE,
  id_arret bigint REFERENCES geo.transport_arret ON DELETE CASCADE,
  ordre    smallint,
  PRIMARY KEY (id_ligne, id_arret)
);

-- ---------------------------------------------------------------------
-- PARKINGS ET GARAGES
-- ---------------------------------------------------------------------
CREATE TABLE geo.stationnement (
  id_stat         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_stat       text NOT NULL CHECK (type_stat IN ('PARKING','GARAGE_MECANIQUE','GARAGE_PRIVE','GARE_ROUTIERE','STATION_TAXI','STATION_CLANDO','STATIONNEMENT_RUE')),
  nom             text,
  exploitant      text,
  telephone       text,
  capacite        integer,                         -- places / véhicules
  vehicules       text CHECK (vehicules IN ('VOITURES','DEUX_ROUES','POIDS_LOURDS','TAXIS','MIXTE')),
  revetement      text CHECK (revetement IN ('BITUME','PAVE','BETON','SABLE','LATERITE','AUTRE')),
  payant          boolean,
  tarif_fcfa      integer,
  tarif_unite     text CHECK (tarif_unite IN ('HEURE','JOUR','NUIT','MOIS')),
  horaires        text,
  gardiennage     boolean,
  eclaire         boolean,
  activite        text,                            -- garages : mécanique, tôlerie, vulcanisation...
  nuisances       text,                            -- huiles usagées, bruit, occupation de la voie
  etat            text REFERENCES ref.etat,
  source          text,
  fiabilite       text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom            geometry(Geometry,4326) NOT NULL  -- point ou polygone
);

-- ---------------------------------------------------------------------
-- ZONES INONDABLES
-- ---------------------------------------------------------------------
CREATE TABLE geo.zone_inondable (
  id_zi                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom                   text,                        -- ex. 'Cuvette de la rue PA3-08'
  niveau_alea           text NOT NULL REFERENCES ref.niveau_alea,
  hauteur_max_cm        integer,
  duree_stagnation_j    smallint,                    -- jours d'eau stagnante après une forte pluie
  frequence             text CHECK (frequence IN ('CHAQUE_HIVERNAGE','FORTES_PLUIES','EXCEPTIONNELLE')),
  cause                 text CHECK (cause IN ('POINT_BAS','RESEAU_SATURE','REMONTEE_NAPPE','OBSTRUCTION','RUISSELLEMENT','MULTIPLE')),
  annee_reference       smallint,                    -- année de l'épisode de référence
  nb_batiments_exposes  integer,                     -- calculé par croisement avec geo.batiment
  population_exposee_estimee integer,
  mesures_existantes    text,                        -- pompage, remblai, bassin...
  mesures_proposees     text,
  source                text,
  fiabilite             text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives      boolean NOT NULL DEFAULT false,
  geom                  geometry(MultiPolygon,4326) NOT NULL,
  surface_m2            numeric GENERATED ALWAYS AS (round(ST_Area(ST_Transform(geom,32628))::numeric,0)) STORED
);

-- ---------------------------------------------------------------------
-- ÉQUIPEMENTS ET POINTS REMARQUABLES
-- ---------------------------------------------------------------------
CREATE TABLE geo.equipement (
  id_equip     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_source    integer,
  nom          text NOT NULL,
  type_equip   text NOT NULL REFERENCES ref.type_equipement,
  id_quart     text REFERENCES geo.quartier,
  adresse      text,
  telephone    text,
  horaires     text,
  gestionnaire text,
  capacite     integer,
  etat         text REFERENCES ref.etat DEFAULT 'INCONNU',
  description  text,
  photo_url    text,
  precision_m  numeric(6,1),
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom         geometry(Point,4326) NOT NULL,
  date_modif   timestamptz DEFAULT now()
);

-- ---------------------------------------------------------------------
-- VIDÉOPROTECTION (programme Qsafe)
-- ---------------------------------------------------------------------
CREATE TABLE geo.camera (
  id_camera     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_camera   text UNIQUE NOT NULL,              -- ex. 'QS-CAM-03'
  nom           text,
  type_camera   text CHECK (type_camera IN ('FIXE','DOME','PTZ','LECTURE_PLAQUE')),
  orientation_deg smallint CHECK (orientation_deg BETWEEN 0 AND 359),
  angle_champ_deg smallint,
  portee_m      smallint,
  vision_nocturne boolean,
  alimentation  text CHECK (alimentation IN ('RESEAU','SOLAIRE','HYBRIDE')),
  statut        text NOT NULL DEFAULT 'EN_PROJET' CHECK (statut IN ('EN_PROJET','EN_LIGNE','HORS_LIGNE','MAINTENANCE')),
  flux_url      text,                              -- URL HLS/WebRTC du flux (jamais publique)
  date_pose     date,
  derniere_connexion timestamptz,
  zone_couverte text,
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom          geometry(Point,4326) NOT NULL
);

-- ---------------------------------------------------------------------
-- Statistiques de population
-- ---------------------------------------------------------------------
CREATE TABLE geo.stat_population (
  id_stat        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_quart       text NOT NULL REFERENCES geo.quartier,
  annee          smallint NOT NULL,
  source         text NOT NULL,
  population     integer,
  nb_menages     integer,
  nb_hommes      integer,
  nb_femmes      integer,
  nb_0_14        integer,
  nb_15_24       integer,
  nb_25_59       integer,
  nb_60_plus     integer,
  donnees_fictives boolean NOT NULL DEFAULT false,
  UNIQUE (id_quart, annee, source)
);

-- ---------------------------------------------------------------------
-- Parcellaire (cadastre) : le numéro de titre foncier et la superficie
-- officielle sont à obtenir auprès du service du Cadastre / des Domaines.
-- ---------------------------------------------------------------------
CREATE TABLE geo.parcelle (
  id_parcelle      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_parcelle    text UNIQUE,                       -- ex. 'U04-I07-P3A'
  id_quart         text REFERENCES geo.quartier,
  id_ilot          text REFERENCES geo.ilot,
  num_lot          text,                              -- numéro de lot du lotissement
  titre_foncier    text,                              -- n° TF / bail / permis d'occuper
  statut_foncier   text CHECK (statut_foncier IN ('TITRE_FONCIER','BAIL','PERMIS_OCCUPER','DELIBERATION','INCONNU')),
  superficie_acte_m2 numeric(8,1),                    -- superficie portée à l'acte
  usage            text CHECK (usage IN ('BATI','NON_BATI','EQUIPEMENT','ESPACE_PUBLIC')),
  source           text,
  fiabilite        text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom             geometry(MultiPolygon,4326) NOT NULL,
  surface_m2       numeric GENERATED ALWAYS AS (round(ST_Area(ST_Transform(geom,32628))::numeric,1)) STORED,
  date_modif       timestamptz DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Patrimoine arboré : arbres plantés par PRODEV4 et ses partenaires
-- (2019 : 100 arbres, Journée de l'environnement ; 2e phase : 135 plants,
-- Journée nationale de l'Arbre). Permet de suivre le taux de survie.
-- ---------------------------------------------------------------------
CREATE TABLE geo.arbre (
  id_arbre         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_arbre       text UNIQUE,                       -- ex. 'ARB-2019-042'
  id_quart         text REFERENCES geo.quartier,
  espece           text,                              -- nom courant (neem, filao, cocotier, flamboyant...)
  campagne         text,                              -- ex. 'Journée de l''environnement 2019'
  date_plantation  date,
  partenaire       text,                              -- ex. Camp Climat, Nebeday
  parrain          text,                              -- famille / riverain qui arrose
  protection       text CHECK (protection IN ('AUCUNE','PNEU','GRILLAGE','MURET')),
  etat             text NOT NULL DEFAULT 'VIVANT' CHECK (etat IN ('VIVANT','FRAGILE','MORT','REMPLACE','ABATTU')),
  hauteur_m        numeric(4,1),
  tronc_peint      boolean,                           -- peinture blanche des troncs
  date_derniere_visite date,
  observations     text,
  source           text,
  fiabilite        text DEFAULT 'A_VERIFIER' CHECK (ref.fiabilite_ok(fiabilite)),
  donnees_fictives boolean NOT NULL DEFAULT false,
  geom             geometry(Point,4326) NOT NULL,
  date_modif       timestamptz DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Fiche détaillée des établissements scolaires (complète geo.equipement)
-- ---------------------------------------------------------------------
CREATE TABLE geo.etablissement_scolaire (
  id_equip         bigint PRIMARY KEY REFERENCES geo.equipement ON DELETE CASCADE,
  statut           text CHECK (statut IN ('PUBLIC','PRIVE_LAIC','PRIVE_CONFESSIONNEL','COMMUNAUTAIRE')),
  niveaux          text,                              -- ex. 'CI-CM2', 'Préscolaire', 'Daara'
  nb_classes       smallint,
  effectif_total   integer,
  effectif_filles  integer,
  nb_enseignants   smallint,
  toilettes_fonctionnelles smallint,
  point_eau        boolean,
  electricite      boolean,
  bibliotheque     boolean,
  aire_de_jeux     boolean,
  cantine          boolean,
  annee_scolaire   text,                              -- ex. '2026-2027'
  date_modif       timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------------
-- Index spatiaux et triggers
-- ---------------------------------------------------------------------
CREATE INDEX ON geo.commune            USING gist (geom);
CREATE INDEX ON geo.quartier           USING gist (geom);
CREATE INDEX ON geo.zone_intervention  USING gist (geom);
CREATE INDEX ON geo.ilot               USING gist (geom);
CREATE INDEX ON geo.batiment           USING gist (geom);
CREATE INDEX ON geo.voirie             USING gist (geom);
CREATE INDEX ON geo.reseau_troncon     USING gist (geom);
CREATE INDEX ON geo.reseau_ouvrage     USING gist (geom);
CREATE INDEX ON geo.poteau_electrique  USING gist (geom);
CREATE INDEX ON geo.transport_ligne    USING gist (geom);
CREATE INDEX ON geo.transport_arret    USING gist (geom);
CREATE INDEX ON geo.stationnement      USING gist (geom);
CREATE INDEX ON geo.zone_inondable     USING gist (geom);
CREATE INDEX ON geo.equipement         USING gist (geom);
CREATE INDEX ON geo.camera             USING gist (geom);
CREATE INDEX ON geo.parcelle           USING gist (geom);
CREATE INDEX ON geo.arbre              USING gist (geom);
CREATE INDEX ON geo.arbre (campagne);
CREATE INDEX ON geo.batiment (type_bat);
CREATE INDEX ON geo.equipement (type_equip);
CREATE INDEX ON geo.poteau_electrique (etat_fonctionnement);

CREATE TRIGGER trg_quartier_modif   BEFORE UPDATE ON geo.quartier   FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();
CREATE TRIGGER trg_batiment_modif   BEFORE UPDATE ON geo.batiment   FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();
CREATE TRIGGER trg_equipement_modif BEFORE UPDATE ON geo.equipement FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();

-- Rattachement automatique au quartier
CREATE OR REPLACE FUNCTION geo.affecter_quartier() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id_quart IS NULL THEN
    SELECT q.id_quart INTO NEW.id_quart
    FROM geo.quartier q
    WHERE q.geom IS NOT NULL AND ST_Intersects(q.geom, ST_PointOnSurface(NEW.geom))
    LIMIT 1;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_equipement_quartier BEFORE INSERT OR UPDATE OF geom ON geo.equipement
  FOR EACH ROW EXECUTE FUNCTION geo.affecter_quartier();
CREATE TRIGGER trg_batiment_quartier BEFORE INSERT OR UPDATE OF geom ON geo.batiment
  FOR EACH ROW EXECUTE FUNCTION geo.affecter_quartier();
CREATE TRIGGER trg_voirie_quartier BEFORE INSERT OR UPDATE OF geom ON geo.voirie
  FOR EACH ROW EXECUTE FUNCTION geo.affecter_quartier();
CREATE TRIGGER trg_parcelle_quartier BEFORE INSERT OR UPDATE OF geom ON geo.parcelle
  FOR EACH ROW EXECUTE FUNCTION geo.affecter_quartier();
CREATE TRIGGER trg_arbre_quartier BEFORE INSERT OR UPDATE OF geom ON geo.arbre
  FOR EACH ROW EXECUTE FUNCTION geo.affecter_quartier();
CREATE TRIGGER trg_arbre_modif BEFORE UPDATE ON geo.arbre FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();

-- Exposition du bâti aux inondations (à relancer après mise à jour des zones)
CREATE OR REPLACE FUNCTION geo.calculer_exposition_inondation() RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE n integer;
BEGIN
  UPDATE geo.batiment b SET expose_inondation = sub.alea
  FROM (SELECT DISTINCT ON (b2.id_bat) b2.id_bat, z.niveau_alea AS alea
        FROM geo.batiment b2 JOIN geo.zone_inondable z ON ST_Intersects(b2.geom, z.geom)
        JOIN ref.niveau_alea n ON n.code = z.niveau_alea
        ORDER BY b2.id_bat, n.ordre DESC) sub
  WHERE b.id_bat = sub.id_bat;
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE geo.zone_inondable z SET nb_batiments_exposes =
    (SELECT count(*) FROM geo.batiment b WHERE ST_Intersects(b.geom, z.geom));
  RETURN n;
END $$;
