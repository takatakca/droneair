# Proposed mission outbox v1 (not deployed)

In one database transaction insert mission and two unique outbox rows keyed by (mission_id,event_type). Spam creates no outbox. Worker atomically claims pending rows using FOR UPDATE SKIP LOCKED, commits claim before SMTP, records attempt ID and lease. Accepted SMTP response records accepted state and event atomically; a crash or ambiguous response after claim moves to unknown for manual reconciliation, never automatic resend. Only proven pre-send failure may be eligible for bounded retry after approval. No secrets or message bodies in logs. Restrict worker role to outbox and required mission projection; no client access. Test concurrent claims, crash before/after SMTP, ambiguous reply, rollback and duplicate keys on isolated PostgreSQL. Current PR catches exceptions but does not implement this durable transaction or worker. Existing schema and owner-approved target must be inspected before additive migration. No production changes.

## 2026-12-14 — stacked SMTP integration checkpoint (PR #12)

- PR #12 now targets the existing PR #11 SMTP branch; src/lib/email/send.server.ts is byte-for-byte the same tested SMTP-only sender as the base branch. The mission API exposes acknowledgmentStatus sent/failed/unknown; the French and English form copy distinguishes an unknown delivery and tells the requester not to resubmit.
- PR #12's standalone pre-stack CI run 49343892851 passed 2/2. Run 49345280288 failed when this head was still tested against main because tests/email-provider-selection.test.ts imports removed Resend/Gmail exports. Those legacy tests are removed on the PR #11 SMTP base; combined stacked CI must be re-run and read back before integration can be considered verified.
- This is branch stacking only. Neither PR is merged to main; no production deployment or email was sent.
- Durable transactional outbox/worker is still not implemented. Mission journal and tenant tests use mocked callbacks/in-memory maps; real PostgreSQL transactions, RLS, tenant A/B, private storage and production persistence remain unverified.
- Owner gates remain: source Supabase schema/export, Coolify read-only evidence, approved PostgreSQL/Auth/private-storage design, isolated PG17 runner, backup/restore/rollback and SMTP mailbox/runtime configuration.

