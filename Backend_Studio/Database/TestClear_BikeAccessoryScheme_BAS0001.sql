ROLLBACK;

/*===============================================================
  TestClear_BikeAccessoryScheme_BAS0001.sql   (owner 2026-11-30)

  Deletes the Bike Accessory Scheme BAS-0001 from the TEST
  database : the scheme, its bike models, its accessories and its
  history. The accessories and the bike models themselves stay.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  STOPS, CHANGING NOTHING, when a gift was already given (or is
  pending) under this scheme : clear the sales first
  (TestClear_SalesMb_Resale_Vouchers.sql).

  One transaction. Run the whole script (F5). Safe to run again.
  ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_code text := 'BAS-0001';
    v_id   bigint;
    n      bigint;
BEGIN
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). Nothing changed.', current_database();
    END IF;

    SELECT s."BikeAccessorySchemeId" INTO v_id
    FROM   public."BikeAccessorySchemes" s
    WHERE  s."SchemeCode" = v_code;

    IF v_id IS NULL THEN
        RAISE NOTICE 'Scheme % is not there : nothing to delete.', v_code;
        RETURN;
    END IF;

    IF to_regclass('public."BikeGiftIssues"') IS NOT NULL THEN
        SELECT count(*) INTO n FROM public."BikeGiftIssues" g WHERE g."SchemeId" = v_id;

        IF n > 0 THEN
            RAISE EXCEPTION '% gift row(s) of sales invoices use scheme % - nothing changed. Clear the sales first.', n, v_code;
        END IF;
    END IF;

    DELETE FROM public."BikeAccessorySchemeItems"  WHERE "BikeAccessorySchemeId" = v_id;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Scheme accessories : %', n;

    DELETE FROM public."BikeAccessorySchemeModels" WHERE "BikeAccessorySchemeId" = v_id;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Scheme bike models : %', n;

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" = 'BikeAccessorySchemes' AND "EntityId" = v_id;

    DELETE FROM public."BikeAccessorySchemes" WHERE "BikeAccessorySchemeId" = v_id;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Scheme % deleted : %', v_code, n;
END $$;

COMMIT;

-- Check : should be 0
SELECT count(*) AS "BAS-0001 left"
FROM   public."BikeAccessorySchemes"
WHERE  "SchemeCode" = 'BAS-0001';
