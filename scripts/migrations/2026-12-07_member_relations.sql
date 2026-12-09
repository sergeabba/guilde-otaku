-- Guilde Otaku : les liens de la Guilde (relations personnelles entre membres).
-- À exécuter MANUELLEMENT dans l'éditeur SQL Supabase, après relecture et accord.
-- Crée UNE table neuve ; ne modifie ni ne supprime aucune donnée existante.
-- Réversible : voir DOWN en bas.
--
-- member_relations : une relation déclarée À LA MAIN par l'admin entre deux membres
--   (amitié, meilleurs amis, couple, fraternité, rivalité, duo, mentor et disciple,
--   partenaires, ou un type personnalisé). Rien n'y est jamais écrit automatiquement :
--   les affinités culturelles (favoris en commun) et les liens de communauté (équipes,
--   distinctions) sont calculés à part, à l'affichage, et ne passent pas par cette table.
--
-- Règles d'intégrité :
--   - deux membres distincts, existants (clé étrangère, suppression en cascade) ;
--   - une seule relation d'un même type par paire, quel que soit l'ordre (index unique) ;
--   - « autre » exige un libellé personnalisé ;
--   - le sens compte pour mentor et disciple (member_a = mentor, member_b = disciple) et
--     pour un lien à sens unique (reciprocity = 'a_vers_b') ; sinon le lien est mutuel ;
--   - publication : un lien n'est « published » que si les DEUX membres ont donné leur
--     accord (consent_a et consent_b cochés par l'admin après leur avoir demandé).
-- Accès : RLS activé sans aucune policy. La clé publique (anon) ne lit ni n'écrit rien.
-- Seul le serveur du site (clé service_role) lit les liens publiés (page /liens) et
-- écrit (route /api/admin/relations, protégée par le mot de passe admin).

-- ── 1. UP ─────────────────────────────────────────────────────────────────────
create table if not exists public.member_relations (
  id            bigint generated always as identity primary key,
  member_a      bigint      not null references public.fighters(id) on delete cascade,
  member_b      bigint      not null references public.fighters(id) on delete cascade,
  kind          text        not null check (kind in ('amitie', 'meilleurs-amis', 'couple', 'fraternite', 'rivalite', 'duo', 'mentor', 'partenaires', 'autre')),
  custom_label  text        null check (custom_label is null or char_length(custom_label) between 2 and 40),
  name          text        null check (name is null or char_length(name) between 1 and 60),        -- nom du lien (« Les deux pinceaux »)
  description   text        null check (description is null or char_length(description) <= 600),
  moments       jsonb       not null default '[]'::jsonb                                               -- histoires communes : [{ "title": "...", "year": 2024 }]
                check (jsonb_typeof(moments) = 'array' and jsonb_array_length(moments) <= 8),
  illustration  text        null check (illustration is null or illustration ~ '^(https://|/)[^\s]{1,400}$'),
  reciprocity   text        not null default 'mutuelle' check (reciprocity in ('mutuelle', 'a_vers_b')),
  level         smallint    null check (level is null or level between 1 and 10),                    -- rang du lien, fixé par l'admin
  consent_a     boolean     not null default false,
  consent_b     boolean     not null default false,
  status        text        not null default 'draft' check (status in ('draft', 'published', 'archived')),
  position      integer     not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint member_relations_distinct check (member_a <> member_b),
  constraint member_relations_custom check ((kind = 'autre') = (custom_label is not null)),
  constraint member_relations_mentor check (kind <> 'mentor' or reciprocity = 'a_vers_b'),
  constraint member_relations_consent check (status <> 'published' or (consent_a and consent_b))
);

-- Une relation d'un type donné par paire, dans un sens ou dans l'autre.
create unique index if not exists member_relations_pair_kind
  on public.member_relations (least(member_a, member_b), greatest(member_a, member_b), kind);
create index if not exists member_relations_a_idx on public.member_relations (member_a);
create index if not exists member_relations_b_idx on public.member_relations (member_b);
create index if not exists member_relations_pub_idx on public.member_relations (status, position, id);

alter table public.member_relations enable row level security;

-- ── 2. VÉRIFICATION ───────────────────────────────────────────────────────────
-- select count(*) from public.member_relations;                                    -- 0 au départ
-- select relname, relrowsecurity from pg_class where relname = 'member_relations'; -- true
-- Doit échouer (publication sans accord) :
--   insert into public.member_relations (member_a, member_b, kind, status) values (1, 3, 'amitie', 'published');

-- ── 3. DOWN (annulation : supprime la table et tous les liens) ──────────────
-- drop table if exists public.member_relations;
