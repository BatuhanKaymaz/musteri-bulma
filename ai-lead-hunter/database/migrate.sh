#!/bin/sh
# Rolleri, veritabanlarini ve migration'lari uygular. Tekrar calistirilabilir.
set -eu

PSQL="psql -v ON_ERROR_STOP=1 -q"

# --- roller ve veritabanlari (parolalar her calistirmada .env ile eslenir) ---
# MCP_DB_PASSWORD bos ya da CHANGE_ME ise mcp_reader girisi kapali kalir.
case "${MCP_DB_PASSWORD:-}" in CHANGE_ME*) MCP_DB_PASSWORD="" ;; esac
$PSQL -d postgres -v app_pw="$APP_DB_PASSWORD" -v n8n_pw="$N8N_DB_PASSWORD" -v mcp_pw="${MCP_DB_PASSWORD:-}" <<'SQL'
SELECT 'CREATE ROLE app_user LOGIN' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') \gexec
SELECT 'CREATE ROLE n8n_user LOGIN' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'n8n_user') \gexec
SELECT 'CREATE ROLE mcp_reader NOLOGIN' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mcp_reader') \gexec
ALTER ROLE app_user WITH LOGIN PASSWORD :'app_pw';
ALTER ROLE n8n_user WITH LOGIN PASSWORD :'n8n_pw';
SELECT 'CREATE DATABASE leadhunter' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'leadhunter') \gexec
SELECT 'CREATE DATABASE n8n OWNER n8n_user' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'n8n') \gexec
REVOKE ALL ON DATABASE leadhunter FROM PUBLIC;
REVOKE ALL ON DATABASE n8n FROM PUBLIC;
GRANT CONNECT ON DATABASE leadhunter TO app_user;
-- MCP sunucusu icin salt okunur rol (yetkiler migration 009'da).
ALTER ROLE mcp_reader SET default_transaction_read_only = on;
GRANT CONNECT ON DATABASE leadhunter TO mcp_reader;
SELECT (:'mcp_pw' <> '') AS mcp_login \gset
\if :mcp_login
ALTER ROLE mcp_reader WITH LOGIN PASSWORD :'mcp_pw';
\else
ALTER ROLE mcp_reader WITH NOLOGIN;
\endif
SQL

$PSQL -d leadhunter -f /database/init.sql

# --- migration'lar: her biri tek transaction, bir kez uygulanir ---
for file in /database/migrations/*.sql; do
  version=$(basename "$file" .sql)
  applied=$(psql -d leadhunter -tAc "SELECT 1 FROM schema_migrations WHERE version = '$version'")
  if [ "$applied" = "1" ]; then
    continue
  fi
  echo "migration: $version"
  $PSQL -d leadhunter --single-transaction -f "$file" \
    -c "INSERT INTO schema_migrations(version) VALUES ('$version')"
done

# --- .env'den gelen ayarlar: .env tek kaynaktir ---
set_setting() {
  $PSQL -d leadhunter -v k="$1" -v v="$2" <<'SQL'
INSERT INTO app_settings(key, value) VALUES (:'k', :'v')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
WHERE app_settings.value IS DISTINCT FROM EXCLUDED.value;
SQL
}
set_setting ai_provider "$AI_PROVIDER"
set_setting ai_model "$AI_MODEL"
set_setting ai_base_url "$AI_BASE_URL"
set_setting sender_intro "$SENDER_INTRO"
set_setting followup_message "${FOLLOWUP_MESSAGE:-}"
set_setting discovery_cities "$DISCOVERY_CITIES"
set_setting discovery_per_city_limit "$DISCOVERY_PER_CITY_LIMIT"
set_setting draft_daily_limit "$DAILY_DRAFT_LIMIT"
set_setting analysis_daily_limit "$DAILY_ANALYSIS_LIMIT"
set_setting minimum_lead_score "$MINIMUM_LEAD_SCORE"
set_setting overpass_url "$OVERPASS_URL"
set_setting public_url "$PUBLIC_URL"
case "${AI_API_KEY:-}" in ""|CHANGE_ME*) set_setting ai_key_set false ;; *) set_setting ai_key_set true ;; esac

echo "migrate: tamam"
