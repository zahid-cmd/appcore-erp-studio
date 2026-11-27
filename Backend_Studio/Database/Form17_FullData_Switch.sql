ROLLBACK;

-- ============================================================
-- Registration Management : switch "Form-17 : Full Data for
-- Customer Registration" (2026-11-24)
--
-- Shown on Registration Configuration > System Configuration
-- (module Registration Management, page Documents Portal).
-- Critical, default OFF.
--   ON  : a bike the customer registers himself gets the same
--         full BRTA Form-17 and Owner's Particulars sheet as a
--         Registration File (owner, bike, model specification).
--   OFF : such a bike's Form-17 / owner sheet fill only the
--         chassis and engine / motor numbers; the rest is blank.
-- A Registration File (the dealer registers) is always full.
--
-- The code is the next free CFG-MOD-011-xxxx (found by name
-- when it already exists).
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_name        constant text := 'Form-17 : Full Data for Customer Registration';
    v_module_id   bigint;
    v_module_code text;
    v_page_code   text;
    v_menu_code   text;
    v_code        text;
    v_next        int;
BEGIN
    SELECT m."Id", m."Code" INTO v_module_id, v_module_code
    FROM   "NavigationModules" m
    WHERE  lower(trim(m."Name")) = 'registration management' AND NOT m."IsDeleted"
    LIMIT  1;

    IF v_module_id IS NULL OR upper(trim(v_module_code)) <> 'MOD-011' THEN
        RAISE EXCEPTION 'Registration Management module (MOD-011) not found - nothing changed.';
    END IF;

    SELECT "ConfigurationCode" INTO v_code
    FROM   "SystemConfigurations"
    WHERE  "ConfigurationName" = v_name AND NOT "IsDeleted"
    LIMIT  1;

    IF v_code IS NOT NULL THEN
        RAISE NOTICE 'Switch % % exists, left as it is.', v_code, v_name;
        RETURN;
    END IF;

    SELECT s."Code", mn."Code" INTO v_page_code, v_menu_code
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
    WHERE  s."Route" ILIKE '/registration-management/%/documents-portal'
    AND    NOT s."IsDeleted"
    LIMIT  1;

    IF v_page_code IS NULL THEN
        RAISE EXCEPTION 'Documents Portal page not found by route (/registration-management/.../documents-portal) - nothing changed.';
    END IF;

    SELECT COALESCE(MAX(substring("ConfigurationCode" FROM 'CFG-MOD-011-([0-9]{4})$')::int), 100) + 1
    INTO   v_next
    FROM   "SystemConfigurations"
    WHERE  "ConfigurationCode" ~ '^CFG-MOD-011-[0-9]{4}$';

    v_code := 'CFG-MOD-011-' || lpad(v_next::text, 4, '0');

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
        v_code, v_name,
        'A bike the customer registers himself gets the full BRTA Form-17 and Owner''s Particulars sheet, filled like a Registration File (owner, bike, model specification).',
        'A bike the customer registers himself gets a Form-17 and Owner''s sheet with only the chassis and engine / motor numbers filled; everything else is left blank.',
        false, '',
        'None', '', NULL, NULL, '',
        false, '', NULL,
        true, true, 10, 'Critical. A Registration File (the dealer registers) is always filled in full.',
        false, 1, now()
    );

    RAISE NOTICE 'Switch % % added (OFF).', v_code, v_name;
END $$;

COMMIT;

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "IsCritical", "NavigationSubmenuCode"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" LIKE 'CFG-MOD-011-%'
ORDER  BY "ConfigurationCode";
