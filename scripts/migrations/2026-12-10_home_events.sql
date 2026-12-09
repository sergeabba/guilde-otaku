-- Accueil : événements à la une et programmation des mises à l'honneur.
-- À exécuter MANUELLEMENT dans l'éditeur SQL Supabase, après relecture et accord.
-- Crée deux tables neuves. Ne modifie ni ne supprime aucune donnée existante.
-- Indépendante des Awards (2026-12-08_awards.sql), mais l'événement Awards 2026 pointe vers /awards.
--
-- home_events     : ce qui occupe la première place de l'accueil, avec dates, textes, visuel, boutons.
--                   Hors de toute plage de dates, l'accueil habituel revient de lui-même.
-- home_spotlights : l'Otaku mis à l'honneur, programmé à l'avance pour une période. Sans
--                   programmation, le site désigne lui-même un membre chaque semaine.
--
-- Accès : RLS activé sans policy. Seul le serveur du site (clé service_role) lit et écrit,
-- après contrôle de la session admin. Tant que ce script n'est pas lancé, le site applique
-- l'événement Awards 2026 intégré au code (1er au 31 décembre 2026) et la désignation automatique.

-- ── 1. UP ─────────────────────────────────────────────────────────────────────
begin;

create table if not exists public.home_events (
  id          bigint generated always as identity primary key,
  slug        text        not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  kind        text        not null default 'custom' check (kind in ('awards', 'custom')),
  title       text        not null check (char_length(title) between 2 and 90),
  kicker      text        not null default '' check (char_length(kicker) <= 80),
  body        text        not null default '' check (char_length(body) <= 600),
  image_url   text        null check (image_url is null or image_url ~ '^(https://|/)[^\s]{1,400}$'),
  accent      text        not null default '#d7332b' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  buttons     jsonb       not null default '[]'::jsonb check (jsonb_typeof(buttons) = 'array' and jsonb_array_length(buttons) <= 3),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  enabled     boolean     not null default true,
  priority    integer     not null default 0,
  in_nav      boolean     not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint home_events_window check (starts_at < ends_at)
);
create index if not exists home_events_window_idx on public.home_events (starts_at, ends_at);

create table if not exists public.home_spotlights (
  id          bigint generated always as identity primary key,
  member_id   bigint      not null references public.fighters(id) on delete cascade,
  starts_on   date        not null,
  ends_on     date        not null,
  headline    text        not null default '' check (char_length(headline) <= 90),
  note        text        not null default '' check (char_length(note) <= 400),
  created_at  timestamptz not null default now(),
  constraint home_spotlights_window check (starts_on <= ends_on)
);
create index if not exists home_spotlights_window_idx on public.home_spotlights (starts_on, ends_on);

alter table public.home_events     enable row level security;
alter table public.home_spotlights enable row level security;

-- Événement Awards 2026 : tout décembre (heure de Paris), puis retour de l'accueil habituel.
insert into public.home_events (slug, kind, title, kicker, body, accent, buttons, starts_at, ends_at, enabled, priority, in_nav)
values (
  'awards-2026', 'awards', 'Guilde Otaku Awards 2026', 'Décembre, le mois des Awards',
  'Les catégories de l''édition 2026 sont annoncées. Les nominations et l''ouverture des votes suivront.',
  '#d7332b',
  '[{"label":"Découvrir les catégories","href":"/awards#categories"},{"label":"Hall of Fame","href":"/awards#hall"}]'::jsonb,
  '2026-12-01 00:00:00 Europe/Paris', '2027-01-01 00:00:00 Europe/Paris', true, 100, true
)
on conflict (slug) do nothing;

commit;

-- ── 2. VÉRIFICATION ───────────────────────────────────────────────────────────
-- select relname, relrowsecurity from pg_class where relname in ('home_events', 'home_spotlights');  -- true, true
-- select count(*) from pg_policies where tablename in ('home_events', 'home_spotlights');            -- 0
-- select slug, kind, starts_at, ends_at, enabled from public.home_events;                            -- awards-2026

-- ── 3. DOWN ───────────────────────────────────────────────────────────────────
-- drop table if exists public.home_spotlights;
-- drop table if exists public.home_events;
