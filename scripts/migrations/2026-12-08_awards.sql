-- Guilde Otaku Awards : éditions, catégories, nommés, votants, bulletins, résultats.
-- À exécuter MANUELLEMENT dans l'éditeur SQL Supabase, après relecture et accord.
-- Crée huit tables neuves et une fonction. Ne modifie ni ne supprime aucune donnée
-- existante (ni `fighters`, ni `member_relations`, ni les distinctions des fiches).
-- Réversible : voir DOWN en bas. Indépendante de 2026-12-07_member_relations.sql.
--
-- Séparation des données :
--   PUBLIC (après publication par l'admin) : awards_editions, awards_categories, awards_nominees,
--     et dans awards_results seulement les lignes publiées (lauréat, mention, message).
--   PERSONNEL (votants)    : awards_voters. Ni code en clair ni choix : une empreinte HMAC
--     du code, ses 4 derniers caractères pour le reconnaître, l'état de participation.
--   BULLETINS (secrets)    : awards_ballots, awards_answers. Aucune colonne ne relie un
--     bulletin à un votant ni à une heure : la clé du bulletin est une seconde empreinte
--     HMAC du code, d'un autre domaine que celle du votant. Sans le code, la base seule ne
--     permet pas de savoir qui a voté quoi.
--   RÉSULTATS PRIVÉS       : calculés à la demande par le serveur pour le seul propriétaire ;
--     rien n'est stocké hors de la validation (empreinte du décompte, pour la traçabilité).
--   JOURNAL                : awards_audit, actions sensibles, sans code ni choix.
--
-- Accès : RLS activé sans AUCUNE policy sur toutes les tables. La clé publique (anon) et
-- les comptes « authenticated » ne lisent ni n'écrivent rien. Seul le serveur du site
-- (clé service_role) accède aux tables, après ses propres contrôles d'autorisation.

-- ── 1. UP ─────────────────────────────────────────────────────────────────────
create table if not exists public.awards_editions (
  id              bigint generated always as identity primary key,
  slug            text        not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  year            smallint    not null check (year between 2000 and 2100),
  title           text        not null check (char_length(title) between 2 and 80),
  tagline         text        not null default '' check (char_length(tagline) <= 160),
  intro           text        not null default '' check (char_length(intro) <= 2000),
  rules           text        not null default '' check (char_length(rules) <= 6000),
  status          text        not null default 'draft'
                  check (status in ('draft', 'announced', 'nominations', 'voting', 'paused', 'closed', 'results', 'archived')),
  ceremony_at     timestamptz null,
  nominations_at  timestamptz null,
  vote_opens_at   timestamptz null,
  vote_closes_at  timestamptz null,
  poster_url      text        null check (poster_url is null or poster_url ~ '^(https://|/)[^\s]{1,255}[^\s]{0,145}$'),
  accent          text        not null default '#d9b45a' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  romaji          text        not null default 'Hyōshō' check (char_length(romaji) <= 40),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint awards_editions_window check (vote_opens_at is null or vote_closes_at is null or vote_opens_at < vote_closes_at)
);

create table if not exists public.awards_categories (
  id          bigint generated always as identity primary key,
  edition_id  bigint      not null references public.awards_editions(id) on delete cascade,
  position    integer     not null default 0,
  slug        text        not null check (slug ~ '^[a-z0-9-]{1,60}$'),
  title       text        not null check (char_length(title) between 1 and 80),
  description text        not null default '' check (char_length(description) <= 1200),
  question    text        not null default '' check (char_length(question) <= 240),
  emblem      text        not null default 'etoile' check (char_length(emblem) <= 40),
  media_url   text        null check (media_url is null or media_url ~ '^(https://|/)[^\s]{1,255}[^\s]{0,145}$'),
  kind        text        not null default 'single' check (kind in ('single', 'multi', 'ranked', 'pair', 'yesno', 'choices', 'free')),
  config      jsonb       not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  status      text        not null default 'draft' check (status in ('draft', 'hidden', 'announced', 'nominations', 'open', 'closed')),
  opens_at    timestamptz null,
  closes_at   timestamptz null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (edition_id, slug),
  constraint awards_categories_window check (opens_at is null or closes_at is null or opens_at < closes_at)
);
create index if not exists awards_categories_edition_idx on public.awards_categories (edition_id, position, id);

create table if not exists public.awards_nominees (
  id           bigint generated always as identity primary key,
  category_id  bigint      not null references public.awards_categories(id) on delete cascade,
  position     integer     not null default 0,
  kind         text        not null check (kind in ('member', 'duo', 'group', 'team', 'anime', 'manga', 'game', 'music', 'event', 'creation', 'custom')),
  member_ids   bigint[]    not null default '{}' check (cardinality(member_ids) <= 16),
  title        text        not null check (char_length(title) between 1 and 120),
  subtitle     text        not null default '' check (char_length(subtitle) <= 160),
  description  text        not null default '' check (char_length(description) <= 1200),
  image_url    text        null check (image_url is null or image_url ~ '^(https://|/)[^\s]{1,255}[^\s]{0,145}$'),
  link_url     text        null check (link_url is null or link_url ~ '^(https://|/)[^\s]{1,255}[^\s]{0,145}$'),
  withdrawn    boolean     not null default false,   -- retiré : gardé pour les bulletins, ignoré au dépouillement
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint awards_nominees_members check (kind not in ('member', 'duo', 'group') or cardinality(member_ids) >= (case kind when 'member' then 1 else 2 end))
);
create index if not exists awards_nominees_category_idx on public.awards_nominees (category_id, position, id);

create table if not exists public.awards_voters (
  id            bigint generated always as identity primary key,
  edition_id    bigint      not null references public.awards_editions(id) on delete cascade,
  member_id     bigint      null references public.fighters(id) on delete set null,
  label         text        not null check (char_length(label) between 1 and 80),
  code_hash     text        not null check (code_hash ~ '^[0-9a-f]{64}$'),   -- HMAC-SHA256 du code (domaine « votant »)
  code_hint     text        not null check (code_hint ~ '^[A-Z0-9]{4}$'),    -- 4 derniers caractères, pour le reconnaître
  answered      integer     not null default 0,                             -- nombre de catégories répondues (jamais lesquelles)
  created_at    timestamptz not null default now(),
  revoked_at    timestamptz null,
  first_vote_at timestamptz null,                                           -- courbe de participation
  unique (edition_id, code_hash)
);
-- Un seul accès actif par membre et par édition.
create unique index if not exists awards_voters_member_idx on public.awards_voters (edition_id, member_id) where member_id is not null and revoked_at is null;

create table if not exists public.awards_ballots (
  ballot_key  text   primary key check (ballot_key ~ '^[0-9a-f]{64}$'),      -- HMAC-SHA256 du code (domaine « bulletin »)
  edition_id  bigint not null references public.awards_editions(id) on delete cascade
  -- Pas de date ni de votant : un bulletin n'est relié à personne.
);

create table if not exists public.awards_answers (
  ballot_key   text   not null references public.awards_ballots(ballot_key) on delete cascade,
  category_id  bigint not null references public.awards_categories(id) on delete cascade,
  payload      jsonb  not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) < 4000),
  primary key (ballot_key, category_id)                                      -- une réponse par bulletin et par catégorie
);
create index if not exists awards_answers_category_idx on public.awards_answers (category_id);

