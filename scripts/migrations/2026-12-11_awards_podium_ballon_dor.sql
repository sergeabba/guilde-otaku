-- Guilde Otaku Awards : podium des résultats + Ballon d'Or seul (le MVP et le Ballon d'Or
-- désignent la même distinction). À exécuter UNE fois, avec l'accord de l'administrateur,
-- dans Supabase > SQL Editor. Ne relance aucune migration précédente.
--
-- 1. Podium : ajoute à awards_results une colonne podium_keys (tableau de "place:clé", par
--    exemple "2:n:12"). Elle n'est remplie qu'au moment où le propriétaire VALIDE un résultat
--    (places 2 et 3, figées avec l'empreinte du décompte). Aucune voix, aucun pourcentage n'y
--    est stocké. Tant que la colonne n'existe pas, le site fonctionne et n'affiche que le lauréat.
-- 2. MVP : supprime la catégorie « MVP » de l'édition 2026, seulement si elle n'a ni nommé ni
--    réponse (c'est le cas aujourd'hui : vote fermé, nominations à venir). La description du
--    Ballon d'Or reprend celle du MVP. Rien d'autre n'est modifié : les biographies et le Hall of
--    Fame restent tels qu'ils sont écrits.
--
-- Idempotent : relancer le script ne change rien de plus.

-- ── UP ────────────────────────────────────────────────────────────────────────
begin;

alter table public.awards_results
  add column if not exists podium_keys text[] not null default '{}'
  check (cardinality(podium_keys) <= 8);

delete from public.awards_categories c
 using public.awards_editions e
 where c.edition_id = e.id and e.slug = 'awards-2026' and c.slug = 'mvp'
   and not exists (select 1 from public.awards_nominees n where n.category_id = c.id)
   and not exists (select 1 from public.awards_answers a where a.category_id = c.id);

update public.awards_categories c
   set description = 'La plus haute distinction de la Guilde : le membre le plus décisif, celui qui a le plus marqué l''année.'
  from public.awards_editions e
 where c.edition_id = e.id and e.slug = 'awards-2026' and c.slug = 'ballon-d-or'
   and c.description = 'La plus haute distinction de la Guilde : le membre qui a le plus marqué l''année.';

commit;

-- ── VÉRIFICATION ─────────────────────────────────────────────────────────────
-- select column_name, data_type from information_schema.columns
--  where table_schema = 'public' and table_name = 'awards_results' and column_name = 'podium_keys';
-- Attendu : 1 ligne (ARRAY).
-- select position, slug, title, status from public.awards_categories
--  where edition_id = (select id from public.awards_editions where slug = 'awards-2026') order by position;
-- Attendu : plus de ligne « mvp » ; 13 catégories « announced » et le Jaïze d'Or en « draft ».

-- ── DOWN ──────────────────────────────────────────────────────────────────────
-- alter table public.awards_results drop column if exists podium_keys;
-- La catégorie MVP peut être recréée depuis /admin-awards (onglet Catégories, Nouvelle catégorie).
