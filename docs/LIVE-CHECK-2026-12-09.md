# DRONE AIR — public LIVE verification — 2026-12-09 10:32 HNE

Read-only verification by Taktak. No configuration, DNS, deployment or database changes were made.

## DNS
- Google Public DNS JSON resolver: `drone-air.ca A = 209.145.49.63`, TTL 300 seconds, status 0 (NOERROR).
- Google Public DNS: `www.drone-air.ca CNAME = drone-air.ca`, TTL 7200 seconds, status 0 (NOERROR).
- The earlier local resolver failure was environmental; public DNS is resolving successfully from the Firecrawl verification network.

## HTTPS / public routes
- `https://drone-air.ca/`: HTTP 200, HTML, French canonical site metadata.
- `https://www.drone-air.ca/`: HTTP 200 after canonicalization to `https://drone-air.ca/`.
- `https://drone-air.ca/en`: HTTP 200, English content.
- `https://drone-air.ca/sitemap.xml`: HTTP 200, XML with French and English public routes.
- `https://drone-air.ca/robots.txt`: HTTP 200, sitemap declared and private routes disallowed for crawling.
- HTTPS requests completed successfully through the remote verification proxy, confirming a working TLS handshake for these requests. A full certificate chain/expiry report was not returned by the live fetch; SSL Labs assessment remained in progress/DNS at time of polling. Do not claim expiry/chain validation.

## Application health
- `GET https://drone-air.ca/api/health`: HTTP 200; body `{"status":"alive","service":"drone-air","revision":"7021667318187beaae88e20296abe159a97104e6"}`.
- The returned revision matches the currently verified main commit after PR #10. This proves the process is serving that source revision, not that the database is ready.
- `GET https://drone-air.ca/api/ready`: HTTP 503; body `{"status":"unavailable","service":"drone-air"}`. Production database readiness is FAIL. Data-dependent mission, admin and client portal workflows cannot be certified.

## PR #11 / CI
- PR #11 remains OPEN, unmerged, mergeable=true, head `cfbc24e6db7035f85ceeeda3ada04b8c7a794d66`, base main `7021667318187beaae88e20296abe159a97104e6`.
- GitHub Actions run #124 `47995736169`: COMPLETED / SUCCESS. Validation and non-published container build + isolated HTTP smoke test succeeded.
- CI is not a production deploy. PR #11 has not been merged.

## Other scope / remaining gates
- Competitor analysis: DronePatrol.ca review already integrated in merged PR #10. Gaps identified: recurring patrol schedules, repeatable viewpoints, time-series comparisons, PDF site reports and secure geospatial deliverables. Implementation depends on the approved self-hosted PostgreSQL/Auth/private-storage architecture.
- SMTP TLS replacement and PostgreSQL migration runbook/preflight remain on unmerged PR #11. No real SMTP sender is configured or tested.
- Matt must: (1) create/confirm `info@drone-air.ca` and configure SMTP runtime-only secrets; (2) provide authorized source data access and confirm the exact Coolify PostgreSQL destination, identity, private storage and backup/restore plan; (3) restore scoped Coolify access; (4) complete owner-controlled rotation of historically exposed secrets.
- No DB migration, SMTP send, merge, deploy, key rotation, purchase or external message occurred.

Status: PARTIALLY LIVE — public website and process healthy; DB readiness unavailable; not 100% complete.
— Taktak


## Follow-up — TLS and latest PR CI
- SSL Labs API completed: endpoint 209.145.49.63 grade A, no warnings, supported TLS 1.2 and TLS 1.3. Certificate chain trust paths were reported trusted in Mozilla, Apple, Android, Java and Windows root stores. This validates chain trust and TLS configuration; exact leaf certificate validity dates were not present in the endpoint summary and are not asserted here.
- PR #11 latest head at 10:32 HNE: `58bc9f156855944bc15dacd5c275897f9d1bda19`, still OPEN, unmerged, mergeable=true.
- Latest GitHub Actions run for that head: `48338272429` COMPLETED / SUCCESS. Both `validate` and `Coolify container build` jobs succeeded; Docker image was built but not published, and HTTP smoke ran only in CI.
- Production `/api/ready` remains HTTP 503, so this is not a 100% release. PR #11 remains unmerged and production continues serving main SHA `7021667318187beaae88e20296abe159a97104e6`.
