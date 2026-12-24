ROLLBACK;

-- =====================================================================
-- ServiceCafe_PurchaseVat.sql                      (owner 2026-12-23)
--
-- Input VAT on Purchase - Cafe.
--
--   A purchase with the tick "VAT Bill" holds VAT INSIDE its unit
--   costs. The VAT leaves the stock cost :
--     Dr Inventory (cost without VAT)
--     Dr VAT - Service Cafe (input VAT)
--     Cr the supplier (the full bill)
--   The cafe sale credits the same ledger with the VAT collected, so
--   the ledger shows VAT collected minus VAT paid.
--   A return to the supplier (Purchase Return - Cafe, the Return box
--   of Day End - Cafe) gives the input VAT of its quantity back.
--   Without the tick nothing changes.
--
-- 1. Columns : CafePurchases (IsVatBill, VatRate, VatAmount),
--    CafePurchaseLines (VatAmount), CafeStockBatches (UnitVat).
-- 2. Posting Setup : "VAT - Service Cafe" (VAT-CF) becomes a VAT
--    Current Account purpose (sub group SUB-002-002-011). The ledger
--    chosen before is KEPT : change it in Posting Setup. The purpose
--    moves to the group "VAT Current Account", beside the others.
-- 3. The switch "Purchase VAT Applicable : Service Cafe"
--    (CFG-MOD-013-0009), a copy of CFG-MOD-013-0001. It starts ON.
--
-- Run ServiceCafe_Vat.sql first.
-- Run the whole script (F5). Safe to run again. ASCII only.
--
-- AFTER : Build & Restart the API, then
--   - Chart of Accounts : a ledger "VAT Current Account - Service
--     Cafe" under the VAT Current Account sub group
--   - Posting Setup : point "VAT - Service Cafe" to it
--   - VAT Management > Purchase VAT : the rate of VAT Type
--     "Service Cafe", Input Credit Allowed
--   - VAT Management > Sales VAT : open the Service Cafe rate and
--     save it again (it then shows the new ledger)
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Columns
-- ------------------------------------------------------------

ALTER TABLE public."CafePurchases"
    ADD COLUMN IF NOT EXISTS "IsVatBill" boolean       NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "VatRate"   numeric(9,4)  NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "VatAmount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."CafePurchaseLines"
    ADD COLUMN IF NOT EXISTS "VatAmount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."CafeStockBatches"
    ADD COLUMN IF NOT EXISTS "UnitVat" numeric(18,2) NOT NULL DEFAULT 0;

-- ------------------------------------------------------------
-- 2. Posting Setup
-- ------------------------------------------------------------

UPDATE public."PostingSetups"
SET    "PurposeName"          = 'VAT - Service Cafe',
       "GroupName"            = 'VAT Current Account',
       "DisplayOrder"         = 5,
       "Description"          = 'Input and output VAT of the Service Cafe : debited by a Purchase - Cafe with the VAT Bill tick, credited by a Cafe Sale. Its balance is the VAT to pay.',
       "UsedBy"               = 'Purchase - Cafe, Purchase Return - Cafe, Day End - Cafe, Cafe Sale, Purchase VAT / Sales VAT (Service Cafe)',
       "AllowedSubGroupCodes" = 'SUB-002-002-011'
WHERE  "PurposeCode" = 'VAT-CF';

-- ------------------------------------------------------------
-- 3. The switch
-- ------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS
       (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = 'CFG-MOD-013-0001' AND NOT "IsDeleted")
    THEN
        RAISE EXCEPTION 'Switch CFG-MOD-013-0001 was not found : nothing to copy from.';
    END IF;

    IF EXISTS
       (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = 'CFG-MOD-013-0009')
    THEN
        RAISE NOTICE 'Switch CFG-MOD-013-0009 is already there : nothing added.';
    ELSE
        INSERT INTO "SystemConfigurations"
        (
            "PublicId",
            "NavigationModuleId", "ScopeType", "NavigationMenuCode", "NavigationSubmenuCode",
            "ConfigurationCode", "ConfigurationName", "OnDescription", "OffDescription",
            "IsEnabled", "Value",
            "ValueType", "ValueUnit", "ValueMin", "ValueMax", "ValueEmptyText",
            "DefaultEnabled", "DefaultValue", "ParentConfigurationCode",
            "IsCritical", "IsSystemDefined", "DisplayOrder", "Remarks",
            "IsDeleted", "CreatedBy", "CreatedDate"
        )
        SELECT
            gen_random_uuid(),
            s."NavigationModuleId", s."ScopeType", s."NavigationMenuCode", s."NavigationSubmenuCode",
            'CFG-MOD-013-0009',
            'Purchase VAT Applicable : Service Cafe',
            'A Purchase - Cafe can be a VAT Bill : the Service Cafe rate of Purchase VAT, inside the unit costs, is taken to the VAT Current Account. For purchases dated on or after Effective From.',
            'No input VAT on Purchase - Cafe : the VAT Bill tick cannot be used. For purchases dated on or after Effective From.',
            true, '',
            s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
            true, '', s."ParentConfigurationCode",
            s."IsCritical", s."IsSystemDefined", s."DisplayOrder" + 8,
            'Only a purchase with the VAT Bill tick carries VAT. Posted purchases keep their figures.',
            false, 1, now()
        FROM "SystemConfigurations" s
        WHERE s."ConfigurationCode" = 'CFG-MOD-013-0001'
        AND   NOT s."IsDeleted";

        RAISE NOTICE 'Switch CFG-MOD-013-0009 Purchase VAT Applicable : Service Cafe added (ON).';
    END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check (run on its own)
-- ------------------------------------------------------------

SELECT "PurposeCode", "PurposeName", "AllowedSubGroupCodes", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "PurposeCode" = 'VAT-CF';

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "Value"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" LIKE 'CFG-MOD-013-%'
AND    NOT "IsDeleted"
ORDER  BY "ConfigurationCode";