create table if not exists public.awards_results (
  category_id     bigint      primary key references public.awards_categories(id) on delete cascade,
  winner_keys     text[]      not null check (cardinality(winner_keys) between 1 and 8),  -- n:<id>, c:<id>, p:<id>-<id>, yes, no
  validated_at    timestamptz not null default now(),
  tally_digest    text        not null check (tally_digest ~ '^[0-9a-f]{64}$'),           -- empreinte du décompte validé
  tie_note        text        null check (tie_note is null or char_length(tie_note) <= 600), -- motif d'un départage par le propriétaire
  palmares_title  text        null check (palmares_title is null or char_length(palmares_title) between 2 and 80),
  mention         text        null check (mention is null or char_length(mention) <= 160),
  message         text        null check (message is null or char_length(message) <= 600),
  show_percent    boolean     not null default false,                                     -- jamais public sans décision explicite
  published_pct   numeric(5,1) null check (published_pct is null or published_pct between 0 and 100), -- figé à la publication, seulement si show_percent
  published_at    timestamptz null,
  palmares_synced bigint[]    not null default '{}'                                       -- membres déjà crédités (idempotence)
);

create table if not exists public.awards_audit (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  actor    text        not null check (actor in ('admin', 'owner', 'voter', 'system')),
  action   text        not null check (char_length(action) between 2 and 60),
  target   text        null check (target is null or char_length(target) <= 120),
  details  jsonb       not null default '{}'::jsonb check (pg_column_size(details) < 4000)
);
create index if not exists awards_audit_at_idx on public.awards_audit (at desc);

