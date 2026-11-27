ROLLBACK;

-- ============================================================
-- Hard delete of specimen letter SL-0001 (Documents Portal),
-- owner 2026-11-23. Re-runnable : does nothing once it is gone.
--
-- 1. Deletes its "Specimen Letter ..." history entries.
-- 2. Deletes the letter (file included).
-- 3. If it was the Default and an older letter exists, the newest
--    older letter becomes the Default again (open, no To date).
-- Change the code in the v_letter_no line to delete another letter.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_letter_no  text := 'SL-0001';
    v_id         bigint;
    v_status     text;
    v_reopen_id  bigint;
BEGIN
    SELECT "SpecimenLetterId", "Status"
      INTO v_id, v_status
      FROM public."SpecimenLetters"
     WHERE "LetterNo" = v_letter_no;

    IF v_id IS NULL THEN
        RAISE NOTICE 'Letter % not found : nothing to delete.', v_letter_no;
        RETURN;
    END IF;

    DELETE FROM public."ActivityHistories"
     WHERE "Module" = 'Registration Management'
       AND "EntityName" = 'Documents Portal'
       AND "EntityId" = v_id
       AND "ActivityTitle" LIKE 'Specimen Letter%';

    DELETE FROM public."SpecimenLetters"
     WHERE "SpecimenLetterId" = v_id;

    RAISE NOTICE 'Letter % deleted.', v_letter_no;

    IF v_status = 'Default' THEN
        SELECT "SpecimenLetterId"
          INTO v_reopen_id
          FROM public."SpecimenLetters"
         ORDER BY "EffectiveFrom" DESC, "SpecimenLetterId" DESC
         LIMIT 1;

        IF v_reopen_id IS NOT NULL THEN
            UPDATE public."SpecimenLetters"
               SET "Status" = 'Default',
                   "EffectiveTo" = NULL,
                   "ModifiedDate" = now()
             WHERE "SpecimenLetterId" = v_reopen_id;

            RAISE NOTICE 'Older letter id % is the Default again.', v_reopen_id;
        END IF;
    END IF;
END $$;

COMMIT;

-- Check
SELECT "LetterNo", "EffectiveFrom", "EffectiveTo", "Status", "FileName"
  FROM public."SpecimenLetters"
 ORDER BY "EffectiveFrom" DESC;
