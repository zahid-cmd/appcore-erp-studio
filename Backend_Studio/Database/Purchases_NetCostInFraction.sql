ROLLBACK;

-- =====================================================================
-- Purchases_NetCostInFraction.sql                  (owner 2026-12-24)
--
-- Two switches of Procurement, both start OFF (nothing changes) :
--
--   CFG-MOD-007-0099  Net Cost In Fraction : Spare Parts & Lubricants
--   CFG-MOD-007-0100  Net Cost In Fraction : Accessories
--
-- OFF : the Net Cost per piece of a purchase order / purchase and of
--       the new stock batch is whole taka (owner 2026-12-07).
-- ON  : it keeps paisa (2 decimals).
--
-- Each is copied from the "whole taka lines" switch of its own type
-- (CFG-MOD-007-0032 / 0033), so it shows on the same pages.
--
-- Run the whole script (F5). Safe to run again. ASCII only.
-- AFTER : Build & Restart the API.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    r record;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('CFG-MOD-007-0099', 'CFG-MOD-007-0032', 'Net Cost In Fraction : Spare Parts & Lubricants', 'spare parts and lubricants'),
            ('CFG-MOD-007-0100', 'CFG-MOD-007-0033', 'Net Cost In Fraction : Accessories', 'accessories')
        ) AS v(code, source, name, word)
    LOOP
        IF EXISTS (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = r.code) THEN
            RAISE NOTICE 'Switch % is already there : nothing added.', r.code;
        ELSIF NOT EXISTS (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = r.source AND NOT "IsDeleted") THEN
            RAISE NOTICE 'Switch % NOT added : its source % was not found.', r.code, r.source;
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
                r.code,
                r.name,
                'The Net Cost per piece of ' || r.word || ' keeps paisa (2 decimals) on the purchase order, the purchase and the new stock batch.',
                'The Net Cost per piece of ' || r.word || ' is whole taka; the stock batch keeps the exact value of the line.',
                false, '',
                s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
                false, '', s."ParentConfigurationCode",
                s."IsCritical", s."IsSystemDefined", s."DisplayOrder" + 1,
                'For documents saved after the change. Posted purchases and their stock batches keep their cost.',
                false, 1, now()
            FROM "SystemConfigurations" s
            WHERE s."ConfigurationCode" = r.source
            AND   NOT s."IsDeleted";

            RAISE NOTICE 'Switch % % added (OFF : whole taka).', r.code, r.name;
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check (run on its own)
-- ------------------------------------------------------------

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-007-0099', 'CFG-MOD-007-0100');
