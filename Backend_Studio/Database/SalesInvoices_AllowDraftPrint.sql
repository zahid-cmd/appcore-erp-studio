ROLLBACK;

/*===============================================================
  SalesInvoices_AllowDraftPrint.sql   (2026-12-03)

  Owner 2026-12-03 : a Draft or Approved sales invoice can be
  printed as a draft copy when the page's switch is ON.

  This script adds, for the three pages (found by the end of the
  route, in whatever module they are) :

    CFG-MOD-008-0116  Allow Draft Print - MB
    CFG-MOD-008-0117  Allow Draft Print - SP
    CFG-MOD-008-0118  Allow Draft Print - AC
      (default OFF, no value)

  ON  : Print shows on a Draft / Approved invoice (users with the
        Print permission). Only the A4 customer copy prints, with
        a DRAFT watermark and the title "Draft Invoice". No Money
        Receipt, no thermal receipt, no office copy.
  OFF : as before (a draft does not print).

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  No API restart is needed. To use it : turn the switch ON (the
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
            ('sales-invoices-mb', 'CFG-MOD-008-0116', 'Allow Draft Print - MB'),
            ('sales-invoices-sp', 'CFG-MOD-008-0117', 'Allow Draft Print - SP'),
            ('sales-invoices-ac', 'CFG-MOD-008-0118', 'Allow Draft Print - AC')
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
                'A Draft or Approved invoice can be printed : the A4 customer copy with a DRAFT watermark. No Money Receipt, no thermal receipt.',
                'A draft invoice cannot be printed.',
                false, '',
                'None', '', NULL, NULL, '',
                false, '', NULL,
                false, true, 23, 'The draft copy is not a valid invoice : nothing is posted until the invoice is approved and posted.',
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
WHERE  c."ConfigurationCode" IN ('CFG-MOD-008-0116', 'CFG-MOD-008-0117', 'CFG-MOD-008-0118')
ORDER  BY c."ConfigurationCode";
