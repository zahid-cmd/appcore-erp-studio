ROLLBACK;

-- ===============================================================
-- Check Reconciliation : the global switch 0050 "Dishonour
-- Recovery" is removed (owner 2026-12-02). The Dishonour tab of
-- the Check Clearing Center has its own tick "Recover Charges From
-- Customer" (ON each time the tab opens).
--
-- Re-runnable : a second run removes nothing.
-- ===============================================================

BEGIN;

DELETE FROM "SystemConfigurations"
WHERE  "ConfigurationCode" = 'CFG-MOD-004-0050'
AND    "ConfigurationName" ILIKE '%Dishonour%';

COMMIT;

-- Check : no row should come back
SELECT "ConfigurationCode", "ConfigurationName"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" = 'CFG-MOD-004-0050';
