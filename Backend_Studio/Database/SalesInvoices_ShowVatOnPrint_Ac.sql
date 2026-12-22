ROLLBACK;

/*===============================================================
  SalesInvoices_ShowVatOnPrint_Ac.sql   (2026-12-18)

  Owner 2026-12-18 : the customer's prints show or hide VAT by a
  switch.

    - Service Estimate, Service Invoice and the Spare Parts &
      Lubricant counter sale follow ONE switch that is already
      there : Workshop Configuration > Switches, "Show VAT on
      Prints". Nothing to add for them.

    - Sales Invoices - AC (Accessories, another module) gets its
      own switch, added by this script :

        CFG-MOD-008-0128  Show VAT on Print - AC
          (default ON, no value)

  ON  : the customer copy says "Prices include VAT" (as before).
  OFF : the customer copy (A4 and thermal) says nothing of VAT.
        The office copy still shows it.
  Print only : the amounts, the VAT and the journal do not change.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  No API restart is needed for this script.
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
            ('sales-invoices-ac', 'CFG-MOD-008-0128', 'Show VAT on Print - AC')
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
                'The customer copy of the invoice (A4 and thermal) says "Prices include VAT".',
                'The customer copy says nothing of VAT. The office copy still shows it.',
                true, '',
                'None', '', NULL, NULL, '',
                true, '', NULL,
                false, true, 24, 'Print only : the invoice amount, the VAT and the journal stay the same. The Mushak 6.3 challan always shows VAT.',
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
WHERE  c."ConfigurationCode" = 'CFG-MOD-008-0128';
