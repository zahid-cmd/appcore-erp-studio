-- =============================================================
-- Reference Sales : rename the sidebar submenu (owner 2026-12-04)
--
-- Enquiry Management > Enquiry Profiles > Referrer Sales
--   -> Reference Sales
-- The route stays /enquiry-management/enquiry-profiles/referrer-sales
-- Safe to run again.
-- =============================================================

UPDATE "NavigationSubmenus"
SET    "Name" = 'Reference Sales'
WHERE  lower("RouteKey") = 'referrer-sales'
AND    "IsDeleted" = false;

SELECT "Code", "Name", "Route", "IsActive"
FROM   "NavigationSubmenus"
WHERE  lower("RouteKey") = 'referrer-sales';
