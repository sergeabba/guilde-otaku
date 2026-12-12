-- Correction historique autorisée : Roys (fighters.id = 5) est aussi l'Homme de l'année 2025,
-- en plus de son Ballon d'Or 2025. À exécuter UNE fois, avec l'accord de l'administrateur,
-- dans Supabase > SQL Editor.
--
-- État lu le 2026-12-12 (lecture seule) : Roys a badge = « BALLON D'OR 2025 » et aucune liste
-- extras.awards. Le site lit la liste si elle existe, sinon le badge. Le script :
--   - si la liste est vide ou absente, la crée avec le badge actuel (Ballon d'Or 2025, conservé)
--     puis ajoute « HOMME DE L'ANNÉE 2025 » ;
--   - si la liste existe, ajoute seulement « HOMME DE L'ANNÉE 2025 » à la fin ;
--   - ne fait rien si un Homme de l'année 2025 y figure déjà (aucun doublon).
-- Le badge, la biographie et les autres champs ne sont pas modifiés. Bash (id 14) garde son
-- « HOMME DE L'ANNÉE 2024 ». Aucune table des Awards 2026 n'est touchée.
--
-- Le site affiche déjà cette distinction (correction appliquée à la lecture dans
-- lib/historical-corrections.ts). Ce script l'inscrit aussi dans la base ; le code détecte
-- alors qu'elle existe et ne l'ajoute pas une seconde fois.
--
-- Idempotent : relancer le script ne change rien de plus.

-- ── UP ────────────────────────────────────────────────────────────────────────
begin;

update public.fighters f
   set extras = jsonb_set(
         f.extras,
         '{awards}',
         case
           when jsonb_typeof(f.extras->'awards') = 'array' and jsonb_array_length(f.extras->'awards') > 0
             then f.extras->'awards'
           when coalesce(f.badge, '') <> ''
             then jsonb_build_array(jsonb_build_object('title', f.badge, 'year', 2025))
           else '[]'::jsonb
         end
         || jsonb_build_array(jsonb_build_object('title', 'HOMME DE L''ANNÉE 2025', 'year', 2025)),
         true)
 where f.id = 5
   and f.name = 'Roys'
   and not exists (
     select 1
       from jsonb_array_elements(
              case when jsonb_typeof(f.extras->'awards') = 'array' then f.extras->'awards' else '[]'::jsonb end
            ) a
      where upper(a->>'title') like '%HOMME DE L%ANN%E%'
        and (a->>'year' = '2025' or a->>'title' like '%2025%')
   );

commit;

-- ── VÉRIFICATION ─────────────────────────────────────────────────────────────
-- select id, name, badge, extras->'awards' as awards from public.fighters where id in (5, 14);
-- Attendu : Roys -> [{"title":"BALLON D'OR 2025","year":2025},{"title":"HOMME DE L'ANNÉE 2025","year":2025}]
--           Bash -> inchangé (badge « HOMME DE L'ANNÉE 2024 »).

-- ── DOWN (retire uniquement l'ajout) ─────────────────────────────────────────
-- update public.fighters
--    set extras = jsonb_set(extras, '{awards}',
--          coalesce((select jsonb_agg(a) from jsonb_array_elements(extras->'awards') a
--                     where a->>'title' <> 'HOMME DE L''ANNÉE 2025'), '[]'::jsonb))
--  where id = 5;
