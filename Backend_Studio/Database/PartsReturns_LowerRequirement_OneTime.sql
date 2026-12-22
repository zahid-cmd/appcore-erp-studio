ROLLBACK;

/*===============================================================
  PartsReturns_LowerRequirement_OneTime.sql   (2026-12-09)

  Owner 2026-12-09 : a part that came back by a Parts Return is
  not needed by the job any more.

  - From the API of 2026-12-09 a Parts Return lowers the job's
    requirement, the part line of the job card, its amount and
    the Parts total by itself.
  - The returns posted BEFORE that left the requirement as it
    was : the job showed "not issued", Work Done was blocked and
    the amount counted the returned piece.

  This script corrects those old returns, ONE TIME :
  - only returns posted before 2026-12-09 17:30 UTC (11:30 PM
    Dhaka), the hour the rule was built;
  - only job cards that are not Invoiced, Delivered or Cancelled;
  - the quantity never goes below what the job still holds;
  - a part that came back in full leaves the job card;
  - stock and journals are NOT touched (they were right).

  It writes its name into the small table "OneTimeDataFixes"
  (made here when missing), so a second run changes nothing.

  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

CREATE TABLE IF NOT EXISTS "OneTimeDataFixes"
(
    "FixName" varchar(100) PRIMARY KEY,
    "RunAt"   timestamptz  NOT NULL DEFAULT now()
);

DO $$
DECLARE
    fix_name  constant varchar := 'PartsReturns_LowerRequirement_2026_12_09';
    cut_off   constant timestamptz := TIMESTAMPTZ '2026-12-09 17:30:00+00';
    item      record;
    part      record;
    holds     numeric;
    on_card   numeric;
    left_qty  numeric;
    take      numeric;
BEGIN
    IF EXISTS (SELECT 1 FROM "OneTimeDataFixes" f WHERE f."FixName" = fix_name) THEN
        RAISE NOTICE 'Already run : nothing is changed.';
        RETURN;
    END IF;

    -- What came back by the old returns, per issue line
    CREATE TEMP TABLE tmp_old_back ON COMMIT DROP AS
    SELECT r."JobCardId",
           il."PartsRequisitionLineId",
           rl."ItemKind",
           rl."ItemId",
           SUM(rl."Quantity") AS "Qty"
    FROM "PartsReturns" r
    JOIN "PartsReturnLines" rl ON rl."PartsReturnId" = r."PartsReturnId"
    JOIN "PartsIssueLines" il ON il."PartsIssueLineId" = rl."PartsIssueLineId"
    JOIN "JobCards" j ON j."JobCardId" = r."JobCardId"
    WHERE r."Status" = 'Posted'
      AND r."CreatedDate" < cut_off
      AND j."IsDeleted" = false
      AND j."Status" NOT IN ('Invoiced', 'Delivered', 'Cancelled')
    GROUP BY r."JobCardId", il."PartsRequisitionLineId", rl."ItemKind", rl."ItemId";

    -- 1. The requirement (Job Card Requirements) : down by what came back
    UPDATE "PartsRequisitionLines" q
    SET "Quantity" = GREATEST(q."IssuedQuantity", q."Quantity" - b."Qty")
    FROM (SELECT "PartsRequisitionLineId", SUM("Qty") AS "Qty"
          FROM tmp_old_back
          WHERE "PartsRequisitionLineId" IS NOT NULL
          GROUP BY "PartsRequisitionLineId") b
    WHERE q."PartsRequisitionLineId" = b."PartsRequisitionLineId";

    -- 2. The status of those requirements
    UPDATE "PartsRequisitions" p
    SET "Status" = s."Status",
        "StatusDate" = now()
    FROM (SELECT l."PartsRequisitionId",
                 CASE
                     WHEN bool_and(l."IssuedQuantity" >= l."Quantity") THEN 'Issued'
                     WHEN bool_or(l."IssuedQuantity" > 0) THEN 'Partly Issued'
                     ELSE 'Open'
                 END AS "Status"
          FROM "PartsRequisitionLines" l
          WHERE l."PartsRequisitionId" IN
                (SELECT l2."PartsRequisitionId"
                 FROM "PartsRequisitionLines" l2
                 JOIN tmp_old_back b ON b."PartsRequisitionLineId" = l2."PartsRequisitionLineId")
          GROUP BY l."PartsRequisitionId") s
    WHERE p."PartsRequisitionId" = s."PartsRequisitionId"
      AND p."Status" NOT IN ('Cancelled', 'Closed')
      AND p."Status" <> s."Status";

    -- 3. The part lines of the job card
    FOR item IN
        SELECT "JobCardId", "ItemKind", "ItemId", SUM("Qty") AS "Qty"
        FROM tmp_old_back
        GROUP BY "JobCardId", "ItemKind", "ItemId"
    LOOP
        -- what the job still holds of the part
        SELECT COALESCE(SUM(il."Quantity" - il."ReturnedQuantity"), 0)
        INTO holds
        FROM "PartsIssues" i
        JOIN "PartsIssueLines" il ON il."PartsIssueId" = i."PartsIssueId"
        WHERE i."JobCardId" = item."JobCardId"
          AND il."ItemKind" = item."ItemKind"
          AND il."ItemId" = item."ItemId";

        SELECT COALESCE(SUM(p."Quantity"), 0)
        INTO on_card
        FROM "JobCardParts" p
        WHERE p."JobCardId" = item."JobCardId"
          AND p."ItemKind" = item."ItemKind"
          AND p."ItemId" = item."ItemId";

        left_qty := LEAST(item."Qty", GREATEST(0, on_card - holds));

        FOR part IN
            SELECT p."JobCardPartId", p."Quantity"
            FROM "JobCardParts" p
            WHERE p."JobCardId" = item."JobCardId"
              AND p."ItemKind" = item."ItemKind"
              AND p."ItemId" = item."ItemId"
            ORDER BY p."LineNo" DESC
        LOOP
            EXIT WHEN left_qty <= 0;

            take := LEAST(left_qty, part."Quantity");

            UPDATE "JobCardParts" p
            SET "Quantity" = p."Quantity" - take,
                "Amount" = ROUND((p."Quantity" - take) * p."Rate", 2)
            WHERE p."JobCardPartId" = part."JobCardPartId";

            left_qty := left_qty - take;
        END LOOP;

        -- a part that came back in full leaves the card
        DELETE FROM "JobCardParts" p
        WHERE p."JobCardId" = item."JobCardId"
          AND p."ItemKind" = item."ItemKind"
          AND p."ItemId" = item."ItemId"
          AND p."Quantity" <= 0;
    END LOOP;

    -- 4. The Parts total of those job cards
    UPDATE "JobCards" j
    SET "PartsTotal" = COALESCE((SELECT SUM(p."Amount") FROM "JobCardParts" p WHERE p."JobCardId" = j."JobCardId"), 0),
        "ModifiedDate" = now()
    WHERE j."JobCardId" IN (SELECT "JobCardId" FROM tmp_old_back);

    INSERT INTO "OneTimeDataFixes" ("FixName") VALUES (fix_name);

    RAISE NOTICE 'Done : the old returns are taken off the requirements.';
END $$;

-- Check : the parts of the job cards that have a return
SELECT j."JobCardNo", j."Status", j."PartsTotal",
       p."ItemName", p."Quantity" AS "Allocated", p."Rate", p."Amount",
       COALESCE(x."Issued", 0)   AS "Issued",
       COALESCE(x."Returned", 0) AS "Returned",
       COALESCE(x."Issued", 0) - COALESCE(x."Returned", 0) AS "WithJob"
FROM "JobCards" j
JOIN "JobCardParts" p ON p."JobCardId" = j."JobCardId"
LEFT JOIN (SELECT i."JobCardId", il."ItemKind", il."ItemId",
                  SUM(il."Quantity") AS "Issued",
                  SUM(il."ReturnedQuantity") AS "Returned"
           FROM "PartsIssues" i
           JOIN "PartsIssueLines" il ON il."PartsIssueId" = i."PartsIssueId"
           GROUP BY i."JobCardId", il."ItemKind", il."ItemId") x
       ON x."JobCardId" = j."JobCardId" AND x."ItemKind" = p."ItemKind" AND x."ItemId" = p."ItemId"
WHERE j."JobCardId" IN (SELECT r."JobCardId" FROM "PartsReturns" r WHERE r."Status" = 'Posted')
ORDER BY j."JobCardId" DESC, p."LineNo";
