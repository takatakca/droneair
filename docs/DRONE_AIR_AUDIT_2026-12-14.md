# DRONE AIR — audit séquentiel du 14 décembre 2026

**État du rapport : PARTIEL / EN COURS — ne vaut pas certification exhaustive.**  
Dépôt : https://github.com/takatakca/droneair  
Branche d'audit : `taktak/audit-2026-12-14` (créée depuis `main`, sans merge ni déploiement)  
Main contrôlé : `7021667318187beaae88e20296abe159a97104e6`.

## 1. Méthode et limites

Contrôle séquentiel, sans parallélisation des appels de lecture. Aucun courriel, achat, reset, secret, compte, DNS, base, déploiement ou configuration de production modifié.

L'arbre Git récursif de main est complet (API GitHub : `truncated=false`) : 223 entrées, 27 répertoires et 196 blobs. Le présent passage a lu individuellement les instructions, notes de projet, README, workflows, Dockerfile, package.json, sitemap/robots, les routes publiques du sitemap, readiness/health, le handler de mission, email, client Supabase serveur, fonctions portail sélectionnées, SEO, migration d'identité et tests sélectionnés. **Les 196 blobs n'ont pas tous été ouverts et relus individuellement** : l'audit fichier par fichier demandé reste donc inachevé. Les binaires/assets ne sont pas du texte source et restent à inventorier par type/empreinte.

## 2. État GitHub — vérifié

- Repo public, actif, non archivé; branche par défaut `main`.
- Main : `7021667318187beaae88e20296abe159a97104e6`.
- PR #11 ouverte, non fusionnée, HEAD `71541d1c1102ad1f4728b9c101183fdd11c57f8a`; CI run 48410847074 : validate + Coolify container build SUCCESS (2/2).
- PR #12 ouverte, DRAFT, non fusionnée, HEAD `4c3be9fdb92ea62e96d121065b4530d4ac87c8c1`; CI run 48824046280 : SUCCESS (2/2).
- PR #13 ouverte, DRAFT, non fusionnée, HEAD `32e3f98c3ed889f7a38c3a4fa24a17e7af03bdff`; CI run 49190930213 : SUCCESS (2/2).
- Le workflow gated Coolify 49191025117 est SKIPPED; aucun déploiement n'est prouvé par ces runs.
- Inventaire de toutes les PR via `pulls?state=all`: #1, #3–#13 retournées; #2 n'apparaît pas dans la liste des PR. #5 est fermée sans merge; #6, #7, #8, #9, #10 et #1 sont fermées/mergées selon l'API; #3 et #4 sont fermées/mergées. PR ouvertes : #11–#13.
- Issues non-PR : issue #2 « Release gates — Supabase access, Coolify auto-deploy, DNS/TLS and security verification » est CLOSED avec `state_reason=not_planned` depuis 2026-11-29. Sa fermeture ne prouve pas que ses gates ont été satisfaites. Un tracker actif de release reste nécessaire.

Sources : https://github.com/takatakca/droneair/pulls ; https://github.com/takatakca/droneair/issues/2 ; https://github.com/takatakca/droneair/actions.

## 3. Instructions et notes lues

Lecture de `AGENTS.md`, `WORKLOG.md`, `README.md`, `docs/AGENT_HANDOFF.md`, `docs/PROJECT_STATUS.md`, `docs/TASK_QUEUE.md`, `docs/DECISIONS.md`, `docs/DEPLOYMENT.md`, `docs/OWNER_ACTIONS.md`, `docs/SECURITY_VERIFICATION.md`, `docs/COMPETITIVE_REVIEW_2026-12-06.md`, `docs/HANDOFF-2026-12-05.md`, `docs/TAKATAK_INTEGRATION_STATUS.md`.

Le checkpoint le plus récent dans GitHub est le commentaire PR #13 du 14 décembre à 07:54 EST; le document maître Drive correspondant a été mis à jour le 14 décembre à 08:06 EST. Les deux indiquent NO-GO LIVE : health et SHA main observés, mais readiness 503 et accès source DB/Coolify insuffisants pour accepter la production.

