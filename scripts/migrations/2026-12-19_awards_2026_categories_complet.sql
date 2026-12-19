-- Guilde Otaku Awards 2026 : script SQL idempotent de secours pour compléter les 26 catégories.
-- NON EXÉCUTÉ. À exécuter manuellement dans Supabase > SQL Editor UNIQUEMENT après validation
-- de l'administrateur et vérification en lecture seule de l'état de la base.
--
-- Compatible avec le schéma réel (aucun changement de schéma, aucune nouvelle table).
-- Représente une alternative atomique à l'import en masse depuis /admin-awards.
--
-- Ce que fait ce script (transaction unique, idempotent) :
--   1. Met à jour `position`, `config` (fusion jsonb : famille, type de candidature,
--      honorary, coLaureates, groupMin/groupMax) des catégories déjà présentes et encore
--      en draft / hidden / announced.
--   2. Complète `question` et `description` des catégories existantes UNIQUEMENT lorsqu'elles
--      sont vides (préserve les textes déjà rédigés manuellement, ex. Couple ou Animateur).
--   3. Crée les catégories manquantes (ex. MVP, Meilleur Recruteur et les 10 nouvelles) en
--      statut `draft` (invisibles du public, sans nommé, vote fermé).
--   4. Force `jaize-d-or` en distinction honorifique (`config.honorary = true`, famille `hommage`).
--
-- Ce que ce script NE fait PAS :
--   - Ne supprime aucune catégorie existante (en particulier `expression-de-l-annee` id=16 est
--     conservée telle quelle : rapprochement éventuel avec `mot-de-l-annee` à décider dans /admin-awards).
--   - Ne touche ni aux nommés, ni aux votants, ni aux bulletins, ni aux résultats.
--   - Ne change pas le statut de l'édition (`awards-2026` reste `announced`) et n'ouvre aucun vote.

-- ── 1. UP ─────────────────────────────────────────────────────────────────────
begin;

