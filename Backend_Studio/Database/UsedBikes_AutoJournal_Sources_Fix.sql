ROLLBACK;

-- =====================================================================
-- UsedBikes_AutoJournal_Sources_Fix.sql   (2026-11-30)
-- ---------------------------------------------------------------------
-- Accounts & Finance > Accounting Registers > Auto Journal Registers :
-- the journal of a make-ready cost (UBC-...) showed under "Other",
-- because its voucher type was not linked to a page.
--
-- This script links (again, whatever is there now)
--     UBC          -> Pricing & Costing - Used Bikes
--                     (/resale-exchange-shop/used-bike-stock/used-bike-pricing;
--                      when that page is not in the menu : Inventory -
--                      Used Bikes)
--     UBS, RSMB    -> Sales - Used Bikes
--                     (/resale-exchange-shop/resale/used-bike-sales)
--
-- 2026-11-30 (second run) : the journal <sale no>-BC (the bank's EMI
-- charge kept on a cancelled Card EMI sale) also showed under "Other" :
-- the view of the sale numbers now holds that number too.
--
-- Pages are found by their route, never by their name. Nothing is
-- posted or changed in the accounts : only where the register shows
-- the journals. Safe to run again. Run the whole script (F5).
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_costs text;
    v_sales text;
BEGIN
    IF to_regclass('public."AutoJournalSources"') IS NULL THEN
        RAISE EXCEPTION 'AutoJournalSources does not exist yet : run AutoJournalRegisters_Sources.sql first.';
    END IF;

    IF to_regclass('public."UsedBikeSales"') IS NULL OR to_regclass('public."UsedBikeCosts"') IS NULL THEN
        RAISE EXCEPTION 'UsedBikeSales / UsedBikeCosts do not exist yet : run UsedBikeSales_Engine.sql first.';
    END IF;

    -- the numbers each page holds (one column "VoucherNo")
    EXECUTE '
        CREATE OR REPLACE VIEW public."UsedBikeCostVouchers" AS
        SELECT DISTINCT "CostNo" AS "VoucherNo"
        FROM   public."UsedBikeCosts"
        WHERE  "CostNo" <> ''''';

    -- (dropped first : the column becomes text with the -BC numbers)
    EXECUTE 'DROP VIEW IF EXISTS public."UsedBikeSaleVouchers"';

    EXECUTE '
        CREATE VIEW public."UsedBikeSaleVouchers" AS
        SELECT DISTINCT "SaleNo" AS "VoucherNo"
        FROM   public."UsedBikeSales"
        WHERE  "SaleNo" <> ''''
        UNION
        SELECT DISTINCT "SaleNo" || ''-BC'' AS "VoucherNo"
        FROM   public."UsedBikeSales"
        WHERE  "SaleNo" <> ''''';

    -- the page of the make-ready costs
    SELECT COALESCE(
        (
            SELECT n."Code"
            FROM   "NavigationSubmenus" n
            WHERE  n."IsDeleted" = false
            AND    lower(n."Route") LIKE '/resale-exchange-shop/%/used-bike-pricing'
            ORDER  BY n."Id"
            LIMIT  1
        ),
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

    -- the page of the sales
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
        RAISE EXCEPTION 'The used bike pages were not found in the menu - nothing changed.';
    END IF;

    INSERT INTO public."AutoJournalSources"
        ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
    VALUES
        ('UBC',  'UsedBikeCostVouchers', v_costs, true, 95, 'Pricing & Costing - Used Bikes : a make-ready cost of a used bike'),
        ('UBS',  'UsedBikeSaleVouchers', v_sales, true, 96, 'Sales - Used Bikes : the sale of a used bike (old numbers)'),
        ('RSMB', 'UsedBikeSaleVouchers', v_sales, true, 96, 'Sales - Used Bikes : the invoice of a used bike sale')
    ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
    SET    "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode",
           "IsAutoJournal"         = true,
           "Remarks"               = EXCLUDED."Remarks";

    -- a row of these types with another (or no) source table would
    -- send the journal somewhere else : point it to the same page
    UPDATE public."AutoJournalSources"
    SET    "NavigationSubmenuCode" = v_costs
    WHERE  "VoucherType" = 'UBC'
    AND    "NavigationSubmenuCode" <> v_costs;

    UPDATE public."AutoJournalSources"
    SET    "NavigationSubmenuCode" = v_sales
    WHERE  "VoucherType" IN ('UBS', 'RSMB')
    AND    "NavigationSubmenuCode" <> v_sales;
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : three rows, each with its page
-- ---------------------------------------------------------------------

SELECT j."VoucherType",
       j."SourceTable",
       j."NavigationSubmenuCode" AS "Submenu",
       COALESCE(s."Name", '')    AS "Page",
       j."IsAutoJournal"
FROM   public."AutoJournalSources" j
LEFT JOIN "NavigationSubmenus" s
       ON s."Code" = j."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  j."VoucherType" IN ('UBC', 'UBS', 'RSMB')
ORDER  BY j."VoucherType";
