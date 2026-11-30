ROLLBACK;

-- =====================================================================
-- SalesInvoices_SpecialDiscount_Limit.sql   (2026-11-29)
-- ---------------------------------------------------------------------
-- Owner 2026-11-29 : the Value of the Special Discount switch
--
--   Special Discount - MB  CFG-MOD-008-0005 : a TAKA limit. The whole
--       special discount of one invoice can be at most the Value
--       (however it is typed : per line or on the invoice, % or Tk).
--   Special Discount - SP  CFG-MOD-008-0025 : a % limit (as before).
--   Special Discount - AC  CFG-MOD-008-0045 : a % limit (as before).
--
-- This script only sets the unit, the range and the wording of the
-- three switches, so the form shows Tk or % beside the Value.
--   * MB : the Value typed is kept as it is (900 = Tk 900).
--   * SP / AC : a Value above 100 is set to 100.
-- ON / OFF is not touched. Empty Value = no limit.
--
-- One transaction. Safe to run again. Run the whole script (F5).
-- ASCII only.
-- =====================================================================

BEGIN;

-- MB : Taka limit
UPDATE "SystemConfigurations"
SET    "OnDescription"  = 'A special discount can be given : per line or on the whole invoice (% or Tk), with the "Give Special Discount" activity. Value = at most Tk on one invoice. Not together with a price raise or a fractional discount.',
       "OffDescription" = 'No special discount on the invoice.',
       "ValueType"      = 'Number',
       "ValueUnit"      = 'Tk',
       "ValueMin"       = 0,
       "ValueMax"       = 10000000,
       "ValueEmptyText" = 'No limit'
WHERE  "ConfigurationCode" = 'CFG-MOD-008-0005';

-- SP / AC : % limit
UPDATE "SystemConfigurations"
SET    "OnDescription"  = 'A special discount can be given : per line or on the whole invoice (% or Tk), with the "Give Special Discount" activity. Value = at most % of the price. Not together with a price raise or a fractional discount.',
       "OffDescription" = 'No special discount on the invoice.',
       "ValueType"      = 'Number',
       "ValueUnit"      = '%',
       "ValueMin"       = 0,
       "ValueMax"       = 100,
       "ValueEmptyText" = 'No limit',
       "Value"          = CASE
                              WHEN btrim(coalesce("Value", '')) ~ '^[0-9]+(\.[0-9]+)?$'
                                   AND btrim("Value")::numeric > 100 THEN '100'
                              ELSE "Value"
                          END
WHERE  "ConfigurationCode" IN ('CFG-MOD-008-0025', 'CFG-MOD-008-0045');

COMMIT;

SELECT "ConfigurationCode", "ConfigurationName", "IsEnabled", "Value", "ValueUnit", "ValueMin", "ValueMax"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" IN ('CFG-MOD-008-0005', 'CFG-MOD-008-0025', 'CFG-MOD-008-0045')
ORDER  BY "ConfigurationCode";
