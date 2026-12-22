ROLLBACK;

/*===============================================================
  SalesInvoices_CampaignOnCounterSale.sql   (2026-12-14)

  Owner 2026-12-14 : a Service Campaign is run for the workshop,
  as a business promotion. Whether a counter sale (Sales Invoices
  - SP) also gets its parts / lubricant discount is a management
  decision : a switch of the page.

  This script adds, for the page Sales Invoices - SP (found by the
  end of the route, in whatever module it is) :

    CFG-MOD-008-0126  Allow Campaign Discount On Counter Sale
      (default OFF, no value, Critical)

  ON  : a running Service Campaign gives its spare parts /
        lubricant discount on a counter sale, by the part sold
        (part wide) : the bike models of the campaign are not
        looked at there (owner 2026-12-15). Free services never
        apply on a counter sale.
  OFF : a Service Campaign gives nothing on a counter sale; it
        works on the workshop bill (Job Card Closing) only.

  Membership discount and the Parts Discount offers of the page
  are not touched by this switch.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Build & Restart API first (the code reads the new switch).
  Until this script is run the code takes the switch as OFF.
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
            ('sales-invoices-sp', 'CFG-MOD-008-0126', 'Allow Campaign Discount On Counter Sale')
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
                'A running Service Campaign gives its spare parts and lubricant discount on a counter sale too, by the part sold, whatever the bike model.',
                'A Service Campaign gives nothing on a counter sale : it works on the workshop bill (Job Card Closing) only.',
                false, '',
                'None', '', NULL, NULL, '',
                false, '', NULL,
                true, true, 25, 'Management decision. The free services of a campaign never apply on a counter sale.',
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
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled", c."IsCritical",
       s."Name" AS "Page"
FROM   "SystemConfigurations" c
LEFT   JOIN "NavigationSubmenus" s ON s."Code" = c."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  c."ConfigurationCode" = 'CFG-MOD-008-0126';
