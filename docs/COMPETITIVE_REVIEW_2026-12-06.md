# DRONE AIR — direct competitor review (2026-12-06)

## Scope and evidence

One direct Canadian competitor was reviewed: [DronePatrol.ca](https://dronepatrol.ca/), which markets commercial drone inspections and recurring site monitoring across Canada. This review is based on its public service pages retrieved on 2026-12-06. Competitor marketing statements are not independently validated performance claims.

## Verified competitor offers

DronePatrol publicly lists:
- Commercial roof, building/façade, industrial, thermal, solar and storm/damage inspections.
- Scheduled aerial patrol programs (Site Patrol, Site Patrol Pro and Portfolio Patrol).
- Repeatable viewpoints, date-stamped imagery, milestone documentation and progress comparisons.
- Weekly, biweekly or monthly construction capture.
- Multi-location portfolio coordination across cities/provinces.
- Structured deliverables including high-resolution imagery, video, thermal data, organized folders and reports.
- Site-by-site operational review for access, airspace, weather and permissions; it explicitly says visual drone documentation does not replace required engineering/trade inspections.

Source: https://dronepatrol.ca/

## DRONE AIR current verified baseline

Repository main provides:
- Public mission intake and durable mission storage design.
- Authenticated client portal, project views and private deliverable cabinet.
- Admin-managed clients, projects, missions and files.
- Private storage and short-lived signed client downloads.

A repository code search on 2026-12-06 found no implemented patrol scheduling, recurring flight-plan records, repeatable-viewpoint comparison, orthomosaic/3D viewer, or automated progress-report feature. This is a scoped search, not proof that no related manual process exists outside this repository.

## Product gaps and recommended additions

Priority 1 — **Recurring Site Patrol / Portfolio Program**
- Allow an authorized admin to define a property/site, cadence (weekly/biweekly/monthly/custom), planned capture windows, and named stakeholders.
- Keep each flight/visit as a dated immutable record linked to the client project.
- Record operational status and reschedule reason; never imply a flight is guaranteed when weather, airspace, permissions or safety prevent it.
- Add multi-site grouping and portfolio-level overview.

Priority 2 — **Repeatable viewpoints and visual change reports**
- Store numbered viewpoint metadata per site and attach date-stamped media to each visit.
- Provide a side-by-side prior/current comparison and a chronological gallery.
- Generate a concise PDF visit report with a site map, visit summary, annotated images and change notes.
- Keep all media private and authorize every view/download by server-verified tenant membership; preserve expiring signed URLs.

Priority 3 — **Geospatial deliverable support**
- Add secure metadata and previews for orthomosaics, point clouds and 3D model exports, with download-only delivery initially.
- Add an in-browser viewer only after format, storage size, processing, access control and performance requirements are validated.
- Never advertise engineering certification, measurement accuracy or thermal interpretation without qualified review and evidence.

## Architecture and release blockers before implementation

The current app is coupled to managed Supabase Auth, PostgreSQL and Storage. The latest docs/TASK_QUEUE.md requires a migration plan to self-hosted PostgreSQL on Coolify; do not create these features on an unverified or placeholder database. Design the visit/schedule/media/report schema as additive migrations only after the target PostgreSQL architecture, identity model, tenant-isolation equivalent, backups and private object storage are approved.

Transactional email is SMTP-only by owner instruction. Patrol reminders must use the approved SMTP transport once configured; do not use Resend or Gmail HTTP APIs. Do not send external messages without Matt's per-message approval.

## Acceptance criteria for the future feature

- Tenant A cannot enumerate, view, mutate or download Tenant B's sites, visits, media or reports.
- Admin and client permissions are server-enforced.
- Cadence changes and reschedules are auditable.
- Every report is traceable to a visit and its source media.
- Repeat-viewpoint comparisons show capture dates and do not imply survey-grade accuracy unless the capture workflow supports it.
- No public media URLs; signed access expires.
- Automated tests cover permissions, scheduling edge cases, report generation and failure recovery.
- Live release is accepted only after the real Coolify SHA, PostgreSQL readiness, backups, domain/TLS and end-to-end production flows are verified.

## Decision

The highest-value differentiator to build first is recurring patrol scheduling with repeatable viewpoints and side-by-side progress reports. It directly maps to DronePatrol's publicly advertised offer while extending DRONE AIR's existing project and private-deliverable foundations. This PR documents the competitor gap and implementation contract; it does not claim the feature is implemented or live.
