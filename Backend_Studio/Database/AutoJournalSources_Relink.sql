ROLLBACK;

/*===============================================================
  AutoJournalSources_Relink.sql   (2026-12-01)

  Auto Journal Registers shows a journal under the page that
  posted it. The link is AutoJournalSources.NavigationSubmenuCode.

  When a page is moved to another menu its code changes, and the
  link was not following : the journals of Sales Invoices /
  Sales Returns - Spare Parts and - Accessories (moved by
  Operations_Restructure.sql), Price & Stock Adjustment and
  Product Transfer (moved today) fell under "Other".

  This script points every such source back to its page, found
  by the end of the page's route. Only a link that is empty or
  that points to no live page is changed; a good link is left.

  Needed on every database (the client databases too), AFTER
  PricingMenus_Restructure.sql and StockMovementMenus_Restructure.sql.
  Safe to run again. Run the whole script (F5). ASCII only.
  No API restart needed : press Refresh on Auto Journal Registers.
===============================================================*/

BEGIN;

DO $$
DECLARE
    p      record;
    v_code text;
    v_rows int;
BEGIN
    IF to_regclass('public."AutoJournalSources"') IS NULL THEN
        RAISE EXCEPTION 'AutoJournalSources does not exist yet : run AutoJournalRegisters_Sources.sql first.';
    END IF;

    FOR p IN
        SELECT *
        FROM
        (
            VALUES
                ('SISP', '%/sales-invoices-sp'),
                ('SIAC', '%/sales-invoices-ac'),
                ('SRSP', '%/sales-returns-sp'),
                ('SRAC', '%/sales-returns-ac'),
                ('SIMB', '%/sales-invoices-mb'),
                ('SRMB', '%/sales-returns-mb'),
                ('PA',   '%/price-stock-adjustment-spare-parts'),
                ('TRF',  '%/product-transfer-spare-parts')
        ) AS x (voucher_type, route_like)
    LOOP
        SELECT n."Code"
        INTO   v_code
        FROM   "NavigationSubmenus" n
        JOIN   "NavigationMenus" m ON m."Id" = n."NavigationMenuId" AND m."IsDeleted" = false
        WHERE  n."IsDeleted" = false
        AND    lower(n."Route") LIKE p.route_like
        ORDER  BY n."Id"
        LIMIT  1;

        IF v_code IS NULL THEN
            RAISE NOTICE '% : page not found (route %) - left as it is.', p.voucher_type, p.route_like;
            CONTINUE;
        END IF;

        UPDATE public."AutoJournalSources" j
        SET    "NavigationSubmenuCode" = v_code
        WHERE  j."VoucherType" = p.voucher_type
        AND    j."NavigationSubmenuCode" <> v_code
        AND    NOT EXISTS
               (
                   SELECT 1
                   FROM   "NavigationSubmenus" s
                   WHERE  s."Code" = j."NavigationSubmenuCode"
                   AND    s."IsDeleted" = false
               );

        GET DIAGNOSTICS v_rows = ROW_COUNT;

        RAISE NOTICE '% : % (% row(s) linked again)', p.voucher_type, v_code, v_rows;
    END LOOP;
END
$$;

COMMIT;


-- ------------------------------------------------------------
-- Check (runs with the script) : sources that still have no
-- page. Empty result = every auto journal has its page.
-- ------------------------------------------------------------

SELECT j."VoucherType",
       j."SourceTable",
       j."NavigationSubmenuCode" AS "Submenu",
       j."Remarks"
FROM   public."AutoJournalSources" j
WHERE  j."IsAutoJournal" = true
AND    NOT EXISTS
       (
           SELECT 1
           FROM   "NavigationSubmenus" s
           WHERE  s."Code" = j."NavigationSubmenuCode"
           AND    s."IsDeleted" = false
       )
ORDER  BY j."DisplayOrder", j."VoucherType";
