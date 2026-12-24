ROLLBACK;

-- =====================================================================
-- Vat_IncludedInMrp_Switches.sql                   (owner 2026-12-24)
--
-- "VAT Included in MRP" : one switch per type, on VAT Management >
-- VAT Setup > VAT Configuration. Only these switches decide whether
-- the VAT of a sale is inside the price or added on top; the
-- "Price Includes VAT" control of a Sales VAT rate is gone.
--
--   CFG-MOD-013-0010  VAT Included in MRP : Service Charges
--   CFG-MOD-013-0011  VAT Included in MRP : Spare Parts & Lubricants
--   CFG-MOD-013-0012  VAT Included in MRP : Accessories
--   (CFG-MOD-013-0008 Service Cafe is there already)
--
-- ON  : the VAT is inside the price.
-- OFF : the VAT is added on top (100 at 10% is 110 from the customer).
--
-- Each switch starts as the "Price Includes VAT" of its rate stands
-- today (no rate : ON), so no bill changes when the script is run.
-- Each is copied from the "Sales VAT Applicable" switch of its type,
-- with its Effective From.
--
-- Used today on : Service Invoice and Service Estimate (service,
-- spare parts, lubricants and accessories lines).
--
-- Run the whole script (F5). Safe to run again. ASCII only.
-- AFTER : Build & Restart the API.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    r      record;
    inside boolean;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('CFG-MOD-013-0010', 'CFG-MOD-013-0005', 'Service Charges',          'Service Charges', 'a service charge',           1),
            ('CFG-MOD-013-0011', 'CFG-MOD-013-0002', 'Spare Parts & Lubricants', 'Spare Parts',     'a spare part or lubricant', 2),
            ('CFG-MOD-013-0012', 'CFG-MOD-013-0004', 'Accessories',              'Accessories',     'an accessory',               2)
        ) AS v(code, source, name, vat_type, word, step)
    LOOP
        IF EXISTS (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = r.code) THEN
            RAISE NOTICE 'Switch % is already there : nothing added.', r.code;
            CONTINUE;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = r.source AND NOT "IsDeleted") THEN
            RAISE NOTICE 'Switch % NOT added : its source % was not found.', r.code, r.source;
            CONTINUE;
        END IF;

        -- the control of the rate in force (none : inside)
        inside := NULL;

        SELECT v."PriceIncludesVat"
        INTO   inside
        FROM   "SalesVat" v
        WHERE  NOT v."IsDeleted"
        AND    v."Status"
        AND    v."VatType" = r.vat_type
        ORDER  BY v."EffectiveFrom" DESC
        LIMIT  1;

        inside := COALESCE(inside, true);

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
            r.code,
            'VAT Included in MRP : ' || r.name,
            'The VAT of ' || r.word || ' is inside the price : the customer pays the price, the VAT is taken out of it. For bills dated on or after Effective From.',
            'The VAT of ' || r.word || ' is added on top of the price : 100 at 10% is 110 from the customer. For bills dated on or after Effective From.',
            inside, s."Value",
            s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
            inside, s."Value", s."ParentConfigurationCode",
            s."IsCritical", s."IsSystemDefined", s."DisplayOrder" + r.step,
            'Works only while Sales VAT Applicable of the type is ON and Sales VAT holds its rate. Service Invoice and Service Estimate; posted bills keep their figures.',
            false, 1, now()
        FROM "SystemConfigurations" s
        WHERE s."ConfigurationCode" = r.source
        AND   NOT s."IsDeleted";

        RAISE NOTICE 'Switch % VAT Included in MRP : % added (%).', r.code, r.name, CASE WHEN inside THEN 'ON, VAT inside' ELSE 'OFF, VAT on top' END;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check (run on its own)
-- ------------------------------------------------------------

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "Value"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-013-0008', 'CFG-MOD-013-0010', 'CFG-MOD-013-0011', 'CFG-MOD-013-0012')
ORDER  BY 1;
