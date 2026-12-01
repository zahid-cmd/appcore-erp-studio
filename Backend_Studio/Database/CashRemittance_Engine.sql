ROLLBACK;

/*===============================================================
  CashRemittance_Engine.sql   (2026-12-02)

  Owner 2026-12-02 : Daily Cash Remittance. Every branch sends its
  cash to the Central Cash every day. With the page's switch ON, a
  branch that still holds cash of an earlier day (above the float)
  cannot make a new sale on that page until it is remitted.

  This script adds :
    "CashAccounts"."IsCentralCash"   the Central Cash tick (one
                                     cash account only)
    CFG-MOD-008-0113  Daily Cash Remittance Required - MB
    CFG-MOD-008-0114  Daily Cash Remittance Required - SP
    CFG-MOD-008-0115  Daily Cash Remittance Required - AC
      (critical, default OFF; Value = the cash that may stay at
       the branch, in Tk; empty = nothing may stay)

  The pages are found by the end of the route, in whatever module
  they are. Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Then : Build & Restart API, sign in again. To use it : tick
  Central Cash on one cash account (Settings > Cash Accounts) and
  turn the switch ON (the module's Configuration).
===============================================================*/

BEGIN;

ALTER TABLE "CashAccounts"
    ADD COLUMN IF NOT EXISTS "IsCentralCash" boolean NOT NULL DEFAULT false;

DO $$
DECLARE
    p           record;
    v_page      record;
    v_name      text;
BEGIN
    FOR p IN
        SELECT * FROM (VALUES
            ('sales-invoices-mb', 'CFG-MOD-008-0113', 'Daily Cash Remittance Required - MB'),
            ('sales-invoices-sp', 'CFG-MOD-008-0114', 'Daily Cash Remittance Required - SP'),
            ('sales-invoices-ac', 'CFG-MOD-008-0115', 'Daily Cash Remittance Required - AC')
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
                'A branch that still holds cash of an earlier day, above the Value (Tk that may stay), cannot save a new sales invoice on this page until the cash is remitted to the Central Cash (the Cash button of the list, Transfer Now).',
                'Sales are never stopped for cash that is not remitted. The Cash button of the list still shows the figures.',
                false, '',
                'Number', 'Tk', 0, 10000000, 'nothing may stay',
                false, '', NULL,
                true, true, 23, 'Critical. Needs a Central Cash account (the tick on Cash Accounts). Only cash is counted; due collection, returns and other pages keep working.',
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
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled", c."Value",
       s."Name" AS "Page"
FROM   "SystemConfigurations" c
LEFT   JOIN "NavigationSubmenus" s ON s."Code" = c."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  c."ConfigurationCode" IN ('CFG-MOD-008-0113', 'CFG-MOD-008-0114', 'CFG-MOD-008-0115')
ORDER  BY c."ConfigurationCode";

SELECT "CashAccountCode", "CashAccountName", "Branch", "IsCentralCash"
FROM   "CashAccounts"
WHERE  "IsDeleted" = false
ORDER  BY "CashAccountCode";
