-- =====================================================================
-- UsedBikes_Ledgers_Look.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- LOOK ONLY : changes nothing. Shows where ledgers can be added by
-- hand, so the three ledgers of the Resale & Exchange Shop (Used Bikes
-- Stock, Used Bike Sales, Cost of Used Bikes Sold) get the right place.
-- Run the whole script (F5) and send the Data Output. ASCII only.
-- =====================================================================

SELECT c."ClassCode"                     AS "Class",
       c."ClassName"                     AS "Class Name",
       c."ClassType"                     AS "Class Type",
       COALESCE(c."StatementType", '')   AS "Statement",
       g."GroupCode"                     AS "Group",
       g."GroupName"                     AS "Group Name",
       s."SubGroupCode"                  AS "Sub Group",
       s."SubGroupName"                  AS "Sub Group Name",
       (
           SELECT count(*)
           FROM   public."GeneralLedgers" l
           WHERE  l."SubGroupCode" = s."SubGroupCode"
           AND    NOT l."IsDeleted"
       )                                 AS "Ledgers"
FROM   public."AccountSubGroups" s
JOIN   public."AccountGroups"    g ON g."AccountGroupId" = s."AccountGroupId" AND NOT g."IsDeleted"
JOIN   public."AccountClasses"   c ON c."AccountClassId" = s."AccountClassId" AND NOT c."IsDeleted"
WHERE  NOT s."IsDeleted"
AND    s."IsActive"
AND    s."AllowManualLedger"
AND    COALESCE(c."StatementType", '') IN ('Asset', 'Income', 'Other Income', 'Cost of Goods Sold', 'Expense')
ORDER  BY c."ClassCode", g."GroupCode", s."SubGroupCode";
