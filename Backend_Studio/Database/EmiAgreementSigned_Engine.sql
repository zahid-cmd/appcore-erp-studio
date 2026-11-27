ROLLBACK;

-- =====================================================================
-- EMI Agreement Paper : "Signed and Received" before the invoice
-- (In-House EMI, owner 2026-11-26)
--
-- An In-House EMI Sales Invoice gets its agreement as a DRAFT when it
-- is saved. The invoice is approved / posted only after the agreement
-- paper is marked "Signed and Received".
--
--   1. EmiAgreementPapers : IsSigned, SignedBy, SignedDate
--   2. Four switches of EMI Configuration :
--        CFG-EMI-0021  Signed paper before approval          ON
--        CFG-EMI-0022  Paper printed before it is signed     ON
--        CFG-EMI-0023  At least one check before it is signed ON
--        CFG-EMI-0024  Guarantor before it is signed         OFF
--
-- Run after EmiConfiguration_Setup.sql and EmiAgreementPapers_Engine.sql.
-- Safe to run again : what exists is left as it is.
-- Restart the API after it.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. The columns
-- ---------------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'EmiAgreementPapers') THEN
        RAISE EXCEPTION 'EmiAgreementPapers does not exist yet : run EmiAgreementPapers_Engine.sql first - nothing changed.';
    END IF;
END
$$;

ALTER TABLE public."EmiAgreementPapers"
    ADD COLUMN IF NOT EXISTS "IsSigned"   boolean     NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "SignedBy"   bigint      NULL,
    ADD COLUMN IF NOT EXISTS "SignedDate" timestamptz NULL;

-- ---------------------------------------------------------------------
-- 2. The switches (of the page EMI Agreements)
-- ---------------------------------------------------------------------

DO $$
DECLARE
    v_module_id bigint;
    v_page_code text;
    v_menu_code text;
    n           int;
BEGIN
    SELECT "Id" INTO v_module_id
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'emi-management' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module_id IS NULL THEN
        RAISE EXCEPTION 'Module with route key emi-management not found - nothing changed.';
    END IF;

    SELECT s."Code", mn."Code"
    INTO   v_page_code, v_menu_code
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
    WHERE  lower(s."Route") LIKE '/emi-management/%/emi-agreements'
    AND    NOT s."IsDeleted"
    ORDER  BY s."Id"
    LIMIT  1;

    IF v_page_code IS NULL THEN
        RAISE EXCEPTION 'Page EMI Agreements not found by its route : run EmiAgreements_Engine.sql first - nothing changed.';
    END IF;

    CREATE TEMP TABLE tmp_emi_sign_switches
    (
        code     text,
        name     text,
        on_text  text,
        off_text text,
        def_on   boolean,
        ord      int
    ) ON COMMIT DROP;

    INSERT INTO tmp_emi_sign_switches
    VALUES
    ('CFG-EMI-0021', 'Agreement Paper : Signed Before Invoice Approval',
     'An In-House EMI sales invoice is approved or posted only after its agreement paper is marked Signed and Received.',
     'An In-House EMI sales invoice is approved or posted without the signed agreement paper.',
     true, 21),
    ('CFG-EMI-0022', 'Agreement Paper : Printed Before Signed',
     'The agreement paper is marked Signed and Received only after it was printed.',
     'The agreement paper may be marked Signed and Received without a print.',
     true, 22),
    ('CFG-EMI-0023', 'Agreement Paper : Check Before Signed',
     'The agreement paper is marked Signed and Received only when at least one check is entered.',
     'The agreement paper may be marked Signed and Received without a check.',
     true, 23),
    ('CFG-EMI-0024', 'Agreement Paper : Guarantor Before Signed',
     'The agreement paper is marked Signed and Received only when the guarantor is entered.',
     'The agreement paper may be marked Signed and Received without a guarantor.',
     false, 24);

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
        t.code, t.name, t.on_text, t.off_text,
        t.def_on, '',
        'None', '', NULL, NULL, '',
        t.def_on, '', NULL,
        false, true, t.ord, 'In-House EMI : agreement paper before the invoice.',
        false, 1, now()
    FROM   tmp_emi_sign_switches t
    WHERE  NOT EXISTS
           (
               SELECT 1 FROM "SystemConfigurations" c WHERE c."ConfigurationCode" = t.code
           )
    ORDER  BY t.ord;

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Switches : % added (4 in all; the ones that exist are left as they are).', n;
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check
-- ---------------------------------------------------------------------

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-EMI-0021', 'CFG-EMI-0022', 'CFG-EMI-0023', 'CFG-EMI-0024')
ORDER  BY "ConfigurationCode";
