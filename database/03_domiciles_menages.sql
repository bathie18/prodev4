-- =====================================================================
-- PRODEV4 - 03 - Recensement des domiciles (table des bâtiments / maisons)
-- Schéma « menage » : données personnelles, accès restreint.
-- Loi sénégalaise n° 2008-12 sur les données à caractère personnel (CDP) :
-- consentement des habitants, finalité déclarée, accès limité.
-- =====================================================================

CREATE TABLE menage.domicile (
  id_dom                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,  -- identifiant unique du domicile
  id_quart               text NOT NULL REFERENCES geo.quartier,             -- ex. 'parc_ass_04'
  id_bat                 bigint REFERENCES geo.batiment ON DELETE SET NULL, -- emprise bâtie liée (optionnel)
  num_villa              text NOT NULL,                                     -- numéro de la villa
  type_dom               text REFERENCES ref.type_domicile,                 -- terrasse / R+1 / R+2 ...
  annee_construction     smallint CHECK (annee_construction BETWEEN 1950 AND 2100),
  presence_commerce      char(1) NOT NULL DEFAULT 'N' CHECK (presence_commerce IN ('O','N')),
  type_commerce          text REFERENCES ref.type_commerce,
  proprio                text,                                              -- nom et prénom du propriétaire
  location               char(1) CHECK (location  IN ('O','N')),            -- habitation (en partie) louée
  locataires             char(1) CHECK (locataires IN ('O','N')),           -- présence de locataires
  nbr_residants          smallint CHECK (nbr_residants  >= 0),
  nbr_locataires         smallint CHECK (nbr_locataires >= 0),
  nbr_enfants            smallint CHECK (nbr_enfants    >= 0),
  nbr_femmes             smallint CHECK (nbr_femmes     >= 0),
  nbr_hommes             smallint CHECK (nbr_hommes     >= 0),
  nbr_pers_active        smallint CHECK (nbr_pers_active >= 0),            -- personnes qui travaillent
  nbr_etudiants          smallint CHECK (nbr_etudiants  >= 0),
  nbr_bac                smallint CHECK (nbr_bac        >= 0),              -- candidats au BAC
  nbr_bfem               smallint CHECK (nbr_bfem       >= 0),              -- candidats au BFEM
  nbr_cm2                smallint CHECK (nbr_cm2        >= 0),              -- élèves de CM2 (CFEE)
  nbr_avec_activite_rem  smallint CHECK (nbr_avec_activite_rem >= 0),      -- activité rémunérée avec employeur
  salaire_moyen          text REFERENCES ref.tranche_salaire,               -- tranche de revenu moyen
  nbr_chomeurs           smallint CHECK (nbr_chomeurs  >= 0),               -- personnes en recherche d'emploi (programmes d'insertion)
  nbr_handicap           smallint CHECK (nbr_handicap  >= 0),               -- personnes en situation de handicap (accessibilité, aides)
  -- métadonnées d'enquête
  consentement           boolean NOT NULL DEFAULT false,                    -- accord du ménage pour l'enquête
  enqueteur              text,
  date_enquete           date DEFAULT current_date,
  observations           text,
  geom                   geometry(Point,4326),                              -- position de l'entrée de la villa
  date_modif             timestamptz DEFAULT now(),

  UNIQUE (id_quart, num_villa),
  CONSTRAINT commerce_coherent CHECK (presence_commerce = 'O' OR type_commerce IS NULL),
  CONSTRAINT locataires_coherent CHECK (locataires = 'O' OR coalesce(nbr_locataires,0) = 0),
  CONSTRAINT effectifs_coherents CHECK (
    nbr_residants IS NULL OR (
      coalesce(nbr_femmes,0) + coalesce(nbr_hommes,0) <= nbr_residants
      AND coalesce(nbr_enfants,0)     <= nbr_residants
      AND coalesce(nbr_pers_active,0) <= nbr_residants
      AND coalesce(nbr_locataires,0)  <= nbr_residants))
);

COMMENT ON TABLE  menage.domicile IS 'Fiche de recensement par domicile (villa) - PRODEV4.';
COMMENT ON COLUMN menage.domicile.location   IS 'O si l''habitation est (en partie) mise en location, N sinon.';
COMMENT ON COLUMN menage.domicile.locataires IS 'O si des locataires résident dans la maison, N sinon.';
COMMENT ON COLUMN menage.domicile.nbr_cm2    IS 'Nombre d''enfants qui passent le CM2 (examen CFEE / entrée en 6e).';

CREATE INDEX ON menage.domicile USING gist (geom);
CREATE INDEX ON menage.domicile (id_quart);
CREATE TRIGGER trg_domicile_modif BEFORE UPDATE ON menage.domicile
  FOR EACH ROW EXECUTE FUNCTION ref.maj_date_modif();

-- Commerces multiples dans une même maison (un domicile peut avoir plusieurs locaux)
CREATE TABLE menage.local_commercial (
  id_local       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_dom         bigint NOT NULL REFERENCES menage.domicile ON DELETE CASCADE,
  type_commerce  text NOT NULL REFERENCES ref.type_commerce,
  enseigne       text,
  exploitant     text,
  ouvert_public  boolean DEFAULT true
);

-- Vue « à plat » restituant exactement la structure de la fiche de collecte
CREATE OR REPLACE VIEW menage.v_fiche_domicile AS
SELECT q.id_quart, q.nom_quart, q.comm_quart, q.nom_chef_quart, q.adr_chef_quart,
       d.id_dom, d.num_villa, d.type_dom, d.annee_construction AS "année_construction",
       d.presence_commerce, d.type_commerce, d.proprio, d.location, d.locataires,
       d.nbr_residants, d.nbr_locataires, d.nbr_enfants, d.nbr_femmes, d.nbr_hommes,
       d.nbr_pers_active, d.nbr_etudiants, d.nbr_bac, d.nbr_bfem, d.nbr_cm2,
       d.nbr_avec_activite_rem, ts.libelle AS salaire_moyen, d.geom
FROM menage.domicile d
JOIN geo.quartier q USING (id_quart)
LEFT JOIN ref.tranche_salaire ts ON ts.code = d.salaire_moyen;
