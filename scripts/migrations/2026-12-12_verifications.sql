-- Vérifications avant et après les migrations du 2026-12-12. LECTURE SEULE : aucune requête
-- ne modifie la base. À coller dans Supabase > SQL Editor, avant puis après les deux scripts :
--   2026-12-12_roys_homme_annee_2025.sql
--   2026-12-12_awards_2026_vingt_six_categories.sql

-- 1. Migrations précédentes présentes (attendu : 5 lignes, toutes à true).
select 'site_settings' as objet, to_regclass('public.site_settings') is not null as present
union all select 'awards_categories.config', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'awards_categories' and column_name = 'config')
union all select 'awards_results.podium_keys', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'awards_results' and column_name = 'podium_keys')
union all select 'awards_cast_ballot', exists (select 1 from pg_proc where proname = 'awards_cast_ballot')
union all select 'édition awards-2026', exists (select 1 from public.awards_editions where slug = 'awards-2026');

-- 2. Édition fermée au vote (attendu : announced).
select slug, status from public.awards_editions where slug = 'awards-2026';

-- 3. Catégories 2026, dans l'ordre (avant : 14 lignes ; après : 26 lignes, 13 announced, 13 draft).
select position, slug, title, status, config->>'family' as famille, config->>'honorary' as hommage
  from public.awards_categories
 where edition_id = (select id from public.awards_editions where slug = 'awards-2026')
 order by position, id;
select status, count(*) from public.awards_categories
 where edition_id = (select id from public.awards_editions where slug = 'awards-2026') group by status;

-- 4. Aucun doublon (attendu : aucune ligne).
select slug, count(*) from public.awards_categories
 where edition_id = (select id from public.awards_editions where slug = 'awards-2026')
 group by slug having count(*) > 1;

-- 5. Aucun nommé, aucun bulletin, aucun résultat pour 2026 (attendu : 0, 0, 0).
select (select count(*) from public.awards_nominees n join public.awards_categories c on c.id = n.category_id
         where c.edition_id = (select id from public.awards_editions where slug = 'awards-2026')) as nommes,
       (select count(*) from public.awards_ballots b
         where b.edition_id = (select id from public.awards_editions where slug = 'awards-2026')) as bulletins,
       (select count(*) from public.awards_results r join public.awards_categories c on c.id = r.category_id
         where c.edition_id = (select id from public.awards_editions where slug = 'awards-2026')) as resultats;

-- 6. Jaïze d'Or : hommage sans scrutin (attendu : famille hommage, hommage true, état draft).
select slug, status, config->>'family' as famille, config->>'honorary' as hommage
  from public.awards_categories
 where slug = 'jaize-d-or' and edition_id = (select id from public.awards_editions where slug = 'awards-2026');

-- 7. Roys et Bash (après : Roys = Ballon d'Or 2025 + Homme de l'année 2025 ; Bash inchangé).
select id, name, badge, extras->'awards' as awards from public.fighters where id in (5, 14, 24) order by id;

-- 8. RLS active sur les tables des Awards et des réglages (attendu : true partout).
select tablename, rowsecurity from pg_tables
 where schemaname = 'public' and (tablename like 'awards_%' or tablename = 'site_settings') order by tablename;
