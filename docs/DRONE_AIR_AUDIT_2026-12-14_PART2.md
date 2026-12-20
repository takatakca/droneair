# Reprise audit 2026-12-14 — tranche 2 (partielle)
Référence main 7021667318187beaae88e20296abe159a97104e6; suite du rapport PR #14. Lecture séquentielle intégrale de 13 fichiers supplémentaires, sans test live ni modification applicative.
| Fichier (sur SHA de référence) | Blob SHA | Constat |
|---|---|---|
| src/lib/portal/identity.ts | 495041f4c6e90cde1bc7bead85b5975f6cc3f8b2 | Identité email confirmée |
| src/lib/portal/membership.ts | 6c3662012af0aeb76726d7ff072b5927f6729b8b | Invitations sans écrasement du rôle |
| src/lib/portal/download-policy.ts | 3a3aedf69cd6530ecd0b793d34a1dc17e4288a12 | Visibilité, archivage, vérification |
| src/lib/portal/db-result.ts | e6079bfe7606d7c0c2b73c5d521adf505546ee4d | Erreurs et zéro ligne contrôlés |
| src/lib/portal/replacement.ts | 4a5eb28c6ab824dc5d8053feea895bc237485c15 | Même client et projet |
| src/lib/portal/storage-path.ts | 6710f790be198f8dced8a3047470a163280f7b15 | UUID et chemin client/projet |
| src/lib/portal/validate.ts | 8b6c86f8eda9b50b6325617c0d5f8b2153f94231 | Coercition et limites |
| src/lib/portal/portal.server.ts | 210758763231b0dab50f309e1d04cf0d64119de2 | Rôles et memberships fail closed; logFileEvent ignore erreur insertion |
| src/lib/portal/constants.ts | 09293d62edc665ebc6a8382826111b6e2b55a6b1 | 200 MiB, extensions autorisées, MIME bloqués; pas de preuve de validation du contenu |
| src/lib/portal/admin-ops.functions.ts | 96b862d82beab633d6945c8e5cc84a3650e51a69 | Contrôles admin et résultats; listes fichiers 400 et missions 300 sans pagination dans ces fonctions; création client depuis mission sans lien durable explicite |
| src/lib/mission-body.server.ts | d09bc1d85fe4892238e47094b01265463136ddb1 | Limite du flux avant parsing |
| src/lib/mission-request.ts | 911f325d21f6fad44ecfa151b1f627d13344a3e2 | 10 MiB, signatures PDF/images, limites champs |
| src/lib/email/http.server.ts | d81029886507523e2b177c98fc1d803a6a0727ec | Timeouts HTTP legacy 5/8 secondes |
Priorités: journal client_file_events silencieux (contrôler résultat, définir comportement après mutation et tests); pagination admin; vérifier association mission/client et validation réelle des livrables. Constats statiques, pas de fuite ni panne démontrée. Les blocages précédents restent non revalidés. Reprendre ensuite src/lib/ai/mission-ai.server.ts, email/templates.server.ts, intégrations auth restantes, routes privées, migrations, tests et autres fichiers non lus; puis diffs, commentaires et reviews historiques. Aucun courriel, merge, reset, déploiement. Audit incomplet.