## 4. Réconciliation technique GitHub / Drive

| Sujet | État vérifié | Statut |
|---|---|---|
| Déploiement du site / SHA | Le checkpoint du 14 décembre 07:54 EST rapporte `/api/health` 200 avec revision exactement égale à main. | Fait selon preuve horodatée du checkpoint; non re-sondé indépendamment dans cette passe |
| Readiness | Même checkpoint : `/api/ready` HTTP 503. Le code vérifie `public.clients` via `supabaseAdmin`, timeout 4 s; l'endpoint masque l'erreur interne. | Bloqué |
| Backend | Main dépend toujours de Supabase Auth, Supabase Data API/PostgreSQL et Supabase Storage. | Non migré |
| PostgreSQL Coolify | PR #11 apporte documentation et préflight en lecture seule; ce n'est pas une migration. Candidat de migration précédent `2dd4859...` est hors des branches distantes selon le dernier checkpoint. | Bloqué |
| SMTP | Main contient encore les transports Resend/Gmail HTTP. PR #11 propose SMTP TLS 465; pas de secret runtime/mailbox vérifiés ni de livraison réelle. | En attente propriétaire |
| Journal de mission | Main n'établit pas de contrôle robuste de tous les résultats d'écriture du journal email. PR #12 corrige une partie du contrôle des insert/update; pas d'outbox durable/worker déployé. | Partiel |
| Isolation locataire | Tests de code/synthétiques existent; aucune acceptation RLS A/B sur base réelle accessible. | Bloqué |
| Stockage privé | Flux applicatif documenté; accès réel, tests cross-tenant, révocation et expiration non certifiés en production. | Bloqué |
| Secrets historiques | Les notes indiquent des valeurs historiques exposées; rotation propriétaire non prouvée. | Bloqué |
| Coolify | MATT-02 reste 0/4 dans le checkpoint : filtre de branche, portée auto-deploy, webhooks, previews non prouvés. | Bloqué |
| Drive | Le dossier Drive « Drone Air » (ID `1zFbspao_i7Te9FukmULXJZCravarMXXQ`) a été listé et est vide. Les notes sont dispersées dans le dossier opérations, dont le checkpoint courant et le registre hébergement. | Écart documentaire |
| Issue de release | Issue #2 fermée `not_planned`, alors que les gates restent ouverts dans les notes. | Écart de suivi |

### Incohérences documentaires précises

1. `README.md` sur main décrit Gmail API; `.env.example` main contient les variables OAuth Gmail; `src/lib/email/send.server.ts` main choisit Resend ou Gmail REST. Ceci contredit l'instruction SMTP-only.
2. PR #11 remplace bien le code d'envoi par SMTP TLS 465 et modifie `.env.example`, mais son README conserve encore une section « Google Workspace / Gmail variables » malgré la phrase SMTP-only plus bas. README de PR #11 reste donc incohérent et doit être corrigé avant merge.
3. `docs/OWNER_ACTIONS.md` et le registre hébergement sont historiques (29 octobre / 4 novembre) et gardent les choix email anciens; ils ne reflètent pas intégralement les décisions SMTP/PostgreSQL de décembre.
4. La page publique `/privacy` indique qu'un courriel de confirmation client et une notification interne sont transmis. Main peut retourner `email_not_configured` si aucun fournisseur n'est configuré; le registre Drive indique que la boîte info@ n'existait pas. Cette déclaration publique doit être confirmée/corrigée après preuve de livraison réelle.
5. Le dossier Drive spécifique « Drone Air » est vide; le registre opérationnel est rangé ailleurs.

## 5. Sitemap — inventaire et tentative de vérification URL par URL

Le fichier `public/sitemap.xml` sur main déclare 10 URL. Les routes correspondantes existent dans l'arbre de routes TanStack (FR/EN). L'ouverture web directe pendant cette passe a donné les résultats suivants. « Inaccessible via l'outil » n'est **pas** interprété comme HTTP 404 ou panne mondiale.

