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

## Addendum — direct Quebec competitor: Drone des Champs (2026-12-14)

### Scope and evidence

[Drone des Champs Inc.](https://dronedeschamps.com/) is a direct Quebec competitor for DRONE AIR's property/building inspection, construction documentation, mapping and environmental-data work. Its public about page says it was founded in Quebec in 2017; a public company/contact record lists 249 Rue Alexandre, Laval, QC H7G 3L6. DRONE AIR's public site lists 4625 Rue Fairway, Lachine, QC H8T 1B7. This is a Greater Montréal comparison, not a claim that either company only serves its home city.

### Competitor offer visible publicly

- **Construction and buildings:** building, facade and roof inspections; construction/site monitoring; linear infrastructure; aerial LiDAR and photogrammetry.
- **Geomatics deliverables:** orthophotos, DEM/DTM, 3D models, LAS point clouds, volume calculations, elevations/contours and BIM/GIS integration.
- **Published equipment examples:** DJI Phantom 4 RTK; Matrice M300/M350/M600 Pro; Zenmuse P1 45 MP; MicaSense Altum multispectral/thermal; DJI L2 LiDAR.
- **Environment:** environmental studies, watercourses, aquatic ecosystems, flood mapping, forestry inventories, gas-leak detection and wildlife monitoring, with raw or processed GIS deliverables.
- **AI/data science:** public pages describe RGB, multispectral, thermographic and LiDAR data capture, shapefile/GIS data, crop counting/classification, object detection, land classification and density/maturity mapping.
- **Complex operations and R&D:** the company positions itself as an integrator/designer of tailored hardware, software and field operations, not only an aerial photography provider.

The competitor's construction page advertises GPS referencing up to 2 cm per pixel. Treat that as the company's own marketing claim, not an independently verified accuracy guarantee; the required accuracy, GSD, control points, processing and acceptance method would need to be specified for any comparable DRONE AIR offer.

### Public procurement signal (third-party tracker, not revenue)

AO Québec's supplier page currently lists six awarded public contracts totalling approximately $1.1M and six wins from 22 submissions, including 2026 LiDAR acquisition/processing awards. This is a third-party public-procurement aggregation; it is not company revenue, profit, or a complete customer list. It does indicate that DDC is competing for substantial technical/public-sector geomatics work, not only small visual inspections.

### Comparison with DRONE AIR's current public positioning

| Dimension | Drone des Champs | DRONE AIR |
|---|---|---|
| Roof/building inspection | Explicit, established service line | Explicit public service line |
| Construction monitoring | Explicit, including repeat captures and geospatial deliverables | Explicit visual time-series positioning |
| Repeatable waypoint workflow | Not clearly presented as a customer-facing product on pages reviewed | Explicitly presented as a core workflow |
| LiDAR / photogrammetry / GIS | Detailed public equipment and deliverable list | Specialized LiDAR/thermal only subject to equipment, mission and confirmation |
| AI / data science | Publicly describes ML, computer vision and R&D | Not evidenced as a standalone public service |
| Customer delivery | Publicly presents custom project delivery and contact | Publicly presents an authenticated client space and organized reports/media |
| Measurement claims | Advertises high-detail geospatial products; accuracy must be scoped per project | Explicitly labels measurements approximate and not a legal survey |
| Public pricing | No comparable public rate card found | No comparable public rate card found |

DRONE AIR's homepage presents six service categories: property/terrain inspection, waypoint missions, mapping and approximate measurements, construction monitoring, agricultural/environmental observation, and organized aerial data. It also describes a five-step mission workflow and a private client space. The homepage labels its visual data example as illustrative and warns that approximate measurements do not replace legal surveying. These are current public-positioning statements, not proof that the portal, mission execution, storage or delivery flow has passed production acceptance.

### Competitive assessment

- **DDC is the stronger visible technical-geomatics competitor** for LiDAR, multispectral/thermal capture, GIS deliverables, 3D/point-cloud/BIM workflows, environmental studies and AI/data-science projects. Its 2017 history and public procurement record strengthen its institutional positioning.
- **DRONE AIR can differentiate through a simpler, repeatable customer workflow**: planned waypoints, consistent capture parameters, dated comparisons, annotated visual reports, bilingual intake and a secure client delivery journey. That differentiation is only defensible once the actual production portal, tenant access, media storage and report delivery are tested end-to-end.
- Do not compete by claiming equivalent LiDAR, survey-grade accuracy, AI classification or thermal interpretation until DRONE AIR has verified equipment/partner capacity, qualified review, documented processing and acceptance evidence.
- Do not describe aerial measurements as legal surveying. Preserve the current approximation disclaimer.
- A pricing comparison is not supportable from public pages reviewed; no comparable rate card was found.

### Recommended response

1. Productize a repeatable visual inspection package (roof/property/construction) with a fixed scope, capture checklist, sample report and clearly stated exclusions.
2. Make waypoint repeatability measurable: save mission version, viewpoint IDs, altitude/camera settings, capture date, weather/airspace constraints and operator QA.
3. Add side-by-side dated comparisons and a concise client-ready report before investing in a heavy 3D viewer.
4. Offer recurring site/portfolio monitoring only after scheduling, rescheduling, safety gates, tenant isolation and private media delivery are proven.
5. Keep thermal/LiDAR as confirmed specialist add-ons until equipment, qualified processing and deliverable acceptance are documented.
6. Publish real case studies, sample deliverables, pilot credentials, insurance and turnaround commitments. Avoid unsupported accuracy claims.

### Sources reviewed

- [Drone des Champs — About](https://dronedeschamps.com/a-propos/) (Quebec founding in 2017 and company background).
- [Drone des Champs — Building and Civil Engineering](https://dronedeschamps.com/en/building-and-civil-engineering/) (inspection, LiDAR, photogrammetry, equipment, deliverables and stated pixel referencing).
- [Drone des Champs — Environment](https://dronedeschamps.com/environnement/) (environmental and GIS services).
- [Drone des Champs — AI](https://dronedeschamps.com/en/ai/) (data capture and ML/AI positioning).
- [AO Québec — Drone des Champs supplier profile](https://aoquebec.ca/fournisseurs/drone-des-champs) (third-party public contract aggregation).
- [DRONE AIR public homepage](https://drone-air.ca/) (current service positioning, workflow, client-space claim and measurement disclaimer).

This addendum is a public-market comparison only. It does not certify any DRONE AIR feature as live or production-ready.
