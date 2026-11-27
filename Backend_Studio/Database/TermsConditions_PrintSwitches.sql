ROLLBACK;

-- ============================================================
-- Terms & Conditions : switch "Print Terms & Conditions"
-- (2026-11-21)
-- ------------------------------------------------------------
-- One page switch per outside document (14). It is listed on the
-- Configuration page of the module its page is in today.
--
--   CFG-TERMS-SIMB / SISP / SIAC   Sales Invoices - MB / SP / AC
--   CFG-TERMS-SQMB / SQSP / SQAC   Sales Quotations - MB / SP / AC
--   CFG-TERMS-BKMB / BKSP / BKAC   Bookings - MB / SP / AC
--   CFG-TERMS-POMB / POSP / POAC   Purchase Orders - MB / SP / AC
--   CFG-TERMS-SVES                 Service Estimates
--   CFG-TERMS-SVIN                 Service Invoices
--
-- ON  (default) : the document prints its Terms & Conditions
--                 (Settings > General Settings > Terms & Conditions).
-- OFF : the document prints no Terms & Conditions. The terms are
--       still kept with each document, so turning the switch ON
--       again prints them again.
--
-- The server reads the switch by its code (CFG-TERMS- + the
-- operation code of the Terms & Conditions page). A missing
-- switch counts as ON.
--
-- A switch that exists is left as it is (its ON / OFF is not
-- reset). A page that is not in this database is skipped with a
-- notice. Safe to run again. Saves by itself (no COMMIT needed).
-- Run the whole script (F5) and read the Messages tab.
-- ASCII only.
-- ============================================================

DO $$
DECLARE
    p             record;
    v_module_id   bigint;
    v_menu_code   text;
    v_page_code   text;
    v_added       int := 0;
    v_kept        int := 0;
    v_skipped     int := 0;
BEGIN
    FOR p IN
        SELECT * FROM (VALUES
            ('sales-invoices-mb',   'CFG-TERMS-SIMB', 'Sales Invoice - MB'),
            ('sales-invoices-sp',   'CFG-TERMS-SISP', 'Sales Invoice - SP'),
            ('sales-invoices-ac',   'CFG-TERMS-SIAC', 'Sales Invoice - AC'),
            ('sales-quotations-mb', 'CFG-TERMS-SQMB', 'Sales Quotation - MB'),
            ('sales-quotations-sp', 'CFG-TERMS-SQSP', 'Sales Quotation - SP'),
            ('sales-quotations-ac', 'CFG-TERMS-SQAC', 'Sales Quotation - AC'),
            ('bookings-mb',         'CFG-TERMS-BKMB', 'Booking - MB'),
            ('bookings-sp',         'CFG-TERMS-BKSP', 'Booking - SP'),
            ('bookings-ac',         'CFG-TERMS-BKAC', 'Booking - AC'),
            ('purchase-orders-mb',  'CFG-TERMS-POMB', 'Purchase Order - MB'),
            ('purchase-orders-sp',  'CFG-TERMS-POSP', 'Purchase Order - SP'),
            ('purchase-orders-ac',  'CFG-TERMS-POAC', 'Purchase Order - AC'),
            ('service-estimates',   'CFG-TERMS-SVES', 'Service Estimate'),
            ('service-invoices',    'CFG-TERMS-SVIN', 'Service Invoice')
        ) AS x (page, code, doc)
    LOOP
        IF EXISTS (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = p.code) THEN
            v_kept := v_kept + 1;
            CONTINUE;
        END IF;

        v_page_code := NULL;

        SELECT s."Code", mn."Code", mn."NavigationModuleId"
        INTO   v_page_code, v_menu_code, v_module_id
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
        WHERE  s."Route" ILIKE '%/' || p.page
        AND    NOT s."IsDeleted"
        ORDER  BY s."Id"
        LIMIT  1;

        IF v_page_code IS NULL THEN
            v_skipped := v_skipped + 1;
            RAISE NOTICE 'Page % is not in this database : switch % skipped.', p.page, p.code;
            CONTINUE;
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
        VALUES
        (
            v_module_id, 'Submenu', v_menu_code, v_page_code,
            p.code, 'Print Terms & Conditions - ' || p.doc,
            'The ' || p.doc || ' prints its Terms & Conditions (the set of Settings > General Settings > Terms & Conditions).',
            'The ' || p.doc || ' prints no Terms & Conditions.',
            true, '',
            'None', '', NULL, NULL, '',
            true, '', NULL,
            false, true, 90, 'The terms are kept with each document even while this is OFF.',
            false, 1, now()
        );

        v_added := v_added + 1;

        RAISE NOTICE 'Switch % Print Terms & Conditions - % added (ON).', p.code, p.doc;
    END LOOP;

    RAISE NOTICE 'Done : % added, % already there, % skipped.', v_added, v_kept, v_skipped;
END $$;

-- Check
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled", m."Name" AS "Module", c."NavigationSubmenuCode"
FROM   "SystemConfigurations" c
LEFT   JOIN "NavigationModules" m ON m."Id" = c."NavigationModuleId"
WHERE  c."ConfigurationCode" LIKE 'CFG-TERMS-%'
ORDER  BY c."ConfigurationCode";
