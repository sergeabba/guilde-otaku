-- Guilde Otaku Awards 2026 : base de travail des catégories (données, pas de schéma).
-- À exécuter APRÈS 2026-12-08_awards.sql, et seulement avec l'accord de l'administrateur.
--
-- Source : les distinctions réellement inscrites sur les fiches (colonne `badge` et
-- `extras.awards`), plus « MVP des Otaku Awards 2024 » cité dans une biographie. Aucune catégorie
-- de démonstration. Aucun nommé, aucun résultat, aucune date : tout se règle ensuite dans
-- /admin-awards (intitulés, descriptions, ordre, nommés, états).
--
-- États posés :
--   - édition 2026 « announced » : publique, sans nommés, vote fermé ;
--   - catégories reconduites « announced » : intitulé et description publics, « Nominations à venir » ;
--   - « Jaïze d'Or » en « draft » (invisible) : distinction propre à un membre, reconduction à décider.
-- Le vote reste fermé côté serveur : la fonction awards_cast_ballot exige une édition « voting »
-- ET une catégorie « open ». Rien ici ne l'ouvre.
--
-- Idempotent : relancer le script ne crée pas de doublon (on conflict do nothing).
--
-- 11 décembre 2026 : le MVP et le Ballon d'Or sont la même distinction. La ligne « mvp » est
-- retirée d'ici ; une base où ce script a déjà tourné se met à jour avec
-- 2026-12-11_awards_podium_ballon_dor.sql (ce script-ci n'est pas à relancer).

-- ── UP ────────────────────────────────────────────────────────────────────────
begin;

insert into public.awards_editions (slug, year, title, tagline, intro, status, accent, romaji)
values (
  'awards-2026', 2026, 'Guilde Otaku Awards',
  'La cérémonie annuelle de la Guilde.',
  'Les catégories de l''édition 2026 sont annoncées. Les nominations et l''ouverture des votes suivront.',
  'announced', '#d7332b', 'Hyōshō'
)
on conflict (slug) do nothing;

with e as (select id from public.awards_editions where slug = 'awards-2026'),
cats (position, slug, title, emblem, status, question, description) as (values
  (0,  'ballon-d-or',          'Ballon d''Or',               'couronne', 'announced',
       'Qui mérite le Ballon d''Or 2026 ?',
       'La plus haute distinction de la Guilde : le membre le plus décisif, celui qui a le plus marqué l''année.'),
  (2,  'homme-de-l-annee',     'Homme de l''année',          'etoile',   'announced',
       'Qui est l''homme de l''année ?',
       'Le membre qui a porté l''année par sa présence et ses contributions.'),
  (3,  'femme-de-l-annee',     'Femme de l''année',          'etoile',   'announced',
       'Qui est la femme de l''année ?',
       'La membre qui a porté l''année par sa présence et ses contributions.'),
  (4,  'admin-de-l-annee',     'Admin de l''année',          'sceau',    'announced',
       'Quel admin a le mieux tenu la Guilde cette année ?',
       'L''administrateur ou l''administratrice qui a le mieux fait vivre et protégé la Guilde.'),
  (5,  'recruteur-de-l-annee', 'Recruteur de l''année',      'plume',    'announced',
       'Qui a fait entrer les meilleures recrues ?',
       'Le membre dont les invitations ont le plus enrichi la Guilde.'),
  (6,  'recrue-de-l-annee',    'Recrue de l''année',         'etoile',   'announced',
       'Quelle est la meilleure recrue de l''année ?',
       'Le nouveau membre qui s''est imposé le plus vite.'),
  (7,  'animatrice-de-l-annee','Animatrice de l''année',     'micro',    'announced',
       'Qui a le mieux animé la Guilde cette année ?',
       'Quiz, débats, soirées : la personne qui a le plus animé la vie du groupe.'),
  (8,  'duo-de-l-annee',       'Duo de l''année',            'duo',      'announced',
       'Quel est le duo de l''année ?',
       'Deux membres inséparables, dans les discussions comme dans les délires.'),
  (9,  'antagoniste-de-l-annee','Antagoniste de l''année',   'sceau',    'announced',
       'Qui est l''antagoniste de l''année ?',
       'Le membre qui a le plus fait réagir : citations, notes vocales et prises de position.'),
  (10, 'surcote-de-l-annee',   'Surcoté de l''année',        'podium',   'announced',
       'Qui est le plus surcoté de l''année ?',
       'Distinction humoristique : la réputation qui dépasse (peut-être) la réalité.'),
  (11, 'sous-cote-de-l-annee', 'Sous-coté de l''année',      'podium',   'announced',
       'Qui est le plus sous-coté de l''année ?',
       'Le membre dont la valeur mérite d''être enfin reconnue.'),
  (12, 'fantome-de-l-annee',   'Fantôme de l''année',        'ecran',    'announced',
       'Qui est le fantôme de l''année ?',
       'Distinction humoristique : le membre le plus discret, présent sans jamais se montrer.'),
  (13, 'depart-de-l-annee',    'Départ de l''année',         'plume',    'announced',
       'Quel départ a le plus marqué l''année ?',
       'Le départ, ou le retour, qui a le plus marqué la Guilde.'),
  (14, 'jaize-d-or',           'Jaïze d''Or',                'couronne', 'draft',
       'Qui reçoit le Jaïze d''Or ?',
       'Distinction historique inscrite sur une fiche, sans année. Reconduction à décider.')
)
insert into public.awards_categories (edition_id, position, slug, title, emblem, status, question, description, kind, config)
select e.id, c.position, c.slug, c.title, c.emblem, c.status, c.question, c.description, 'single', '{}'::jsonb
from e, cats c
on conflict (edition_id, slug) do nothing;

commit;

-- ── VÉRIFICATION ─────────────────────────────────────────────────────────────
-- select slug, status, year from public.awards_editions where slug = 'awards-2026';
-- select position, slug, title, status from public.awards_categories
--  where edition_id = (select id from public.awards_editions where slug = 'awards-2026') order by position;
-- Attendu : 14 catégories, 13 « announced », 1 « draft », aucun nommé :
-- select count(*) from public.awards_nominees n join public.awards_categories c on c.id = n.category_id
--  where c.edition_id = (select id from public.awards_editions where slug = 'awards-2026');

-- ── DOWN ──────────────────────────────────────────────────────────────────────
-- Supprime l'édition 2026 et ses catégories (refusé par la base si des bulletins existent).
-- delete from public.awards_editions where slug = 'awards-2026' and status in ('draft', 'announced');
