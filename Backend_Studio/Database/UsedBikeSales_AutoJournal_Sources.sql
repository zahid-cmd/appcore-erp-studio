ROLLBACK;

-- =====================================================================
-- UsedBikeSales_AutoJournal_Sources.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- Resale & Exchange Shop on Accounts & Finance > Accounting Registers >
-- Auto Journal Registers :
--     UBC   a make-ready cost of a used bike   (page Used Bikes)
--     UBS   the sale of a used bike            (page Used Bike Sales)
--
-- A voucher belongs to a page when that page's table holds its number,
-- so each page gets a small view with one column "VoucherNo" (what the
-- register looks for).
--
-- Run after UsedBikeSales_Engine.sql, ResaleExchangeShop_Navigation.sql
-- and AutoJournalRegisters_Sources.sql. Safe to run again.
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_costs text;
    v_sales text;
BEGIN
    IF to_regclass('public."UsedBikeSales"') IS NULL OR to_regclass('public."UsedBikeCosts"') IS NULL THEN
        RAISE EXCEPTION 'UsedBikeSales / UsedBikeCosts do not exist yet : run UsedBikeSales_Engine.sql first.';
    END IF;

    IF to_regclass('public."AutoJournalSources"') IS NULL THEN
        RAISE EXCEPTION 'AutoJournalSources does not exist yet : run AutoJournalRegisters_Sources.sql first.';
    END IF;

    -- the numbers (removed costs too : their voucher and its reversal
    -- stay on the register)
    EXECUTE '
        CREATE OR REPLACE VIEW public."UsedBikeCostVouchers" AS
        SELECT DISTINCT "CostNo" AS "VoucherNo"
        FROM   public."UsedBikeCosts"
        WHERE  "CostNo" <> ''''';

    EXECUTE '
        CREATE OR REPLACE VIEW public."UsedBikeSaleVouchers" AS
        SELECT DISTINCT "SaleNo" AS "VoucherNo"
        FROM   public."UsedBikeSales"
        WHERE  "SaleNo" <> ''''';

    SELECT COALESCE(
        (
            SELECT n."Code"
            FROM   "NavigationSubmenus" n
            WHERE  n."IsDeleted" = false
            AND    lower(n."Route") LIKE '/resale-exchange-shop/%/used-bikes'
            ORDER  BY n."Id"
            LIMIT  1
        ),
        '')
    INTO v_costs;

    SELECT COALESCE(
        (
            SELECT n."Code"
            FROM   "NavigationSubmenus" n
            WHERE  n."IsDeleted" = false
            AND    lower(n."Route") LIKE '/resale-exchange-shop/%/used-bike-sales'
            ORDER  BY n."Id"
            LIMIT  1
        ),
        '')
    INTO v_sales;

    IF v_costs = '' OR v_sales = '' THEN
        RAISE NOTICE 'The pages Used Bikes / Used Bike Sales were not found in the menu : run ResaleExchangeShop_Navigation.sql, then this script again.';
    END IF;

    INSERT INTO public."AutoJournalSources"
        ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
    VALUES
        ('UBC', 'UsedBikeCostVouchers', v_costs, true, 95, 'Used Bikes : a make-ready cost of a used bike'),
        ('UBS', 'UsedBikeSaleVouchers', v_sales, true, 96, 'Used Bike Sales : the sale of a used bike')
    ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
    SET    "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode"
    WHERE  public."AutoJournalSources"."NavigationSubmenuCode" = ''
    AND    EXCLUDED."NavigationSubmenuCode" <> '';
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check
-- ---------------------------------------------------------------------

SELECT j."VoucherType",
       j."SourceTable",
       j."NavigationSubmenuCode" AS "Submenu",
       COALESCE(s."Name", '')    AS "Page",
       j."IsAutoJournal",
       j."Remarks"
FROM   public."AutoJournalSources" j
LEFT JOIN "NavigationSubmenus" s
       ON s."Code" = j."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  j."VoucherType" IN ('UBC', 'UBS')
ORDER  BY j."DisplayOrder", j."VoucherType";
