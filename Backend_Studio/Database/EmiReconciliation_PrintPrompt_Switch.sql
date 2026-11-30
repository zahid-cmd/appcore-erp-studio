ROLLBACK;

-- =====================================================================
-- EmiReconciliation_PrintPrompt_Switch.sql   (2026-11-29)
-- ---------------------------------------------------------------------
-- EMI Reconciliation : the question "Print the voucher?" after a
-- settlement or a reject (owner 2026-11-29).
--
-- The page reads the switch CFG-EMI-PRINT-PROMPT by its code, but the
-- switch was never created : the page took it as ON, and it could not
-- be turned off. This script adds it to System Configurations, under
-- the EMI Reconciliations page :
--
--   CFG-EMI-PRINT-PROMPT  Ask to Print after Settlement      ON
--     ON  : after Settle / Reject the page asks to print the voucher
--     OFF : it saves and goes back to the list; print from the list
--
-- A switch that already exists is left as it is : safe to run more
-- than once. No program change, no API restart; log in again (or
-- Ctrl+F5) so the page reads the switch.
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module_id bigint;
    v_menu_code text;
    v_page_code text;
    n           int;
BEGIN
    SELECT s."Code", mn."Code", mn."NavigationModuleId"
    INTO   v_page_code, v_menu_code, v_module_id
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
    WHERE  lower(s."Route") LIKE '%/emi-reconciliations'
    AND    NOT s."IsDeleted"
    ORDER  BY s."Id"
    LIMIT  1;

    IF v_page_code IS NULL THEN
        RAISE EXCEPTION 'Page EMI Reconciliations not found by its route (.../emi-reconciliations) - nothing changed.';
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
    SELECT
        v_module_id, 'Submenu', v_menu_code, v_page_code,
        'CFG-EMI-PRINT-PROMPT', 'Ask to Print after Settlement',
        'After an EMI transaction is settled or rejected, the page asks to print the voucher.',
        'After an EMI transaction is settled or rejected, the page goes back to the list without asking. The voucher can be printed from the list.',
        true, '',
        'None', '', NULL, NULL, '',
        true, '', NULL,
        false, true, 56, 'Owner 2026-11-29 : EMI Reconciliation, print question after Save.',
        false, 1, now()
    WHERE  NOT EXISTS
           (
               SELECT 1 FROM "SystemConfigurations" c WHERE c."ConfigurationCode" = 'CFG-EMI-PRINT-PROMPT'
           );

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Switch CFG-EMI-PRINT-PROMPT : % added (0 = it exists, left as it is).', n;
END
$$;

COMMIT;

-- What is there now
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled",
       c."NavigationMenuCode", c."NavigationSubmenuCode"
FROM   "SystemConfigurations" c
WHERE  c."ConfigurationCode" = 'CFG-EMI-PRINT-PROMPT';
