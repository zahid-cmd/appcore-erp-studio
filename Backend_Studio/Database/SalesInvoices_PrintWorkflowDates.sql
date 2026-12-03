ROLLBACK;

/*===============================================================
  SalesInvoices_PrintWorkflowDates.sql   (2026-12-03)

  Owner 2026-12-03 : the Created / Approved / Posted dates at the
  foot of the sales invoice print get a switch, like "Print
  Workflow Dates" of the accounting vouchers.

  This script adds, for the three pages (found by the end of the
  route, in whatever module they are) :

    CFG-MOD-008-0119  Print Workflow Dates - MB
    CFG-MOD-008-0120  Print Workflow Dates - SP
    CFG-MOD-008-0121  Print Workflow Dates - AC
      (default ON, no value)

  ON  : the invoice prints its Created / Approved / Posted dates
        (as before).
  OFF : the dates are not printed (customer and office copy).

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  No API restart is needed. To use it : turn the switch OFF (the
  module's Configuration), then Ctrl+F5 on the page.
===============================================================*/

BEGIN;

DO $$
DECLARE
    p           record;
    v_page      record;
    v_name      text;
BEGIN
    FOR p IN
        SELECT * FROM (VALUES
            ('sales-invoices-mb', 'CFG-MOD-008-0119', 'Print Workflow Dates - MB'),
            ('sales-invoices-sp', 'CFG-MOD-008-0120', 'Print Workflow Dates - SP'),
            ('sales-invoices-ac', 'CFG-MOD-008-0121', 'Print Workflow Dates - AC')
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

        v_name := NULL;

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
                'The invoice prints its Created / Approved / Posted dates at the foot.',
                'The Created / Approved / Posted dates are not printed on the invoice.',
                true, '',
                'None', '', NULL, NULL, '',
                true, '', NULL,
                false, true, 24, 'Only the print changes : the dates stay on the invoice record.',
                false, 1, now()
            );

            RAISE NOTICE 'Switch % % added (ON).', p.code, p.name;
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled",
       s."Name" AS "Page"
FROM   "SystemConfigurations" c
LEFT   JOIN "NavigationSubmenus" s ON s."Code" = c."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  c."ConfigurationCode" IN ('CFG-MOD-008-0119', 'CFG-MOD-008-0120', 'CFG-MOD-008-0121')
ORDER  BY c."ConfigurationCode";
