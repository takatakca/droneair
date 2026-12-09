#!/usr/bin/env bash
set -euo pipefail
: "${DRONE_AIR_SOURCE_DATABASE_URL:?Set source URL securely in the shell; never commit it}"
: "${DRONE_AIR_TARGET_DATABASE_URL:?Set target Coolify PostgreSQL URL securely in the shell; never commit it}"
command -v psql >/dev/null 2>&1 || { echo "ERROR: psql is required"; exit 1; }
echo "Checking source PostgreSQL connectivity (read-only)..."
psql "$DRONE_AIR_SOURCE_DATABASE_URL" -X -v ON_ERROR_STOP=1 -Atc "SELECT 'source', current_database(), current_setting('server_version');"
echo "Checking target PostgreSQL connectivity (read-only)..."
psql "$DRONE_AIR_TARGET_DATABASE_URL" -X -v ON_ERROR_STOP=1 -Atc "SELECT 'target', current_database(), current_setting('server_version');"
echo "Preflight complete. No schema or data was changed."
