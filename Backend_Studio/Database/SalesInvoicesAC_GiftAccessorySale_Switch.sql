ROLLBACK;

-- ============================================================
-- SalesInvoicesAC_GiftAccessorySale_Switch.sql  (owner 2026-11-30)
--
-- Sales Invoices - Accessories : an accessory whose use is
-- "Additional Accessories" or "Promotional Accessories" is kept to
-- give with bikes. It is shown on the Product Shelf with a red
-- "Gift Only" mark and cannot be sold.
--
-- This script adds the switch that lets a company sell them too :
--   CFG-MOD-008-0110  Allow Sale of Gift Accessories   (default OFF)
-- It sits beside "Allow Sale Without Stock" of the same page
-- (CFG-MOD-008-0047) and copies its place in the menu.
--
-- Without this script the rule already works (gift accessories
-- cannot be sold); the script only adds the switch to turn it off.
--
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_name text;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM "SystemConfigurations"
                   WHERE "ConfigurationCode" = 'CFG-MOD-008-0047' AND NOT "IsDeleted") THEN
        RAISE EXCEPTION 'Switch CFG-MOD-008-0047 (Sales Invoices - AC) not found - nothing changed. Tell Claude.';
    END IF;

    SELECT "ConfigurationName" INTO v_name
    FROM   "SystemConfigurations"
    WHERE  "ConfigurationCode" = 'CFG-MOD-008-0110';

    IF v_name IS NOT NULL AND v_name <> 'Allow Sale of Gift Accessories' THEN
        RAISE EXCEPTION 'CFG-MOD-008-0110 is already used by "%" - nothing changed. Tell Claude.', v_name;
    END IF;

    IF v_name IS NOT NULL THEN
        RAISE NOTICE 'Switch CFG-MOD-008-0110 exists, left as it is.';
        RETURN;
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
    SELECT s."NavigationModuleId", s."ScopeType", s."NavigationMenuCode", s."NavigationSubmenuCode",
           'CFG-MOD-008-0110', 'Allow Sale of Gift Accessories',
           'Accessories kept to give with bikes (Additional Accessories / Promotional Accessories) may also be sold on the invoice, once they are priced.',
           'Accessories kept to give with bikes (Additional Accessories / Promotional Accessories) are shown with a Gift Only mark and cannot be sold.',
           false, '',
           s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
           false, '', NULL,
           true, true, s."DisplayOrder" + 1,
           'Critical. OFF keeps the gift stock for the bikes. ON : the counter may sell gift accessories like any other item.',
           false, 1, now()
    FROM   "SystemConfigurations" s
    WHERE  s."ConfigurationCode" = 'CFG-MOD-008-0047' AND NOT s."IsDeleted"
    LIMIT  1;

    RAISE NOTICE 'Switch CFG-MOD-008-0110 Allow Sale of Gift Accessories added (OFF).';
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "NavigationSubmenuCode"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-008-0047', 'CFG-MOD-008-0110')
ORDER  BY "ConfigurationCode";