alter table public.awards_editions   enable row level security;
alter table public.awards_categories enable row level security;
alter table public.awards_nominees   enable row level security;
alter table public.awards_voters     enable row level security;
alter table public.awards_ballots    enable row level security;
alter table public.awards_answers    enable row level security;
alter table public.awards_results    enable row level security;
alter table public.awards_audit      enable row level security;

-- Dépôt atomique d'un bulletin. Le serveur a déjà validé chaque réponse (type de scrutin,
-- nommés, vote pour soi-même) ; la base refait les contrôles qui ferment le scrutin :
-- édition ouverte, fenêtre de dates, catégorie ouverte, votant actif, modification permise.
-- Le verrou sur la ligne du votant sérialise deux envois simultanés du même code.
create or replace function public.awards_cast_ballot(p_edition bigint, p_code_hash text, p_ballot_key text, p_answers jsonb)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  e        public.awards_editions;
  v        public.awards_voters;
  c        public.awards_categories;
  k        text;
  existing jsonb;
  added    integer := 0;
  changed  integer := 0;
begin
  if jsonb_typeof(p_answers) <> 'object' then raise exception 'AW_INPUT'; end if;
  select * into e from public.awards_editions where id = p_edition;
  if not found or e.status <> 'voting'
     or (e.vote_opens_at is not null and e.vote_opens_at > now())
     or (e.vote_closes_at is not null and e.vote_closes_at <= now()) then
    raise exception 'AW_CLOSED';
  end if;
  select * into v from public.awards_voters where edition_id = p_edition and code_hash = p_code_hash for update;
  if not found or v.revoked_at is not null then raise exception 'AW_VOTER'; end if;

  insert into public.awards_ballots (ballot_key, edition_id) values (p_ballot_key, p_edition) on conflict (ballot_key) do nothing;
  if not exists (select 1 from public.awards_ballots where ballot_key = p_ballot_key and edition_id = p_edition) then
    raise exception 'AW_INPUT';
  end if;

  for k in select jsonb_object_keys(p_answers) loop
    if k !~ '^[0-9]{1,18}$' then raise exception 'AW_INPUT'; end if;
    select * into c from public.awards_categories where id = k::bigint and edition_id = p_edition;
    if not found or c.status <> 'open'
       or (c.opens_at is not null and c.opens_at > now())
       or (c.closes_at is not null and c.closes_at <= now()) then
      raise exception 'AW_CATEGORY:%', k;
    end if;
    select payload into existing from public.awards_answers where ballot_key = p_ballot_key and category_id = c.id;
    if existing is not null then
      if coalesce((c.config ->> 'allowChange')::boolean, true) is not true then raise exception 'AW_LOCKED:%', k; end if;
      if jsonb_typeof(p_answers -> k) = 'null' then
        delete from public.awards_answers where ballot_key = p_ballot_key and category_id = c.id;
      else
        update public.awards_answers set payload = p_answers -> k where ballot_key = p_ballot_key and category_id = c.id;
      end if;
      changed := changed + 1;
    elsif jsonb_typeof(p_answers -> k) = 'object' then
      insert into public.awards_answers (ballot_key, category_id, payload) values (p_ballot_key, c.id, p_answers -> k);
      added := added + 1;
    end if;
  end loop;

  update public.awards_voters
     set answered = (select count(*) from public.awards_answers where ballot_key = p_ballot_key),
         first_vote_at = coalesce(first_vote_at, case when added > 0 then now() end)
   where id = v.id;
  return jsonb_build_object('added', added, 'changed', changed);
end;
$$;

revoke all on function public.awards_cast_ballot(bigint, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.awards_cast_ballot(bigint, text, text, jsonb) to service_role;

-- ── 2. VÉRIFICATION ───────────────────────────────────────────────────────────
-- select relname, relrowsecurity from pg_class where relname like 'awards_%' order by 1;  -- toutes à true
-- select count(*) from pg_policies where tablename like 'awards_%';                       -- 0
-- Doit échouer (fenêtre inversée) :
--   insert into public.awards_editions (slug, year, title, vote_opens_at, vote_closes_at)
--   values ('test', 2026, 'Test', now(), now() - interval '1 day');

-- ── 3. DOWN (annulation : supprime les Awards, leurs bulletins et leur journal) ──
-- drop function if exists public.awards_cast_ballot(bigint, text, text, jsonb);
-- drop table if exists public.awards_audit;
-- drop table if exists public.awards_results;
-- drop table if exists public.awards_answers;
-- drop table if exists public.awards_ballots;
-- drop table if exists public.awards_voters;
-- drop table if exists public.awards_nominees;
-- drop table if exists public.awards_categories;
-- drop table if exists public.awards_editions;
