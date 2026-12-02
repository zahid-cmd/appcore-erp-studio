ROLLBACK;

-- ============================================================
-- PaymentVoucher_CorporateOnly_Switch.sql  (owner 2026-12-02)
--
-- Central payments, part 2. Adds one switch to the Payment Voucher
-- page :
--   CFG-MOD-004-0057  Supplier And Customer Payments From Corporate
--                     Branch Only                     (default OFF)
--
-- ON  : a branch that is not a Corporate Office branch (wing 00)
--       can pay General Ledger heads only on the Payment Voucher.
--       Suppliers and customers are paid from the Corporate Office.
-- OFF : every branch pays suppliers, customers and General Ledger
--       heads, as before.
--
-- It sits beside "Multi Mode Payment Voucher" (CFG-MOD-004-0010)
-- of the same page and copies its place in the menu.
--
-- Without this script nothing changes (a missing switch = OFF).
-- Needed on every database (the client databases too).
-- Safe to run more than once. Run the whole script (F5).
-- Then : Build & Restart API. ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_name text;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM "SystemConfigurations"
                   WHERE "ConfigurationCode" = 'CFG-MOD-004-0010' AND NOT "IsDeleted") THEN
        RAISE EXCEPTION 'Switch CFG-MOD-004-0010 (Payment Voucher) not found - nothing changed. Tell Claude.';
    END IF;

    SELECT "ConfigurationName" INTO v_name
    FROM   "SystemConfigurations"
    WHERE  "ConfigurationCode" = 'CFG-MOD-004-0057';

    IF v_name IS NOT NULL AND v_name <> 'Supplier And Customer Payments From Corporate Branch Only' THEN
        RAISE EXCEPTION 'CFG-MOD-004-0057 is already used by "%" - nothing changed. Tell Claude.', v_name;
    END IF;

    IF v_name IS NOT NULL THEN
        RAISE NOTICE 'Switch CFG-MOD-004-0057 exists, left as it is.';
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
           'CFG-MOD-004-0057', 'Supplier And Customer Payments From Corporate Branch Only',
           'Suppliers and customers are paid from a Corporate Office branch only. Every other branch can pay General Ledger heads only on the Payment Voucher.',
           'Every branch can pay suppliers, customers and General Ledger heads on the Payment Voucher.',
           false, '',
           s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
           false, '', NULL,
           true, true, s."DisplayOrder" + 1,
           'Critical. Needs a Corporate Office branch (wing 00) that the accounts users are assigned to. Daily Expenses and Fund Transfer are not touched.',
           false, 1, now()
    FROM   "SystemConfigurations" s
    WHERE  s."ConfigurationCode" = 'CFG-MOD-004-0010' AND NOT s."IsDeleted"
    LIMIT  1;

    RAISE NOTICE 'Switch CFG-MOD-004-0057 Supplier And Customer Payments From Corporate Branch Only added (OFF).';
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "NavigationSubmenuCode"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-004-0010', 'CFG-MOD-004-0057')
ORDER  BY "ConfigurationCode";
