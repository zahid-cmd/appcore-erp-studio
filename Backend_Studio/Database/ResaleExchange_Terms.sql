ROLLBACK;

-- =====================================================================
-- ResaleExchange_Terms.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Resale & Exchange Shop : Terms & Conditions on the Sales Invoice
-- (owner 2026-11-28 : like the regular sale, from Settings > General
-- Settings > Terms & Conditions, with a switch)
--
-- 1. The switch (of the page Used Bike Sales; listed on Resale &
--    Exchange Configuration). The server reads it by its code.
--      CFG-TERMS-SIRX  Print Terms & Conditions - Sales Invoice   ON
--        ON  : the Sales Invoice prints the Default set of the
--              operation "Sales Invoice - Resale & Exchange"
--        OFF : the Sales Invoice prints no Terms & Conditions
--
-- 2. A first set of that operation (SIRX), 6 lines, Bangla and
--    English, made the Default. It is only a start : change the
--    lines on Settings > General Settings > Terms & Conditions.
--    Print Language of a set : Bangla (default) or English.
--
-- A switch that exists is left as it is. When the operation has a
-- set already, no set is added. Safe to run more than once.
--
-- Run after ResaleExchange_Configuration_Setup.sql and
-- TermsConditions_Engine.sql, the whole script (F5). The API must be
-- restarted with the new code (the operation is new in the program).
-- ASCII only.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. The switch
-- ---------------------------------------------------------------------

DO $$
DECLARE
    v_module_id bigint;
    v_menu_code text;
    v_page_code text;
    n           int;
BEGIN
    SELECT s."Code", mn."Code", mn."NavigationModuleId"
    INTO   v_page_code, v_menu_code, v_module_id
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
    WHERE  lower(s."Route") LIKE '/resale-exchange-shop/%/used-bike-sales'
    AND    NOT s."IsDeleted"
    ORDER  BY s."Id"
    LIMIT  1;

    IF v_page_code IS NULL THEN
        RAISE EXCEPTION 'Page Used Bike Sales not found by its route : run ResaleExchangeShop_Navigation.sql first - nothing changed.';
    END IF;

    INSERT INTO "SystemConfigurations"
    (
        "NavigationModuleId", "ScopeType", "NavigationMenuCode", "NavigationSubmenuCode",
        "ConfigurationCode", "ConfigurationName", "OnDescription", "OffDescription",
        "IsEnabled", "Value",
        "ValueType", "ValueUnit", "ValueMin", "ValueMax", "ValueEmptyText",
        "DefaultEnabled", "DefaultValue", "ParentConfigurationCode",
        "IsCritical", "IsSystemDefined", "DisplayOrder", "Remarks",
        "IsDeleted", "CreatedBy", "CreatedDate"
    )
    SELECT
        v_module_id, 'Submenu', v_menu_code, v_page_code,
        'CFG-TERMS-SIRX', 'Print Terms & Conditions - Sales Invoice',
        'The Sales Invoice prints its Terms & Conditions (the Default set of Settings > General Settings > Terms & Conditions).',
        'The Sales Invoice prints no Terms & Conditions.',
        true, '',
        'None', '', NULL, NULL, '',
        true, '', NULL,
        false, true, 90, 'Owner 2026-11-28.',
        false, 1, now()
    WHERE  NOT EXISTS
           (
               SELECT 1 FROM "SystemConfigurations" c WHERE c."ConfigurationCode" = 'CFG-TERMS-SIRX'
           );

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Switch CFG-TERMS-SIRX : % added (0 = it exists, left as it is).', n;
END
$$;

