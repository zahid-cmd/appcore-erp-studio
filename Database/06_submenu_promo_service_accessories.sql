-- 06  SIDEBAR : Promotional Offers - Service Center / Accessory Shop
--     -> Promotional Offers - Service / Accessories
--     AppCoreERP_Studio (PostgreSQL). Owner 2026-11-29.

UPDATE "NavigationSubmenus" SET "Name" = 'Promotional Offers - Service'     WHERE "Name" = 'Promotional Offers - Service Center';
UPDATE "NavigationSubmenus" SET "Name" = 'Promotional Offers - Accessories' WHERE "Name" = 'Promotional Offers - Accessory Shop';

-- must show the 3 new names
SELECT "Code", "Name" FROM "NavigationSubmenus" WHERE "Name" LIKE 'Promotional Offers - %' ORDER BY "Name";
