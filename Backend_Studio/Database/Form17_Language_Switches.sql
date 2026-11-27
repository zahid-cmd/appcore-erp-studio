ROLLBACK;

-- ============================================================
-- Registration Management : Form-17 language switches
-- (2026-11-24)
--
-- Shown on Registration Configuration > System Configuration
-- (module Registration Management, page Documents Portal).
-- Both default ON.
--   "Form-17 : English Version"  "Form-17 : Bangla Version"
--   both ON   : the official bilingual form (English line with
--               the Bangla line under it)
--   only one  : the BRTA Form-17 and the Owner's Particulars
--               sheet are printed in that language only
--   both OFF  : treated as both (the bilingual form)
-- Applies to the Documents Portal (BRTA Form-17 tab) and to
-- Document Printing.
--
-- Codes are the next free CFG-MOD-011-xxxx (a switch that
-- already exists is found by name and left as it is).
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
    v_code        text;
    v_next        int;
    v_i           int;
    v_names       text[] := ARRAY['Form-17 : English Version', 'Form-17 : Bangla Version'];
    v_on          text[] := ARRAY[
        'The BRTA Form-17 and the Owner''s Particulars sheet show the English text. With Bangla Version ON as well, the official bilingual form is printed.',
        'The BRTA Form-17 and the Owner''s Particulars sheet show the Bangla text. With English Version ON as well, the official bilingual form is printed.'];
    v_off         text[] := ARRAY[
        'No English text : the form is printed in Bangla only (when Bangla Version is ON). Both OFF = the bilingual form.',
        'No Bangla text : the form is printed in English only (when English Version is ON). Both OFF = the bilingual form.'];
BEGIN
    SELECT m."Id", m."Code" INTO v_module_id, v_module_code
    FROM   "NavigationModules" m
    WHERE  lower(trim(m."Name")) = 'registration management' AND NOT m."IsDeleted"
    LIMIT  1;

    IF v_module_id IS NULL OR upper(trim(v_module_code)) <> 'MOD-011' THEN
        RAISE EXCEPTION 'Registration Management module (MOD-011) not found - nothing changed.';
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

    FOR v_i IN 1 .. 2 LOOP
        v_code := NULL;

        SELECT "ConfigurationCode" INTO v_code
        FROM   "SystemConfigurations"
        WHERE  "ConfigurationName" = v_names[v_i] AND NOT "IsDeleted"
        LIMIT  1;

        IF v_code IS NOT NULL THEN
            RAISE NOTICE 'Switch % % exists, left as it is.', v_code, v_names[v_i];
            CONTINUE;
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
            v_code, v_names[v_i], v_on[v_i], v_off[v_i],
            true, '',
            'None', '', NULL, NULL, '',
            true, '', NULL,
            false, true, 10 + v_i, 'Form-17 language : English + Bangla ON = the official bilingual form.',
            false, 1, now()
        );

        RAISE NOTICE 'Switch % % added (ON).', v_code, v_names[v_i];
    END LOOP;
END $$;

COMMIT;

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "IsCritical", "NavigationSubmenuCode"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" LIKE 'CFG-MOD-011-%'
ORDER  BY "ConfigurationCode";
