#!/usr/bin/env bash
# Apply every migration to an EMPTY, throwaway PostgreSQL and check client A/B isolation.
# Usage: RLS_TEST_DATABASE_URL=postgresql://user@127.0.0.1:5432/rls_test bash scripts/test-rls.sh
set -euo pipefail
: "${RLS_TEST_DATABASE_URL:?set RLS_TEST_DATABASE_URL to an empty throwaway database}"
case "$RLS_TEST_DATABASE_URL" in
  *@127.0.0.1:*|*@localhost:*) ;;
  *) echo "Refusing: the RLS test only runs against a local database." >&2; exit 1 ;;
esac
cd "$(dirname "$0")/.."
args=(-v ON_ERROR_STOP=1 -q -X -o /dev/null -f tests/rls/supabase-stubs.sql)
for migration in supabase/migrations/*.sql; do args+=(-f "$migration"); done
psql "$RLS_TEST_DATABASE_URL" "${args[@]}" -f tests/rls/isolation.sql
