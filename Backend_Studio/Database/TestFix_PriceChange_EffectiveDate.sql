ROLLBACK;

/*===============================================================
  TestFix_PriceChange_EffectiveDate.sql   (owner 2026-12-07)

  Moves the Effective Date of ONE posted price change of
  Product Pricing - Accessories :
      PC-AC-0007   07-Dec-2026  ->  04-Jan-2026

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  CHANGES :
    ProductPricing     the Effective Date of the price change
    ProductPriceIndex  the same date on its price entries

  NOT CHANGED : the MRP, the batches, any other price change.

  NOTE : a sale takes the price with the LATEST Effective Date.
  After this change a product of PC-AC-0007 that also has a
  price dated later (for example 01-Dec-2026) sells at that later
  price. The Messages tab lists every such product ("LATER
  PRICE ...").

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_no     text := 'PC-AC-0007';
    v_type   text := 'AC';
    v_date   date := DATE '2026-01-04';
    v_id     bigint;
    v_status text;
    v_rows   integer;
    r        record;
BEGIN
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). This fix runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    SELECT "ProductPricingId", "Status"
      INTO v_id, v_status
      FROM "ProductPricing"
     WHERE "PricingNo" = v_no
       AND "PageType" = v_type
       AND NOT "IsDeleted";

    IF v_id IS NULL THEN
        RAISE EXCEPTION 'Price change % (%) was not found. Nothing changed.', v_no, v_type;
    END IF;

    UPDATE "ProductPricing"
       SET "PricingDate" = v_date
     WHERE "ProductPricingId" = v_id;

    UPDATE "ProductPriceIndex"
       SET "EffectiveDate" = v_date
     WHERE "SourceType" = 'PriceChange'
       AND "ProductType" = v_type
       AND "SourceId" = v_id;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RAISE NOTICE 'Price change % (%) : Effective Date is now %. Price entries moved : %.', v_no, v_status, to_char(v_date, 'DD-Mon-YYYY'), v_rows;

    -- products whose selling price is now another, later entry
    FOR r IN
        SELECT mine."ProductCode", mine."ProductName", mine."Mrp" AS my_mrp,
               other."Mrp" AS other_mrp, other."EffectiveDate" AS other_date, other."SourceNo" AS other_no
          FROM "ProductPriceIndex" mine
          JOIN LATERAL
               (
                   SELECT x."Mrp", x."EffectiveDate", x."SourceNo", x."SourceId", x."SourceType"
                     FROM "ProductPriceIndex" x
                    WHERE x."ProductType" = mine."ProductType"
                      AND x."ProductId" = mine."ProductId"
                      AND NOT x."IsCancelled"
                    ORDER BY x."EffectiveDate" DESC, x."ProductPriceIndexId" DESC
                    LIMIT 1
               ) other ON TRUE
         WHERE mine."SourceType" = 'PriceChange'
           AND mine."ProductType" = v_type
           AND mine."SourceId" = v_id
           AND NOT mine."IsCancelled"
           AND NOT (other."SourceType" = 'PriceChange' AND other."SourceId" = v_id)
    LOOP
        RAISE NOTICE 'LATER PRICE : % % sells at % (% of %), not at % of %.', r."ProductCode", r."ProductName", r.other_mrp, r.other_no, to_char(r.other_date, 'DD-Mon-YYYY'), r.my_mrp, v_no;
    END LOOP;
END $$;

COMMIT;
