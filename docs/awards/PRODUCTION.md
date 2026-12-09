# Awards : mise en production

Guide pas à pas pour activer les Awards sur Supabase et Vercel. Rien de ce qui suit n'a été lancé :
chaque étape est à faire par l'administrateur, dans l'ordre, après relecture.

Aucun script ne touche `fighters`, `member_relations` ni les distinctions des fiches. Fighters et le QG
ne sont pas concernés.

## 0. Avant de commencer

- Branche à déployer : `claude/awards-integration` (prévisualisation Vercel). Ne rien fusionner dans
  `main` avant d'avoir validé la prévisualisation.
- Deux fichiers SQL, dans cet ordre :
  1. `scripts/migrations/2026-12-08_awards.sql` : schéma (8 tables, 1 fonction, RLS sans policy).
  2. `scripts/migrations/2026-12-09_awards_2026_categories.sql` : données de l'édition 2026
     (1 édition « announced », 15 catégories dont 14 « announced » et 1 « draft », aucun nommé).
- Roys : la base affiche déjà « BALLON D'OR 2025 ». Aucune requête de correction n'est nécessaire.
  La mention « Ballon d'Or 2006 » de sa biographie reste telle quelle tant que tu ne l'as pas confirmée.

## 1. Sauvegarde

Les deux scripts créent des tables neuves et n'écrivent nulle part ailleurs, mais on sauvegarde quand
même avant toute opération.

**Option A, tableau de bord Supabase** (plans payants seulement) : Project Settings > Database >
Backups, vérifier qu'une sauvegarde récente existe. Sur le plan gratuit, il n'y a pas de sauvegarde
téléchargeable : passer à l'option B ou C.

**Option B, `pg_dump` depuis ton ordinateur** (outil gratuit, PostgreSQL client) :

```bash
pg_dump "$SUPABASE_DB_URL" --schema=public --no-owner --no-privileges -Fc -f guilde-avant-awards.dump
```

`SUPABASE_DB_URL` est la chaîne de connexion de Project Settings > Database > Connection string
(mode « Session »). Mets-la dans une variable de ton terminal, jamais dans un fichier du dépôt ni
dans un chat.

**Option C, copie dans la base** (éditeur SQL Supabase), même méthode que `docs/MIGRATION_EXTRAS.md` :

```sql
create table public.fighters_backup_20261209 as table public.fighters;
select (select count(*) from public.fighters) as source,
       (select count(*) from public.fighters_backup_20261209) as copie;
```

Les deux nombres doivent être égaux. Cette copie n'a pas de RLS par défaut : active-la tout de suite
(`alter table public.fighters_backup_20261209 enable row level security;`) et supprime-la une fois la
mise en production validée.

## 2. Migration 1 : schéma

1. Supabase > SQL Editor > New query.
2. Coller tout le contenu de `2026-12-08_awards.sql` (sections « UP » seulement, les sections
   VÉRIFICATION et DOWN sont en commentaire).
3. Run. Résultat attendu : « Success. No rows returned ».

Vérifications (nouvelle requête) :

```sql
select relname, relrowsecurity from pg_class where relname like 'awards_%' and relkind = 'r' order by 1;
-- 8 lignes, toutes à true
select count(*) from pg_policies where tablename like 'awards_%';
-- 0 : la clé publique ne lit ni n'écrit rien, seul le serveur (service_role) accède aux tables
select proname from pg_proc where proname = 'awards_cast_ballot';
-- 1 ligne
```

