ROLLBACK;

/*===============================================================
  SalesInvoices_StopSaleWhileOwes.sql   (2026-12-09)

  Owner 2026-12-09 : whether a customer who already owes can still
  buy is controlled by a switch of the page.

  This script adds, for the three pages (found by the end of the
  route, in whatever module they are) :

    CFG-MOD-008-0123  Stop Sale While Customer Owes - MB
    CFG-MOD-008-0124  Stop Sale While Customer Owes - SP
    CFG-MOD-008-0125  Stop Sale While Customer Owes - AC
      (default OFF, no value)

  ON  : a customer who owes anything cannot buy on the page at
        all, cash too : the customer is picked, nothing is added,
        and the server refuses the invoice.
  OFF : he can buy for cash. A new credit sale is refused as
        before, and on the Credit tab nothing is added.

  Customer Profiles > Stop Sale Until Due Cleared still stops one
  customer whatever the switch says.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Build & Restart API first (the code reads the new switch).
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
            ('sales-invoices-mb', 'CFG-MOD-008-0123', 'Stop Sale While Customer Owes - MB'),
            ('sales-invoices-sp', 'CFG-MOD-008-0124', 'Stop Sale While Customer Owes - SP'),
            ('sales-invoices-ac', 'CFG-MOD-008-0125', 'Stop Sale While Customer Owes - AC')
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
                'A customer who owes anything cannot buy on this page at all, cash too, until the due is collected : nothing can be added to the invoice.',
                'A customer who owes can still buy for cash. A new credit sale is refused, and nothing is added on the Credit tab.',
                false, '',
                'None', '', NULL, NULL, '',
                false, '', NULL,
                false, true, 24, 'Customer Profiles > Stop Sale Until Due Cleared stops one customer whatever this switch says.',
                false, 1, now()
            );

            RAISE NOTICE 'Switch % % added (OFF).', p.code, p.name;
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
WHERE  c."ConfigurationCode" IN ('CFG-MOD-008-0123', 'CFG-MOD-008-0124', 'CFG-MOD-008-0125')
ORDER  BY c."ConfigurationCode";
