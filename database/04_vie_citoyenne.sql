-- =====================================================================
-- PRODEV4 - 04 - Vie citoyenne : signalements, agenda, projets/programmes
-- =====================================================================

-- ---------------------------------------------------------------------
-- Signalements des habitants
-- ---------------------------------------------------------------------
CREATE TABLE citoyen.signalement (
  id_sig        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference     text UNIQUE,                         -- ex. SIG-2026-00042 (générée)
  type_sig      text NOT NULL REFERENCES ref.type_signalement,
  titre         text,
  description   text NOT NULL CHECK (length(description) BETWEEN 5 AND 2000),
  adresse       text,
  photo_url     text,
  contact_nom   text,                                -- facultatif, jamais publié
  contact_tel   text,                                -- facultatif, jamais publié
  statut        text NOT NULL DEFAULT 'NOUVEAU' REFERENCES ref.statut_signalement,
  commentaire_moderation text,
  id_quart      text REFERENCES geo.quartier,
  nb_soutiens   integer NOT NULL DEFAULT 0,          -- « moi aussi je l'ai constaté »
  source        text NOT NULL DEFAULT 'WEB' CHECK (source IN ('WEB','MOBILE','TERRAIN','TELEPHONE')),
  date_creation timestamptz NOT NULL DEFAULT now(),
  date_modif    timestamptz DEFAULT now(),
  date_resolution timestamptz,
  geom          geometry(Point,4326) NOT NULL
);
CREATE INDEX ON citoyen.signalement USING gist (geom);
CREATE INDEX ON citoyen.signalement (statut, type_sig);

CREATE SEQUENCE citoyen.signalement_num;

CREATE OR REPLACE FUNCTION citoyen.signalement_avant_insert() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.reference IS NULL THEN
    NEW.reference := 'SIG-' || to_char(now(),'YYYY') || '-' ||
                     lpad(nextval('citoyen.signalement_num')::text, 5, '0');
  END IF;
  IF NEW.id_quart IS NULL THEN
    SELECT q.id_quart INTO NEW.id_quart FROM geo.quartier q
    WHERE q.geom IS NOT NULL AND ST_Intersects(q.geom, NEW.geom) LIMIT 1;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_signalement_insert BEFORE INSERT ON citoyen.signalement
  FOR EACH ROW EXECUTE FUNCTION citoyen.signalement_avant_insert();

CREATE OR REPLACE FUNCTION citoyen.signalement_avant_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.date_modif := now();
  IF NEW.statut = 'RESOLU' AND OLD.statut <> 'RESOLU' THEN
    NEW.date_resolution := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_signalement_update BEFORE UPDATE ON citoyen.signalement
  FOR EACH ROW EXECUTE FUNCTION citoyen.signalement_avant_update();

