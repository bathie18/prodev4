-- =====================================================================
-- PRODEV4 - 06 - Vues publiques (schéma api) et rôles
-- Seules ces vues sont exposées à la plateforme web.
-- =====================================================================

CREATE OR REPLACE VIEW api.zone_intervention AS
SELECT id_zone, nom, quartiers, surface_ha, geom FROM geo.zone_intervention;

CREATE OR REPLACE VIEW api.quartiers AS
SELECT id_quart, nom_quart, comm_quart, nom_chef_quart, geom
FROM geo.quartier;

CREATE OR REPLACE VIEW api.equipements AS
SELECT e.id_equip, e.nom, e.type_equip, t.libelle AS type_libelle, t.famille, t.icone,
       e.id_quart, e.adresse, e.telephone, e.horaires, e.etat, e.description, e.photo_url, e.geom
FROM geo.equipement e JOIN ref.type_equipement t ON t.code = e.type_equip;

CREATE OR REPLACE VIEW api.batiments AS
SELECT b.id_bat, b.code_bat, b.id_quart, b.id_ilot, b.num_villa, b.type_bat, t.libelle AS type_libelle,
       b.plaque_adresse, b.usage_secondaire, b.nom, b.statut_occupation, b.nb_logements, b.presence_commerce,
       b.nb_niveaux, b.hauteur_m, b.type_toiture, b.materiau_murs, b.annee_construction, b.etat,
       b.fissures_visibles, b.raccord_electricite, b.raccord_eau, b.assainissement, b.acces_pmr,
       b.expose_inondation, b.surface_m2, b.fiabilite, b.donnees_fictives, b.geom
FROM geo.batiment b JOIN ref.type_batiment t ON t.code = b.type_bat;

CREATE OR REPLACE VIEW api.ilots AS
SELECT id_ilot, id_quart, donnees_fictives, geom FROM geo.ilot;

CREATE OR REPLACE VIEW api.voirie AS
SELECT v.id_voie, v.code_voie, v.nom_voie, v.nom_usage, v.classe, c.libelle AS classe_libelle, c.ordre,
       v.statut_juridique, v.gestionnaire, v.id_quart, v.largeur_chaussee_m, v.largeur_emprise_m, v.nb_voies,
       v.sens_circulation, v.revetement, v.etat, v.trottoirs, v.trottoirs_encombres, v.caniveau, v.eclairee,
       v.ralentisseurs, v.vitesse_limite_kmh, v.stationnement, v.ensablement, v.inondable,
       v.date_derniere_refection, v.longueur_m, v.fiabilite, v.donnees_fictives, v.geom
FROM geo.voirie v JOIN ref.classe_voie c ON c.code = v.classe;

CREATE OR REPLACE VIEW api.reseaux AS
SELECT r.id_troncon, r.code_troncon, r.type_reseau, t.libelle AS type_libelle, r.gestionnaire, r.mode_pose,
       r.materiau, r.section_mm2, r.tension_v, r.diametre_mm, r.pente_pct, r.annee_pose, r.etat, r.obstrue,
       r.date_dernier_curage, r.longueur_m, r.fiabilite, r.donnees_fictives, r.geom
FROM geo.reseau_troncon r JOIN ref.type_reseau t ON t.code = r.type_reseau;

CREATE OR REPLACE VIEW api.ouvrages AS
SELECT o.id_ouvrage, o.code_ouvrage, o.type_reseau, t.libelle AS type_libelle, o.nature, o.gestionnaire,
       o.puissance_kva, o.profondeur_m, o.couvercle, o.etat, o.obstrue, o.date_controle, o.fiabilite, o.donnees_fictives, o.geom
FROM geo.reseau_ouvrage o JOIN ref.type_reseau t ON t.code = o.type_reseau;

CREATE OR REPLACE VIEW api.eclairage AS
SELECT p.id_poteau, p.num_poteau, p.type_support, p.hauteur_m, p.usage, p.gestionnaire, p.lampadaire, p.nb_foyers,
       p.type_lampe, p.puissance_w, p.alimentation, p.etat_fonctionnement, p.etat_support, p.incline, p.cables_pendants,
       p.branchements_sauvages, p.date_pose, p.date_derniere_verif, v.code_voie, p.fiabilite, p.donnees_fictives, p.geom
FROM geo.poteau_electrique p LEFT JOIN geo.voirie v USING (id_voie);

CREATE OR REPLACE VIEW api.transport_lignes AS
SELECT id_ligne, operateur, numero, nom_ligne, terminus_a, terminus_b, couleur, frequence_min, donnees_fictives, geom
FROM geo.transport_ligne;

CREATE OR REPLACE VIEW api.transport_arrets AS
SELECT a.id_arret, a.nom_arret, a.abri, a.banc, a.eclaire,
       array_agg(la.id_ligne ORDER BY la.id_ligne) FILTER (WHERE la.id_ligne IS NOT NULL) AS lignes,
       a.donnees_fictives, a.geom
