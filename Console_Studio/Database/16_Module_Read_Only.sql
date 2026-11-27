ROLLBACK;

-- =====================================================================
-- 16_Module_Read_Only.sql   (AppCore_Control, 2026-11-27)
-- ---------------------------------------------------------------------
-- Owner 2026-11-27 : a module of a client is On, Read-only or Off.
--   Off        never bought : hidden (Tenants.DisabledModules, as now)
--   Read-only  a module that was used and is given up : everything
--              can be seen and printed, nothing new can be saved
--              (Tenants.ReadOnlyModules, NEW)
-- Before a used module goes Read-only or Off, the Console reads the
-- client database's open items (view vw_ModuleOpenItems, ERP script
-- ModuleOpenItems_Engine.sql) and keeps the switch locked until they
-- are settled, or a reason is written (kept in the Audit Log).
--
-- Tenants.ReadOnlyModules : the module route keys that are READ-ONLY,
-- comma separated, written by the Console. A module is never in both
-- lists. The ERP reads it with to_jsonb (no new grant needed).
--
-- Run on AppCore_Control (Query Tool, whole file), then COMMIT;
-- Safe to run again. ASCII only.
-- =====================================================================

BEGIN;

ALTER TABLE public."Tenants" ADD COLUMN IF NOT EXISTS "ReadOnlyModules" varchar(2000) NOT NULL DEFAULT '';

SELECT "TenantCode", "PackageCode", "DisabledModules", "ReadOnlyModules"
FROM   public."Tenants"
ORDER  BY "TenantCode";

-- Run one of these by hand :
-- COMMIT;
-- ROLLBACK;
