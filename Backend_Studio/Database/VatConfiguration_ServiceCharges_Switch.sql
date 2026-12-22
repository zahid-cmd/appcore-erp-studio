ROLLBACK;

-- ------------------------------------------------------------
-- VAT Configuration : Sales VAT Applicable : Service Charges
-- (owner 2026-12-09)
--
-- One more switch beside the four of Spare Parts & Lubricants /
-- Accessories : CFG-MOD-013-0005. It is made as a copy of
-- CFG-MOD-013-0002 (same module, scope, value type), so it sits
-- on the same page. It starts ON with no date : service charges
-- carry VAT as before, until the switch is turned OFF.
--
-- Re-runnable : the switch is added only when it is missing.
-- ------------------------------------------------------------

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS
       (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = 'CFG-MOD-013-0002' AND NOT "IsDeleted")
    THEN
        RAISE EXCEPTION 'Switch CFG-MOD-013-0002 was not found : nothing to copy from.';
    END IF;

    IF EXISTS
       (SELECT 1 FROM "SystemConfigurations" WHERE "ConfigurationCode" = 'CFG-MOD-013-0005')
    THEN
        RAISE NOTICE 'Switch CFG-MOD-013-0005 is already there : nothing added.';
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
            'CFG-MOD-013-0005',
            'Sales VAT Applicable : Service Charges',
            'Service charges of the workshop carry VAT : the Service Charges rate of Sales VAT, on service estimates and service invoices dated on or after Effective From.',
            'Service charges of the workshop are billed without VAT, on service estimates and service invoices dated on or after Effective From.',
            true, '',
            s."ValueType", s."ValueUnit", s."ValueMin", s."ValueMax", s."ValueEmptyText",
            true, '', s."ParentConfigurationCode",
            s."IsCritical", s."IsSystemDefined", s."DisplayOrder" + 3,
            'A document follows the state in force on its own date. Posted invoices keep their figures.',
            false, 1, now()
        FROM "SystemConfigurations" s
        WHERE s."ConfigurationCode" = 'CFG-MOD-013-0002'
        AND   NOT s."IsDeleted";

        RAISE NOTICE 'Switch CFG-MOD-013-0005 Sales VAT Applicable : Service Charges added (ON).';
    END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check : the five switches of VAT Configuration
-- ------------------------------------------------------------

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "Value", "ValueType", "DisplayOrder"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" LIKE 'CFG-MOD-013-%'
AND    NOT "IsDeleted"
ORDER  BY "ConfigurationCode";
