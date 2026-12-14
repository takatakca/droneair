# DRONE AIR — PostgreSQL on Coolify migration preparation (NOT APPLIED)

## Current architecture
The application currently depends on Supabase Auth, the Supabase PostgreSQL Data API/client and private Supabase Storage. A generic PostgreSQL URL is not a drop-in replacement. The cutover must replace identity/session handling, tenant authorization/RLS semantics, database access and private object storage together. MongoDB is prohibited.

## Owner inputs required
1. Confirm the exact existing Coolify PostgreSQL service/database and grant scoped access.
2. Provide secure read-only access/export for the existing DRONE AIR source database.
3. Confirm the approved identity/session strategy.
4. Confirm private object storage, encryption, retention and signed-link behavior.
5. Provide backup destination, retention and tested restore path.
6. Approve a maintenance/cutover window and rollback plan.

## Safe sequence
1. Inventory live schema, extensions, RLS, triggers, functions, Auth users, buckets and object sizes using read-only access.
2. Produce a versioned schema/identity/storage mapping and additive migrations.
3. Implement server-side identity, tenant authorization, data and storage adapters; never move authorization to the browser.
4. Restore a consistent backup in isolated non-production PostgreSQL; test counts, constraints and Client A/B isolation.
5. Copy private object bytes with checksums; test authorization and signed-link expiry.
6. Rehearse cutover and rollback; require Matt's explicit approval before production changes.

The existing supabase/migrations/20261014180000_lock_profile_identity.sql is Supabase-specific (auth.users, Supabase roles, auth.uid()). Do not apply it to standalone PostgreSQL. Reimplement its security intent only after identity architecture is approved.

## Read-only preflight
scripts/postgres-migration/preflight.sh checks connectivity/version only. It does not export, create, alter, delete or migrate data. It has not been run because source/destination access has not been supplied.

The read-only preflight uses temporary, mode-0600 libpq service/password files (PGSERVICEFILE and PGPASSFILE) and passes only service names to psql; database passwords are not placed in process arguments or printed. It now defaults to and enforces sslmode=verify-full, which requires a trusted CA chain and a hostname match. Supply the correct CA through libpq's root.crt or PGSSLROOTCERT when needed. We intentionally reject weaker require and verify-ca modes because they do not guarantee hostname verification.

The password-file encoder escapes colon and backslash, as required by libpq. The asterisk wildcard applies only to the first four .pgpass fields; the password field is matched literally, so an asterisk in the password does not need escaping. The temporary files are removed on exit. The preflight remains unrun until scoped source/target access is supplied.
