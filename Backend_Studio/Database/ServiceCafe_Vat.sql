ROLLBACK;

-- =====================================================================
-- ServiceCafe_Vat.sql                              (owner 2026-12-23)
--
-- VAT on the Cafe Sale, INSIDE the sale price, with its own switch.
--
--   A cafe sale carries VAT only when BOTH are true on its date :
--     - the switch "Sales VAT Applicable : Service Cafe"
--       (CFG-MOD-013-0007, VAT Configuration) is ON
--     - VAT Management > Sales VAT holds an active rate of the
--       VAT Type "Service Cafe"
--   VAT = what the customer pays (after the discount) x rate /
--         (100 + rate), whole taka. The slip total does not change.
--   Journal (same voucher SICF, group 1) :
--     Dr the customer / Cr Sales (less the VAT) / Cr VAT - Service Cafe
--
-- 1. CafeSales : VatRate, VatAmount, VatIncluded.
-- 2. Posting Setup : VAT - Service Cafe (VAT-CF).
-- 3. The switch CFG-MOD-013-0007 (a copy of CFG-MOD-013-0002; it
--    starts ON : nothing changes until a Service Cafe rate is added
--    on Sales VAT).
--
-- 4. The switch "VAT Included in MRP : Service Cafe"
--    (CFG-MOD-013-0008). ON : the VAT is inside the sale price, the
--    slip total does not change. OFF : the VAT is added on top
--    (MRP 100 at 10% = 110 from the customer). It starts OFF :
--    on top is the normal practice for cafe items (owner 2026-12-23).
--
-- Run ServiceCafe_Sales.sql first.
-- Run the whole script (F5). Safe to run again. ASCII only.
--
-- AFTER : Build & Restart the API, then
--   - Settings > Account Settings > Posting Setup : choose the ledger
--     of "VAT - Service Cafe" (a VAT Payable ledger)
--   - VAT Management > Sales VAT : add the rate of VAT Type
--     "Service Cafe"
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Columns
-- ------------------------------------------------------------

ALTER TABLE public."CafeSales"
    ADD COLUMN IF NOT EXISTS "VatRate"   numeric(9,4)  NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "VatAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "VatIncluded" boolean     NOT NULL DEFAULT true;

-- ------------------------------------------------------------
-- 2. Posting Setup
-- ------------------------------------------------------------

INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder"
)
VALUES
    ('VAT-CF', 'VAT - Service Cafe', 'Service Cafe',
     'Output VAT inside the price of a cafe sale. The cafe claims no input VAT, so the whole VAT is payable : pick a VAT Payable ledger.',
     'Cafe Sale, Sales VAT (Service Cafe)',
     '', '', false, 205)
ON CONFLICT ("PurposeCode") DO NOTHING;

-- ------------------------------------------------------------
-- 3. The switch
-- ------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS
       (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = 'CFG-MOD-013-0002' AND NOT "IsDeleted")
    THEN
        RAISE EXCEPTION 'Switch CFG-MOD-013-0002 was not found : nothing to copy from.';
    END IF;

    IF EXISTS
       (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = 'CFG-MOD-013-0007')
    THEN
        RAISE NOTICE 'Switch CFG-MOD-013-0007 is already there : nothing added.';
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
            'CFG-MOD-013-0007',
            'Sales VAT Applicable : Service Cafe',
            'A cafe sale carries VAT : the Service Cafe rate of Sales VAT, inside the sale price, on cafe sales dated on or after Effective From.',
            'A cafe sale carries no VAT, on cafe sales dated on or after Effective From.',
            true, '',
            s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
            true, '', s."ParentConfigurationCode",
            s."IsCritical", s."IsSystemDefined", s."DisplayOrder" + 4,
            'A sale follows the state in force on its own date. Posted sales keep their figures. Without a Service Cafe rate on Sales VAT there is no VAT.',
            false, 1, now()
        FROM "SystemConfigurations" s
        WHERE s."ConfigurationCode" = 'CFG-MOD-013-0002'
        AND   NOT s."IsDeleted";

        RAISE NOTICE 'Switch CFG-MOD-013-0007 Sales VAT Applicable : Service Cafe added (ON).';
    END IF;

    -- 4. VAT Included in MRP : Service Cafe
    IF EXISTS
       (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = 'CFG-MOD-013-0008')
    THEN
        RAISE NOTICE 'Switch CFG-MOD-013-0008 is already there : nothing added.';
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
            'CFG-MOD-013-0008',
            'VAT Included in MRP : Service Cafe',
            'The VAT of a cafe sale is inside the sale price : the customer pays the price, the VAT is taken out of it. For cafe sales dated on or after Effective From.',
            'The VAT of a cafe sale is added on top of the sale price : a price of 100 at 10% is 110 from the customer. For cafe sales dated on or after Effective From.',
            false, '',
            s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
            false, '', s."ParentConfigurationCode",
            s."IsCritical", s."IsSystemDefined", s."DisplayOrder" + 5,
            'Works only while Sales VAT Applicable : Service Cafe is ON and Sales VAT holds a Service Cafe rate. Posted sales keep their figures.',
            false, 1, now()
        FROM "SystemConfigurations" s
        WHERE s."ConfigurationCode" = 'CFG-MOD-013-0002'
        AND   NOT s."IsDeleted";

        RAISE NOTICE 'Switch CFG-MOD-013-0008 VAT Included in MRP : Service Cafe added (OFF : VAT on top).';
    END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check (run on its own)
-- ------------------------------------------------------------

SELECT "PurposeCode", "PurposeName", "GroupName", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "PurposeCode" = 'VAT-CF';

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "Value"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" LIKE 'CFG-MOD-013-%'
AND    NOT "IsDeleted"
ORDER  BY "ConfigurationCode";
