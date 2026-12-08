-- =====================================================================
-- PRODEV4 - 05 - Comptes utilisateurs, profils et journal d'audit
-- Mots de passe hachés en bcrypt (pgcrypto : crypt / gen_salt('bf'))
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS auth;
REVOKE ALL ON SCHEMA auth FROM PUBLIC;

-- Profils et permissions de la plateforme
CREATE TABLE ref.profil (
  code         text PRIMARY KEY,
  libelle      text NOT NULL,
  description  text,
  niveau       smallint NOT NULL,           -- hiérarchie : plus élevé = plus de droits
  permissions  text[] NOT NULL
);
INSERT INTO ref.profil VALUES
 ('RESIDENT', 'Résident', 'Habitant inscrit : signale, publie des annonces, suit ses demandes', 1,
   ARRAY['signalement.creer','annonce.creer','demande.creer','compte.lire_siens']),
 ('AGENT_TERRAIN', 'Agent de terrain', 'Enquêteur PRODEV4 : collecte du référentiel et du recensement', 2,
   ARRAY['signalement.creer','annonce.creer','demande.creer','compte.lire_siens','referentiel.editer','recensement.editer','signalement.lire_tout']),
 ('OPERATEUR_QSAFE', 'Opérateur Qsafe', 'Supervision des caméras et tenue du journal de sécurité', 2,
   ARRAY['signalement.creer','compte.lire_siens','camera.superviser','incident.creer','signalement.lire_tout']),
 ('GESTIONNAIRE', 'Gestionnaire PRODEV4', 'Responsable : modère signalements et annonces, traite les demandes, gère agenda et photothèque', 3,
   ARRAY['signalement.creer','annonce.creer','demande.creer','compte.lire_siens','signalement.lire_tout','signalement.moderer',
         'annonce.moderer','demande.traiter','agenda.editer','phototheque.editer','camera.superviser','incident.creer',
         'tableau_de_bord.lire','referentiel.editer']),
 ('PARTENAIRE_MAIRIE', 'Partenaire mairie / régie', 'Services municipaux et régies de quartier : reçoivent et clôturent les signalements transmis', 3,
   ARRAY['compte.lire_siens','signalement.lire_tout','signalement.traiter','tableau_de_bord.lire']),
 ('ADMINISTRATEUR', 'Administrateur', 'Toutes les permissions, gestion des comptes et des profils', 9,
   ARRAY['*']);

CREATE TABLE auth.utilisateur (
  id_utilisateur  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text UNIQUE,
  telephone       text UNIQUE,
  nom_complet     text NOT NULL,
  mot_de_passe    text NOT NULL,             -- hachage bcrypt
  profil          text NOT NULL DEFAULT 'RESIDENT' REFERENCES ref.profil,
  id_quart        text REFERENCES geo.quartier,
  num_villa       text,
  actif           boolean NOT NULL DEFAULT true,
  statut_compte   text NOT NULL DEFAULT 'EN_ATTENTE' CHECK (statut_compte IN ('EN_ATTENTE','VALIDE','SUSPENDU')),
  valide_par      uuid,
  date_validation timestamptz,
  email_verifie   boolean NOT NULL DEFAULT false,
  date_creation   timestamptz NOT NULL DEFAULT now(),
  derniere_connexion timestamptz,
  tentatives_echouees smallint NOT NULL DEFAULT 0,
  bloque_jusqua   timestamptz,
  CHECK (email IS NOT NULL OR telephone IS NOT NULL)
);

CREATE TABLE auth.journal (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  date_evt    timestamptz NOT NULL DEFAULT now(),
  id_utilisateur uuid REFERENCES auth.utilisateur ON DELETE SET NULL,
  action      text NOT NULL,                  -- 'connexion', 'signalement.statut', 'annonce.publier'...
  objet       text,                           -- référence de l'objet
  details     jsonb
);
CREATE INDEX ON auth.journal (date_evt DESC);