with e as (select id from public.awards_editions where slug = 'awards-2026'),
cats (position, slug, title, emblem, family, cfg, question, description) as (values
  -- Majeures
  (0,  'ballon-d-or', 'Ballon d''Or', 'couronne', 'majeure', '{"candidate":"membre"}',
       'Qui mérite le Ballon d''Or 2026 ?',
       'La plus haute distinction de la Guilde : le membre le plus décisif, celui qui a le plus marqué l''année.'),
  (1,  'mvp', 'MVP', 'couronne', 'majeure', '{"candidate":"membre"}',
       'Qui est le MVP de l''année ?',
       'Le membre le plus précieux de l''année pour la Guilde, celui sans qui le groupe n''aurait pas été le même.'),
  (2,  'homme-de-l-annee', 'Homme de l''année', 'etoile', 'majeure', '{"candidate":"membre"}',
       'Qui est l''homme de l''année ?',
       'Le membre qui a porté l''année par sa présence et ses contributions.'),
  (3,  'femme-de-l-annee', 'Femme de l''année', 'etoile', 'majeure', '{"candidate":"membre"}',
       'Qui est la femme de l''année ?',
       'La membre qui a porté l''année par sa présence et ses contributions.'),
  -- Communauté
  (4,  'admin-de-l-annee', 'Meilleur Admin', 'sceau', 'communaute', '{"candidate":"membre"}',
       'Quel admin a le mieux tenu la Guilde cette année ?',
       'L''administrateur ou l''administratrice qui a le mieux fait vivre et protégé la Guilde.'),
  (5,  'recruteur-de-l-annee', 'Meilleur Recruteur', 'plume', 'communaute', '{"candidate":"membre"}',
       'Qui a fait entrer les meilleures recrues ?',
       'Le membre dont les invitations ont le plus enrichi la Guilde.'),
  (6,  'recrue-de-l-annee', 'Recrue de l''année', 'etoile', 'communaute', '{"candidate":"membre"}',
       'Quelle est la meilleure recrue de l''année ?',
       'Le nouveau membre qui s''est imposé le plus vite.'),
  (7,  'animatrice-de-l-annee', 'Meilleur animateur ou animatrice', 'micro', 'communaute', '{"candidate":"membre"}',
       'Qui a le mieux animé la Guilde cette année ?',
       'Quiz, débats, soirées : la personne qui a le plus animé la vie du groupe.'),
  (8,  'recommandations-de-l-annee', 'Recommandations de l''année', 'plume', 'communaute', '{"candidate":"membre"}',
       'Qui a fait les meilleures recommandations cette année ?',
       'Le membre dont les recommandations d''animes, mangas ou œuvres ont le plus servi au groupe.'),
  -- Chaos
  (9,  'antagoniste-de-l-annee', 'Antagoniste de l''année', 'sceau', 'chaos', '{"candidate":"membre"}',
       'Qui est l''antagoniste de l''année ?',
       'Le membre qui a le plus fait réagir : citations, notes vocales et prises de position.'),
  (10, 'le-plus-maudit', 'Le plus maudit', 'eclair', 'chaos', '{"candidate":"membre"}',
       'Qui est le plus maudit de l''année ?',
       'Distinction humoristique : le membre que la chance a le plus souvent oublié.'),
  (11, 'maitre-du-fey', 'Maître du Fey', 'sceau', 'chaos', '{"candidate":"membre"}',
       'Qui est le Maître du Fey ?',
       'Distinction propre à la Guilde.'),
  (12, 'clash-de-l-annee', 'Clash de l''année', 'eclair', 'chaos', '{"candidate":"membre"}',
       'Qui a signé le clash de l''année ?',
       'Le membre auteur du clash qui a le plus marqué le groupe.'),
  (13, 'drama-de-l-annee', 'Drama de l''année', 'podium', 'chaos', '{"candidate":"groupe","groupMin":2,"groupMax":8}',
       'Quel est le drama de l''année ?',
       'Distinction collective : les membres réunis dans le drama qui a le plus fait parler.'),
  (14, 'surcote-de-l-annee', 'Surcoté de l''année', 'podium', 'chaos', '{"candidate":"membre"}',
       'Qui est le plus surcoté de l''année ?',
       'Distinction humoristique : la réputation qui dépasse (peut-être) la réalité.'),
  (15, 'sous-cote-de-l-annee', 'Sous-coté de l''année', 'podium', 'chaos', '{"candidate":"membre","coLaureates":true}',
       'Qui est le plus sous-coté de l''année ?',
       'Le membre dont la valeur mérite d''être enfin reconnue.'),
  (16, 'fantome-de-l-annee', 'Fantôme de l''année', 'ecran', 'chaos', '{"candidate":"membre"}',
       'Qui est le fantôme de l''année ?',
       'Distinction humoristique : le membre le plus discret, présent sans jamais se montrer.'),
  (17, 'depart-de-l-annee', 'Meilleur Départ', 'plume', 'chaos', '{"candidate":"membre"}',
       'Quel départ a le plus marqué l''année ?',
       'Le départ, ou le retour, qui a le plus marqué la Guilde.'),
  -- Relations
  (18, 'duo-de-l-annee', 'Duo de l''année', 'duo', 'relations', '{"candidate":"duo","groupMin":2,"groupMax":2}',
       'Quel est le duo de l''année ?',
       'Deux membres inséparables, dans les discussions comme dans les délires.'),
  (19, 'couple-de-l-annee', 'Meilleur Couple', 'liens', 'relations', '{"candidate":"couple","groupMin":2,"groupMax":2}',
       'Quel est le couple de l''année ?',
       'Deux membres, une seule candidature.'),
  -- Culture
  (20, 'anime-de-l-annee', 'Anime de l''année', 'ecran', 'culture', '{"candidate":"oeuvre"}',
       'Quel est l''anime de l''année ?',
       'L''anime qui a le plus marqué la Guilde cette année.'),
  (21, 'manga-le-plus-discute', 'Manga qui a le plus fait parler le groupe', 'livre', 'culture', '{"candidate":"oeuvre","coLaureates":true}',
       'Quel manga a le plus fait parler le groupe ?',
       'Le manga qui a le plus alimenté les débats et les réactions de la Guilde.'),
  (22, 'anime-sous-estime', 'Anime dont on n''a pas assez parlé', 'ecran', 'culture', '{"candidate":"oeuvre","coLaureates":true}',
       'Quel anime méritait qu''on en parle plus ?',
       'La pépite ou l''anime sous-exposé qui méritait davantage de discussions.'),
  (23, 'mot-de-l-annee', 'Mot de l''année', 'plume', 'culture', '{"candidate":"expression"}',
       'Quel est le mot de l''année ?',
       'Le mot, la phrase culte ou l''expression qui a marqué le vocabulaire de la Guilde.'),
  (24, 'note-vocale-de-l-annee', 'Meilleure note vocale', 'micro', 'culture', '{"candidate":"membre"}',
       'Quelle est la meilleure note vocale de l''année ?',
       'Le membre auteur de la note vocale la plus mémorable.'),
  -- Hommage (exclusivement réservé à Jaïze, hors compétition)
  (25, 'jaize-d-or', 'Jaïze d''Or', 'laurier', 'hommage', '{"candidate":"membre","honorary":true}',
       '',
       'Hommage annuel de la Guilde exclusivement réservé à Jaïze. Remis hors compétition, sans nomination ni vote.')
),
upd as (
  update public.awards_categories c
     set position    = x.position,
         question    = case when coalesce(btrim(c.question), '') = '' then x.question else c.question end,
         description = case when coalesce(btrim(c.description), '') = '' then x.description else c.description end,
         emblem      = case when c.slug = 'jaize-d-or' then 'laurier'
                            when coalesce(btrim(c.emblem), '') in ('', 'etoile') and x.emblem <> 'etoile' then x.emblem
                            else c.emblem end,
         config      = c.config || jsonb_build_object('family', x.family) || x.cfg::jsonb,
         updated_at  = now()
    from cats x, e
   where c.edition_id = e.id
     and c.slug = x.slug
     and c.status in ('draft', 'hidden', 'announced')
  returning c.slug
)
insert into public.awards_categories (edition_id, position, slug, title, emblem, status, question, description, kind, config)
select e.id, x.position, x.slug, x.title, x.emblem, 'draft', x.question, x.description, 'single',
       jsonb_build_object('family', x.family) || x.cfg::jsonb
  from e, cats x
