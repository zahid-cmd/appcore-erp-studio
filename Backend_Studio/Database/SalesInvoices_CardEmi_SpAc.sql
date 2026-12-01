ROLLBACK;

/*===============================================================
  SalesInvoices_CardEmi_SpAc.sql   (2026-12-02)

  Owner 2026-12-02 : Credit Card EMI is also sold on Sales
  Invoices - Spare Parts and Sales Invoices - Accessories
  (In-House EMI stays a motor bike sale).

  This script adds, for the two pages (found by the end of the
  route, in whatever module they are) :
    CFG-MOD-008-0111  Allow Credit Card EMI - SP
    CFG-MOD-008-0112  Allow Credit Card EMI - AC
      (critical, default OFF, no value)
    the page action "EMI Sale" on the page (tick it for the
      roles on Security & Permission, as for the MB page)

  Run SalesInvoices_PaymentTerms.sql BEFORE this script (it makes
  the page action "EMI Sale").
  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Then : Build & Restart API, sign in again. To use it : turn the
  switch ON (the module's Configuration) and tick "EMI Sale" for
  the role. EMI Management must be on for the company.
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
    AND    lower(trim(a."Name")) = 'emi sale'
    ORDER  BY a."Id"
    LIMIT  1;

    IF v_act IS NULL THEN
        RAISE EXCEPTION 'Page action "EMI Sale" not found : run SalesInvoices_PaymentTerms.sql first.';
    END IF;

    FOR p IN
        SELECT * FROM (VALUES
            ('sales-invoices-sp', 'CFG-MOD-008-0111', 'Allow Credit Card EMI - SP'),
            ('sales-invoices-ac', 'CFG-MOD-008-0112', 'Allow Credit Card EMI - AC')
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
                'The invoice offers the EMI payment term : Credit Card EMI, the EMI row is taken on Checkout (EMI Management).',
                'Credit Card EMI is not offered on this page.',
                false, '',
                'None', '', NULL, NULL, '',
                false, '', NULL,
                true, true, 22, 'Critical. Needs EMI Management for the company and the page action EMI Sale for the role. In-House EMI is for motor bikes only.',
                false, 1, now()
            );

            RAISE NOTICE 'Switch % % added (OFF).', p.code, p.name;
        END IF;

        RAISE NOTICE '% : page action EMI Sale is on the page (%).', p.page, v_page.page_code;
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
WHERE  c."ConfigurationCode" IN ('CFG-MOD-008-0015', 'CFG-MOD-008-0111', 'CFG-MOD-008-0112')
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