-- Historique des changements de statut (traçabilité)
CREATE TABLE citoyen.signalement_historique (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_sig      uuid NOT NULL REFERENCES citoyen.signalement ON DELETE CASCADE,
  ancien      text,
  nouveau     text NOT NULL,
  commentaire text,
  auteur      text DEFAULT current_user,
  date_evt    timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION citoyen.tracer_statut() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.statut IS DISTINCT FROM OLD.statut THEN
    INSERT INTO citoyen.signalement_historique (id_sig, ancien, nouveau, commentaire)
    VALUES (NEW.id_sig, CASE WHEN TG_OP = 'UPDATE' THEN OLD.statut END, NEW.statut, NEW.commentaire_moderation);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER trg_signalement_histo AFTER INSERT OR UPDATE ON citoyen.signalement
  FOR EACH ROW EXECUTE FUNCTION citoyen.tracer_statut();

-- ---------------------------------------------------------------------
-- Programmes et projets
-- ---------------------------------------------------------------------
CREATE TABLE citoyen.programme (
  code          text PRIMARY KEY,                    -- ex. 'QHEALTH', 'BOUTIQUE_SOLIDAIRE'
  nom           text NOT NULL,
  sous_titre    text,
  pole          text NOT NULL CHECK (pole IN ('SANTE','SOLIDARITE','EDUCATION_NUMERIQUE','ENVIRONNEMENT','SECURITE','ECONOMIE','EVENEMENTIEL')),
  statut        text NOT NULL CHECK (statut IN ('REALISE','EN_COURS','A_VENIR')),
  frequence     text,                                -- mensuel, annuel, ponctuel...
  description   text,
  objectifs     text[],
  public_cible  text,
  indicateur    text,                                -- indicateur clé de suivi
  valeur_cible  numeric,
  valeur_actuelle numeric,
  budget_fcfa   bigint,
  ordre         smallint
);

-- Besoins en matériel / dons attendus (ex. acquisition de matériel médical)
CREATE TABLE citoyen.besoin_materiel (
  id_besoin    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_prog    text NOT NULL REFERENCES citoyen.programme,
  designation  text NOT NULL,                        -- échographe, béquilles, fauteuil roulant...
  quantite_visee integer,
  quantite_obtenue integer DEFAULT 0,
  cout_unitaire_fcfa bigint,
  priorite     smallint CHECK (priorite BETWEEN 1 AND 3)
);

-- Inscriptions de ménages aux programmes (boutique solidaire, kit scolaire, ticket santé...)
CREATE TABLE menage.inscription_programme (
  id_inscr     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_dom       bigint NOT NULL REFERENCES menage.domicile ON DELETE CASCADE,
  code_prog    text NOT NULL REFERENCES citoyen.programme,
  date_inscr   date NOT NULL DEFAULT current_date,
  nb_beneficiaires smallint,
  actif        boolean NOT NULL DEFAULT true,
  UNIQUE (id_dom, code_prog)
);

-- Distributions (kit alimentaire mensuel, kit scolaire, tickets santé émis...)
CREATE TABLE menage.distribution (
  id_distrib   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_inscr     bigint NOT NULL REFERENCES menage.inscription_programme ON DELETE CASCADE,
  date_distrib date NOT NULL DEFAULT current_date,
  nature       text NOT NULL,                        -- 'Kit alimentaire', 'Kit scolaire', 'Ticket santé'
  numero_ticket text UNIQUE,                         -- reçu ticket santé
  valeur_fcfa  integer,
  remarque     text
);

-- ---------------------------------------------------------------------
-- Agenda (actualités passées et à venir)
-- ---------------------------------------------------------------------
CREATE TABLE citoyen.evenement (
  id_evt       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug         text UNIQUE NOT NULL,
  titre        text NOT NULL,
  code_prog    text REFERENCES citoyen.programme,
  categorie    text NOT NULL,
  date_debut   timestamptz NOT NULL,
  date_fin     timestamptz,
  lieu         text,
  resume       text,
  contenu      text,
  image_url    text,
  lien         text,
  publie       boolean NOT NULL DEFAULT true,
  geom         geometry(Point,4326),
  CHECK (date_fin IS NULL OR date_fin >= date_debut)
);
CREATE INDEX ON citoyen.evenement (date_debut);
CREATE INDEX ON citoyen.evenement USING gist (geom);

-- Partenaires et soutiens
CREATE TABLE citoyen.partenaire (
  id_part   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom       text NOT NULL,
  type_part text CHECK (type_part IN ('COLLECTIVITE','ETAT','ENTREPRISE','ONG','ASSOCIATION','DIASPORA','PARTICULIER')),
  site_web  text,
  logo_url  text
);
CREATE TABLE citoyen.programme_partenaire (
  code_prog text   REFERENCES citoyen.programme ON DELETE CASCADE,
  id_part   bigint REFERENCES citoyen.partenaire ON DELETE CASCADE,
  role      text,
  PRIMARY KEY (code_prog, id_part)
);

-- =====================================================================
-- V2 - Petites annonces, photothèque, demandes en ligne, journal Qsafe
-- =====================================================================

-- ---------------------------------------------------------------------
-- Petites annonces (commerces du quartier, articles à vendre, services)
-- ---------------------------------------------------------------------
CREATE TABLE citoyen.annonce (
  id_annonce     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference      text UNIQUE,
  type_annonce   text NOT NULL CHECK (type_annonce IN ('COMMERCE','VENTE','SERVICE','RECHERCHE')),
  rubrique       text NOT NULL CHECK (rubrique IN ('ALIMENTATION','MODE_BEAUTE','MAISON','ELECTRONIQUE','VEHICULES','SCOLAIRE','ARTISANAT','RESTAURATION','SERVICES','AUTRE')),
  titre          text NOT NULL CHECK (length(titre) BETWEEN 4 AND 90),
  description    text NOT NULL CHECK (length(description) BETWEEN 10 AND 1500),
  prix_fcfa      integer CHECK (prix_fcfa >= 0),
  prix_negociable boolean DEFAULT false,
  etat_article   text CHECK (etat_article IN ('NEUF','TRES_BON','BON','USAGE')),
  nom_contact    text NOT NULL,
  telephone      text NOT NULL,
  whatsapp       boolean DEFAULT true,
  adresse        text,                              -- ex. 'Villa 312, Unité 04'
  horaires       text,                              -- commerces
  photos         text[] DEFAULT '{}',
  id_auteur      uuid,                              -- auth.utilisateur (FK ajoutée en 05)
  statut         text NOT NULL DEFAULT 'EN_ATTENTE' CHECK (statut IN ('EN_ATTENTE','PUBLIEE','REFUSEE','EXPIREE','VENDUE','RETIREE')),
  motif_refus    text,
  nb_vues        integer NOT NULL DEFAULT 0,
  date_creation  timestamptz NOT NULL DEFAULT now(),
  date_publication timestamptz,
  date_expiration  date,
  geom           geometry(Point,4326),              -- facultatif (commerce)
  CHECK (type_annonce <> 'VENTE' OR prix_fcfa IS NOT NULL)
);
CREATE INDEX ON citoyen.annonce (statut, type_annonce);
CREATE SEQUENCE citoyen.annonce_num;

CREATE OR REPLACE FUNCTION citoyen.annonce_avant() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.reference IS NULL THEN
    NEW.reference := 'ANN-' || to_char(now(),'YYYY') || '-' || lpad(nextval('citoyen.annonce_num')::text, 5, '0');
  END IF;
  IF NEW.statut = 'PUBLIEE' AND (TG_OP = 'INSERT' OR OLD.statut <> 'PUBLIEE') THEN
    NEW.date_publication := now();
    NEW.date_expiration  := coalesce(NEW.date_expiration, current_date + 30);   -- 30 jours de parution
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_annonce BEFORE INSERT OR UPDATE ON citoyen.annonce
  FOR EACH ROW EXECUTE FUNCTION citoyen.annonce_avant();

-- ---------------------------------------------------------------------
-- Photothèque
-- ---------------------------------------------------------------------
CREATE TABLE citoyen.album (
  slug         text PRIMARY KEY,
  titre        text NOT NULL,
  description  text,
  date_album   date,
  code_prog    text REFERENCES citoyen.programme,
  id_evt       bigint REFERENCES citoyen.evenement ON DELETE SET NULL,
  couverture   text,
  publie       boolean NOT NULL DEFAULT true,
  ordre        smallint
);
CREATE TABLE citoyen.photo (
  id_photo     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  album        text NOT NULL REFERENCES citoyen.album ON DELETE CASCADE,
  fichier      text NOT NULL,                       -- chemin de l'image
  vignette     text,
  legende      text,
  credit       text,
  date_prise   date,
  largeur      integer,
  hauteur      integer,
  ordre        smallint,
  publie       boolean NOT NULL DEFAULT true,
  consentement_image boolean NOT NULL DEFAULT true,  -- droit à l'image des personnes visibles
  geom         geometry(Point,4326)
);

-- ---------------------------------------------------------------------
-- Demandes en ligne (démarches PRODEV4) : données personnelles, non publiques
-- ---------------------------------------------------------------------
CREATE TABLE citoyen.demande (
  id_demande   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference    text UNIQUE,
  type_demande text NOT NULL CHECK (type_demande IN ('BOUTIQUE_SOLIDAIRE','TICKET_SANTE','KIT_SCOLAIRE','QHEALTH','INCLUSION_NUMERIQUE','TOLL_MI','BRADERIE_EXPOSANT','BENEVOLAT','DON','PARTENARIAT','AUTRE')),
  nom          text NOT NULL,
  telephone    text NOT NULL,
  email        text,
  id_quart     text REFERENCES geo.quartier,
  num_villa    text,
  nb_personnes smallint,
  message      text,
  id_auteur    uuid,
  statut       text NOT NULL DEFAULT 'RECUE' CHECK (statut IN ('RECUE','EN_COURS','ACCEPTEE','REFUSEE','CLOSE')),
  reponse      text,
  traite_par   uuid,
  date_creation timestamptz NOT NULL DEFAULT now(),
  date_modif   timestamptz DEFAULT now()
);
CREATE SEQUENCE citoyen.demande_num;
CREATE OR REPLACE FUNCTION citoyen.demande_avant() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.reference IS NULL THEN
    NEW.reference := 'DEM-' || to_char(now(),'YYYY') || '-' || lpad(nextval('citoyen.demande_num')::text, 5, '0');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_demande BEFORE INSERT ON citoyen.demande FOR EACH ROW EXECUTE FUNCTION citoyen.demande_avant();

-- ---------------------------------------------------------------------
-- Journal de supervision Qsafe (incidents, rondes)
-- ---------------------------------------------------------------------
CREATE TABLE citoyen.incident_securite (
  id_incident  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  date_evt     timestamptz NOT NULL DEFAULT now(),
  nature       text NOT NULL CHECK (nature IN ('RONDE','VOL','AGRESSION','RIXE','INCENDIE','ACCIDENT','VANDALISME','PANNE_CAMERA','AUTRE')),
  gravite      smallint NOT NULL DEFAULT 1 CHECK (gravite BETWEEN 1 AND 3),
  description  text NOT NULL,
  id_camera    bigint REFERENCES geo.camera ON DELETE SET NULL,
  suite_donnee text CHECK (suite_donnee IN ('AUCUNE','POLICE_PREVENUE','POMPIERS_PREVENUS','SAMU_PREVENU','MAIRIE_PREVENUE','RESOLU_SUR_PLACE')),
  operateur    uuid,
  geom         geometry(Point,4326)
);
CREATE INDEX ON citoyen.incident_securite (date_evt DESC);

-- signalement : plusieurs photos possibles
ALTER TABLE citoyen.signalement ADD COLUMN photos text[] DEFAULT '{}';
ALTER TABLE citoyen.signalement ADD COLUMN id_auteur uuid;
ALTER TABLE citoyen.signalement ADD COLUMN traite_par uuid;
