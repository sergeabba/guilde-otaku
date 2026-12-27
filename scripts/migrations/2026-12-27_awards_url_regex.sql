
-- Correction idempotente des contraintes URL des nominations.
-- PostgreSQL limite les répétitions regex à 255.
-- La limite initiale de 400 caractères est conservée.

BEGIN;

SET LOCAL lock_timeout = '5s';

DO $fix$
DECLARE
    r RECORD;
    corrected TEXT;
    checked INTEGER := 0;
BEGIN
    FOR r IN
        SELECT
            conname,
            pg_get_constraintdef(oid, true) AS definition
        FROM pg_constraint
        WHERE conrelid = 'public.awards_nominees'::regclass
        AND conname IN (
            'awards_nominees_image_url_check',
            'awards_nominees_link_url_check'
        )
        AND contype = 'c'
    LOOP
        checked := checked + 1;

        IF strpos(
            r.definition,
            $old$[^\s]{1,400}$old$
        ) > 0 THEN

            corrected := replace(
                r.definition,
                $old$[^\s]{1,400}$old$,
                $new$[^\s]{1,255}[^\s]{0,145}$new$
            );

            EXECUTE format(
                'ALTER TABLE public.awards_nominees
                 DROP CONSTRAINT %I,
                 ADD CONSTRAINT %I %s',
                r.conname,
                r.conname,
                corrected
            );

        ELSIF strpos(
            r.definition,
            $new$[^\s]{1,255}[^\s]{0,145}$new$
        ) = 0 THEN

            RAISE EXCEPTION
                'Contrainte inattendue : %', r.conname;

        END IF;
    END LOOP;

    IF checked <> 2 THEN
        RAISE EXCEPTION 'Contraintes attendues introuvables.';
    END IF;
END;
$fix$;

COMMIT;
