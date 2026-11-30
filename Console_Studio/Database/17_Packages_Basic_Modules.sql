ROLLBACK;

/*===============================================================
  AppCore Console : three packages and Basic modules
  (2026-11-28, owner; project doc claude/decisions-packages-and-
  basic-modules.md).

  Run in pgAdmin on "AppCore_Control" (Query Tool on that
  database), the whole file (F5), then COMMIT; by hand.
  Safe to run again. Run it BEFORE the Console API restart.
  It also adds Tenants."ReadOnlyModules" (16_Module_Read_Only.sql) if
  that script was not run : no need to run 16 separately.
  ASCII only.

  1. A module can have a BASIC part (ProductModules."HasBasic") :
       VAT Management             Sales VAT, Purchase VAT setup
       Human Resource Management  Department, Designation,
                                  Employee Profiles
       EMI Management             Credit Card EMI (Reimbursement
                                  Schemes, Claim Sheets, Claim
                                  Collections)
     VAT and HR are never Off (ProductModules."NeverOff") : the rest
     of the ERP needs their basic pages. VAT is no longer core.
  2. A package gives a module Full or Basic
     (ProductPackageModules."Level"), and has its own users and
     branches (ProductPackages."MaxUsers" / "MaxBranches", empty =
     no limit).
  3. Packages :
                                  Starter  Business  Enterprise
       Security & Permission,      Full     Full      Full
       Settings, Accounts &
       Finance, Procurement,
       Inventory Management (core)
       Sales, Accessories,         Full     Full      Full
       Service Operations
       VAT Management              Basic    Full      Full
       Human Resource Management   Basic    Full      Full
       Registration, Warranty,     -        Full      Full
       Membership Management
       EMI Management              -        Basic     Full
       Enquiry, Fixed Assets,      -        -         Full
       Resale & Exchange Shop
       branches / users            1 / 5    5 / 25    no limit
     The old STANDARD / PROFESSIONAL packages go; their tenants move
     to BUSINESS / ENTERPRISE (modules of a tenant are NOT changed :
     the package is only the starting point in the Console).
  4. Tenants."BasicModules" : the module route keys set BASIC,
     comma separated, written by the Console (never also in
     DisabledModules / ReadOnlyModules). The ERP reads it with
     to_jsonb. A tenant whose Human Resource was OFF (the old way :
     Department / Designation / Employees kept) gets it as BASIC.
===============================================================*/

DO $$
BEGIN
    IF current_database() <> 'AppCore_Control' THEN
        RAISE EXCEPTION 'Wrong database (%). Run this on AppCore_Control.', current_database();
    END IF;
END $$;

BEGIN;

