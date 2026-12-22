ROLLBACK;

-- =====================================================================
-- ServiceInvoice_Terms.sql   (2026-12-10)
-- ---------------------------------------------------------------------
-- Service Invoice : a first set of Terms & Conditions
-- (owner 2026-12-10 : the service invoice showed "Terms & Conditions :
-- None", no set existed for the operation "Service Invoice")
--
-- A set of the operation SVIN, 10 lines, Bangla and English, made
-- the Default. It is only a start : change the lines on Settings >
-- General Settings > Terms & Conditions. The figures of lines 4 and
-- 8 (7 days / 500 km, 7 days parking) are a draft : set them to the
-- company's policy.
--
-- The print switch CFG-TERMS-SVIN (TermsConditions_PrintSwitches.sql)
-- is not touched; a missing switch counts as ON.
--
-- When the operation has a set already, no set is added. Safe to run
-- more than once. Run the whole script (F5), after
-- TermsConditions_Engine.sql. No API restart is needed. ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_no  int;
    v_set bigint;
    i     int;
    p_en  text[];
    p_bn  text[];
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'TermsConditionSets') THEN
        RAISE EXCEPTION 'TermsConditionSets does not exist yet : run TermsConditions_Engine.sql first.';
    END IF;

    IF EXISTS (SELECT 1 FROM public."TermsConditionSets"
               WHERE "OperationCode" = 'SVIN' AND NOT "IsDeleted") THEN
        RAISE NOTICE 'Service Invoice : has a set already, skipped.';
        RETURN;
    END IF;

    p_en :=
        ARRAY[
            'Parts fitted and services given are as listed on this invoice and were accepted by the customer.',
            'The bike is delivered only against the delivery token and after the bill is paid in full.',
            'Replaced old parts must be collected at delivery; they are not kept afterwards.',
            'Service warranty covers only the work done on this job, for 7 days or 500 km, whichever comes first.',
            'Spare parts carry the manufacturer''s warranty only; electrical parts, lubricants and consumables carry no warranty.',
            'Work done or parts supplied by an outside workshop carry no warranty from the company.',
            'The company is not responsible for belongings left with the bike.',
            'A bike not collected within 7 days of the delivery date may be charged a parking fee.',
            'Parts and services once billed are not returned or refunded, except through a Service Return approved by the service center.',
            'Any complaint must be made with this invoice.'
        ];

    p_bn :=
        ARRAY[
            U&'\098F\0987 \0987\09A8\09AD\09AF\09BC\09C7\09B8\09C7 \0989\09B2\09CD\09B2\09BF\0996\09BF\09A4 \09AF\09A8\09CD\09A4\09CD\09B0\09BE\0982\09B6 \0993 \09B8\09BE\09B0\09CD\09AD\09BF\09B8 \0997\09CD\09B0\09BE\09B9\0995\09C7\09B0 \09B8\09AE\09CD\09AE\09A4\09BF\09A4\09C7 \09B8\09AE\09CD\09AA\09A8\09CD\09A8 \0995\09B0\09BE \09B9\09AF\09BC\09C7\099B\09C7\0964',
            U&'\09A1\09C7\09B2\09BF\09AD\09BE\09B0\09BF \099F\09CB\0995\09C7\09A8 \09AA\09CD\09B0\09A6\09B0\09CD\09B6\09A8 \0993 \09AC\09BF\09B2 \09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \09AA\09B0\09BF\09B6\09CB\09A7\09C7\09B0 \09AA\09B0 \09AC\09BE\0987\0995 \09A1\09C7\09B2\09BF\09AD\09BE\09B0\09BF \09A6\09C7\0993\09AF\09BC\09BE \09B9\09AC\09C7\0964',
            U&'\09AA\09B0\09BF\09AC\09B0\09CD\09A4\09BF\09A4 \09AA\09C1\09B0\09BE\09A4\09A8 \09AF\09A8\09CD\09A4\09CD\09B0\09BE\0982\09B6 \09A1\09C7\09B2\09BF\09AD\09BE\09B0\09BF\09B0 \09B8\09AE\09AF\09BC \09AC\09C1\099D\09C7 \09A8\09BF\09A4\09C7 \09B9\09AC\09C7; \09AA\09B0\09AC\09B0\09CD\09A4\09C0\09A4\09C7 \09A4\09BE \09B8\0982\09B0\0995\09CD\09B7\09A3 \0995\09B0\09BE \09B9\09AF\09BC \09A8\09BE\0964',
            U&'\09B8\09BE\09B0\09CD\09AD\09BF\09B8 \0993\09AF\09BC\09BE\09B0\09C7\09A8\09CD\099F\09BF \09B6\09C1\09A7\09C1\09AE\09BE\09A4\09CD\09B0 \098F\0987 \099C\09AC\09C7 \09B8\09AE\09CD\09AA\09BE\09A6\09BF\09A4 \0995\09BE\099C\09C7\09B0 \099C\09A8\09CD\09AF, \09ED \09A6\09BF\09A8 \0985\09A5\09AC\09BE \09EB\09E6\09E6 \0995\09BF\09AE\09BF \09AA\09B0\09CD\09AF\09A8\09CD\09A4 (\09AF\09C7\099F\09BF \0986\0997\09C7 \09B9\09AF\09BC)\0964',
            U&'\09AF\09A8\09CD\09A4\09CD\09B0\09BE\0982\09B6\09C7\09B0 \0995\09CD\09B7\09C7\09A4\09CD\09B0\09C7 \09B6\09C1\09A7\09C1\09AE\09BE\09A4\09CD\09B0 \09AA\09CD\09B0\09B8\09CD\09A4\09C1\09A4\0995\09BE\09B0\0995\09C7\09B0 \0993\09AF\09BC\09BE\09B0\09C7\09A8\09CD\099F\09BF \09AA\09CD\09B0\09AF\09CB\099C\09CD\09AF; \0987\09B2\09C7\0995\099F\09CD\09B0\09BF\0995\09CD\09AF\09BE\09B2 \09AF\09A8\09CD\09A4\09CD\09B0\09BE\0982\09B6, \09B2\09C1\09AC\09CD\09B0\09BF\0995\09C7\09A8\09CD\099F \0993 \0995\09A8\099C\09BF\0989\09AE\09C7\09AC\09B2 \09AA\09A3\09CD\09AF\09C7 \0995\09CB\09A8\09CB \0993\09AF\09BC\09BE\09B0\09C7\09A8\09CD\099F\09BF \09A8\09C7\0987\0964',
            U&'\09AC\09BE\0987\09B0\09C7\09B0 \0993\09AF\09BC\09BE\09B0\09CD\0995\09B6\09AA\09C7 \0995\09B0\09BE \0995\09BE\099C \09AC\09BE \09B8\09C7\0996\09BE\09A8 \09A5\09C7\0995\09C7 \09B8\09B0\09AC\09B0\09BE\09B9\0995\09C3\09A4 \09AF\09A8\09CD\09A4\09CD\09B0\09BE\0982\09B6\09C7\09B0 \099C\09A8\09CD\09AF \0995\09CB\09AE\09CD\09AA\09BE\09A8\09BF \0995\09CB\09A8\09CB \0993\09AF\09BC\09BE\09B0\09C7\09A8\09CD\099F\09BF \09AA\09CD\09B0\09A6\09BE\09A8 \0995\09B0\09C7 \09A8\09BE\0964',
            U&'\09AC\09BE\0987\0995\09C7\09B0 \09B8\09BE\09A5\09C7 \09B0\09C7\0996\09C7 \09AF\09BE\0993\09AF\09BC\09BE \09AC\09CD\09AF\0995\09CD\09A4\09BF\0997\09A4 \099C\09BF\09A8\09BF\09B8\09AA\09A4\09CD\09B0\09C7\09B0 \099C\09A8\09CD\09AF \0995\09CB\09AE\09CD\09AA\09BE\09A8\09BF \09A6\09BE\09AF\09BC\09C0 \09A8\09AF\09BC\0964',
            U&'\09A1\09C7\09B2\09BF\09AD\09BE\09B0\09BF\09B0 \09A4\09BE\09B0\09BF\0996\09C7\09B0 \09ED \09A6\09BF\09A8\09C7\09B0 \09AE\09A7\09CD\09AF\09C7 \09AC\09BE\0987\0995 \0997\09CD\09B0\09B9\09A3 \09A8\09BE \0995\09B0\09B2\09C7 \09AA\09BE\09B0\09CD\0995\09BF\0982 \099A\09BE\09B0\09CD\099C \09AA\09CD\09B0\09AF\09CB\099C\09CD\09AF \09B9\09A4\09C7 \09AA\09BE\09B0\09C7\0964',
            U&'\09AC\09BF\09B2\0995\09C3\09A4 \09AF\09A8\09CD\09A4\09CD\09B0\09BE\0982\09B6 \0993 \09B8\09BE\09B0\09CD\09AD\09BF\09B8 \09AB\09C7\09B0\09A4 \09AC\09BE \0985\09B0\09CD\09A5 \09AB\09C7\09B0\09A4\09AF\09CB\0997\09CD\09AF \09A8\09AF\09BC; \09B6\09C1\09A7\09C1\09AE\09BE\09A4\09CD\09B0 \09B8\09BE\09B0\09CD\09AD\09BF\09B8 \09B8\09C7\09A8\09CD\099F\09BE\09B0\09C7\09B0 \0985\09A8\09C1\09AE\09CB\09A6\09BF\09A4 \09B8\09BE\09B0\09CD\09AD\09BF\09B8 \09B0\09BF\099F\09BE\09B0\09CD\09A8\09C7\09B0 \09AE\09BE\09A7\09CD\09AF\09AE\09C7 \09A4\09BE \0995\09B0\09BE \09AF\09BE\09AC\09C7\0964',
            U&'\09AF\09C7\0995\09CB\09A8\09CB \0985\09AD\09BF\09AF\09CB\0997\09C7\09B0 \0995\09CD\09B7\09C7\09A4\09CD\09B0\09C7 \098F\0987 \0987\09A8\09AD\09AF\09BC\09C7\09B8\099F\09BF \09AA\09CD\09B0\09A6\09B0\09CD\09B6\09A8 \0995\09B0\09A4\09C7 \09B9\09AC\09C7\0964'
        ];

    -- next code over all sets (deleted ones count, never reused)
    SELECT COALESCE(MAX(substring("Code" FROM 4)::int), 0) + 1 INTO v_no
    FROM   public."TermsConditionSets"
    WHERE  "Code" ~ '^TC-[0-9]+$';

    INSERT INTO public."TermsConditionSets"
        ("Code", "Title", "OperationCode", "IsDefault", "Note",
         "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
    VALUES
        ('TC-' || lpad(v_no::text, 4, '0'), 'Service Invoice 1', 'SVIN', true,
         'First draft 2026-12-10 : read the lines and change them as the company wants.',
         true, false, 1, now())
    RETURNING "TermsConditionSetId" INTO v_set;

    FOR i IN 1 .. array_length(p_en, 1) LOOP
        INSERT INTO public."TermsConditionLines"
            ("TermsConditionSetId", "LineNo", "TextEn", "TextBn")
        VALUES
            (v_set, i, p_en[i], COALESCE(p_bn[i], ''));
    END LOOP;

    RAISE NOTICE 'Service Invoice : TC-% added with % lines (Default).',
        lpad(v_no::text, 4, '0'), array_length(p_en, 1);
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the set (1 row, 10 lines)
-- ---------------------------------------------------------------------

SELECT t."Code", t."Title", t."IsDefault",
       (SELECT count(*) FROM public."TermsConditionLines" l
        WHERE l."TermsConditionSetId" = t."TermsConditionSetId") AS "Lines (10)"
FROM   public."TermsConditionSets" t
WHERE  t."OperationCode" = 'SVIN'
AND    NOT t."IsDeleted";
