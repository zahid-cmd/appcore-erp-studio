-- 05  SIDEBAR : "Promotional Offers - Sales Center" -> "Promotional Offers - Motor Bikes"
--     AppCoreERP_Studio (PostgreSQL). Owner 2026-11-29.

SELECT "Code", "Name" FROM "NavigationSubmenus" WHERE "Name" = 'Promotional Offers - Sales Center';

UPDATE "NavigationSubmenus"
SET "Name" = 'Promotional Offers - Motor Bikes'
WHERE "Name" = 'Promotional Offers - Sales Center';

-- must be 1 row
SELECT "Code", "Name" FROM "NavigationSubmenus" WHERE "Name" = 'Promotional Offers - Motor Bikes';
