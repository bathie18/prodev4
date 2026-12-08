#!/usr/bin/env bash
# Crée le compte de connexion utilisé par l'API, pg_featureserv et pg_tileserv (lecture publique)
set -euo pipefail
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<SQL
CREATE ROLE prodev4_lecteur LOGIN PASSWORD '${PRODEV4_WEB_PASSWORD:-changeme}' IN ROLE prodev4_web;
ALTER ROLE prodev4_lecteur SET search_path = api, public;
SQL
