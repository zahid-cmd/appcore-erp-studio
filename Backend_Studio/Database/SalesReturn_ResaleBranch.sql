ROLLBACK;

-- =====================================================================
-- SalesReturn_ResaleBranch.sql   (2026-11-27)
-- ---------------------------------------------------------------------
-- A bike taken back on a sales return never goes to the brand bike
-- showroom : it lands in the Used Bikes stock of a Resale & Exchange
-- branch (owner 2026-11-27).
--
-- 1. "SalesReturns" : the resale branch of a take-back
--    ("ResaleBranchId", "ResaleBranchName"; 0 / '' = not a take-back,
--    or posted before this).
--
-- 2. The used bikes taken back BEFORE this change and still In Stock
--    sit in the showroom. They are moved to the Resale & Exchange
--    branch, with the drafts of their sales. Only when exactly ONE
--    active branch is under a wing whose core business is Resale &
--    Exchange; otherwise nothing is moved and a notice says why.
--    Only the bikes move : their old journal stays in the books of
--    the showroom.
--
-- Run BEFORE the API starts with the new code (the new columns).
-- Run after ResaleExchange_Wing_BusinessLine.sql.
-- Safe to run more than once. ASCII only. Run the whole script.
-- =====================================================================

BEGIN;

-- 1. The columns -------------------------------------------------------

ALTER TABLE "SalesReturns"
    ADD COLUMN IF NOT EXISTS "ResaleBranchId" bigint NOT NULL DEFAULT 0;

ALTER TABLE "SalesReturns"
    ADD COLUMN IF NOT EXISTS "ResaleBranchName" varchar(200) NOT NULL DEFAULT '';


-- 2. The bikes already taken back ---------------------------------------

DO $$
DECLARE
    v_count     integer;
    v_branch    bigint;
    v_name      text;
    v_warehouse bigint;
    v_moved     integer := 0;
BEGIN
    IF to_regclass('public."UsedBikes"') IS NULL THEN
        RAISE NOTICE 'UsedBikes does not exist : nothing to move.';
        RETURN;
    END IF;

    SELECT count(*), min(b."BranchId")
    INTO   v_count, v_branch
    FROM   "Branches" b
    JOIN   "Wings" w
           ON w."WingId" = b."WingId" AND w."IsDeleted" = FALSE
    WHERE  b."IsDeleted" = FALSE
    AND    b."IsActive" = TRUE
    AND    EXISTS
           (
               SELECT 1
               FROM   "WingBusinessLines" l
               WHERE  l."WingId" = w."WingId"
               AND    l."BusinessLine" = 'Resale & Exchange'
           );

    IF v_count <> 1 THEN
        RAISE NOTICE 'Bikes not moved : % active branches are under a Resale & Exchange wing (exactly 1 is needed).', v_count;
        RETURN;
    END IF;

    SELECT b."BranchName" INTO v_name FROM "Branches" b WHERE b."BranchId" = v_branch;

    SELECT min(h."WarehouseId")
    INTO   v_warehouse
    FROM   "Warehouses" h
    WHERE  h."BranchId" = v_branch
    AND    h."IsDeleted" = FALSE
    AND    h."IsActive" = TRUE;

    -- the drafts of their sales follow the bike
    IF to_regclass('public."UsedBikeSales"') IS NOT NULL THEN
        UPDATE "UsedBikeSales" s
        SET    "BranchId" = v_branch
        FROM   "UsedBikes" u
        WHERE  u."UsedBikeId" = s."UsedBikeId"
        AND    s."IsDeleted" = FALSE
        AND    s."Status" = 'Draft'
        AND    u."IsDeleted" = FALSE
        AND    u."Status" = 'InStock'
        AND    u."BranchId" <> v_branch;
    END IF;

    UPDATE "UsedBikes" u
    SET    "BranchId" = v_branch,
           "WarehouseId" = v_warehouse
    WHERE  u."IsDeleted" = FALSE
    AND    u."Status" = 'InStock'
    AND    u."BranchId" <> v_branch;

    GET DIAGNOSTICS v_moved = ROW_COUNT;

    RAISE NOTICE '% used bike(s) moved to %.', v_moved, v_name;
END
$$;

COMMIT;


-- Check : the used bikes in stock, per branch ------------------------------

SELECT b."BranchName",
       count(*) AS in_stock
FROM   "UsedBikes" u
JOIN   "Branches" b
       ON b."BranchId" = u."BranchId"
WHERE  u."IsDeleted" = FALSE
AND    u."Status" = 'InStock'
GROUP  BY b."BranchName"
ORDER  BY b."BranchName";