FROM geo.transport_arret a LEFT JOIN geo.transport_ligne_arret la USING (id_arret)
GROUP BY a.id_arret;

CREATE OR REPLACE VIEW api.stationnement AS
SELECT id_stat, type_stat, nom, exploitant, capacite, vehicules, revetement, payant, tarif_fcfa, tarif_unite,
       horaires, gardiennage, eclaire, activite, nuisances, etat, fiabilite, donnees_fictives, geom
FROM geo.stationnement;

CREATE OR REPLACE VIEW api.zones_inondables AS
SELECT z.id_zi, z.nom, z.niveau_alea, n.libelle AS alea_libelle, n.ordre, z.hauteur_max_cm, z.duree_stagnation_j,
       z.frequence, z.cause, z.annee_reference, z.nb_batiments_exposes, z.population_exposee_estimee,
       z.mesures_existantes, z.mesures_proposees, z.surface_m2, z.fiabilite, z.donnees_fictives, z.geom
FROM geo.zone_inondable z JOIN ref.niveau_alea n ON n.code = z.niveau_alea;

-- Caméras : position et statut seulement (jamais l'URL du flux)
CREATE OR REPLACE VIEW api.cameras AS
SELECT code_camera, nom, statut, donnees_fictives, geom FROM geo.camera WHERE statut <> 'EN_PROJET';

CREATE OR REPLACE VIEW api.arbres AS
SELECT id_arbre, code_arbre, id_quart, espece, campagne, date_plantation, partenaire, protection, etat, hauteur_m,
       tronc_peint, date_derniere_visite, fiabilite, donnees_fictives, geom
FROM geo.arbre;   -- le parrain (nom du riverain) n'est pas publié

CREATE OR REPLACE VIEW api.parcelles AS
SELECT id_parcelle, code_parcelle, id_quart, id_ilot, num_lot, statut_foncier, usage, surface_m2, fiabilite, donnees_fictives, geom
FROM geo.parcelle;   -- le n° de titre foncier reste réservé aux gestionnaires

CREATE OR REPLACE VIEW api.ecoles AS
SELECT e.id_equip, e.nom, e.type_equip, s.statut, s.niveaux, s.nb_classes, s.effectif_total, s.effectif_filles,
       s.nb_enseignants, s.toilettes_fonctionnelles, s.point_eau, s.electricite, s.bibliotheque, s.aire_de_jeux,
       s.cantine, s.annee_scolaire, e.geom
FROM geo.equipement e JOIN geo.etablissement_scolaire s USING (id_equip);

-- Synthèse du référentiel (tableau de bord public)
CREATE OR REPLACE VIEW api.synthese_referentiel AS
SELECT
  (SELECT count(*) FROM geo.batiment)                                           AS nb_batiments,
  (SELECT count(*) FROM geo.batiment WHERE expose_inondation IS NOT NULL)       AS nb_batiments_inondables,
  (SELECT round(sum(longueur_m)/1000,2) FROM geo.voirie)                        AS km_voirie,
  (SELECT round(100.0*sum(longueur_m) FILTER (WHERE etat='MAUVAIS')/nullif(sum(longueur_m),0),1) FROM geo.voirie) AS pct_voirie_mauvais_etat,
  (SELECT count(*) FROM geo.poteau_electrique WHERE lampadaire)                 AS nb_lampadaires,
  (SELECT count(*) FROM geo.poteau_electrique WHERE lampadaire AND etat_fonctionnement <> 'ALLUME') AS nb_lampadaires_defaillants,
  (SELECT count(*) FROM geo.reseau_ouvrage WHERE obstrue)                       AS nb_ouvrages_obstrues,
  (SELECT count(*) FROM geo.camera WHERE statut = 'EN_LIGNE')                   AS nb_cameras_en_ligne,
  (SELECT count(*) FROM geo.arbre WHERE etat NOT IN ('ABATTU'))                 AS nb_arbres,
  (SELECT round(100.0*count(*) FILTER (WHERE etat IN ('VIVANT','FRAGILE'))/nullif(count(*) FILTER (WHERE etat <> 'REMPLACE'),0),1) FROM geo.arbre) AS pct_arbres_vivants,
  (SELECT round(100.0*count(*) FILTER (WHERE plaque_adresse='POSEE')/nullif(count(*) FILTER (WHERE type_bat='HABITATION'),0),1) FROM geo.batiment WHERE type_bat='HABITATION') AS pct_plaques_posees,
  (SELECT bool_or(donnees_fictives) FROM geo.batiment)                          AS contient_donnees_fictives;

-- Signalements : sans coordonnées du déclarant, rejetés masqués
CREATE OR REPLACE VIEW api.signalements AS
SELECT s.id_sig, s.reference, s.type_sig, t.libelle AS type_libelle, t.couleur,
       s.titre, s.description, s.adresse, s.photo_url, s.photos, s.statut, st.libelle AS statut_libelle,
       s.id_quart, s.nb_soutiens, s.date_creation, s.date_resolution, s.geom
FROM citoyen.signalement s
JOIN ref.type_signalement t ON t.code = s.type_sig
JOIN ref.statut_signalement st ON st.code = s.statut
WHERE s.statut <> 'REJETE';

CREATE OR REPLACE VIEW api.evenements AS
SELECT e.id_evt, e.slug, e.titre, e.code_prog, p.nom AS programme, e.categorie,
       e.date_debut, e.date_fin, e.lieu, e.resume, e.image_url, e.lien,
       (coalesce(e.date_fin, e.date_debut) < now()) AS passe, e.geom
FROM citoyen.evenement e LEFT JOIN citoyen.programme p ON p.code = e.code_prog
WHERE e.publie;

-- Petites annonces publiées et non expirées (le téléphone est public : choix de l'annonceur)
CREATE OR REPLACE VIEW api.annonces AS
SELECT id_annonce, reference, type_annonce, rubrique, titre, description, prix_fcfa, prix_negociable, etat_article,
       nom_contact, telephone, whatsapp, adresse, horaires, photos, nb_vues, date_publication, date_expiration, geom
FROM citoyen.annonce
WHERE statut = 'PUBLIEE' AND (date_expiration IS NULL OR date_expiration >= current_date);

CREATE OR REPLACE VIEW api.albums AS
SELECT a.slug, a.titre, a.description, a.date_album, a.code_prog, a.couverture, a.ordre,
       count(p.id_photo) AS nb_photos
FROM citoyen.album a LEFT JOIN citoyen.photo p ON p.album = a.slug AND p.publie
WHERE a.publie GROUP BY a.slug;

CREATE OR REPLACE VIEW api.photos AS
SELECT id_photo, album, fichier, vignette, legende, credit, date_prise, largeur, hauteur, ordre
FROM citoyen.photo WHERE publie AND consentement_image;

CREATE OR REPLACE VIEW api.programmes AS
SELECT code, nom, sous_titre, pole, statut, frequence, description, objectifs, public_cible,
       indicateur, valeur_cible, valeur_actuelle, ordre
FROM citoyen.programme;

-- Statistiques agrégées par quartier, calculées depuis le recensement.
-- Secret statistique : rien n'est publié sous 5 domiciles enquêtés.
CREATE OR REPLACE VIEW api.stats_quartier AS
SELECT q.id_quart, q.nom_quart,
       count(d.id_dom)                         AS nb_domiciles,
       sum(d.nbr_residants)                    AS population_recensee,
       round(avg(d.nbr_residants),1)           AS taille_moy_menage,
       sum(d.nbr_femmes)                       AS nb_femmes,
       sum(d.nbr_hommes)                       AS nb_hommes,
       sum(d.nbr_enfants)                      AS nb_enfants,
       sum(d.nbr_etudiants)                    AS nb_etudiants,
       sum(d.nbr_bac)                          AS candidats_bac,
       sum(d.nbr_bfem)                         AS candidats_bfem,
       sum(d.nbr_cm2)                          AS eleves_cm2,
       sum(d.nbr_pers_active)                  AS nb_actifs,
       sum(d.nbr_avec_activite_rem)            AS nb_salaries,
       count(*) FILTER (WHERE d.presence_commerce = 'O') AS nb_domiciles_avec_commerce,
       count(*) FILTER (WHERE d.locataires = 'O')        AS nb_domiciles_avec_locataires,
       round(100.0 * count(*) FILTER (WHERE d.salaire_moyen IN ('T1','T2')) / nullif(count(d.salaire_moyen),0),1)
                                               AS pct_revenu_modeste,
       q.geom
FROM geo.quartier q
JOIN menage.domicile d USING (id_quart)
GROUP BY q.id_quart
HAVING count(d.id_dom) >= 5;

-- Densité de signalements par type (tableau de bord)
CREATE OR REPLACE VIEW api.bilan_signalements AS
SELECT t.code AS type_sig, t.libelle, t.couleur,
       count(s.id_sig)                                   AS total,
       count(s.id_sig) FILTER (WHERE s.statut = 'RESOLU') AS resolus,
       round(avg(EXTRACT(epoch FROM (s.date_resolution - s.date_creation))/86400)::numeric,1) AS delai_moyen_jours
FROM ref.type_signalement t
LEFT JOIN citoyen.signalement s ON s.type_sig = t.code AND s.statut <> 'REJETE'
GROUP BY t.code, t.libelle, t.couleur;

-- ---------------------------------------------------------------------
-- Dépôt d'un signalement depuis le web (seul point d'écriture public)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION api.creer_signalement(
  p_type text, p_description text, p_lon double precision, p_lat double precision,
  p_titre text DEFAULT NULL, p_adresse text DEFAULT NULL, p_photo_url text DEFAULT NULL,
  p_contact_nom text DEFAULT NULL, p_contact_tel text DEFAULT NULL,
  p_photos text[] DEFAULT '{}', p_auteur uuid DEFAULT NULL)
RETURNS TABLE (id_sig uuid, reference text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = citoyen, geo, ref, public AS $$
DECLARE
  g geometry := ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM ref.type_signalement WHERE code = p_type) THEN
    RAISE EXCEPTION 'Type de signalement inconnu : %', p_type;
  END IF;
  -- tolérance de 300 m autour du périmètre PRODEV4
  IF NOT EXISTS (SELECT 1 FROM geo.zone_intervention z
                 WHERE ST_DWithin(z.geom::geography, g::geography, 300)) THEN
    RAISE EXCEPTION 'Le point signalé est hors du périmètre PRODEV4';
  END IF;
  IF coalesce(array_length(p_photos,1),0) > 4 THEN RAISE EXCEPTION 'Quatre photos au maximum'; END IF;
  RETURN QUERY
  INSERT INTO citoyen.signalement (type_sig, description, titre, adresse, photo_url, photos, contact_nom, contact_tel, id_auteur, geom)
  VALUES (p_type, p_description, p_titre, p_adresse, coalesce(p_photo_url, p_photos[1]), coalesce(p_photos,'{}'), p_contact_nom, p_contact_tel, p_auteur, g)
  RETURNING signalement.id_sig, signalement.reference;
END $$;

-- Suivi public d'un signalement par sa référence (sans données personnelles)
CREATE OR REPLACE FUNCTION api.suivre_signalement(p_reference text)
RETURNS TABLE (reference text, type_libelle text, statut text, statut_libelle text, date_creation timestamptz,
               date_resolution timestamptz, commentaire text, historique json)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = citoyen, ref AS $$
  SELECT s.reference, t.libelle, s.statut, st.libelle, s.date_creation, s.date_resolution, s.commentaire_moderation,
         (SELECT json_agg(json_build_object('statut', h.nouveau, 'date', h.date_evt) ORDER BY h.date_evt)
          FROM citoyen.signalement_historique h WHERE h.id_sig = s.id_sig)
  FROM citoyen.signalement s
  JOIN ref.type_signalement t ON t.code = s.type_sig
  JOIN ref.statut_signalement st ON st.code = s.statut
  WHERE s.reference = upper(trim(p_reference));
$$;

CREATE OR REPLACE FUNCTION api.soutenir_signalement(p_id uuid) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = citoyen AS $$
  UPDATE citoyen.signalement SET nb_soutiens = nb_soutiens + 1
  WHERE id_sig = p_id RETURNING nb_soutiens;
$$;

-- ---------------------------------------------------------------------
-- Rôles
--   prodev4_web   : lecture des vues publiques + dépôt de signalement
--   prodev4_agent : saisie terrain (référentiel + recensement)
--   prodev4_admin : administration complète
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'prodev4_web')   THEN CREATE ROLE prodev4_web NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'prodev4_agent') THEN CREATE ROLE prodev4_agent NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'prodev4_admin') THEN CREATE ROLE prodev4_admin NOLOGIN; END IF;
END $$;