| URL | Résultat de la vérification directe dans cette passe |
|---|---|
| https://drone-air.ca/ | Inaccessible via l'outil web |
| https://drone-air.ca/solutions | Inaccessible via l'outil web |
| https://drone-air.ca/contact | Inaccessible via l'outil web |
| https://drone-air.ca/privacy | Page récupérée (crawl indiqué 3 jours); contenu français affiché |
| https://drone-air.ca/terms | Page récupérée (crawl indiqué 3 jours); conditions affichées |
| https://drone-air.ca/en | Page récupérée (crawl indiqué 3 jours); contenu anglais affiché |
| https://drone-air.ca/en/solutions | Inaccessible via l'outil web |
| https://drone-air.ca/en/contact | Inaccessible via l'outil web |
| https://drone-air.ca/en/privacy | Inaccessible via l'outil web |
| https://drone-air.ca/en/terms | Inaccessible via l'outil web |

Le sitemap lui-même et la page d'accueil n'ont pas pu être rechargés par l'outil web dans cette passe. Le contenu sitemap vérifié dans le dépôt comporte exactement les dix URL ci-dessus. Un commentaire GitHub/Drive antérieur du 14 décembre à 07:54 EST indique que sitemap.xml et robots.txt avaient alors été récupérés; cette observation antérieure n'est pas confondue avec une réponse HTTP fraîche de cette passe.

Sources web récupérées : https://drone-air.ca/privacy ; https://drone-air.ca/terms ; https://drone-air.ca/en.

## 6. Deuxième et troisième passes de contrôle des écarts

**Passe 2 — réconciliation code / PR / Drive :** confirme que PR #11 et #12 sont des propositions non fusionnées. Leurs CI vertes valident build/tests et conteneur CI à valeurs factices, pas la production. Le main reste en HTTP email providers + Supabase. PR #11 ne fait pas le cutover PostgreSQL; PR #12 ne déploie pas l'outbox. Les notes Drive et le dernier commentaire PR #13 concordent sur les holds, à l'exception du dossier Drive dédié vide et de l'issue #2 fermée `not_planned`.

**Passe 3 — contrôle ciblé des routes et des claims :** les dix routes sont présentes dans le code, mais sept URL restent sans réponse directe par l'outil; aucune ne doit être déclarée 404. Les pages /privacy et /terms ainsi que /en sont récupérables depuis le cache/crawl affiché comme datant de trois jours. Le texte de confidentialité promet des notifications email sans preuve de livraison SMTP; ce point reste à corriger/valider. Le health 200 et ready 503 du checkpoint 07:54 EST restent une preuve horodatée du checkpoint, pas une nouvelle sonde effectuée ici.

## 7. Tableau d'avancement

| Élément | État | Source |
|---|---|---|
| Identification repo, main SHA, branches | Fait/vérifié | GitHub repo + branches |
| Instructions et notes projet principales | Fait/vérifié | AGENTS, WORKLOG, docs listés ci-dessus |
| Inventaire récursif des 196 blobs | Fait/vérifié | Git Trees API, `truncated=false` |
| Lecture individuelle de chaque blob | Reste à faire | Couverture incomplète; seuls les fichiers critiques listés en §1 ont été ouverts |
| Toutes les PR / issues | Fait/vérifié au niveau liste et métadonnées | API pulls state=all et issues state=all |
| Revue complète de chaque diff et commentaire PR historique | Reste à faire | PR #11/#12 commentaires lus en partie; toutes les PR historiques et tous les threads ne sont pas intégralement examinés |
| Réconciliation Drive | Partielle, sources principales lues | Dossier Drone Air vide; checkpoint, registre, KLEAN notes |
| 10 URLs sitemap directes | Partielle | 3 pages récupérées, 7 inaccessibles via l'outil; aucun statut HTTP attribué aux 7 |
| Production readiness | Bloqué / NO-GO | Checkpoint récent : health 200 SHA main; ready 503 |
| Accès Supabase DRONE AIR | Bloqué | Projet `ngdcmpywualyphgrutir` non disponible/permission denied selon les checkpoints |
| MATT-02 / Coolify | Bloqué | 0/4 preuves selon le checkpoint |
| PG-01..12 / RLS A/B sur cible réelle | Reste à faire | Aucun environnement réel autorisé/accessible |
| SMTP réel | Reste à faire | Mailbox/secrets runtime et approbation de test absents |
| Mise à jour finale et relecture des deux notes | Reste à faire | Ce rapport est un checkpoint partiel |

