/*===============================================================
  AppCore Console : the Resale & Exchange Shop module
  (2026-11-27, owner : "a Resale & Exchange Shop module ... so
  that we can deploy this module independently to the client").

  Run in pgAdmin on "AppCore_Control" (Query Tool on that
  database), the whole file (F5). Safe to run again.
  No Console update is needed : the Console lists the modules of
  this table.

  1. ProductModules : resale-exchange-shop (ModuleCode = the ERP
     module's route key), not core, product TWO-WHEELER.
  2. It is part of the PROFESSIONAL package.
  3. Tenants are NOT changed : the module is ON for a tenant until
     it is switched off on the Console (Tenants > Modules). While
     it is off, the ERP shows the taken-back bikes as a view-only
     list under Inventory Management > Inventory Status.
  ASCII only.
===============================================================*/

DO $$
BEGIN
    IF current_database() <> 'AppCore_Control' THEN
        RAISE EXCEPTION 'Run this on AppCore_Control, not on %.', current_database();
    END IF;
END $$;

BEGIN;

-- 1. the module ------------------------------------------------------------
INSERT INTO public."ProductModules" ("ProductId", "ModuleCode", "ModuleName", "IsCore", "DisplayOrder")
SELECT p."ProductId", 'resale-exchange-shop', 'Resale & Exchange Shop', false, 18
FROM   public."Products" p
WHERE  p."ProductCode" = 'TWO-WHEELER'
ON CONFLICT ("ProductId", "ModuleCode") DO UPDATE
SET    "ModuleName" = EXCLUDED."ModuleName";

-- 2. in the PROFESSIONAL package --------------------------------------------
INSERT INTO public."ProductPackageModules" ("ProductPackageId", "ProductModuleId")
SELECT pk."ProductPackageId", pm."ProductModuleId"
FROM   public."Products" p
JOIN   public."ProductPackages" pk ON pk."ProductId" = p."ProductId" AND pk."PackageCode" = 'PROFESSIONAL'
JOIN   public."ProductModules" pm ON pm."ProductId" = p."ProductId" AND pm."ModuleCode" = 'resale-exchange-shop'
WHERE  p."ProductCode" = 'TWO-WHEELER'
ON CONFLICT DO NOTHING;

COMMIT;

-- Check ---------------------------------------------------------------------
SELECT m."ModuleCode", m."ModuleName", m."IsCore", m."DisplayOrder"
FROM   public."ProductModules" m
JOIN   public."Products" p ON p."ProductId" = m."ProductId"
WHERE  p."ProductCode" = 'TWO-WHEELER'
ORDER  BY m."DisplayOrder";

SELECT "TenantCode", "DisabledModules" FROM public."Tenants" ORDER BY "TenantCode";
