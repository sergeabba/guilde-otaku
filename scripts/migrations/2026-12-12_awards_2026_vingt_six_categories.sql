-- Guilde Otaku Awards 2026 : les 26 catégories officielles, en familles (données seulement).
-- NON EXÉCUTÉE. À lancer seulement avec l'accord de l'administrateur, APRÈS
-- 2026-12-08_awards.sql, 2026-12-09_awards_2026_categories.sql et 2026-12-11_awards_podium_ballon_dor.sql.
--
-- Aucun changement de schéma : la famille, le caractère honorifique, le type de candidature,
-- la taille des nommés collectifs et les co-lauréats se rangent dans la colonne existante
-- `awards_categories.config` (jsonb), lue et validée par lib/awards/engine.ts (parseConfig).
--
-- Ce que fait le script :
--   1. Catégories déjà présentes (13 « announced » + Jaïze d'Or « draft ») : nouvel ordre,
--      famille et règles ajoutées à `config` (fusion, rien n'est effacé). Quatre intitulés prennent
--      la forme officielle : Meilleur Admin, Meilleur Recruteur, Meilleur animateur ou animatrice,
--      Meilleur Départ. Leur état ne change pas.
--   2. Catégories nouvelles (MVP, Recommandations de l'année, Le plus maudit, Maître du Fey,
--      Clash, Drama, Meilleur Couple, Anime de l'année, Manga qui a le plus fait parler le groupe,
--      Anime dont on n'a pas assez parlé, Mot de l'année, Meilleure note vocale) : créées en
--      « draft », donc invisibles, sans nommé.
--   3. Jaïze d'Or : distinction honorifique annuelle (config.honorary = true). Le serveur refuse
--      pour elle les états « nominations », « open » et « closed » : pas de nommé, pas de vote,
--      pas de pourcentage. Elle reste en « draft » ; sa place dans la cérémonie suit sa position,
--      modifiable dans /admin-awards.
--
-- Ne fait PAS : aucun nommé, aucun vote, aucun résultat, aucune date. L'édition reste
-- « announced » : le scrutin reste fermé (awards_cast_ballot exige une édition « voting » et une
-- catégorie « open »). Seules les lignes encore en draft, hidden ou announced sont touchées.
--
-- Idempotent : relancer le script redonne le même état (insertion « on conflict do nothing »,
-- mises à jour par valeurs fixes, fusion jsonb).

-- ── UP ────────────────────────────────────────────────────────────────────────
begin;

with e as (select id from public.awards_editions where slug = 'awards-2026'),
cats (position, slug, title, emblem, family, cfg, question, description) as (values
  -- Majeures
  (0,  'ballon-d-or', 'Ballon d''Or', 'couronne', 'majeure', '{"candidate":"membre"}',
       'Qui mérite le Ballon d''Or 2026 ?', 'La plus haute distinction de la Guilde.'),
  (1,  'mvp', 'MVP', 'couronne', 'majeure', '{"candidate":"membre"}',
       'Qui est le MVP de l''année ?', 'Le membre le plus précieux de l''année pour la Guilde.'),
  (2,  'homme-de-l-annee', 'Homme de l''année', 'etoile', 'majeure', '{"candidate":"membre"}', '', ''),
  (3,  'femme-de-l-annee', 'Femme de l''année', 'etoile', 'majeure', '{"candidate":"membre"}', '', ''),
  -- Communauté
  (4,  'admin-de-l-annee', 'Meilleur Admin', 'sceau', 'communaute', '{"candidate":"membre"}', '', ''),
  (5,  'recruteur-de-l-annee', 'Meilleur Recruteur', 'plume', 'communaute', '{"candidate":"membre"}', '', ''),
  (6,  'recrue-de-l-annee', 'Recrue de l''année', 'etoile', 'communaute', '{"candidate":"membre"}', '', ''),
  (7,  'animatrice-de-l-annee', 'Meilleur animateur ou animatrice', 'micro', 'communaute', '{"candidate":"membre"}', '', ''),
  (8,  'recommandations-de-l-annee', 'Recommandations de l''année', 'plume', 'communaute', '{"candidate":"membre"}',
       'Qui a fait les meilleures recommandations cette année ?', 'Le membre dont les recommandations ont le plus servi au groupe. Intitulé modifiable.'),
  -- Chaos
  (9,  'antagoniste-de-l-annee', 'Antagoniste de l''année', 'sceau', 'chaos', '{"candidate":"membre"}', '', ''),
  (10, 'le-plus-maudit', 'Le plus maudit', 'sceau', 'chaos', '{"candidate":"membre"}',
       'Qui est le plus maudit de l''année ?', 'Distinction humoristique : le membre que la chance a le plus souvent oublié.'),
  (11, 'maitre-du-fey', 'Maître du Fey', 'sceau', 'chaos', '{"candidate":"membre"}',
       'Qui est le Maître du Fey ?', 'Distinction propre à la Guilde.'),
  (12, 'clash-de-l-annee', 'Clash de l''année', 'podium', 'chaos', '{"candidate":"membre"}',
       'Qui a signé le clash de l''année ?', 'Le membre auteur du clash qui a le plus marqué le groupe.'),
  (13, 'drama-de-l-annee', 'Drama de l''année', 'podium', 'chaos', '{"candidate":"groupe","groupMin":2,"groupMax":8}',
       'Quel est le drama de l''année ?', 'Distinction collective : les membres réunis dans le drama qui a le plus fait parler.'),
  (14, 'surcote-de-l-annee', 'Surcoté de l''année', 'podium', 'chaos', '{"candidate":"membre"}', '', ''),
  (15, 'sous-cote-de-l-annee', 'Sous-coté de l''année', 'podium', 'chaos', '{"candidate":"membre","coLaureates":true}', '', ''),
  (16, 'fantome-de-l-annee', 'Fantôme de l''année', 'ecran', 'chaos', '{"candidate":"membre"}', '', ''),
  (17, 'depart-de-l-annee', 'Meilleur Départ', 'plume', 'chaos', '{"candidate":"membre"}', '', ''),
  -- Relations
  (18, 'duo-de-l-annee', 'Duo de l''année', 'duo', 'relations', '{"candidate":"duo","groupMin":2,"groupMax":2}', '', ''),
  (19, 'couple-de-l-annee', 'Meilleur Couple', 'duo', 'relations', '{"candidate":"couple","groupMin":2,"groupMax":2}',
       'Quel est le couple de l''année ?', 'Deux membres, une seule candidature.'),
  -- Culture
  (20, 'anime-de-l-annee', 'Anime de l''année', 'ecran', 'culture', '{"candidate":"oeuvre"}',
       'Quel est l''anime de l''année ?', 'Une œuvre récompensée, pas un membre.'),
  (21, 'manga-le-plus-discute', 'Manga qui a le plus fait parler le groupe', 'plume', 'culture', '{"candidate":"oeuvre","coLaureates":true}',
       'Quel manga a le plus fait parler le groupe ?', 'Une œuvre récompensée, pas un membre.'),
  (22, 'anime-sous-estime', 'Anime dont on n''a pas assez parlé', 'ecran', 'culture', '{"candidate":"oeuvre","coLaureates":true}',
       'Quel anime méritait qu''on en parle plus ?', 'Une œuvre récompensée, pas un membre.'),
  (23, 'mot-de-l-annee', 'Mot de l''année', 'plume', 'culture', '{"candidate":"expression"}',
       'Quel est le mot de l''année ?', 'Le mot ou l''expression qui a marqué la Guilde.'),
  (24, 'note-vocale-de-l-annee', 'Meilleure note vocale', 'micro', 'culture', '{"candidate":"membre"}',
       'Quelle est la meilleure note vocale de l''année ?', 'Le membre auteur de la note vocale la plus mémorable.'),
  -- Hommage
  (25, 'jaize-d-or', 'Jaïze d''Or', 'couronne', 'hommage', '{"candidate":"membre","honorary":true}', '', '')
),
upd as (
  update public.awards_categories c
     set position = x.position,
         title    = x.title,
         config   = c.config || jsonb_build_object('family', x.family) || x.cfg::jsonb,
         updated_at = now()
    from cats x, e
   where c.edition_id = e.id and c.slug = x.slug
     and c.status in ('draft', 'hidden', 'announced')
  returning c.slug
)
insert into public.awards_categories (edition_id, position, slug, title, emblem, status, question, description, kind, config)
select e.id, x.position, x.slug, x.title, x.emblem, 'draft', x.question, x.description, 'single',
       jsonb_build_object('family', x.family) || x.cfg::jsonb
  from e, cats x
on conflict (edition_id, slug) do nothing;

commit;

-- ── VÉRIFICATION ─────────────────────────────────────────────────────────────
-- 26 catégories, dans l'ordre officiel, avec leur famille :
-- select position, slug, title, status, config->>'family' as famille, config->>'honorary' as hommage
--   from public.awards_categories
--  where edition_id = (select id from public.awards_editions where slug = 'awards-2026') order by position;
-- Attendu : 26 lignes ; 13 « announced » (inchangées), 13 « draft » (12 nouvelles + Jaïze d'Or) ;
-- Jaïze d'Or : famille hommage, hommage = true.
-- Aucun nommé, aucun bulletin, aucun résultat :
-- select (select count(*) from public.awards_nominees n join public.awards_categories c on c.id = n.category_id
--          where c.edition_id = (select id from public.awards_editions where slug = 'awards-2026')) as nommes,
--        (select count(*) from public.awards_ballots b
--          where b.edition_id = (select id from public.awards_editions where slug = 'awards-2026')) as bulletins;
-- L'édition reste fermée au vote :
-- select status from public.awards_editions where slug = 'awards-2026';   -- attendu : announced

-- ── DOWN ──────────────────────────────────────────────────────────────────────
-- Retire les 12 catégories créées ici si elles sont encore en brouillon et sans nommé.
-- Les intitulés, positions et règles des catégories existantes se reprennent dans /admin-awards.
-- delete from public.awards_categories c
--  using public.awards_editions e
--  where c.edition_id = e.id and e.slug = 'awards-2026' and c.status = 'draft'
--    and c.slug in ('mvp','recommandations-de-l-annee','le-plus-maudit','maitre-du-fey','clash-de-l-annee',
--                   'drama-de-l-annee','couple-de-l-annee','anime-de-l-annee','manga-le-plus-discute',
--                   'anime-sous-estime','mot-de-l-annee','note-vocale-de-l-annee')
--    and not exists (select 1 from public.awards_nominees n where n.category_id = c.id);