on conflict (edition_id, slug) do nothing;

commit;

-- ── 2. VÉRIFICATION (lecture seule) ───────────────────────────────────────────
-- select position, slug, title, status, emblem, config->>'family' as famille,
--        config->>'candidate' as candidature, config->>'honorary' as hommage,
--        char_length(question) as q_len, char_length(description) as d_len
--   from public.awards_categories
--  where edition_id = (select id from public.awards_editions where slug = 'awards-2026')
--  order by position, id;
--
-- Attendu sur la base actuelle (15 lignes avant -> 27 lignes après si expression-de-l-annee est conservée) :
--   - 12 catégories déjà `announced` inchangées en statut
--   - 14 nouvelles catégories en `draft` (mvp, recruteur-de-l-annee + les 10 nouvelles de la liste)
--   - jaize-d-or : famille = hommage, hommage = true, emblem = laurier, status = draft
--   - expression-de-l-annee : conservée intacte (à fusionner ou renommer librement dans /admin-awards)
--   - couple-de-l-annee : question/description remplies, candidate = couple, family = relations
--
-- Vérification que le vote reste fermé et qu'aucun nommé ni bulletin n'a été créé :
-- select (select status from public.awards_editions where slug = 'awards-2026') as edition_status,
--        (select count(*) from public.awards_nominees n join public.awards_categories c on c.id = n.category_id
--          where c.edition_id = (select id from public.awards_editions where slug = 'awards-2026')) as nommes,
--        (select count(*) from public.awards_ballots b
--          where b.edition_id = (select id from public.awards_editions where slug = 'awards-2026')) as bulletins;

-- ── 3. DOWN (retire uniquement les catégories créées par ce script si encore en draft sans nommé) ──
-- delete from public.awards_categories c
--  using public.awards_editions e
--  where c.edition_id = e.id and e.slug = 'awards-2026' and c.status = 'draft'
--    and c.slug in ('mvp','recruteur-de-l-annee','recommandations-de-l-annee','le-plus-maudit',
--                   'maitre-du-fey','clash-de-l-annee','drama-de-l-annee','anime-de-l-annee',
--                   'manga-le-plus-discute','anime-sous-estime','mot-de-l-annee','note-vocale-de-l-annee')
--    and not exists (select 1 from public.awards_nominees n where n.category_id = c.id);
