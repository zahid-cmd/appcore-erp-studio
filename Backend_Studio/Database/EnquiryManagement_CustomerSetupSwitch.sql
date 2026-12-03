ROLLBACK;

/*===============================================================
  EnquiryManagement_CustomerSetupSwitch.sql   (2026-12-03)

  Owner 2026-12-03 : Enquiry Management is independent. One switch
  joins it to the sale :

    CFG-MOD-010-0042  Enquiry Driven Customer Setup   OFF

  OFF (default) : the sales invoice knows nothing of enquiries.
  ON            : a Sales Invoice - MB starts from a Sales Enquiry
                  (required). The enquirer becomes the customer if
                  he is not one yet; posting the invoice matures
                  the enquiry; cancel / return opens it again.

  It works only when the company has Enquiry Management.
  A module switch of Enquiry Management (MOD-010), not critical :
  Enquiry Setup > Enquiry Configuration.

  A switch that already exists is left as it is.
  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  No API restart is needed for the switch itself.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_module_id   bigint;
    v_module_code text;
    n             integer;
BEGIN
    SELECT m."Id", m."Code"
    INTO   v_module_id, v_module_code
    FROM   "NavigationModules" m
    WHERE  lower(trim(m."RouteKey")) = 'enquiry-management'
    AND    NOT m."IsDeleted"
    LIMIT  1;

    IF v_module_id IS NULL THEN
        RAISE NOTICE 'Enquiry Management module is not in this database : nothing added.';
        RETURN;
    END IF;

    IF upper(trim(v_module_code)) <> 'MOD-010' THEN
        RAISE EXCEPTION 'Enquiry Management module code is % (expected MOD-010) - nothing changed. Tell Claude the code.', v_module_code;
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
        v_module_id, 'Module', NULL, NULL,
        'CFG-MOD-010-0042', 'Enquiry Driven Customer Setup',
        'A Sales Invoice - MB starts from a Sales Enquiry (required). The enquirer becomes the customer if he is not one yet (the buyer may be someone else); posting the invoice matures the enquiry, cancel or return opens it again.',
        'Sales invoices do not ask for an enquiry. Enquiry Management works on its own.',
        false, '',
        'None', '', NULL, NULL, '',
        false, '', NULL,
        false, true, 2, 'Sales Invoices - MB. Works only with Enquiry Management.',
        false, 1, now()
    WHERE NOT EXISTS
          (
              SELECT 1 FROM "SystemConfigurations" c WHERE c."ConfigurationCode" = 'CFG-MOD-010-0042'
          );

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Enquiry Driven Customer Setup : % switch added (0 = it was there already).', n;
END $$;

COMMIT;

SELECT "ConfigurationCode", "ConfigurationName", "ScopeType", "IsEnabled", "DefaultEnabled", "IsCritical"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" = 'CFG-MOD-010-0042';
