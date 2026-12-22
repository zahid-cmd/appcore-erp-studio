ROLLBACK;

/*===============================================================
  InventoryStatus_EditBikeNumbers_Rename.sql   (2026-12-16)

  Owner 2026-12-16 : the two switches of Motor Bike Stock >
  Technical Records get clearer names. Only the names (and the
  remark that mentions the name) change : the codes, ON / OFF
  and everything else stay.

    CFG-MOD-012-0090  Edit Bike Numbers
                   -> Edit Bike Technical Info Before Sale
    CFG-MOD-012-0091  Edit Bike Numbers After Sale
                   -> Edit Bike Technical Info After Sale

  Needed on every database that already has the two switches
  (the client databases too). Safe to run again. Run the whole
  script (F5). ASCII only. No API restart is needed for the
  names (the code finds the switches by code).
===============================================================*/

BEGIN;

DO $$
DECLARE
    p       record;
    v_name  text;
BEGIN
    FOR p IN
        SELECT * FROM (VALUES
            ('CFG-MOD-012-0090', 'Edit Bike Numbers',            'Edit Bike Technical Info Before Sale'),
            ('CFG-MOD-012-0091', 'Edit Bike Numbers After Sale', 'Edit Bike Technical Info After Sale')
        ) AS x (code, old_name, new_name)
    LOOP
        v_name := NULL;

        SELECT "ConfigurationName" INTO v_name
        FROM   "SystemConfigurations"
        WHERE  "ConfigurationCode" = p.code;

        IF v_name IS NULL THEN
            RAISE NOTICE 'Switch % not found (run InventoryStatus_EditBikeNumbers_Switches.sql).', p.code;
        ELSIF v_name = p.new_name THEN
            RAISE NOTICE 'Switch % already named "%".', p.code, p.new_name;
        ELSIF v_name <> p.old_name THEN
            RAISE EXCEPTION '% is used by "%" - nothing changed. Tell Claude.', p.code, v_name;
        ELSE
            UPDATE "SystemConfigurations"
            SET    "ConfigurationName" = p.new_name,
                   "Remarks" = replace("Remarks", 'Needs Edit Bike Numbers ON.', 'Needs Edit Bike Technical Info Before Sale ON.')
            WHERE  "ConfigurationCode" = p.code;

            RAISE NOTICE 'Switch % renamed to "%".', p.code, p.new_name;
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "IsCritical", "Remarks"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-012-0090', 'CFG-MOD-012-0091')
ORDER  BY "ConfigurationCode";