-- 1. columns --------------------------------------------------------------
ALTER TABLE public."ProductModules"        ADD COLUMN IF NOT EXISTS "HasBasic"    boolean      NOT NULL DEFAULT false;
ALTER TABLE public."ProductModules"        ADD COLUMN IF NOT EXISTS "NeverOff"    boolean      NOT NULL DEFAULT false;
ALTER TABLE public."ProductPackageModules" ADD COLUMN IF NOT EXISTS "Level"       varchar(10)  NOT NULL DEFAULT 'Full';
ALTER TABLE public."ProductPackages"       ADD COLUMN IF NOT EXISTS "MaxUsers"    integer;
ALTER TABLE public."ProductPackages"       ADD COLUMN IF NOT EXISTS "MaxBranches" integer;
ALTER TABLE public."Tenants"               ADD COLUMN IF NOT EXISTS "BasicModules" varchar(2000) NOT NULL DEFAULT '';
-- (16_Module_Read_Only.sql's column, in case that script was not run)
ALTER TABLE public."Tenants"               ADD COLUMN IF NOT EXISTS "ReadOnlyModules" varchar(2000) NOT NULL DEFAULT '';

ALTER TABLE public."ProductPackageModules" DROP CONSTRAINT IF EXISTS "CK_ProductPackageModules_Level";
ALTER TABLE public."ProductPackageModules" ADD CONSTRAINT "CK_ProductPackageModules_Level" CHECK ("Level" IN ('Full', 'Basic'));

-- 2. modules with a basic part ---------------------------------------------
UPDATE public."ProductModules" m
SET    "HasBasic" = (lower(m."ModuleCode") IN ('vat-management', 'human-resource-manangement', 'emi-management')),
       "NeverOff" = (lower(m."ModuleCode") IN ('vat-management', 'human-resource-manangement')),
       "IsCore"   = CASE WHEN lower(m."ModuleCode") = 'vat-management' THEN false ELSE m."IsCore" END
FROM   public."Products" p
WHERE  p."ProductId" = m."ProductId"
AND    p."ProductCode" = 'TWO-WHEELER';

-- 3. packages ----------------------------------------------------------------
INSERT INTO public."ProductPackages" ("ProductId", "PackageCode", "PackageName", "Description", "DisplayOrder", "MaxBranches", "MaxUsers")
SELECT p."ProductId", x.code, x.name, x.descr, x.ord, x.branches, x.users
FROM   (VALUES
          ('STARTER',    'Starter',    'One showroom : sales, accessories, service; VAT and HR basic.', 1, 1,    5),
          ('BUSINESS',   'Business',   'Starter + Registration, Warranty, Membership; full VAT and HR; Credit Card EMI.', 2, 5, 25),
          ('ENTERPRISE', 'Enterprise', 'Business + In-House EMI, Enquiry, Fixed Assets, Resale & Exchange Shop.', 3, NULL, NULL)
       ) AS x(code, name, descr, ord, branches, users)
CROSS  JOIN public."Products" p
WHERE  p."ProductCode" = 'TWO-WHEELER'
ON CONFLICT ("ProductId", "PackageCode") DO UPDATE
SET    "PackageName" = EXCLUDED."PackageName",
       "Description" = EXCLUDED."Description",
       "DisplayOrder" = EXCLUDED."DisplayOrder",
       "MaxBranches" = EXCLUDED."MaxBranches",
       "MaxUsers" = EXCLUDED."MaxUsers";

-- the old packages' tenants move up
UPDATE public."Tenants" t
SET    "PackageCode" = CASE t."PackageCode" WHEN 'STANDARD' THEN 'BUSINESS' ELSE 'ENTERPRISE' END
FROM   public."Products" p
WHERE  t."ProductId" = p."ProductId" AND p."ProductCode" = 'TWO-WHEELER'
AND    t."PackageCode" IN ('STANDARD', 'PROFESSIONAL');

DELETE FROM public."ProductPackages" pk
USING  public."Products" p
WHERE  pk."ProductId" = p."ProductId" AND p."ProductCode" = 'TWO-WHEELER'
AND    pk."PackageCode" IN ('STANDARD', 'PROFESSIONAL');

-- package contents : level per package ('' = not in it)
CREATE TEMP TABLE tmp_pack (code text, starter text, business text, enterprise text) ON COMMIT DROP;

INSERT INTO tmp_pack VALUES
    ('security-permission',        'Full',  'Full',  'Full'),
    ('settings',                   'Full',  'Full',  'Full'),
    ('accounts-finance',           'Full',  'Full',  'Full'),
    ('procurement',                'Full',  'Full',  'Full'),
    ('inventory-management',       'Full',  'Full',  'Full'),
    ('sales-operations',           'Full',  'Full',  'Full'),
    ('accessories-operations',     'Full',  'Full',  'Full'),
    ('service-operations',         'Full',  'Full',  'Full'),
    ('vat-management',             'Basic', 'Full',  'Full'),
    ('human-resource-manangement', 'Basic', 'Full',  'Full'),
    ('registration-management',    '',      'Full',  'Full'),
    ('warranty-management',        '',      'Full',  'Full'),
    ('membership-management',      '',      'Full',  'Full'),
    ('emi-management',             '',      'Basic', 'Full'),
    ('enquiry-management',         '',      '',      'Full'),
    ('fixed-assets-management',    '',      '',      'Full'),
    ('resale-exchange-shop',       '',      '',      'Full');

DELETE FROM public."ProductPackageModules" pm
USING  public."ProductPackages" pk, public."Products" p
WHERE  pm."ProductPackageId" = pk."ProductPackageId" AND pk."ProductId" = p."ProductId" AND p."ProductCode" = 'TWO-WHEELER';

INSERT INTO public."ProductPackageModules" ("ProductPackageId", "ProductModuleId", "Level")
SELECT pk."ProductPackageId", pm."ProductModuleId",
       CASE pk."PackageCode" WHEN 'STARTER' THEN x.starter WHEN 'BUSINESS' THEN x.business ELSE x.enterprise END
FROM   public."Products" p
JOIN   public."ProductPackages" pk ON pk."ProductId" = p."ProductId"
JOIN   tmp_pack x ON (CASE pk."PackageCode" WHEN 'STARTER' THEN x.starter WHEN 'BUSINESS' THEN x.business ELSE x.enterprise END) <> ''
JOIN   public."ProductModules" pm ON pm."ProductId" = p."ProductId" AND lower(pm."ModuleCode") = x.code
WHERE  p."ProductCode" = 'TWO-WHEELER'
AND    pk."PackageCode" IN ('STARTER', 'BUSINESS', 'ENTERPRISE');

-- 4. Human Resource OFF (the old way) -> BASIC ----------------------------
UPDATE public."Tenants" t
SET    "BasicModules" = trim(BOTH ',' FROM concat_ws(',', NULLIF(t."BasicModules", ''), 'human-resource-manangement')),
       "DisabledModules" = COALESCE((
           SELECT string_agg(x, ',' ORDER BY ord)
           FROM   unnest(string_to_array(t."DisabledModules", ',')) WITH ORDINALITY AS u(x, ord)
           WHERE  lower(trim(x)) NOT IN ('human-resource-manangement', '')
       ), '')
WHERE  ',' || lower(replace(t."DisabledModules", ' ', '')) || ',' LIKE '%,human-resource-manangement,%';

-- (VAT was core : never off for any tenant)

-- Check ------------------------------------------------------------------------
SELECT pk."PackageName" AS "Package", pk."MaxBranches" AS "Branches", pk."MaxUsers" AS "Users",
       count(*) AS "Modules",
       string_agg(m."ModuleName" || CASE WHEN x."Level" = 'Basic' THEN ' (Basic)' ELSE '' END, ', ' ORDER BY m."DisplayOrder") AS "List"
FROM   public."ProductPackages" pk
JOIN   public."ProductPackageModules" x ON x."ProductPackageId" = pk."ProductPackageId"
JOIN   public."ProductModules" m ON m."ProductModuleId" = x."ProductModuleId"
GROUP  BY pk."PackageName", pk."DisplayOrder", pk."MaxBranches", pk."MaxUsers"
ORDER  BY pk."DisplayOrder";

SELECT "TenantCode", "PackageCode", "DisabledModules", "ReadOnlyModules", "BasicModules"
FROM   public."Tenants"
ORDER  BY "TenantCode";

-- Run one of these by hand :
-- COMMIT;
-- ROLLBACK;
