ROLLBACK;

-- ============================================================
-- Sales Invoices - MB : switch "Print Invoice only after PDI"
-- (2026-11-22)
--
-- CFG-MOD-008-0106, on the Sales Invoices - MB page, default OFF.
--   ON  : the Sales Invoice (A4 customer / office copy and the
--         thermal receipt) does not print while a bike of the
--         invoice waits for its delivery - the PDI sheet is
--         filled on Bike Deliveries. The Money Receipt prints.
--   OFF : the invoice prints as before.
-- Nothing is held while "Delivery without PDI" (0081) is ON.
--
-- Run after RegistrationOnSale_Engine.sql.
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_module_id   bigint;
    v_module_code text;
    v_page_code   text;
    v_menu_code   text;
    v_name        text;
BEGIN
    SELECT m."Id", m."Code" INTO v_module_id, v_module_code
    FROM   "NavigationModules" m
    WHERE  lower(trim(m."RouteKey")) = 'sales-operations' AND NOT m."IsDeleted"
    LIMIT  1;

    IF v_module_id IS NULL OR upper(trim(v_module_code)) <> 'MOD-008' THEN
        RAISE EXCEPTION 'Sales Operations module (MOD-008) not found - nothing changed.';
    END IF;

    SELECT "ConfigurationName" INTO v_name
    FROM   "SystemConfigurations"
    WHERE  "ConfigurationCode" = 'CFG-MOD-008-0106';

    IF v_name IS NOT NULL AND v_name <> 'Print Invoice only after PDI' THEN
        RAISE EXCEPTION 'CFG-MOD-008-0106 is already used by "%" - nothing changed. Tell Claude.', v_name;
    END IF;

    IF v_name IS NULL THEN
        SELECT s."Code", mn."Code" INTO v_page_code, v_menu_code
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
        WHERE  s."Route" ILIKE '/sales-operations/%/sales-invoices-mb'
        AND    NOT s."IsDeleted"
        LIMIT  1;

        IF v_page_code IS NULL THEN
            RAISE EXCEPTION 'Sales Invoices - MB page not found by route - nothing changed.';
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
        VALUES
        (
            v_module_id, 'Submenu', v_menu_code, v_page_code,
            'CFG-MOD-008-0106', 'Print Invoice only after PDI',
            'The Sales Invoice (A4 and thermal) prints only after every bike of the invoice is delivered with its PDI sheet (Bike Deliveries). The Money Receipt prints at once.',
            'The Sales Invoice prints as soon as it is approved / posted, before the PDI.',
            false, '',
            'None', '', NULL, NULL, '',
            false, '', NULL,
            true, true, 20, 'Critical. Not applied while "Delivery without PDI" is ON.',
            false, 1, now()
        );

        RAISE NOTICE 'Switch CFG-MOD-008-0106 Print Invoice only after PDI added (OFF).';
    ELSE
        RAISE NOTICE 'Switch CFG-MOD-008-0106 exists, left as it is.';
    END IF;
END $$;

COMMIT;

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-008-0106', 'CFG-MOD-008-0081', 'CFG-MOD-008-0011')
ORDER  BY "ConfigurationCode";
