#!/usr/bin/env bash
set -euo pipefail
set +x

: "${DRONE_AIR_SOURCE_DATABASE_URL:?Set source URL through a secure environment; never commit it or put it in shell history}"
: "${DRONE_AIR_TARGET_DATABASE_URL:?Set target Coolify PostgreSQL URL through a secure environment; never commit it or put it in shell history}"
command -v python3 >/dev/null 2>&1 || { echo "ERROR: python3 is required to prepare a protected libpq password file"; exit 1; }

umask 077
tmpdir="$(mktemp -d "${TMPDIR:-/tmp}/drone-air-pg-preflight.XXXXXX")"
trap 'rm -rf "$tmpdir"' EXIT

# Parse connection URLs into short-lived libpq service/password files.
# Passwords never appear in psql's argv or in printed output.
python3 - "$tmpdir/pg_service.conf" "$tmpdir/pgpass" <<'PY'
import os
import sys
import stat
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

service_path, pass_path = (Path(value) for value in sys.argv[1:3])

def reject_controls(value: str, field: str) -> None:
    if any(ord(char) < 32 or ord(char) == 127 for char in value):
        raise SystemExit(f"ERROR: invalid control character in {field}")

def service_value(value: str) -> str:
    reject_controls(value, "connection field")
    return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"

def pass_value(value: str) -> str:
    reject_controls(value, "password file field")
    return value.replace("\\", "\\\\").replace(":", "\\:")

services = []
password_entries = []
for label, variable in (
    ("source", "DRONE_AIR_SOURCE_DATABASE_URL"),
    ("target", "DRONE_AIR_TARGET_DATABASE_URL"),
):
    raw = os.environ[variable]
    parsed = urlsplit(raw)
    if parsed.scheme not in ("postgres", "postgresql"):
        raise SystemExit(f"ERROR: {label} URL must use postgres:// or postgresql://")
    if not parsed.hostname or not parsed.username or parsed.password is None:
        raise SystemExit(f"ERROR: {label} URL must include host, username and password")
    if not parsed.path or parsed.path == "/":
        raise SystemExit(f"ERROR: {label} URL must include a database name")
    if parsed.fragment:
        raise SystemExit(f"ERROR: {label} URL must not contain a fragment")
    try:
        port = parsed.port or 5432
    except ValueError:
        raise SystemExit(f"ERROR: {label} URL has an invalid port")
    host = parsed.hostname
    database = unquote(parsed.path.lstrip("/"))
    username = unquote(parsed.username)
    password = unquote(parsed.password)
    query = parse_qs(parsed.query, keep_blank_values=True)
    if set(query) - {"sslmode"}:
        raise SystemExit(f"ERROR: {label} URL has unsupported query parameters; use sslmode only")
    sslmode = query.get("sslmode", ["require"])[0]
    if sslmode not in ("require", "verify-ca", "verify-full"):
        raise SystemExit(f"ERROR: {label} sslmode must be require, verify-ca or verify-full")
    for value, field in ((host, "host"), (database, "database"), (username, "username"), (password, "password")):
        reject_controls(value, f"{label} {field}")
    services.extend([
        f"[drone_air_{label}]",
        f"host = {service_value(host)}",
        f"port = {service_value(str(port))}",
        f"dbname = {service_value(database)}",
        f"user = {service_value(username)}",
        f"sslmode = {service_value(sslmode)}",
        "connect_timeout = '5'",
        "",
    ])
    password_entries.append(":".join(pass_value(value) for value in (host, str(port), database, username, password)))

service_path.write_text("\n".join(services), encoding="utf-8")
pass_path.write_text("\n".join(password_entries) + "\n", encoding="utf-8")
os.chmod(service_path, 0o600)
os.chmod(pass_path, 0o600)
if stat.S_IMODE(service_path.stat().st_mode) != 0o600 or stat.S_IMODE(pass_path.stat().st_mode) != 0o600:
    raise SystemExit("ERROR: temporary libpq files must be mode 0600")
PY

export PGSERVICEFILE="$tmpdir/pg_service.conf"
export PGPASSFILE="$tmpdir/pgpass"

if [[ "${1:-}" == "--prepare-only" ]]; then
  echo "Prepared protected libpq files; no database connection attempted."
  exit 0
fi

command -v psql >/dev/null 2>&1 || { echo "ERROR: psql is required"; exit 1; }

echo "Checking source PostgreSQL connectivity (read-only)..."
psql "service=drone_air_source" -X -v ON_ERROR_STOP=1 -Atc "SELECT 'source', current_database(), current_setting('server_version');"
echo "Checking target PostgreSQL connectivity (read-only)..."
psql "service=drone_air_target" -X -v ON_ERROR_STOP=1 -Atc "SELECT 'target', current_database(), current_setting('server_version');"
echo "Preflight complete. No schema or data was changed."
