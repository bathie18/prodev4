#!/usr/bin/env bash
# Comptes de connexion : lecture publique (pg_featureserv, pg_tileserv), service de l'API, premier administrateur
set -euo pipefail
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<SQL
CREATE ROLE prodev4_lecteur LOGIN PASSWORD '${PRODEV4_WEB_PASSWORD}' IN ROLE prodev4_web;
ALTER ROLE prodev4_lecteur SET search_path = api, public;
CREATE ROLE prodev4_api LOGIN PASSWORD '${PRODEV4_API_PASSWORD}' IN ROLE prodev4_service;
SELECT auth.creer_utilisateur('${ADMIN_NOM:-Administrateur PRODEV4}', '${ADMIN_PASSWORD}', '${ADMIN_EMAIL}', NULL, 'ADMINISTRATEUR');
SQL
