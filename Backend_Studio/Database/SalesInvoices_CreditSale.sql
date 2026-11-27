ROLLBACK;

-- ============================================================
-- Sales Invoices (MB / SP / AC) : Credit Sale pop-up (2026-11-23)
--
-- 1. Column "CreditAmount" on SalesInvoicesMb / SalesInvoicesSp /
--    SalesInvoicesAc : the amount left on credit, chosen on the
--    Credit Sale pop-up (0 = not a credit sale / saved before).
-- 2. Page action "Edit Credit Limit", linked to the three Sales
--    Invoices pages : the user may change the customer's credit
--    limit on the Credit Sale pop-up.
-- 3. Switch "Edit Credit Limit on Sales Invoice", one per page,
--    critical, default OFF, Value = Max Limit (Tk) :
--      CFG-MOD-008-0107  Sales Invoices - MB
--      CFG-MOD-008-0108  Sales Invoices - SP
--      CFG-MOD-008-0109  Sales Invoices - AC
--
-- After running : restart the API. Then, to let users change a
-- limit from the invoice : turn the switch ON and give its Max
-- Limit (System Configurations), and tick "Edit Credit Limit"
-- for the roles (Security & Permission > Activity Assignment).
--
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Column
-- ------------------------------------------------------------
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['SalesInvoicesMb', 'SalesInvoicesSp', 'SalesInvoicesAc']
    LOOP
        IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS "CreditAmount" numeric(18,2) NOT NULL DEFAULT 0', t);

            RAISE NOTICE '% : CreditAmount ready', t;
        ELSE
            RAISE NOTICE '% : table not found (skipped)', t;
        END IF;
    END LOOP;
END $$;

-- ------------------------------------------------------------
-- 2. Page action (only when not there yet) and its pages
-- ------------------------------------------------------------
INSERT INTO "MasterActivities"
    ("SequenceNo", "Code", "Name", "DisplayOrder", "Remarks",
     "ActivityScope", "LinkToSwitchPages",
     "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
SELECT
    m.max_seq + 1,
    'ACT-' || lpad((m.max_seq + 1)::text, 4, '0'),
    'Edit Credit Limit',
    m.max_order + 1,
    'Sales Invoices : change the customer credit limit on the Credit Sale pop-up (switch Edit Credit Limit on Sales Invoice, up to its Max Limit).',
    'Page',
    false,
    true,
    false,
    1,
    now()
FROM
(
    SELECT COALESCE(MAX("SequenceNo"), 0)   AS max_seq,
           COALESCE(MAX("DisplayOrder"), 0) AS max_order
    FROM   "MasterActivities"
) AS m
WHERE NOT EXISTS
(
    SELECT 1
    FROM   "MasterActivities" a
    WHERE  a."IsDeleted" = false
    AND    lower(trim(a."Name")) = 'edit credit limit'
);

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON s."IsDeleted" = false
      AND s."Route" ILIKE '/sales-operations/%/sales-invoices-%'
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    lower(trim(a."Name")) = 'edit credit limit'
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

-- ------------------------------------------------------------
-- 3. Switches (one per Sales Invoices page)
-- ------------------------------------------------------------
DO $$
DECLARE
    v_module_id   bigint;
    v_module_code text;
    v_page_code   text;
    v_menu_code   text;
    v_name        text;
    p             record;
BEGIN
    SELECT m."Id", m."Code" INTO v_module_id, v_module_code
    FROM   "NavigationModules" m
    WHERE  lower(trim(m."RouteKey")) = 'sales-operations' AND NOT m."IsDeleted"
    LIMIT  1;

    IF v_module_id IS NULL OR upper(trim(v_module_code)) <> 'MOD-008' THEN
        RAISE EXCEPTION 'Sales Operations module (MOD-008) not found - nothing changed.';
    END IF;

    FOR p IN
        SELECT * FROM (VALUES
            ('sales-invoices-mb', 'CFG-MOD-008-0107', 'Edit Credit Limit on Sales Invoice'),
            ('sales-invoices-sp', 'CFG-MOD-008-0108', 'Edit Credit Limit on Sales Invoice - SP'),
            ('sales-invoices-ac', 'CFG-MOD-008-0109', 'Edit Credit Limit on Sales Invoice - AC')
        ) AS x (page, code, name)
    LOOP
        SELECT s."Code", mn."Code" INTO v_page_code, v_menu_code
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
        WHERE  s."Route" ILIKE '/sales-operations/%/' || p.page
        AND    NOT s."IsDeleted"
        LIMIT  1;

        IF v_page_code IS NULL THEN
            RAISE NOTICE 'Page % not found (its switch is skipped).', p.page;
            CONTINUE;
        END IF;

        SELECT "ConfigurationName" INTO v_name
        FROM   "SystemConfigurations"
        WHERE  "ConfigurationCode" = p.code;

        IF v_name IS NOT NULL AND v_name <> p.name THEN
            RAISE EXCEPTION '% is already used by "%" - nothing changed. Tell Claude.', p.code, v_name;
        END IF;

        IF v_name IS NOT NULL THEN
            RAISE NOTICE 'Switch % exists, left as it is.', p.code;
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
            p.code, p.name,
            'On the Credit Sale pop-up a user with the page action Edit Credit Limit may set or change the customer credit limit, up to the Value (Max Limit, Tk) and never under what the customer owes.',
            'The credit limit is shown only on the Credit Sale pop-up; it is changed on Customer Profiles.',
            false, '',
            'Number', 'Tk', 1, 10000000, 'no max limit : no edit',
            false, '', NULL,
            true, true, 21, 'Critical. Works with Allow Credit Sale ON. The Value is the highest credit limit a user may give from the invoice.',
            false, 1, now()
        );

        RAISE NOTICE 'Switch % % added (OFF).', p.code, p.name;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "Value"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-008-0107', 'CFG-MOD-008-0108', 'CFG-MOD-008-0109')
ORDER  BY "ConfigurationCode";

SELECT s."Name"  AS "Page",
       COALESCE(string_agg(a."Name", ', ' ORDER BY a."DisplayOrder"), '') AS "Page Actions"
FROM   "NavigationSubmenus" s
LEFT   JOIN "MasterActivityPages" p ON p."NavigationSubmenuCode" = s."Code"
LEFT   JOIN "MasterActivities" a    ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
WHERE  s."Route" ILIKE '/sales-operations/%/sales-invoices-%'
AND    s."IsDeleted" = false
GROUP  BY s."Name", s."Route"
ORDER  BY s."Route";