Contrôle de la contrainte de dates (doit ÉCHOUER, rien n'est écrit) :

```sql
insert into public.awards_editions (slug, year, title, vote_opens_at, vote_closes_at)
values ('test', 2026, 'Test', now(), now() - interval '1 day');
```

## 3. Migration 2 : édition 2026 et catégories

1. Relire la liste des 15 catégories dans `docs/awards/INVENTAIRE-2026.md` (intitulés, descriptions,
   lauréats précédents). Les textes se modifient aussi après coup dans `/admin-awards`.
2. SQL Editor > New query, coller `2026-12-09_awards_2026_categories.sql`, Run. Le script est dans une
   transaction et idempotent : le relancer ne crée pas de doublon.

Vérifications :

```sql
select slug, status, year from public.awards_editions where slug = 'awards-2026';
-- awards-2026 | announced | 2026
select status, count(*) from public.awards_categories
 where edition_id = (select id from public.awards_editions where slug = 'awards-2026')
 group by status;
-- announced 14, draft 1
select count(*) from public.awards_nominees n join public.awards_categories c on c.id = n.category_id
 where c.edition_id = (select id from public.awards_editions where slug = 'awards-2026');
-- 0
```

Le vote reste fermé : la fonction de dépôt exige une édition « voting » et une catégorie « open ».

## 4. Vercel : variables d'environnement

Vercel > projet > Settings > Environment Variables. Ajouter pour Production et Preview :

| Variable | Règle | Rôle |
| --- | --- | --- |
| `AWARDS_CODE_PEPPER` | au moins 32 caractères aléatoires | empreinte des codes de vote ; sans elle, les codes sont désactivés |
| `AWARDS_OWNER_SECRET` | au moins 20 caractères, différente de `ADMIN_PASSWORD` | accès aux résultats confidentiels, réservé à toi |

Pour générer une valeur sur ton ordinateur :

```bash
openssl rand -base64 48
```

Ne colle ces valeurs nulle part ailleurs que dans Vercel (ni dépôt, ni chat, ni capture). Ne change
plus `AWARDS_CODE_PEPPER` une fois les codes distribués : les codes déjà donnés ne seraient plus
reconnus. `SUPABASE_SERVICE_ROLE_KEY` et `ADMIN_PASSWORD` existent déjà et ne changent pas.

Après l'ajout : Deployments > dernier déploiement > Redeploy (les variables ne s'appliquent qu'aux
nouveaux déploiements).

## 5. Contrôles sur la prévisualisation

Sur l'URL de prévisualisation de la branche (protection Vercel laissée active, connecte-toi normalement) :

1. `/awards` : bandeau 2026, 14 catégories visibles avec « Nominations à venir », aucune case de vote.
2. `/awards` > Hall of Fame : étagère, ouverture d'un volume, feuilletage, sommaire, retour à l'étagère.
3. `/admin-awards` (connexion admin) : l'édition et ses catégories apparaissent ; l'onglet résultats
   demande le secret propriétaire et ne montre rien sans lui.
4. `/admin-awards/ceremonie` : passage des diapositives, effets sonores (coupables avec M), aucune musique
   tant qu'aucun fichier n'est renseigné.
5. Fiche de Roys : « Ballon d'Or 2025 », tenant du titre.
6. Console du navigateur sans erreur, page lisible à 320 px.

Si tout est bon, la fusion dans `main` se fait par une pull request, après ta validation.

## 6. Ouvrir les nominations puis le vote (plus tard)

Tout se fait dans `/admin-awards`, jamais en SQL : ajouter les nommés, passer les catégories en
« open », générer les codes des votants (affichés une seule fois), puis passer l'édition en « voting »
avec ses dates. Le dépouillement est visible par le seul propriétaire.

## 7. Annulation

Dans l'ordre inverse, et seulement si nécessaire.

Migration 2 (refusé par la base si des bulletins existent déjà) :

```sql
delete from public.awards_editions where slug = 'awards-2026' and status in ('draft', 'announced');
```

Migration 1 (supprime toutes les données Awards, bulletins et journal compris) :

```sql
drop function if exists public.awards_cast_ballot(bigint, text, text, jsonb);
drop table if exists public.awards_audit;
drop table if exists public.awards_results;
drop table if exists public.awards_answers;
drop table if exists public.awards_ballots;
drop table if exists public.awards_voters;
drop table if exists public.awards_nominees;
drop table if exists public.awards_categories;
drop table if exists public.awards_editions;
```

Le site continue de fonctionner sans ces tables : la page Awards affiche son état vide.

## 8. TMDB avant la production

Constat (FAQ officielle développeurs TMDB, mise à jour 2025-10-07) :

- usage non commercial gratuit, avec attribution ; usage commercial (revenus au profit du
  propriétaire) soumis à accord écrit de TMDB ;
- mention obligatoire : « This product uses the TMDB API but is not endorsed or certified by TMDB »,
  avec un logo TMDB approuvé, non modifié, moins visible que le logo du site, dans une section
  « À propos » ou « Crédits » ;
- TMDB ne revendique pas la propriété des images : les droits des affiches et logos restent à leurs
  ayants droit.

La FAQ ne dit rien de la mise en cache. La page des conditions d'utilisation de l'API
(`www.themoviedb.org/api-terms-of-use`) n'a pas pu être lue depuis l'environnement de travail (domaine
bloqué par le réseau). À relire toi-même avant la production, en particulier les clauses sur le
stockage des images.

État du site : la mention existe sur `/cinema` (en français). Elle manque ailleurs (bibliothèque,
recherche d'œuvres, logos copiés localement). Recommandation : ajouter la mention et le logo TMDB dans
une page Crédits ou le pied de page, et garder les copies locales seulement si les conditions le
permettent ; sinon, revenir aux URL d'images TMDB.