REVOKE ALL ON SCHEMA menage FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA api FROM PUBLIC;

GRANT USAGE ON SCHEMA api, ref TO prodev4_web;
GRANT SELECT ON ALL TABLES IN SCHEMA api TO prodev4_web;
GRANT SELECT ON ALL TABLES IN SCHEMA ref TO prodev4_web;
GRANT EXECUTE ON FUNCTION api.creer_signalement(text,text,double precision,double precision,text,text,text,text,text,text[],uuid),
                          api.soutenir_signalement(uuid), api.suivre_signalement(text) TO prodev4_web;

GRANT prodev4_web TO prodev4_agent;
GRANT USAGE ON SCHEMA geo, menage, citoyen TO prodev4_agent;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA geo, menage, citoyen TO prodev4_agent;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA geo, menage, citoyen TO prodev4_agent;

GRANT prodev4_agent TO prodev4_admin;
GRANT ALL ON ALL TABLES IN SCHEMA ref, geo, menage, citoyen TO prodev4_admin;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA ref, geo, menage, citoyen TO prodev4_admin;

-- Rôle de service de l'API : applique lui-même les profils (ref.profil)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'prodev4_service') THEN CREATE ROLE prodev4_service NOLOGIN; END IF;
END $$;
GRANT prodev4_admin TO prodev4_service;
GRANT USAGE ON SCHEMA auth TO prodev4_service;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA auth TO prodev4_service;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO prodev4_service;