-- Liens vers les auteurs
ALTER TABLE citoyen.annonce     ADD CONSTRAINT fk_annonce_auteur     FOREIGN KEY (id_auteur)  REFERENCES auth.utilisateur ON DELETE SET NULL;
ALTER TABLE citoyen.demande     ADD CONSTRAINT fk_demande_auteur     FOREIGN KEY (id_auteur)  REFERENCES auth.utilisateur ON DELETE SET NULL;
ALTER TABLE citoyen.demande     ADD CONSTRAINT fk_demande_traite     FOREIGN KEY (traite_par) REFERENCES auth.utilisateur ON DELETE SET NULL;
ALTER TABLE citoyen.signalement ADD CONSTRAINT fk_signalement_auteur FOREIGN KEY (id_auteur)  REFERENCES auth.utilisateur ON DELETE SET NULL;
ALTER TABLE citoyen.signalement ADD CONSTRAINT fk_signalement_traite FOREIGN KEY (traite_par) REFERENCES auth.utilisateur ON DELETE SET NULL;
ALTER TABLE citoyen.incident_securite ADD CONSTRAINT fk_incident_operateur FOREIGN KEY (operateur) REFERENCES auth.utilisateur ON DELETE SET NULL;

-- Création d'un compte (mot de passe haché côté base)
CREATE OR REPLACE FUNCTION auth.creer_utilisateur(
  p_nom text, p_mdp text, p_email text DEFAULT NULL, p_tel text DEFAULT NULL,
  p_profil text DEFAULT 'RESIDENT', p_quart text DEFAULT NULL, p_villa text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  IF length(p_mdp) < 8 THEN RAISE EXCEPTION 'Le mot de passe doit contenir au moins 8 caractères'; END IF;
  INSERT INTO auth.utilisateur (nom_complet, mot_de_passe, email, telephone, profil, id_quart, num_villa, statut_compte)
  VALUES (p_nom, crypt(p_mdp, gen_salt('bf', 10)), lower(nullif(p_email,'')), nullif(p_tel,''), p_profil, p_quart, p_villa,
          CASE WHEN p_profil = 'RESIDENT' THEN 'EN_ATTENTE' ELSE 'VALIDE' END)
  RETURNING id_utilisateur INTO v;
  RETURN v;
END $$;

-- Vérification des identifiants (email ou téléphone) avec verrouillage après 5 échecs
CREATE OR REPLACE FUNCTION auth.verifier(p_identifiant text, p_mdp text)
RETURNS TABLE (id_utilisateur uuid, nom_complet text, profil text, permissions text[], statut_compte text)
LANGUAGE plpgsql AS $$
DECLARE u auth.utilisateur;
BEGIN
  SELECT * INTO u FROM auth.utilisateur
  WHERE (email = lower(p_identifiant) OR telephone = p_identifiant) AND actif;
  IF NOT FOUND THEN RETURN; END IF;
  IF u.statut_compte = 'SUSPENDU' THEN
    RAISE EXCEPTION 'Ce compte est suspendu. Contactez l''équipe PRODEV4.';
  END IF;
  IF u.bloque_jusqua IS NOT NULL AND u.bloque_jusqua > now() THEN
    RAISE EXCEPTION 'Compte temporairement bloqué. Réessayez dans quelques minutes.';
  END IF;
  IF u.mot_de_passe = crypt(p_mdp, u.mot_de_passe) THEN
    UPDATE auth.utilisateur SET derniere_connexion = now(), tentatives_echouees = 0, bloque_jusqua = NULL
    WHERE auth.utilisateur.id_utilisateur = u.id_utilisateur;
    INSERT INTO auth.journal (id_utilisateur, action) VALUES (u.id_utilisateur, 'connexion');
    -- compte en attente de validation : droits réduits (signaler, faire une demande, consulter son espace)
    RETURN QUERY SELECT u.id_utilisateur, u.nom_complet, u.profil,
      CASE WHEN u.statut_compte = 'VALIDE' THEN p.permissions
           ELSE ARRAY['compte.lire_siens','signalement.creer','demande.creer'] END,
      u.statut_compte
    FROM ref.profil p WHERE p.code = u.profil;
  ELSE
    UPDATE auth.utilisateur SET tentatives_echouees = tentatives_echouees + 1,
      bloque_jusqua = CASE WHEN tentatives_echouees + 1 >= 5 THEN now() + interval '15 minutes' END
    WHERE auth.utilisateur.id_utilisateur = u.id_utilisateur;
  END IF;
END $$;