-- ---------------------------------------------------------------------
-- 2. The first set of the operation SIRX
-- ---------------------------------------------------------------------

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
               WHERE "OperationCode" = 'SIRX' AND NOT "IsDeleted") THEN
        RAISE NOTICE 'Sales Invoice - Resale & Exchange : has a set already, skipped.';
        RETURN;
    END IF;

    p_en :=
        ARRAY[
            'The bike is sold in its present condition, as seen and checked by the buyer.',
            'No warranty or free service applies to this bike.',
            'A bike once sold is not taken back or exchanged.',
            'The ownership transfer is done in the buyer''s name; the government fees and taxes of the transfer are paid by the buyer.',
            'From the delivery date all responsibility for the bike (accident, legal case, misuse) lies with the buyer.',
            'Keep this invoice safely : it is needed for the ownership transfer.'
        ];

    p_bn :=
        ARRAY[
            U&'\09AC\09BE\0987\0995\099F\09BF \09AC\09B0\09CD\09A4\09AE\09BE\09A8 \0985\09AC\09B8\09CD\09A5\09BE\09AF\09BC, \0995\09CD\09B0\09C7\09A4\09BE \09A8\09BF\099C\09C7 \09A6\09C7\0996\09C7 \0993 \09AF\09BE\099A\09BE\0987 \0995\09B0\09C7 \0995\09CD\09B0\09AF\09BC \0995\09B0\09C7\099B\09C7\09A8\0964',
            U&'\098F\0987 \09AC\09BE\0987\0995\09C7\09B0 \09B8\09BE\09A5\09C7 \0995\09CB\09A8\09CB \0993\09AF\09BC\09BE\09B0\09C7\09A8\09CD\099F\09BF \09AC\09BE \09AB\09CD\09B0\09BF \09B8\09BE\09B0\09CD\09AD\09BF\09B8 \09AA\09CD\09B0\09AF\09CB\099C\09CD\09AF \09A8\09AF\09BC\0964',
            U&'\09AC\09BF\0995\09CD\09B0\09BF\09A4 \09AC\09BE\0987\0995 \09AB\09C7\09B0\09A4 \09AC\09BE \09AA\09B0\09BF\09AC\09B0\09CD\09A4\09A8\09AF\09CB\0997\09CD\09AF \09A8\09AF\09BC\0964',
            U&'\09AE\09BE\09B2\09BF\0995\09BE\09A8\09BE \09AA\09B0\09BF\09AC\09B0\09CD\09A4\09A8 \0995\09CD\09B0\09C7\09A4\09BE\09B0 \09A8\09BE\09AE\09C7 \09B8\09AE\09CD\09AA\09A8\09CD\09A8 \0995\09B0\09A4\09C7 \09B9\09AC\09C7; \098F \09B8\0982\0995\09CD\09B0\09BE\09A8\09CD\09A4 \09B8\09B0\0995\09BE\09B0\09BF \09AB\09BF \0993 \0995\09B0 \0995\09CD\09B0\09C7\09A4\09BE \09AC\09B9\09A8 \0995\09B0\09AC\09C7\09A8\0964',
            U&'\09A1\09C7\09B2\09BF\09AD\09BE\09B0\09BF\09B0 \09A4\09BE\09B0\09BF\0996 \09A5\09C7\0995\09C7 \09AC\09BE\0987\0995 \09B8\0982\0995\09CD\09B0\09BE\09A8\09CD\09A4 \09B8\0995\09B2 \09A6\09BE\09AF\09BC-\09A6\09BE\09AF\09BC\09BF\09A4\09CD\09AC (\09A6\09C1\09B0\09CD\0998\099F\09A8\09BE, \09AE\09BE\09AE\09B2\09BE, \0985\09AA\09AC\09CD\09AF\09AC\09B9\09BE\09B0) \0995\09CD\09B0\09C7\09A4\09BE\09B0\0964',
            U&'\098F\0987 \0987\09A8\09AD\09AF\09BC\09C7\09B8\099F\09BF \09AF\09A4\09CD\09A8\09B8\09B9\0995\09BE\09B0\09C7 \09B8\0982\09B0\0995\09CD\09B7\09A3 \0995\09B0\09C1\09A8; \09AE\09BE\09B2\09BF\0995\09BE\09A8\09BE \09AA\09B0\09BF\09AC\09B0\09CD\09A4\09A8\09C7\09B0 \09B8\09AE\09AF\09BC \098F\099F\09BF \09AA\09CD\09B0\09AF\09BC\09CB\099C\09A8 \09B9\09AC\09C7\0964'
        ];

    -- next code over all sets (deleted ones count, never reused)
    SELECT COALESCE(MAX(substring("Code" FROM 4)::int), 0) + 1 INTO v_no
    FROM   public."TermsConditionSets"
    WHERE  "Code" ~ '^TC-[0-9]+$';

    INSERT INTO public."TermsConditionSets"
        ("Code", "Title", "OperationCode", "IsDefault", "Note",
         "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
    VALUES
        ('TC-' || lpad(v_no::text, 4, '0'), 'Resale Sales Invoice 1', 'SIRX', true,
         'First draft 2026-11-28 : read the lines and change them as the company wants.',
         true, false, 1, now())
    RETURNING "TermsConditionSetId" INTO v_set;

    FOR i IN 1 .. array_length(p_en, 1) LOOP
        INSERT INTO public."TermsConditionLines"
            ("TermsConditionSetId", "LineNo", "TextEn", "TextBn")
        VALUES
            (v_set, i, p_en[i], COALESCE(p_bn[i], ''));
    END LOOP;

    RAISE NOTICE 'Sales Invoice - Resale & Exchange : TC-% added with % lines (Default).',
        lpad(v_no::text, 4, '0'), array_length(p_en, 1);
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the switch (1 row), the set (1 row, 6 lines)
-- ---------------------------------------------------------------------

SELECT c."ConfigurationCode" AS "Code",
       c."ConfigurationName" AS "Switch",
       c."IsEnabled"         AS "On"
FROM   "SystemConfigurations" c
WHERE  c."ConfigurationCode" = 'CFG-TERMS-SIRX';

SELECT t."Code", t."Title", t."IsDefault",
       (SELECT count(*) FROM public."TermsConditionLines" l
        WHERE l."TermsConditionSetId" = t."TermsConditionSetId") AS "Lines (6)"
FROM   public."TermsConditionSets" t
WHERE  t."OperationCode" = 'SIRX'
AND    NOT t."IsDeleted";
