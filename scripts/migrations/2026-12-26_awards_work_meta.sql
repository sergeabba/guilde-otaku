-- Guilde Otaku Awards 2026 : métadonnées des œuvres lauréates issues d'un vote dynamique.
-- Migration additive et non destructive : préserve toutes les données et bulletins existants.
-- À exécuter dans Supabase > SQL Editor.

begin;

alter table public.awards_results
  add column if not exists work_meta jsonb not null default '{}'::jsonb;

commit;

-- ── DOWN (retour arrière) ────────────────────────────────────────────────────
-- alter table public.awards_results drop column if exists work_meta;
