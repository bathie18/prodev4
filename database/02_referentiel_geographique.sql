-- =====================================================================
-- PRODEV4 - 02 - Référentiel géographique
-- Limites, bâti, voirie, réseaux, éclairage, mobilité, stationnement,
-- zones inondables, équipements, population
-- =====================================================================

-- ---------------------------------------------------------------------
-- Limites territoriales
-- ---------------------------------------------------------------------
CREATE TABLE geo.commune (
  id_commune  text PRIMARY KEY,                 -- ex. 'parc_ass'
  nom_commune text NOT NULL,
  departement text,
  region      text,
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
  geom            geometry(MultiPolygon,4326),
  date_modif      timestamptz DEFAULT now()
);
COMMENT ON TABLE geo.quartier IS 'Quartiers (unités) des Parcelles Assainies concernés par PRODEV4.';

-- Périmètre d'intervention du projet (peut regrouper plusieurs quartiers)
CREATE TABLE geo.zone_intervention (
  id_zone    text PRIMARY KEY,
  nom        text NOT NULL,
  quartiers  text[],                            -- id_quart couverts
  source     text,
  geom       geometry(MultiPolygon,4326) NOT NULL,
  surface_ha numeric GENERATED ALWAYS AS (round((ST_Area(ST_Transform(geom,32628))/10000)::numeric,2)) STORED
);

-- Îlots (blocs de parcelles) : unité d'enquête intermédiaire
CREATE TABLE geo.ilot (
  id_ilot   text PRIMARY KEY,
  id_quart  text REFERENCES geo.quartier,
  geom      geometry(MultiPolygon,4326)
);