## 8. Prochaines étapes exactes

1. Terminer l'ouverture et la revue des blobs restants, un par un, en conservant une liste de chemins et SHA vérifiés.
2. Examiner toutes les PR historiques, leurs diffs, commentaires et reviews; inspecter les commentaires/reviews #11, #12 et #13 en entier.
3. Refaire la vérification directe des dix URLs via un chemin réseau autorisé capable de fournir les statuts HTTP; ne pas convertir une erreur d'outil en panne du site.
4. Corriger le README de la branche PR #11 pour retirer la section Gmail OAuth; conserver SMTP-only.
5. Corriger ou conditionner la déclaration email de la page de confidentialité selon le comportement réellement activé et la livraison prouvée.
6. Rétablir le tracker de release fermé comme `not_planned` sans falsifier l'état des gates.
7. Obtenir l'accès lecture seule au projet Supabase exact ou un export schema-only; obtenir les quatre preuves MATT-02 en lecture seule; confirmer l'architecture PostgreSQL/Auth/Storage, sauvegarde/restauration/rollback et runner PG17 isolé.
8. Exécuter seulement après ces accès les tests DB/RLS, mission, stockage privé et SMTP autorisés. Toute migration, fusion ou déploiement nécessite son autorisation propre.

**Verdict de cette passe : audit non exhaustif; production NON certifiée (NO-GO LIVE).** Aucun merge, déploiement, migration, courriel, achat, reset, changement de secret, DNS ou configuration de production effectué.

## 9. 2026-12-14 08:23 EST — reprise successor et vérifications additionnelles

### Production et infrastructure — résultat de cette passe
- Tentative de lecture des 10 URL du sitemap via le lecteur web : 3 pages récupérées (/en, /privacy, /terms), toutes signalées comme crawl de 3 jours; les 7 autres URL sont inaccessibles via cet outil. Aucune erreur d'outil n'est convertie en HTTP 404 ou en panne globale.
- Les routes /api/health, /api/ready, /sitemap.xml, /robots.txt, /login, /client, /admin, /signup, /forgot-password et /reset-password n'ont pas fourni de réponse lisible par le lecteur web pendant cette passe. Le lecteur ne fournit pas de code HTTP pour ces échecs.
- coolify.takatak.ca/login est inaccessible via le lecteur web. La liste des onglets du navigateur connecté ne présente pas de session Coolify ni de page Drone Air. Aucun login/logout n'a été tenté.
- Le dernier checkpoint horodaté antérieur (08:15 EST) consignait /api/health 200 avec revision 7021667318187beaae88e20296abe159a97104e6 et /api/ready 503. Ce résultat reste historique, non re-sondé par une réponse HTTP fraîche dans cette passe.
- L'inventaire Supabase connecté retourne cinq projets non liés à DRONE AIR (FESTI ICE, takatak-foodhub, TAKATAK STAGING, TAKATAK User Official Dashboard V1, ALKAO); la référence ngdcmpywualyphgrutir n'y figure pas. L'appel direct get_project pour cette référence est refusé (permission denied). Aucun schéma, migration, journal DB ou donnée de production DRONE AIR n'a été lu.

