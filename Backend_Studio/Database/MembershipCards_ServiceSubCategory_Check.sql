ROLLBACK;

-- ============================================================
-- Membership Cards : why "No 'Membership Services' service sub
-- category with income sub group SUB-007-005-001 was found"
-- (2026-11-29). READ ONLY : changes nothing.
--
-- The card needs a Service Sub Category with
--   SubCategoryType    = 'Membership Services'
--   IncomeSubGroupCode = 'SUB-007-005-001'
--   not deleted (and active, with an active category)
-- Run the whole script (F5) and send the results to Claude.
-- ============================================================

-- 1. Every service sub category of type Membership Services, or
--    whose name speaks of membership (deleted ones too)
SELECT s."ServiceSubCategoryId", s."SubCategoryCode", s."SubCategoryName",
       s."SubCategoryType", s."IncomeSubGroupCode", s."IsActive", s."IsDeleted",
       c."CategoryName", c."IsActive" AS "CategoryActive", c."IsDeleted" AS "CategoryDeleted"
FROM   public."ServiceSubCategories" s
LEFT   JOIN public."ServiceCategories" c ON c."ServiceCategoryId" = s."ServiceCategoryId"
WHERE  s."SubCategoryType" ILIKE '%member%'
OR     s."SubCategoryName" ILIKE '%member%'
ORDER  BY s."SubCategoryCode";

-- 2. The income sub group the card expects, and any sub group
--    named like membership services
SELECT g.*
FROM   public."AccountSubGroups" g
WHERE  g."SubGroupCode" LIKE 'SUB-007-%'
OR     g."SubGroupCode" = 'SUB-007-005-001'
ORDER  BY g."SubGroupCode";

-- 3. The sub category types in use
SELECT s."SubCategoryType", COUNT(*) AS "Rows"
FROM   public."ServiceSubCategories" s
GROUP  BY s."SubCategoryType"
ORDER  BY 1;
