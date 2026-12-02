ROLLBACK;

/*===============================================================
  Resale & Exchange : the fourth wing and its business line
  (owner 2026-11-27)

  1. Wing "Resale & Exchange Shop" for every company that has its
     Sales Center wing (WNG-<company>-01) : the new wing gets the
     code WNG-<company>-04. A company that already has a wing with
     this name, or whose -04 code is taken, is left as it is.

  2. Core business line of the new wing : "Resale & Exchange"
     (Business Configuration > Wing Core Business). The other
     wings are not touched.

  Nothing else changes : no branch, no warehouse, no posting.

  Run the API with the new code after this script (the business
  line "Resale & Exchange" is in its fixed list).

  Safe to run more than once. ASCII only. Run the whole script.
===============================================================*/

BEGIN;

-- 1. The wing ----------------------------------------------------

INSERT INTO "Wings"
    ("CompanyId", "WingCode", "WingName", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
SELECT
    w."CompanyId",
    left(w."WingCode", length(w."WingCode") - 2) || '04',
    'Resale & Exchange',
    'Resale & Exchange',
    TRUE,
    FALSE,
    w."CreatedBy",
    now() AT TIME ZONE 'utc'
FROM "Wings" w
WHERE w."WingCode" ~ '^WNG-[0-9]+-01$'
  AND w."IsDeleted" = FALSE
  AND NOT EXISTS
      (
          SELECT 1
          FROM "Wings" x
          WHERE x."CompanyId" = w."CompanyId"
            AND lower(x."WingName") IN (lower('Resale & Exchange'), lower('Resale & Exchange Shop'))
      )
  AND NOT EXISTS
      (
          SELECT 1
          FROM "Wings" x
          WHERE x."WingCode" = left(w."WingCode", length(w."WingCode") - 2) || '04'
      );


-- 2. Its core business line --------------------------------------

INSERT INTO "WingBusinessLines"
    ("WingId", "BusinessLine", "CreatedBy", "CreatedDate")
SELECT
    w."WingId",
    'Resale & Exchange',
    w."CreatedBy",
    now() AT TIME ZONE 'utc'
FROM "Wings" w
WHERE lower(w."WingName") IN (lower('Resale & Exchange'), lower('Resale & Exchange Shop'))
  AND w."IsDeleted" = FALSE
  AND NOT EXISTS
      (
          SELECT 1
          FROM "WingBusinessLines" l
          WHERE l."WingId" = w."WingId"
            AND l."BusinessLine" = 'Resale & Exchange'
      );

COMMIT;


-- Check : every wing with its core business lines -----------------

SELECT
    w."WingCode",
    w."WingName",
    COALESCE(string_agg(l."BusinessLine", ', ' ORDER BY l."BusinessLine"), '(none)') AS core_lines
FROM "Wings" w
LEFT JOIN "WingBusinessLines" l
       ON l."WingId" = w."WingId"
WHERE w."IsDeleted" = FALSE
GROUP BY w."WingCode", w."WingName"
ORDER BY w."WingCode";