### Code — contrôles statiques supplémentaires
- Les 10 routes publiques du sitemap existent dans l'arbre TanStack et les versions FR/EN utilisent les fonctions SEO/canonical/hreflang. __root.tsx définit le viewport mobile.
- /_authenticated vérifie la session utilisateur côté client et redirige vers /login si elle est absente. Les fonctions serveur utilisent requireSupabaseAuth, qui valide les claims du Bearer token; les opérations administrateur appellent assertAdmin; les parcours client contrôlent l'appartenance au client. Les téléchargements sont limités aux fichiers publiés/vérifiés/non archivés et utilisent des URL signées de courte durée. Ces constats sont du code, pas une acceptation auth/RLS en production.
- Le handler public de mission valide les entrées, limite les pièces jointes, les téléverse en stockage privé et persiste la demande avant les traitements IA/email. PR #12 ajoute le contrôle du résultat d'écriture du journal et de la mise à jour de la demande, mais ne fournit toujours pas d'outbox durable/worker ni de test réel PostgreSQL/RLS.
- Le formulaire mission utilise des libellés, aria-invalid, aria-describedby, des états role=status/role=alert; les layouts utilisent des breakpoints mobiles. Aucune inspection visuelle réelle, navigation clavier complète ou console navigateur n'a été accessible. Aucun journal serveur/Coolify n'est accessible.

### Corrections sûres effectuées dans les branches de PR existantes
- **PR #11** (taktak/smtp-postgres-prep-2026-12-08) : README corrigé pour retirer les variables Gmail OAuth obsolètes et lister les secrets SMTP TLS 465. Le préflight PostgreSQL n'expose plus les URLs/passwords dans les arguments psql : fichiers libpq temporaires PGSERVICEFILE/PGPASSFILE mode 0600, TLS requis, suppression à la sortie. CI vérifie la syntaxe Bash et Python et exerce le parseur avec des URL fictives en mode prepare-only sans réseau. Run 49301950169 : validate + conteneur CI SUCCESS (2/2). Le préflight réel source/cible n'a pas été exécuté faute d'accès.
- **PR #12** (taktak/mission-persistence-contract-2026-12-11) : le formulaire ne promet plus un courriel de confirmation sans vérifier acknowledgmentSent; les textes FR/EN de succès et de confidentialité décrivent désormais les notifications comme conditionnelles à la disponibilité du service. Run 49299130244 : validate + conteneur CI SUCCESS (2/2). Aucun formulaire réel n'a été soumis.
- Les deux PR demeurent non fusionnées; PR #12 demeure DRAFT. Revue GitHub : PR #11 n'a aucune approbation; ses reviews enregistrées sont COMMENTED et le dernier avis automatique indique « Code review skipped » faute d'extra usage. PR #12 n'a aucune review enregistrée. Les commits de worklog ont terminé avec succès : PR #11 run 49299873873 SUCCESS (2/2), PR #12 run 49299881451 SUCCESS (2/2), PR #14 rapport/worklog run 49300308460 SUCCESS (2/2); correction de l'inventaire Supabase run 49301043118 SUCCESS (2/2). Aucun changement sur main.

### État final de cette passe
- main reste 7021667318187beaae88e20296abe159a97104e6; CI main 47735337985 SUCCESS (2/2).
- Le workflow gated Coolify le plus récent observé, 49300517753, est SKIPPED (run 49299110108 également SKIPPED). Aucun déploiement n'a été déclenché ni vérifié.
- Les contrôles publics, la base, les journaux, l'authentification réelle, l'isolation A/B, les fichiers privés, la livraison SMTP et le rollback ne sont pas certifiés.
- **Verdict : NO-GO LIVE maintenu.** Cette passe améliore deux branches de PR et la documentation; elle ne termine pas la mise en production.

### Prochaines dépendances exactes
1. Accès en lecture seule au projet Supabase exact ou export schema-only, et journaux expurgés des erreurs /api/ready.
2. Accès Coolify autorisé en lecture seule et preuves MATT-02 (filtre branche, portée auto-deploy, webhooks, previews), cible DRONE AIR et rollback.
3. Décision documentée sur la cible PostgreSQL/Auth/Storage, source et destination, sauvegardes/restauration et runner PostgreSQL 17 isolé non-root.
4. Après ces gates : revue PG-01..12, RLS Client A/B, persistance de mission, stockage privé, livraison SMTP contrôlée et tests de bout en bout autorisés.
5. Refaire les dix routes et les parcours auth/mission/portail avec un canal réseau et une session de test autorisés; collecter les journaux/console accessibles. Toute fusion, migration et déploiement reste soumise à ses contrôles de sécurité et à l'approbation requise.

