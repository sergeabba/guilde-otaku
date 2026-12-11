-- Réglages du site administrables (clé / valeur JSON).
-- À exécuter MANUELLEMENT dans l'éditeur SQL Supabase, après relecture et accord.
-- Crée une table neuve. Ne modifie ni ne supprime aucune donnée existante.
-- Indépendante des autres migrations.
--
-- Clés utilisées par le site :
--   affinities : familles de franchises, alias, rattachements de titres, paires masquées et
--                poids des raisons (page Liens, bloc Affinités des fiches, admin Affinités).
--   futilites  : mise en avant, ordre et légendes des contenus de la page Futilités.
-- Tant que ce script n'est pas lancé, le site utilise les réglages par défaut du code et les
-- écrans d'administration correspondants restent en lecture seule.
--
-- Accès : RLS activé sans policy. Seul le serveur du site (clé service_role) lit et écrit,
-- après contrôle de la session admin.

-- ── 1. UP ─────────────────────────────────────────────────────────────────────
begin;

create table if not exists public.site_settings (
  key         text        primary key check (key ~ '^[a-z0-9-]{2,40}$'),
  value       jsonb       not null default '{}'::jsonb check (jsonb_typeof(value) = 'object'),
  updated_at  timestamptz not null default now()
);

alter table public.site_settings enable row level security;

commit;

-- ── 2. VÉRIFICATION ───────────────────────────────────────────────────────────
-- select relname, relrowsecurity from pg_class where relname = 'site_settings';  -- site_settings | true
-- select count(*) from pg_policies where tablename = 'site_settings';            -- 0
-- select key, updated_at from public.site_settings;                              -- 0 ligne au départ

-- ── 3. DOWN ───────────────────────────────────────────────────────────────────
-- drop table if exists public.site_settings;
