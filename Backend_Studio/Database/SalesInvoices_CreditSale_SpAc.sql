ROLLBACK;

/*===============================================================
  SalesInvoices_CreditSale_SpAc.sql   (2026-12-01)

  SalesInvoices_CreditSale.sql (2026-11-23) looked for the Sales
  Invoices pages under /sales-operations only. The Spare Parts
  and Accessories invoices had already moved to Service
  Operations and Accessories Operations, so they were skipped :
    - no switch "Edit Credit Limit on Sales Invoice" for them
    - no page action "Edit Credit Limit" on them
  and the Edit button on their Credit Sale pop-up stayed grey.

  This script adds, for the two pages (found by the end of the
  route, in whatever module they are) :
    CFG-MOD-008-0108  Edit Credit Limit on Sales Invoice - SP
    CFG-MOD-008-0109  Edit Credit Limit on Sales Invoice - AC
      (critical, default OFF, Value = Max Limit in Tk)
    the page action "Edit Credit Limit" on the page (tick it
      for the roles on Security & Permission, as for the MB page)

  Run SalesInvoices_CreditSale.sql BEFORE this script.
  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Then : Build & Restart API, sign in again. To use it : turn the
  switch ON and give its Max Limit (the module's Configuration).
===============================================================*/

BEGIN;

DO $$
DECLARE
    p           record;
    v_page      record;
    v_act       text;
    v_name      text;
BEGIN
    SELECT a."Code" INTO v_act
    FROM   "MasterActivities" a
    WHERE  a."IsDeleted" = false
    AND    lower(trim(a."Name")) = 'edit credit limit'
    ORDER  BY a."Id"
    LIMIT  1;

    IF v_act IS NULL THEN
        RAISE EXCEPTION 'Page action "Edit Credit Limit" not found : run SalesInvoices_CreditSale.sql first.';
    END IF;

    FOR p IN
        SELECT * FROM (VALUES
            ('sales-invoices-sp', 'CFG-MOD-008-0108', 'Edit Credit Limit on Sales Invoice - SP'),
            ('sales-invoices-ac', 'CFG-MOD-008-0109', 'Edit Credit Limit on Sales Invoice - AC')
        ) AS x (page, code, name)
    LOOP
        SELECT s."Code" AS page_code, mn."Code" AS menu_code, mn."NavigationModuleId" AS module_id
        INTO   v_page
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId" AND NOT mn."IsDeleted"
        WHERE  lower(s."Route") LIKE '%/' || p.page
        AND    NOT s."IsDeleted"
        ORDER  BY s."Id"
        LIMIT  1;

        IF v_page.page_code IS NULL THEN
            RAISE NOTICE 'Page % not found (skipped).', p.page;
            CONTINUE;
        END IF;

        -- the page action on the page
        INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
        VALUES (v_act, v_page.page_code, 1)
        ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

        -- the switch
        SELECT "ConfigurationName" INTO v_name
        FROM   "SystemConfigurations"
        WHERE  "ConfigurationCode" = p.code;

        IF v_name IS NOT NULL AND v_name <> p.name THEN
            RAISE EXCEPTION '% is already used by "%" - nothing changed. Tell Claude.', p.code, v_name;
        END IF;

        IF v_name IS NOT NULL THEN
            RAISE NOTICE 'Switch % exists, left as it is.', p.code;
        ELSE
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
                v_page.module_id, 'Submenu', v_page.menu_code, v_page.page_code,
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
        END IF;

        RAISE NOTICE '% : page action Edit Credit Limit is on the page (%).', p.page, v_page.page_code;
    END LOOP;
END $$;

COMMIT;


-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled", c."Value",
       s."Name" AS "Page"
FROM   "SystemConfigurations" c
LEFT   JOIN "NavigationSubmenus" s ON s."Code" = c."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  c."ConfigurationCode" IN ('CFG-MOD-008-0107', 'CFG-MOD-008-0108', 'CFG-MOD-008-0109')
ORDER  BY c."ConfigurationCode";

SELECT s."Name"  AS "Page",
       COALESCE(string_agg(a."Name", ', ' ORDER BY a."DisplayOrder"), '') AS "Page Actions"
FROM   "NavigationSubmenus" s
LEFT   JOIN "MasterActivityPages" p ON p."NavigationSubmenuCode" = s."Code"
LEFT   JOIN "MasterActivities" a    ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
WHERE  lower(s."Route") LIKE '%/sales-invoices-%'
AND    s."IsDeleted" = false
GROUP  BY s."Name", s."Route"
ORDER  BY s."Route";
