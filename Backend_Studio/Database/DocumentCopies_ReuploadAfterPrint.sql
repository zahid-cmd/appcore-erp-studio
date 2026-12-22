ROLLBACK;

/*===============================================================
  DocumentCopies_ReuploadAfterPrint.sql   (2026-12-16)

  Owner 2026-12-16 : one supplier Mushak 6.3 copy and one VAT
  challan copy serve several chassis. Once a document set that
  holds the copy is printed (Document Printing) for any of those
  chassis, the copy can no longer be replaced (the challan copy
  also not removed). An admin opens it with a critical switch.

  This script adds two switches, both under Registration
  Management > Documents Portal (owner 2026-12-16 : beside the
  Form-17 switch; the page is found by the end of its route) :

    CFG-MOD-007-0098  Allow Mushak 6.3 Re-upload After Print
    CFG-MOD-013-0006  Allow VAT Challan Re-upload After Print
      (default OFF, Critical)

  Run before, when the switches sat under Purchases - Motor
  Bikes / VAT Payment ? Run it again : it moves them, and keeps
  their ON / OFF state.

  OFF : a copy that was printed in a document set is locked.
        A copy never printed is uploaded / replaced freely.
  ON  : the printed copy can be replaced again. Turn it OFF when
        the correction is done, then Print again on each chassis
        that was printed with the wrong copy.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Build & Restart API first (the code reads the new switches).
  Moving them needs no restart (the code finds them by code).
  Until this script is run the code takes both switches as OFF.
===============================================================*/

BEGIN;

DO $$
DECLARE
    p           record;
    v_page      record;
    v_name      text;
BEGIN
    FOR p IN
        SELECT * FROM (VALUES
            ('documents-portal', 'CFG-MOD-007-0098', 'Allow Mushak 6.3 Re-upload After Print',
             'The supplier Mushak 6.3 copy of a purchase can be replaced even after a document set with it was printed.',
             'Once a document set with it is printed, the supplier Mushak 6.3 copy of the purchase cannot be replaced.',
             'Turn ON only to correct a wrong copy, then OFF again. Print again on each chassis printed with the wrong copy.'),
            ('documents-portal', 'CFG-MOD-013-0006', 'Allow VAT Challan Re-upload After Print',
             'The challan copy of a VAT payment can be replaced or removed even after a document set with it was printed.',
             'Once a document set with it is printed, the challan copy of the VAT payment cannot be replaced or removed.',
             'Turn ON only to correct a wrong copy, then OFF again. Print again on each chassis printed with the wrong copy.')
        ) AS x (page, code, name, on_text, off_text, remarks)
    LOOP
        SELECT s."Code" AS page_code, mn."Code" AS menu_code, mn."NavigationModuleId" AS module_id
        INTO   v_page
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId" AND NOT mn."IsDeleted"
        WHERE  lower(s."Route") LIKE '%/' || p.page
        AND    NOT s."IsDeleted"
        ORDER  BY s."Id"
        LIMIT  1;

        IF v_page.page_code IS NULL THEN
            RAISE NOTICE 'Page % not found (skipped).', p.page;
            CONTINUE;
        END IF;

        v_name := NULL;

        SELECT "ConfigurationName" INTO v_name
        FROM   "SystemConfigurations"
        WHERE  "ConfigurationCode" = p.code;

        IF v_name IS NOT NULL AND v_name <> p.name THEN
            RAISE EXCEPTION '% is already used by "%" - nothing changed. Tell Claude.', p.code, v_name;
        END IF;

        IF v_name IS NOT NULL THEN
            UPDATE "SystemConfigurations"
            SET    "NavigationModuleId"    = v_page.module_id,
                   "ScopeType"             = 'Submenu',
                   "NavigationMenuCode"    = v_page.menu_code,
                   "NavigationSubmenuCode" = v_page.page_code
            WHERE  "ConfigurationCode" = p.code
            AND    ("NavigationSubmenuCode" IS DISTINCT FROM v_page.page_code
                    OR "NavigationModuleId" IS DISTINCT FROM v_page.module_id);

            IF FOUND THEN
                RAISE NOTICE 'Switch % moved under Documents Portal (ON / OFF kept).', p.code;
            ELSE
                RAISE NOTICE 'Switch % exists, left as it is.', p.code;
            END IF;
        ELSE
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
                v_page.module_id, 'Submenu', v_page.menu_code, v_page.page_code,
                p.code, p.name,
                p.on_text,
                p.off_text,
                false, '',
                'None', '', NULL, NULL, '',
                false, '', NULL,
                true, true, 90, p.remarks,
                false, 1, now()
            );

            RAISE NOTICE 'Switch % % added (OFF).', p.code, p.name;
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled", c."IsCritical",
       s."Name" AS "Page"
FROM   "SystemConfigurations" c
LEFT   JOIN "NavigationSubmenus" s ON s."Code" = c."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  c."ConfigurationCode" IN ('CFG-MOD-007-0098', 'CFG-MOD-013-0006')
ORDER  BY c."ConfigurationCode";
