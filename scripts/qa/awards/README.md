# Tests SQL des Awards (Postgres local jetable, jamais la base de production)

Rejoue la migration `scripts/migrations/2026-12-08_awards.sql` sur une base vide avec
des rôles qui imitent Supabase (`anon`, `authenticated`, `service_role`), puis vérifie :
vote, modification permise ou verrouillée, catégorie fermée, code inconnu, votant révoqué,
hors délai, édition en pause, doublon refusé par la clé primaire, lecture et écriture
refusées à `anon` et `authenticated`, fonction de vote refusée à `anon`, un seul accès
actif par membre, fenêtre de dates inversée refusée.

```bash
createdb aw
psql -d aw -f scripts/qa/awards/sql-setup.sql -f scripts/migrations/2026-12-08_awards.sql -f scripts/qa/awards/sql-grants.sql
psql -d aw -f scripts/qa/awards/sql-tests.sql
```

Chaque bloc annonce le résultat attendu (`attendu ...`). Onze erreurs sont attendues.