Aucun courriel, aucune soumission de formulaire externe, achat, reset, déconnexion, secret, DNS, compte, base, donnée de production, migration, redémarrage, merge ou déploiement n'a été effectué.



## 10. Successor verification — 2026-12-14, 08:55–09:02 EST

This addendum supersedes earlier PR-state and README observations above where they differ. It is a fresh successor pass, not a release acceptance.

### Current GitHub and CI
- `main` remains `7021667318187beaae88e20296abe159a97104e6`; no change to the production branch.
- PR #11 remains OPEN / unmerged, HEAD `6ac5071b89fe2a239572dfcdcb6a101cb4f9999d`; CI run `49302296671` completed SUCCESS (validate + Coolify container build, 2/2).
- PR #12 remains OPEN / DRAFT / unmerged, HEAD `f38cb3c2cd8f2f901d8cfba7fbf11558d2499d12`; CI run `49299881451` completed SUCCESS (2/2).
- PR #14 remains OPEN / DRAFT / unmerged, HEAD `69a12f93f198a378a770f9b9b687f9fab25b9436`; CI run `49302376655` completed SUCCESS (2/2) before this addendum.
- Latest gated Coolify deployment run `49302544604` is SKIPPED; `49302465539` is also SKIPPED. These runs do not prove a deployment.
- Release issue #2, previously CLOSED with `not_planned`, has now been reopened. The current evidence and release gates were recorded in issue comment `7701479441`: https://github.com/takatakca/droneair/issues/2#issuecomment-7701479441.

### Corrections and direct checks
- The earlier statement in §4 that PR #11's README still contained Gmail OAuth variables is stale. The current PR #11 branch README and `.env.example` were fetched directly: README documents SMTP-only implicit TLS on port 465 and no Gmail/Resend HTTP transport; `.env.example` contains SMTP runtime variable names and retains Supabase variables only as legacy pending the approved Auth/PostgreSQL/Storage cutover.
- PR #11's current `src/lib/email/send.server.ts` was inspected: it exposes `EmailProvider = "smtp"`, uses TLS with certificate verification and minimum TLS 1.2, and does not implement an HTTP provider fallback. The PostgreSQL preflight remains prepare-only; it has not connected to a real source or target.
- The PR #12 mission-request handler and CI were inspected; its green CI is not evidence of a real mission write, durable outbox, PostgreSQL, RLS or email delivery.
- The public homepage https://drone-air.ca/ was retrieved successfully in this pass.
- Direct reads of `/api/health` and `/api/ready` did not return an HTTP response through the web reader. A local `curl` attempt failed DNS resolution in this execution environment (exit 6). This is a tool/environment limitation, not a production HTTP status. The earlier Drive checkpoint's `/api/health` 200 and `/api/ready` 503 remain historical evidence only until a fresh direct response is obtained.
- The Coolify control plane is reported unavailable with 503 under the current owner constraint; no conclusion about the app's own health endpoint is inferred from that separate outage.

### Remaining exact gates
1. Read-only access to the actual DRONE AIR Supabase project `ngdcmpywualyphgrutir`, or a schema-only export plus redacted readiness/server logs. The connected account does not list this project; the recorded direct lookup was permission-denied.
2. Read-only Coolify access and evidence for the DRONE AIR resource, branch filters, auto-deploy scope, webhooks, previews and rollback.
3. Owner-approved PostgreSQL/Auth/private-Storage target architecture, source/target reconciliation, backup/restore plan and an isolated non-root PostgreSQL 17 runner.
4. Owner-controlled historical-secret rotation and SMTP mailbox/runtime-secret configuration. No secret values were read or changed; no email was sent.
5. After those gates only: execute PG-01..12, Client A/B RLS isolation, mission persistence, private-object authorization/expiry, SMTP acceptance, backup restore and rollback tests.

No merge, deployment, migration, database/configuration/DNS/secret change, email, form submission, purchase, reset or logout was performed. **Verdict remains NO-GO LIVE.**
