-- =============================================================
-- 04  SIDEBAR : "- MB / - SP / - AC" -> full names
--     AppCoreERP_Studio (PostgreSQL). Owner 2026-11-29.
--     Step 1 lists, step 2 renames (one transaction).
-- =============================================================

-- ---------- 1. what will change ----------

SELECT "Code", "Name" AS old_name,
       regexp_replace(regexp_replace(regexp_replace("Name",
           ' - MB$', ' - Motor Bikes'),
           ' - SP$', ' - Spare Parts'),
           ' - AC$', ' - Accessories') AS new_name
FROM "NavigationSubmenus"
WHERE "Name" ~ ' - (MB|SP|AC)$'
ORDER BY "Name";

-- ---------- 2. rename ----------

BEGIN;

UPDATE "NavigationSubmenus" SET "Name" = regexp_replace("Name", ' - MB$', ' - Motor Bikes') WHERE "Name" ~ ' - MB$';
UPDATE "NavigationSubmenus" SET "Name" = regexp_replace("Name", ' - SP$', ' - Spare Parts') WHERE "Name" ~ ' - SP$';
UPDATE "NavigationSubmenus" SET "Name" = regexp_replace("Name", ' - AC$', ' - Accessories') WHERE "Name" ~ ' - AC$';

-- must be 0
SELECT COUNT(*) AS short_names_left FROM "NavigationSubmenus" WHERE "Name" ~ ' - (MB|SP|AC)$';

COMMIT;