-- ---------------------------------------------------------------------
-- Bâti (tous types : habitation, enseignement, industriel, administratif,
-- marchés, sites religieux, daaras, hôtels, etc.)
-- ---------------------------------------------------------------------
CREATE TABLE geo.batiment (
  id_bat        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_quart      text REFERENCES geo.quartier,
  id_ilot       text REFERENCES geo.ilot,
  type_bat      text NOT NULL DEFAULT 'HABITATION' REFERENCES ref.type_batiment,
  nom           text,                           -- nom de l'établissement le cas échéant
  num_villa     text,
  nb_niveaux    smallint,
  etat          text REFERENCES ref.etat,
  source        text,
  geom          geometry(MultiPolygon,4326) NOT NULL,
  surface_m2    numeric GENERATED ALWAYS AS (round(ST_Area(ST_Transform(geom,32628))::numeric,1)) STORED,
  date_modif    timestamptz DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Voirie (des axes principaux aux pistes)
-- ---------------------------------------------------------------------
CREATE TABLE geo.voirie (
  id_voie     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom_voie    text,
  code_voie   text,                             -- ex. 'Rue PA4 25'
  classe      text NOT NULL REFERENCES ref.classe_voie,
  revetement  text CHECK (revetement IN ('BITUME','PAVE','BETON','SABLE','LATERITE','AUTRE')),
  largeur_m   numeric(5,1),
  sens_unique boolean DEFAULT false,
  eclairee    boolean,
  etat        text REFERENCES ref.etat,
  geom        geometry(MultiLineString,4326) NOT NULL,
  longueur_m  numeric GENERATED ALWAYS AS (round(ST_Length(ST_Transform(geom,32628))::numeric,1)) STORED
);

-- ---------------------------------------------------------------------
-- Réseaux (électrique, assainissement, eau, télécom)
-- ---------------------------------------------------------------------
CREATE TABLE geo.reseau_troncon (
  id_troncon   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_reseau  text NOT NULL REFERENCES ref.type_reseau,
  gestionnaire text,                            -- SENELEC, ONAS, SEN'EAU, ...
  materiau     text,
  diametre_mm  integer,
  enterre      boolean,
  etat         text REFERENCES ref.etat,
  geom         geometry(MultiLineString,4326) NOT NULL
);

CREATE TABLE geo.reseau_ouvrage (
  id_ouvrage   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_reseau  text NOT NULL REFERENCES ref.type_reseau,
  nature       text NOT NULL,                   -- regard, avaloir, transformateur, coffret, vanne...
  gestionnaire text,
  etat         text REFERENCES ref.etat,
  geom         geometry(Point,4326) NOT NULL
);

-- Poteaux électriques et lampadaires
CREATE TABLE geo.poteau_electrique (
  id_poteau      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  num_poteau     text,
  materiau       text CHECK (materiau IN ('BETON','BOIS','METAL','AUTRE')),
  lampadaire     boolean NOT NULL DEFAULT false,
  type_lampe     text,                          -- LED, sodium, solaire...
  solaire        boolean DEFAULT false,
  etat           text REFERENCES ref.etat DEFAULT 'INCONNU',
  date_controle  date,
  geom           geometry(Point,4326) NOT NULL
);

-- ---------------------------------------------------------------------
-- Mobilité : lignes et arrêts de bus, stationnement
-- ---------------------------------------------------------------------
CREATE TABLE geo.transport_ligne (
  id_ligne   text PRIMARY KEY,                  -- ex. 'DDD_23', 'AFTU_57', 'BRT'
  operateur  text,                              -- Dakar Dem Dikk, AFTU, BRT...
  nom_ligne  text,
  terminus_a text,
  terminus_b text,
  geom       geometry(MultiLineString,4326)
);

CREATE TABLE geo.transport_arret (
  id_arret  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom_arret text,
  abri      boolean,
  geom      geometry(Point,4326) NOT NULL
);

CREATE TABLE geo.transport_ligne_arret (
  id_ligne text   REFERENCES geo.transport_ligne ON DELETE CASCADE,
  id_arret bigint REFERENCES geo.transport_arret ON DELETE CASCADE,
  ordre    smallint,
  PRIMARY KEY (id_ligne, id_arret)
);

CREATE TABLE geo.stationnement (
  id_stat     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_stat   text NOT NULL CHECK (type_stat IN ('PARKING','GARAGE','GARE_ROUTIERE','STATION_TAXI','STATIONNEMENT_RUE')),
  nom         text,
  capacite    integer,
  payant      boolean,
  geom        geometry(Geometry,4326) NOT NULL   -- point ou polygone
);

-- ---------------------------------------------------------------------
-- Environnement : zones inondables
-- ---------------------------------------------------------------------
CREATE TABLE geo.zone_inondable (
  id_zi        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  niveau_alea  text NOT NULL REFERENCES ref.niveau_alea,
  hauteur_max_cm integer,
  annee_obs    smallint,                        -- année de l'épisode observé
  source       text,                            -- relevé terrain, imagerie, ONAS...
  geom         geometry(MultiPolygon,4326) NOT NULL,
  surface_m2   numeric GENERATED ALWAYS AS (round(ST_Area(ST_Transform(geom,32628))::numeric,0)) STORED
);

-- ---------------------------------------------------------------------
-- Équipements et points remarquables
-- (écoles, collèges, daaras, santé, sport, parcs, bancs, aires de jeux, jardins...)
-- ---------------------------------------------------------------------
CREATE TABLE geo.equipement (
  id_equip     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_source    integer,                         -- identifiant d'origine (ex. pt_rmq.id)
  nom          text NOT NULL,
  type_equip   text NOT NULL REFERENCES ref.type_equipement,
  id_quart     text REFERENCES geo.quartier,
  adresse      text,
  telephone    text,
  horaires     text,
  gestionnaire text,
  capacite     integer,                         -- élèves, places...
  etat         text REFERENCES ref.etat DEFAULT 'INCONNU',
  description  text,
  photo_url    text,
  precision_m  numeric(6,1),                    -- précision de positionnement
  geom         geometry(Point,4326) NOT NULL,
  date_modif   timestamptz DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Statistiques de population (recensements officiels ANSD, enquêtes PRODEV4)
-- ---------------------------------------------------------------------
CREATE TABLE geo.stat_population (
  id_stat        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_quart       text NOT NULL REFERENCES geo.quartier,
  annee          smallint NOT NULL,
  source         text NOT NULL,                 -- 'ANSD RGPH-5', 'Enquête PRODEV4'...
  population     integer,
  nb_menages     integer,
  nb_hommes      integer,
  nb_femmes      integer,
  nb_0_14        integer,
  nb_15_24       integer,
  nb_25_59       integer,
  nb_60_plus     integer,
  UNIQUE (id_quart, annee, source)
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
CREATE INDEX ON geo.batiment (type_bat);
CREATE INDEX ON geo.equipement (type_equip);

CREATE TRIGGER trg_quartier_modif   BEFORE UPDATE ON geo.quartier   FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();
CREATE TRIGGER trg_batiment_modif   BEFORE UPDATE ON geo.batiment   FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();
CREATE TRIGGER trg_equipement_modif BEFORE UPDATE ON geo.equipement FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();

-- Rattachement automatique d'un équipement à son quartier
CREATE OR REPLACE FUNCTION geo.affecter_quartier() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id_quart IS NULL THEN
    SELECT q.id_quart INTO NEW.id_quart
    FROM geo.quartier q
    WHERE q.geom IS NOT NULL AND ST_Intersects(q.geom, NEW.geom)
    LIMIT 1;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_equipement_quartier BEFORE INSERT OR UPDATE OF geom ON geo.equipement
  FOR EACH ROW EXECUTE FUNCTION geo.affecter_quartier();
CREATE TRIGGER trg_batiment_quartier BEFORE INSERT OR UPDATE OF geom ON geo.batiment
  FOR EACH ROW EXECUTE FUNCTION geo.affecter_quartier();
