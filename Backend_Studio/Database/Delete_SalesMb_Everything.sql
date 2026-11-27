ROLLBACK;

/*===============================================================
  Delete_SalesMb_Everything.sql   (owner 2026-11-25)

  Delete EVERY Sales Invoice - MB and EVERYTHING that came from
  those sales, in the whole ERP, and put the bikes and the stock
  back as before the sale.

  FOR A TEST DATABASE ONLY. Never run it on a client's live data.

  DELETES (only what belongs to the MB sales) :
    Sales        SalesInvoicesMb (+ Lines, Payments)
                 SalesReturns (+ Lines) of these invoices
                 BikeDeliveries (+ answers)
                 SalesWarrantyRecords (+ parts)
    Registration RegistrationProfiles (any status) with their
                 fee entries, payments, completions, deliveries
    Customer     CustomerFiles made by the invoices, with their
    files        name transfers and fees
                 (opening files, not made by a sale, are kept)
    In-House EMI EmiAgreements (+ instalments, agreement
                 paper, checks taken), EmiCollections (+ lines)
    Used bikes   UsedBikes taken back on these sales' returns, with
                 their make-ready costs (UBC) and their sales (UBS)
                 (Resale & Exchange Shop)
    EMI claims   EmiClaimSheets (+ lines) holding these sales,
                 EmiClaimCollections (+ lines) of those sheets
    Accounts     VoucherEntries of all of the above; their
                 Receipt / Journal / Payment Vouchers;
                 Check / MFS / POS / EMI reconciliation rows of
                 the receipts (for MFS / POS / EMI also settled
                 ones, with their settlement vouchers)
    Stock        StockMovements / StockAllocations, VatRegister
    History      ActivityHistories of the deleted documents;
                 document print logs of the invoices
  PUTS BACK :
    StockBatches   quantity on hand, quantity out and value
    MotorBikeUnits Sold -> InStock
    Bookings / SalesQuotations converted to these invoices :
                   Converted -> Open (they are kept)

  KEPT : customers, products, bikes, purchases, bookings,
  quotations, EMI plans, registration setup, Sales Invoices -
  SP / AC and everything of them.

  STOPS, CHANGING NOTHING, when :
    - a check of a receipt is already cleared / dishonoured
    - a settlement voucher, an EMI claim sheet, an EMI claim
      collection or a registration payment also holds something
      that is not one of these sales
    - a Price Adjustment was released by an invoice
    - anything else still refers to a deleted number after the
      delete
  The message says what stopped it : tell Claude.

  Numbers : the next MB invoice is ...-00001 again; the other
  counters (returns, receipt / journal / payment vouchers, claim
  sheets, claim adjustments) go back to the highest number still
  in use.

  One transaction : any error and nothing changes.
  TAKE A BACKUP FIRST (pg_dump). Run the whole script (F5).
  Safe to run again (the second time it finds nothing).
  ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_ids      bigint[];
    v_line_ids bigint[];
    v_unit_ids bigint[];
    v_nos      text[];
    v_rvs      text[];
    v_rv_ids   bigint[];
    v_docs     text[];
    v_like     text[];
    v_file_ids bigint[];
    v_reg_ids  bigint[];
    v_jvs      text[];
    v_ret_ids  bigint[];
    v_ret_nos  text[] := ARRAY[]::text[];
    v_agr_ids  bigint[];
    v_sheet_ids bigint[];
    v_ecc_ids  bigint[];
    v_pay_ids  bigint[];
    v_ub_ids   bigint[];
    v_jv_nos   text[] := ARRAY[]::text[];
    v_pv_nos   text[] := ARRAY[]::text[];
    v_more     text[];
    v_stock    text[];
    v_tab      text;
    v_set      text[];
    v_bad      text;
    v_hits     bigint;
    v_col      record;
    n          integer;
BEGIN
    -- ---------- Never on a client's live database ----------
    IF upper(current_database()) IN ('APPCORE_TW_MOTOZONE', 'APPCORE_TW_MOTOCORNER') THEN
        RAISE EXCEPTION 'This is a client''s live database (%) : the test wipe is not run here. Nothing changed.', current_database();
    END IF;

    -- ---------- The invoices ----------
    SELECT array_agg(h."SalesInvoiceId"),
           array_agg(h."InvoiceNo") FILTER (WHERE COALESCE(h."InvoiceNo", '') <> ''),
           array_agg(h."ReceiptVoucherNo") FILTER (WHERE COALESCE(h."ReceiptVoucherNo", '') <> '')
    INTO   v_ids, v_nos, v_rvs
    FROM   public."SalesInvoicesMb" h;

    IF v_ids IS NULL THEN
        RAISE NOTICE 'No MB sales invoices - nothing to do.';
        RETURN;
    END IF;

    v_nos  := COALESCE(v_nos, ARRAY[]::text[]);
    v_rvs  := COALESCE(v_rvs, ARRAY[]::text[]);

    -- Registration reversal journals of cancelled invoices
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'SalesInvoicesMb'
               AND   column_name = 'RegistrationReversalNo') THEN
        EXECUTE 'SELECT array_agg("RegistrationReversalNo") FROM public."SalesInvoicesMb" WHERE COALESCE("RegistrationReversalNo", '''') <> '''''
        INTO v_jvs;
    END IF;

    v_jvs  := COALESCE(v_jvs, ARRAY[]::text[]);
    v_docs := v_nos || v_rvs || v_jvs;

    -- SIMB-.../1 (customer files) and REG-SIMB-.../1 (registration
    -- profiles)
    SELECT array_agg(p) INTO v_like
    FROM  (SELECT x || '/%' AS p FROM unnest(v_nos) x
           UNION ALL
           SELECT 'REG-' || x || '/%' FROM unnest(v_nos) x) q;
    v_like := COALESCE(v_like, ARRAY[]::text[]);

    RAISE NOTICE 'Invoices to delete (%): %', cardinality(v_nos), array_to_string(v_nos, ', ');
    RAISE NOTICE 'Receipt vouchers to delete (%): %', cardinality(v_rvs), array_to_string(v_rvs, ', ');

    SELECT array_agg(l."SalesInvoiceLineId"), array_agg(l."MotorBikeUnitId") FILTER (WHERE l."MotorBikeUnitId" IS NOT NULL)
    INTO   v_line_ids, v_unit_ids
    FROM   public."SalesInvoicesMbLines" l
    WHERE  l."SalesInvoiceId" = ANY (v_ids);

    v_line_ids := COALESCE(v_line_ids, ARRAY[]::bigint[]);
    v_unit_ids := COALESCE(v_unit_ids, ARRAY[]::bigint[]);

    IF to_regclass('public."CustomerFiles"') IS NOT NULL THEN
        SELECT array_agg(f."CustomerFileId")
        INTO   v_file_ids
        FROM   public."CustomerFiles" f
        WHERE  f."SalesInvoiceNo" = ANY (v_nos) OR f."CustomerFileNo" LIKE ANY (v_like);
    END IF;

    v_file_ids := COALESCE(v_file_ids, ARRAY[]::bigint[]);

    IF to_regclass('public."RegistrationProfiles"') IS NOT NULL THEN
        SELECT array_agg(p."RegistrationProfileId")
        INTO   v_reg_ids
        FROM   public."RegistrationProfiles" p
        WHERE  p."SalesInvoiceNo" = ANY (v_nos) OR p."ProfileNo" LIKE ANY (v_like)
        OR     p."SalesInvoiceId" = ANY (v_ids)
        OR     p."CustomerFileId" = ANY (v_file_ids);
    END IF;

    v_reg_ids := COALESCE(v_reg_ids, ARRAY[]::bigint[]);

    -- ---------- Everything else the sales made ----------

    -- Sales returns of the invoices
    IF to_regclass('public."SalesReturns"') IS NOT NULL THEN
        SELECT array_agg(DISTINCT r."SalesReturnId"),
               array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> '')
        INTO   v_ret_ids, v_ret_nos
        FROM   public."SalesReturns" r
        CROSS  JOIN LATERAL (VALUES (r."ReturnNo"), (r."VoucherNo")) x(no)
        WHERE  r."SalesInvoiceNo" = ANY (v_nos);
    END IF;

    v_ret_ids := COALESCE(v_ret_ids, ARRAY[]::bigint[]);
    v_ret_nos := COALESCE(v_ret_nos, ARRAY[]::text[]);

    -- In-House EMI : the agreements, and the receipts of their
    -- collections
    IF to_regclass('public."EmiAgreements"') IS NOT NULL THEN
        SELECT array_agg(a."EmiAgreementId")
        INTO   v_agr_ids
        FROM   public."EmiAgreements" a
        WHERE  a."InvoiceNo" = ANY (v_nos);
    END IF;

    v_agr_ids := COALESCE(v_agr_ids, ARRAY[]::bigint[]);

    IF to_regclass('public."EmiCollections"') IS NOT NULL AND cardinality(v_agr_ids) > 0 THEN
        SELECT array_agg(DISTINCT c."CollectionNo")
        INTO   v_more
        FROM   public."EmiCollections" c
        WHERE  c."EmiAgreementId" = ANY (v_agr_ids) AND COALESCE(c."CollectionNo", '') <> '';

        v_rvs := v_rvs || COALESCE(v_more, ARRAY[]::text[]);

        -- the Journal Voucher that charged the interest and the late
        -- penalty to the customer (EmiCollections_ChargeVoucher.sql)
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE  table_schema = 'public' AND table_name = 'EmiCollections' AND column_name = 'ChargeVoucherNo') THEN
            EXECUTE 'SELECT array_agg(DISTINCT c."ChargeVoucherNo")
                     FROM   public."EmiCollections" c
                     WHERE  c."EmiAgreementId" = ANY ($1) AND length(trim(COALESCE(c."ChargeVoucherNo", $2))) > 0'
            INTO v_more USING v_agr_ids, ''::text;

            v_jv_nos := v_jv_nos || COALESCE(v_more, ARRAY[]::text[]);
        END IF;
    END IF;

    -- EMI claims : the sheets holding these sales, the collections
    -- of those sheets
    IF to_regclass('public."EmiClaimSheets"') IS NOT NULL
       AND to_regclass('public."EmiClaimSheetLines"') IS NOT NULL THEN
        SELECT array_agg(DISTINCT l."EmiClaimSheetId")
        INTO   v_sheet_ids
        FROM   public."EmiClaimSheetLines" l
        WHERE  l."InvoiceNo" = ANY (v_nos);
    END IF;

    v_sheet_ids := COALESCE(v_sheet_ids, ARRAY[]::bigint[]);

    IF cardinality(v_sheet_ids) > 0 THEN
        SELECT string_agg(DISTINCT s."SheetNo" || ' (' || l."InvoiceNo" || ')', ', ')
        INTO   v_bad
        FROM   public."EmiClaimSheetLines" l
        JOIN   public."EmiClaimSheets" s ON s."EmiClaimSheetId" = l."EmiClaimSheetId"
        WHERE  l."EmiClaimSheetId" = ANY (v_sheet_ids)
        AND    NOT (l."InvoiceNo" = ANY (v_nos));

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'EMI claim sheet(s) also hold sales that are not MB invoices : % - nothing changed. Tell Claude.', v_bad;
        END IF;

        -- the journals of the cuts and of Close Balance (ECA-...)
        SELECT array_agg(DISTINCT x)
        INTO   v_more
        FROM  (SELECT trim(regexp_split_to_table(s."CutVoucherNos", ',')) AS x
               FROM   public."EmiClaimSheets" s WHERE s."EmiClaimSheetId" = ANY (v_sheet_ids)
               UNION ALL
               SELECT s."CloseVoucherNo" FROM public."EmiClaimSheets" s WHERE s."EmiClaimSheetId" = ANY (v_sheet_ids)
               UNION ALL
               SELECT l."CutVoucherNo" FROM public."EmiClaimSheetLines" l WHERE l."EmiClaimSheetId" = ANY (v_sheet_ids)) q
        WHERE  COALESCE(x, '') <> '';

        v_jv_nos := v_jv_nos || COALESCE(v_more, ARRAY[]::text[]);

        IF to_regclass('public."EmiClaimCollections"') IS NOT NULL
           AND to_regclass('public."EmiClaimCollectionLines"') IS NOT NULL THEN
            SELECT array_agg(DISTINCT l."EmiClaimCollectionId")
            INTO   v_ecc_ids
            FROM   public."EmiClaimCollectionLines" l
            WHERE  l."EmiClaimSheetId" = ANY (v_sheet_ids);
        END IF;
    END IF;

    v_ecc_ids := COALESCE(v_ecc_ids, ARRAY[]::bigint[]);

    IF cardinality(v_ecc_ids) > 0 THEN
        SELECT string_agg(DISTINCT c."CollectionNo" || ' (' || l."SheetNo" || ')', ', ')
        INTO   v_bad
        FROM   public."EmiClaimCollectionLines" l
        JOIN   public."EmiClaimCollections" c ON c."EmiClaimCollectionId" = l."EmiClaimCollectionId"
        WHERE  l."EmiClaimCollectionId" = ANY (v_ecc_ids)
        AND    NOT (l."EmiClaimSheetId" = ANY (v_sheet_ids));

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'EMI claim collection(s) also hold other claim sheets : % - nothing changed. Tell Claude.', v_bad;
        END IF;

        -- a collection is a Receipt Voucher (Bank / Cash) or a
        -- Journal Voucher (Adjust with Supplier)
        SELECT array_agg(DISTINCT c."CollectionNo")
        INTO   v_more
        FROM   public."EmiClaimCollections" c
        WHERE  c."EmiClaimCollectionId" = ANY (v_ecc_ids) AND COALESCE(c."CollectionNo", '') <> '';

        v_rvs    := v_rvs || COALESCE(v_more, ARRAY[]::text[]);
        v_jv_nos := v_jv_nos || COALESCE(v_more, ARRAY[]::text[]);
    END IF;

    -- Registration : fee entries, payments, completions
    IF cardinality(v_reg_ids) > 0 THEN
        IF to_regclass('public."RegistrationFeeEntries"') IS NOT NULL THEN
            SELECT array_agg(DISTINCT f."VoucherNo") FILTER (WHERE f."VoucherType" = 'Receipt'),
                   array_agg(DISTINCT f."VoucherNo") FILTER (WHERE f."VoucherType" = 'Payment'),
                   array_agg(DISTINCT f."VoucherNo") FILTER (WHERE f."VoucherType" NOT IN ('Receipt', 'Payment'))
            INTO   v_more, v_set, v_like
            FROM   public."RegistrationFeeEntries" f
            WHERE  f."RegistrationProfileId" = ANY (v_reg_ids) AND COALESCE(f."VoucherNo", '') <> '';

            v_rvs    := v_rvs || COALESCE(v_more, ARRAY[]::text[]);
            v_pv_nos := v_pv_nos || COALESCE(v_set, ARRAY[]::text[]);
            v_jv_nos := v_jv_nos || COALESCE(v_like, ARRAY[]::text[]);
        END IF;

        IF to_regclass('public."RegistrationPayments"') IS NOT NULL
           AND to_regclass('public."RegistrationPaymentLines"') IS NOT NULL THEN
            SELECT array_agg(DISTINCT l."PaymentId")
            INTO   v_pay_ids
            FROM   public."RegistrationPaymentLines" l
            WHERE  l."RegistrationProfileId" = ANY (v_reg_ids);

            v_pay_ids := COALESCE(v_pay_ids, ARRAY[]::bigint[]);

            SELECT string_agg(DISTINCT p."Code" || ' (' || l."ProfileNo" || ')', ', ')
            INTO   v_bad
            FROM   public."RegistrationPaymentLines" l
            JOIN   public."RegistrationPayments" p ON p."PaymentId" = l."PaymentId"
            WHERE  l."PaymentId" = ANY (v_pay_ids)
            AND    NOT (l."RegistrationProfileId" = ANY (v_reg_ids));

            IF v_bad IS NOT NULL THEN
                RAISE EXCEPTION 'Registration payment(s) also hold profiles that are not of these sales : % - nothing changed. Tell Claude.', v_bad;
            END IF;

            SELECT array_agg(DISTINCT p."PaymentVoucherNo")
            INTO   v_more
            FROM   public."RegistrationPayments" p
            WHERE  p."PaymentId" = ANY (v_pay_ids) AND COALESCE(p."PaymentVoucherNo", '') <> '';

            v_pv_nos := v_pv_nos || COALESCE(v_more, ARRAY[]::text[]);
        END IF;

        IF to_regclass('public."RegistrationCompletions"') IS NOT NULL THEN
            SELECT array_agg(DISTINCT c."JournalVoucherNo")
            INTO   v_more
            FROM   public."RegistrationCompletions" c
            WHERE  c."RegistrationProfileId" = ANY (v_reg_ids) AND COALESCE(c."JournalVoucherNo", '') <> '';

            v_jv_nos := v_jv_nos || COALESCE(v_more, ARRAY[]::text[]);
        END IF;
    END IF;

    v_pay_ids := COALESCE(v_pay_ids, ARRAY[]::bigint[]);

    -- Customer files : the fees (due = Journal Voucher, paid =
    -- Receipt Voucher)
    IF cardinality(v_file_ids) > 0 AND to_regclass('public."CustomerFileFees"') IS NOT NULL THEN
        SELECT array_agg(DISTINCT f."DueVoucherNo") FILTER (WHERE COALESCE(f."DueVoucherNo", '') <> ''),
               array_agg(DISTINCT f."ReceiptVoucherNo") FILTER (WHERE COALESCE(f."ReceiptVoucherNo", '') <> '')
        INTO   v_more, v_set
        FROM   public."CustomerFileFees" f
        WHERE  f."CustomerFileId" = ANY (v_file_ids);

        v_jv_nos := v_jv_nos || COALESCE(v_more, ARRAY[]::text[]);
        v_rvs    := v_rvs || COALESCE(v_set, ARRAY[]::text[]);
    END IF;

    -- v_like was borrowed above : set it again
    SELECT array_agg(p) INTO v_like
    FROM  (SELECT x || '/%' AS p FROM unnest(v_nos) x
           UNION ALL
           SELECT 'REG-' || x || '/%' FROM unnest(v_nos) x) q;
    v_like := COALESCE(v_like, ARRAY[]::text[]);

    -- Vouchers cancelled earlier whose document is gone already
    -- (a Registration Completed taken back, for example) : the
    -- cancel reason starts with the profile / file number
    FOREACH v_tab IN ARRAY ARRAY['ReceiptVoucher', 'JournalVoucher', 'PaymentVoucher']
    LOOP
        IF to_regclass(format('public.%I', v_tab)) IS NOT NULL
           AND EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_schema = 'public' AND table_name = v_tab
                       AND   column_name = 'CancelReason') THEN
            EXECUTE format('SELECT array_agg(DISTINCT "VoucherNo") FROM public.%I
                            WHERE length("VoucherNo") > 0 AND "CancelReason" LIKE ANY ($1)', v_tab)
            INTO v_more USING v_like;

            v_more := COALESCE(v_more, ARRAY[]::text[]);

            IF v_tab = 'ReceiptVoucher' THEN
                v_rvs := v_rvs || v_more;
            ELSIF v_tab = 'JournalVoucher' THEN
                v_jv_nos := v_jv_nos || v_more;
            ELSE
                v_pv_nos := v_pv_nos || v_more;
            END IF;
        END IF;
    END LOOP;

    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_rvs    FROM unnest(v_rvs) x;
    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_jv_nos FROM unnest(v_jv_nos) x;
    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_pv_nos FROM unnest(v_pv_nos) x;

    v_stock := v_nos || v_ret_nos;
    v_docs  := v_nos || v_rvs || v_jvs || v_ret_nos || v_jv_nos || v_pv_nos;

    -- Resale & Exchange Shop : the used bikes taken back on these
    -- sales' returns, the numbers of their make-ready costs (UBC)
    -- and of their sales (UBS)
    IF to_regclass('public."UsedBikes"') IS NOT NULL THEN
        SELECT array_agg(u."UsedBikeId")
        INTO   v_ub_ids
        FROM   public."UsedBikes" u
        WHERE  u."MotorBikeUnitId" = ANY (v_unit_ids) OR u."SourceNo" = ANY (v_ret_nos);
    END IF;

    v_ub_ids := COALESCE(v_ub_ids, ARRAY[]::bigint[]);

    IF cardinality(v_ub_ids) > 0 THEN
        IF to_regclass('public."UsedBikeCosts"') IS NOT NULL THEN
            SELECT array_agg(DISTINCT c."CostNo")
            INTO   v_more
            FROM   public."UsedBikeCosts" c
            WHERE  c."UsedBikeId" = ANY (v_ub_ids) AND COALESCE(c."CostNo", '') <> '';

            v_docs := v_docs || COALESCE(v_more, ARRAY[]::text[]);
        END IF;

        IF to_regclass('public."UsedBikeSales"') IS NOT NULL THEN
            SELECT array_agg(DISTINCT x."SaleNo")
            INTO   v_more
            FROM   public."UsedBikeSales" x
            WHERE  x."UsedBikeId" = ANY (v_ub_ids) AND COALESCE(x."SaleNo", '') <> '';

            v_docs := v_docs || COALESCE(v_more, ARRAY[]::text[]);
        END IF;
    END IF;

    RAISE NOTICE 'Used bikes : %', cardinality(v_ub_ids);

    SELECT array_agg(r."ReceiptVoucherId")
    INTO   v_rv_ids
    FROM   public."ReceiptVoucher" r
    WHERE  r."VoucherNo" = ANY (v_rvs);

    v_rv_ids := COALESCE(v_rv_ids, ARRAY[]::bigint[]);

    RAISE NOTICE 'Sales returns : %   EMI agreements : %   EMI claim sheets : %   EMI claim collections : %',
        cardinality(v_ret_ids), cardinality(v_agr_ids), cardinality(v_sheet_ids), cardinality(v_ecc_ids);
    RAISE NOTICE 'Registration profiles : %   Registration payments : %   Customer files : %',
        cardinality(v_reg_ids), cardinality(v_pay_ids), cardinality(v_file_ids);
    RAISE NOTICE 'All receipt vouchers (%): %', cardinality(v_rvs), array_to_string(v_rvs, ', ');
    RAISE NOTICE 'Journal vouchers (%): %', cardinality(v_jv_nos), array_to_string(v_jv_nos, ', ');
    RAISE NOTICE 'Payment vouchers (%): %', cardinality(v_pv_nos), array_to_string(v_pv_nos, ', ');

    -- ---------- Guards ----------

    IF cardinality(v_reg_ids) > 0 THEN
        FOR v_col IN
            SELECT c.table_name
            FROM   information_schema.columns c
            JOIN   information_schema.tables t
                   ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
            WHERE  c.table_schema = 'public'
            AND    c.column_name = 'RegistrationProfileId'
            AND    c.table_name NOT IN ('RegistrationProfiles', 'RegistrationFeeEntries', 'RegistrationPaymentLines',
                                        'RegistrationCompletions', 'RegistrationDeliveries')
        LOOP
            EXECUTE format('SELECT count(*) FROM public.%I WHERE "RegistrationProfileId" = ANY ($1)', v_col.table_name)
            INTO v_hits USING v_reg_ids;

            IF v_hits > 0 THEN
                RAISE EXCEPTION '% row(s) of % still use these registration profiles - nothing changed. Tell Claude.',
                    v_hits, v_col.table_name;
            END IF;
        END LOOP;
    END IF;

    -- Reconciliation rows of the receipts : Pending ones go with
    -- the receipt; a settled / rejected one stops the script
    FOREACH v_tab IN ARRAY ARRAY['Check', 'Mfs', 'Pos', 'Emi']
    LOOP
        IF to_regclass(format('public.%I', v_tab || 'Reconciliations')) IS NULL
           OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = v_tab || 'Reconciliations'
                          AND   column_name = 'SourceVoucherNo')
           OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = v_tab || 'Reconciliations'
                          AND   column_name = 'Status') THEN
            CONTINUE;
        END IF;

        IF v_tab <> 'Check'
           AND to_regclass(format('public.%I', v_tab || 'ReconciliationHistory')) IS NOT NULL
           AND to_regclass(format('public.%I', v_tab || 'ReconciliationVouchers')) IS NOT NULL
           AND to_regclass(format('public.%I', v_tab || 'ReconciliationVoucherLines')) IS NOT NULL
           AND (SELECT count(*) FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = v_tab || 'Reconciliations'
                AND   column_name IN ('SettlementVoucherNo', 'RejectVoucherNo')) = 2 THEN

            -- MFS / POS / EMI : a settled or rejected row goes too,
            -- with its settlement / reject voucher and that
            -- voucher's journal (also vouchers reversed earlier)
            EXECUTE format('SELECT array_agg(DISTINCT x)
                            FROM  (SELECT r."SettlementVoucherNo" AS x FROM public.%1$I r WHERE r."SourceVoucherNo" = ANY ($1)
                                   UNION ALL
                                   SELECT r."RejectVoucherNo" FROM public.%1$I r WHERE r."SourceVoucherNo" = ANY ($1)
                                   UNION ALL
                                   SELECT h."VoucherNo" FROM public.%2$I h JOIN public.%1$I r ON r.%3$I = h.%3$I
                                   WHERE  r."SourceVoucherNo" = ANY ($1)) q
                            WHERE COALESCE(x, '''') <> ''''',
                           v_tab || 'Reconciliations', v_tab || 'ReconciliationHistory', v_tab || 'ReconciliationId')
            INTO v_set USING v_rvs;

            v_set := COALESCE(v_set, ARRAY[]::text[]);

            -- a voucher that also settled a receipt of something else
            -- (not a sale deleted here) : stop
            EXECUTE format('SELECT string_agg(DISTINCT x, '', '')
                            FROM  (SELECT r."SourceVoucherNo" AS x FROM public.%1$I r
                                   WHERE  (r."SettlementVoucherNo" = ANY ($2) OR r."RejectVoucherNo" = ANY ($2))
                                   UNION ALL
                                   SELECT r."SourceVoucherNo" FROM public.%2$I h JOIN public.%1$I r ON r.%3$I = h.%3$I
                                   WHERE  h."VoucherNo" = ANY ($2)) q
                            WHERE NOT (x = ANY ($1))',
                           v_tab || 'Reconciliations', v_tab || 'ReconciliationHistory', v_tab || 'ReconciliationId')
            INTO v_bad USING v_rvs, v_set;

            IF v_bad IS NOT NULL THEN
                RAISE EXCEPTION '% reconciliation voucher(s) % also hold other receipts : % - nothing changed. Tell Claude.',
                    upper(v_tab), array_to_string(v_set, ', '), v_bad;
            END IF;

            IF cardinality(v_set) > 0 THEN
                RAISE NOTICE '% reconciliation vouchers to delete : %', upper(v_tab), array_to_string(v_set, ', ');

                EXECUTE format('DELETE FROM public.%1$I l USING public.%2$I v
                                WHERE l.%3$I = v.%3$I AND v."VoucherNo" = ANY ($1)',
                               v_tab || 'ReconciliationVoucherLines', v_tab || 'ReconciliationVouchers',
                               v_tab || 'ReconciliationVoucherId')
                USING v_set;

                EXECUTE format('DELETE FROM public.%I WHERE "VoucherNo" = ANY ($1)', v_tab || 'ReconciliationVouchers')
                USING v_set;

                IF to_regclass(format('public.%I', v_tab || 'AutoSettlementRuns')) IS NOT NULL
                   AND EXISTS (SELECT 1 FROM information_schema.columns
                               WHERE table_schema = 'public' AND table_name = v_tab || 'AutoSettlementRuns'
                               AND   column_name = 'VoucherNo') THEN
                    EXECUTE format('DELETE FROM public.%I WHERE "VoucherNo" = ANY ($1)', v_tab || 'AutoSettlementRuns')
                    USING v_set;
                END IF;

                -- their journals go with the invoice journals below
                v_docs := v_docs || v_set;
            END IF;
        ELSE
            EXECUTE format('SELECT string_agg("SourceVoucherNo" || '' ('' || "Status" || '')'', '', '')
                            FROM public.%I WHERE "SourceVoucherNo" = ANY ($1) AND "Status" <> ''Pending''',
                           v_tab || 'Reconciliations')
            INTO v_bad USING v_rvs;

            IF v_bad IS NOT NULL THEN
                RAISE EXCEPTION '% reconciliation already done for : % - undo it first. Nothing changed.', upper(v_tab), v_bad;
            END IF;
        END IF;

        -- the activity history of the rows
        EXECUTE format('DELETE FROM public."ActivityHistories" a USING public.%I r
                        WHERE a."EntityName" = $2 AND a."EntityId" = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                       v_tab || 'Reconciliations', v_tab || 'ReconciliationId')
        USING v_rvs, v_tab || 'Reconciliations';

        IF to_regclass(format('public.%I', v_tab || 'ReconciliationHistory')) IS NOT NULL THEN
            EXECUTE format('DELETE FROM public.%I h USING public.%I r
                            WHERE h.%I = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                           v_tab || 'ReconciliationHistory', v_tab || 'Reconciliations',
                           v_tab || 'ReconciliationId', v_tab || 'ReconciliationId')
            USING v_rvs;
        END IF;

        EXECUTE format('DELETE FROM public.%I WHERE "SourceVoucherNo" = ANY ($1)', v_tab || 'Reconciliations')
        USING v_rvs;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '% reconciliation rows : %', upper(v_tab), n;
    END LOOP;

    -- Any table (other than the ones cleaned here) pointing at the
    -- files or receipt payments by id
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.column_name IN ('CustomerFileId', 'ReceiptVoucherId', 'ReceiptVoucherPaymentId')
        AND    c.table_name NOT IN ('CustomerFiles', 'ReceiptVoucher', 'ReceiptVoucherPayments', 'ReceiptVoucherLines', 'SalesInvoicesMb', 'RegistrationProfiles',
                                    'CustomerFileNameTransfers', 'CustomerFileFees')
    LOOP
        IF v_col.column_name = 'CustomerFileId' THEN
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_file_ids;
        ELSIF v_col.column_name = 'ReceiptVoucherId' THEN
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_rv_ids;
        ELSE
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I IN (SELECT "ReceiptVoucherPaymentId" FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY ($1))',
                           v_col.table_name, v_col.column_name)
            INTO v_hits USING v_rv_ids;
        END IF;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still use these customer files / receipts - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    IF to_regclass('public."PriceAdjustmentReleases"') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public."PriceAdjustmentReleases" WHERE "SourceNo" = ANY (v_nos)) THEN
        RAISE EXCEPTION 'An invoice released a Price Adjustment - nothing changed. Tell Claude.';
    END IF;

    -- ---------- Stock back to the batches ----------

    CREATE TEMP TABLE tmp_si_back ON COMMIT DROP AS
    SELECT m."StockBatchId" AS batch_id,
           sum(m."QuantityOut" - m."QuantityIn") AS qty,
           sum(CASE WHEN m."QuantityOut" > 0 THEN m."Value" ELSE -m."Value" END) AS val
    FROM   public."StockMovements" m
    WHERE  m."DocumentNo" = ANY (v_stock)
    GROUP  BY m."StockBatchId";

    UPDATE public."StockBatches" b
    SET    "QuantityOnHand" = b."QuantityOnHand" + t.qty,
           "QuantityOut"    = b."QuantityOut" - t.qty,
           "RemainingValue" = b."RemainingValue" + t.val,
           "Status"         = CASE WHEN b."Status" = 'Closed' AND b."QuantityOnHand" + t.qty > 0 THEN 'OnHand' ELSE b."Status" END,
           "ModifiedDate"   = now()
    FROM   tmp_si_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockBatches given back : %', n;

    DELETE FROM public."StockMovements" WHERE "DocumentNo" = ANY (v_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockMovements : %', n;

    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        DELETE FROM public."StockAllocations"
        WHERE  "DocumentId" = ANY (v_ids) AND "DocumentLineId" = ANY (v_line_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockAllocations : %', n;
    END IF;

    -- ---------- Bikes back in stock ----------

    IF cardinality(v_unit_ids) > 0 THEN
        UPDATE public."MotorBikeUnits"
        SET    "Status" = 'InStock', "ModifiedDate" = now()
        WHERE  "MotorBikeUnitId" = ANY (v_unit_ids)
        AND    "Status" <> 'InStock';
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MotorBikeUnits back in stock : %', n;
    END IF;

    -- ---------- Journals, VAT, receipts ----------

    DELETE FROM public."VoucherEntries" WHERE "VoucherNo" = ANY (v_docs);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VoucherEntries : %', n;

    DELETE FROM public."VatRegister" WHERE "DocumentNo" = ANY (v_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VatRegister : %', n;

    IF cardinality(v_rv_ids) > 0 THEN
        DELETE FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ReceiptVoucherPayments : %', n;

        IF to_regclass('public."ReceiptVoucherLines"') IS NOT NULL THEN
            DELETE FROM public."ReceiptVoucherLines" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ReceiptVoucherLines : %', n;
        END IF;

        DELETE FROM public."ReceiptVoucher" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ReceiptVoucher : %', n;
    END IF;

    -- ---------- Journal and Payment Vouchers ----------

    IF cardinality(v_jv_nos) > 0 AND to_regclass('public."JournalVoucher"') IS NOT NULL THEN
        IF to_regclass('public."JournalVoucherLines"') IS NOT NULL THEN
            DELETE FROM public."JournalVoucherLines" l
            USING  public."JournalVoucher" v
            WHERE  l."JournalVoucherId" = v."JournalVoucherId" AND v."VoucherNo" = ANY (v_jv_nos);
        END IF;

        DELETE FROM public."JournalVoucher" WHERE "VoucherNo" = ANY (v_jv_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'JournalVoucher : %', n;
    END IF;

    IF cardinality(v_pv_nos) > 0 AND to_regclass('public."PaymentVoucher"') IS NOT NULL THEN
        IF to_regclass('public."PaymentVoucherPayments"') IS NOT NULL THEN
            DELETE FROM public."PaymentVoucherPayments" l
            USING  public."PaymentVoucher" v
            WHERE  l."PaymentVoucherId" = v."PaymentVoucherId" AND v."VoucherNo" = ANY (v_pv_nos);
        END IF;

        IF to_regclass('public."PaymentVoucherLines"') IS NOT NULL THEN
            DELETE FROM public."PaymentVoucherLines" l
            USING  public."PaymentVoucher" v
            WHERE  l."PaymentVoucherId" = v."PaymentVoucherId" AND v."VoucherNo" = ANY (v_pv_nos);
        END IF;

        DELETE FROM public."PaymentVoucher" WHERE "VoucherNo" = ANY (v_pv_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'PaymentVoucher : %', n;
    END IF;

    -- ---------- In-House EMI ----------

    IF cardinality(v_agr_ids) > 0 THEN
        IF to_regclass('public."EmiCollections"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories" a
            USING  public."EmiCollections" c
            WHERE  a."EntityName" = 'EmiCollections' AND a."EntityId" = c."EmiCollectionId"
            AND    c."EmiAgreementId" = ANY (v_agr_ids);

            IF to_regclass('public."EmiCollectionLines"') IS NOT NULL THEN
                DELETE FROM public."EmiCollectionLines" l
                USING  public."EmiCollections" c
                WHERE  l."EmiCollectionId" = c."EmiCollectionId" AND c."EmiAgreementId" = ANY (v_agr_ids);
            END IF;

            DELETE FROM public."EmiCollections" WHERE "EmiAgreementId" = ANY (v_agr_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'EmiCollections : %', n;
        END IF;

        IF to_regclass('public."EmiAgreementInstalments"') IS NOT NULL THEN
            DELETE FROM public."EmiAgreementInstalments" WHERE "EmiAgreementId" = ANY (v_agr_ids);
        END IF;

        -- the agreement paper and the checks taken (the signatories
        -- of the showrooms are setup : kept)
        IF to_regclass('public."EmiAgreementCheques"') IS NOT NULL THEN
            DELETE FROM public."EmiAgreementCheques" WHERE "EmiAgreementId" = ANY (v_agr_ids);
        END IF;

        IF to_regclass('public."EmiAgreementPapers"') IS NOT NULL THEN
            DELETE FROM public."EmiAgreementPapers" WHERE "EmiAgreementId" = ANY (v_agr_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'EmiAgreementPapers : %', n;
        END IF;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'EmiAgreements' AND "EntityId" = ANY (v_agr_ids);

        DELETE FROM public."EmiAgreements" WHERE "EmiAgreementId" = ANY (v_agr_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'EmiAgreements : %', n;
    END IF;

    -- ---------- EMI claims ----------

    IF cardinality(v_ecc_ids) > 0 THEN
        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'EmiClaimCollections' AND "EntityId" = ANY (v_ecc_ids);

        DELETE FROM public."EmiClaimCollectionLines" WHERE "EmiClaimCollectionId" = ANY (v_ecc_ids);

        DELETE FROM public."EmiClaimCollections" WHERE "EmiClaimCollectionId" = ANY (v_ecc_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'EmiClaimCollections : %', n;
    END IF;

    IF cardinality(v_sheet_ids) > 0 THEN
        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'EmiClaimSheets' AND "EntityId" = ANY (v_sheet_ids);

        DELETE FROM public."EmiClaimSheetLines" WHERE "EmiClaimSheetId" = ANY (v_sheet_ids);

        DELETE FROM public."EmiClaimSheets" WHERE "EmiClaimSheetId" = ANY (v_sheet_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'EmiClaimSheets : %', n;
    END IF;

    -- ---------- Resale & Exchange Shop : used bikes ----------

    IF cardinality(v_ub_ids) > 0 THEN
        IF to_regclass('public."UsedBikeSales"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories" a
            USING  public."UsedBikeSales" x
            WHERE  a."EntityName" = 'UsedBikeSale' AND a."EntityId" = x."UsedBikeSaleId"
            AND    x."UsedBikeId" = ANY (v_ub_ids);

            DELETE FROM public."UsedBikeSales" WHERE "UsedBikeId" = ANY (v_ub_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'UsedBikeSales : %', n;
        END IF;

        IF to_regclass('public."UsedBikeCosts"') IS NOT NULL THEN
            DELETE FROM public."UsedBikeCosts" WHERE "UsedBikeId" = ANY (v_ub_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'UsedBikeCosts : %', n;
        END IF;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'UsedBike' AND "EntityId" = ANY (v_ub_ids);

        DELETE FROM public."UsedBikes" WHERE "UsedBikeId" = ANY (v_ub_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'UsedBikes : %', n;
    END IF;

    -- ---------- Sales returns ----------

    IF cardinality(v_ret_ids) > 0 THEN
        IF to_regclass('public."SalesReturnLines"') IS NOT NULL THEN
            DELETE FROM public."SalesReturnLines" WHERE "SalesReturnId" = ANY (v_ret_ids);
        END IF;

        DELETE FROM public."SalesReturns" WHERE "SalesReturnId" = ANY (v_ret_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesReturns : %', n;
    END IF;

    -- ---------- Registration : what hangs on the profiles ----------

    IF cardinality(v_reg_ids) > 0 THEN
        IF to_regclass('public."RegistrationFeeEntries"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories" a
            USING  public."RegistrationFeeEntries" f
            WHERE  a."EntityName" = 'RegistrationFeeEntries' AND a."EntityId" = f."FeeEntryId"
            AND    f."RegistrationProfileId" = ANY (v_reg_ids);

            DELETE FROM public."RegistrationFeeEntries" WHERE "RegistrationProfileId" = ANY (v_reg_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RegistrationFeeEntries : %', n;
        END IF;

        IF cardinality(v_pay_ids) > 0 THEN
            DELETE FROM public."ActivityHistories"
            WHERE  "EntityName" = 'RegistrationPayments' AND "EntityId" = ANY (v_pay_ids);

            DELETE FROM public."RegistrationPaymentLines" WHERE "PaymentId" = ANY (v_pay_ids);

            DELETE FROM public."RegistrationPayments" WHERE "PaymentId" = ANY (v_pay_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RegistrationPayments : %', n;
        END IF;

        IF to_regclass('public."RegistrationCompletions"') IS NOT NULL THEN
            DELETE FROM public."RegistrationCompletions" WHERE "RegistrationProfileId" = ANY (v_reg_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RegistrationCompletions : %', n;
        END IF;

        IF to_regclass('public."RegistrationDeliveries"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories" a
            USING  public."RegistrationDeliveries" d
            WHERE  a."EntityName" = 'RegistrationDeliveries' AND a."EntityId" = d."DeliveryId"
            AND    d."RegistrationProfileId" = ANY (v_reg_ids);

            DELETE FROM public."RegistrationDeliveries" WHERE "RegistrationProfileId" = ANY (v_reg_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RegistrationDeliveries : %', n;
        END IF;
    END IF;

    -- ---------- Customer files : fees and name transfers ----------

    IF cardinality(v_file_ids) > 0 THEN
        IF to_regclass('public."CustomerFileFees"') IS NOT NULL THEN
            DELETE FROM public."CustomerFileFees" WHERE "CustomerFileId" = ANY (v_file_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'CustomerFileFees : %', n;
        END IF;

        IF to_regclass('public."CustomerFileNameTransfers"') IS NOT NULL THEN
            DELETE FROM public."CustomerFileNameTransfers" WHERE "CustomerFileId" = ANY (v_file_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'CustomerFileNameTransfers : %', n;
        END IF;
    END IF;

    -- ---------- Document print logs of the invoices ----------

    IF to_regclass('public."DocumentPrintLogs"') IS NOT NULL
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'DocumentPrintLogs'
                   AND   column_name = 'InvoiceNo') THEN
        DELETE FROM public."DocumentPrintLogs" WHERE "InvoiceNo" = ANY (v_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'DocumentPrintLogs : %', n;
    END IF;

    -- ---------- Deliveries, warranty, customer files ----------

    IF to_regclass('public."SalesWarrantyRecords"') IS NOT NULL THEN
        IF to_regclass('public."SalesWarrantyRecordParts"') IS NOT NULL THEN
            DELETE FROM public."SalesWarrantyRecordParts" p
            USING  public."SalesWarrantyRecords" r
            WHERE  p."SalesWarrantyRecordId" = r."SalesWarrantyRecordId"
            AND    r."SalesInvoiceNo" = ANY (v_nos);
        END IF;

        DELETE FROM public."SalesWarrantyRecords" WHERE "SalesInvoiceNo" = ANY (v_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesWarrantyRecords : %', n;
    END IF;

    IF to_regclass('public."BikeDeliveries"') IS NOT NULL THEN
        IF to_regclass('public."BikeDeliveryAnswers"') IS NOT NULL THEN
            DELETE FROM public."BikeDeliveryAnswers" a
            USING  public."BikeDeliveries" d
            WHERE  a."BikeDeliveryId" = d."BikeDeliveryId"
            AND    d."SalesInvoiceId" = ANY (v_ids);
        END IF;

        DELETE FROM public."BikeDeliveries" WHERE "SalesInvoiceId" = ANY (v_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'BikeDeliveries : %', n;
    END IF;

    IF cardinality(v_reg_ids) > 0 THEN
        DELETE FROM public."RegistrationProfiles" WHERE "RegistrationProfileId" = ANY (v_reg_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RegistrationProfiles : %', n;
    END IF;

    -- ---------- Bookings / quotations the invoices came from ----------

    FOREACH v_tab IN ARRAY ARRAY['Bookings', 'SalesQuotations']
    LOOP
        IF to_regclass(format('public.%I', v_tab)) IS NOT NULL
           AND (SELECT count(*) FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = v_tab
                AND   column_name IN ('Status', 'SalesInvoiceId', 'SalesInvoiceNo', 'ConvertedDate')) = 4 THEN
            EXECUTE format('UPDATE public.%I
                            SET "Status" = CASE WHEN "Status" = ''Converted'' THEN ''Open'' ELSE "Status" END,
                                "SalesInvoiceId" = NULL, "SalesInvoiceNo" = '''', "ConvertedDate" = NULL
                            WHERE "SalesInvoiceNo" = ANY ($1)', v_tab)
            USING v_nos;
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '% set back to Open : %', v_tab, n;
        END IF;
    END LOOP;

    IF cardinality(v_file_ids) > 0 THEN
        DELETE FROM public."CustomerFiles" WHERE "CustomerFileId" = ANY (v_file_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'CustomerFiles : %', n;
    END IF;

    -- ---------- History ----------

    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'SalesInvoicesMB' AND "EntityId" = ANY (v_ids))
    OR     ("EntityName" = 'CustomerFile' AND "EntityId" = ANY (v_file_ids))
    OR     ("EntityName" = 'RegistrationProfile' AND "EntityId" = ANY (v_reg_ids))
    OR     "ActivityDescription" = ANY (v_docs)
    OR     "ActivityDescription" LIKE ANY (v_like);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ActivityHistories : %', n;

    -- ---------- The invoices ----------

    DELETE FROM public."SalesInvoicesMbPayments" WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesMbPayments : %', n;

    DELETE FROM public."SalesInvoicesMbLines" WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesMbLines : %', n;

    DELETE FROM public."SalesInvoicesMb" WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesMb : %', n;

    -- ---------- Nothing may still refer to them ----------

    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('character varying', 'text', 'character')
    LOOP
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1) OR %I LIKE ANY ($2)',
                       v_col.table_name, v_col.column_name, v_col.column_name)
        INTO v_hits USING v_docs, v_like;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still refer to these invoices / receipts - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    -- ---------- Numbers ----------
    -- Every counter a deleted number came from goes back to the
    -- highest number of that kind still in use (SIMB : no invoice
    -- is left, so the next one is ...-00001 again).

    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        CREATE TEMP TABLE tmp_si_used ON COMMIT DROP AS
        SELECT e."VoucherNo" AS no FROM public."VoucherEntries" e
        UNION
        SELECT h."InvoiceNo" FROM public."SalesInvoicesMb" h
        UNION
        SELECT r."VoucherNo" FROM public."ReceiptVoucher" r;

        IF to_regclass('public."JournalVoucher"') IS NOT NULL THEN
            INSERT INTO tmp_si_used SELECT "VoucherNo" FROM public."JournalVoucher";
        END IF;

        IF to_regclass('public."PaymentVoucher"') IS NOT NULL THEN
            INSERT INTO tmp_si_used SELECT "VoucherNo" FROM public."PaymentVoucher";
        END IF;

        IF to_regclass('public."SalesReturns"') IS NOT NULL THEN
            INSERT INTO tmp_si_used SELECT "ReturnNo" FROM public."SalesReturns";
        END IF;

        IF to_regclass('public."EmiClaimSheets"') IS NOT NULL THEN
            INSERT INTO tmp_si_used SELECT "SheetNo" FROM public."EmiClaimSheets";
        END IF;

        -- the prefixes of the deleted numbers (SIMB, RV, JV, ...)
        SELECT array_agg(DISTINCT substring(x FROM '^([A-Za-z]+)-'))
        INTO   v_more
        FROM   unnest(v_docs || ARRAY['SIMB-0']) x
        WHERE  substring(x FROM '^([A-Za-z]+)-') IS NOT NULL;

        UPDATE public."VoucherSequences" s
        SET    "LastNumber"   = COALESCE(
                   (
                       SELECT max(substring(d.no FROM '([0-9]+)$')::integer)
                       FROM   tmp_si_used d
                       WHERE  d.no LIKE s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                                       || lpad(s."PeriodMonth"::text, 2, '0') || '-%'
                       AND    d.no ~ '[0-9]+$'
                   ), 0),
               "ModifiedDate" = now()
        WHERE  s."Prefix" = ANY (v_more);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters set back (%) : %', array_to_string(v_more, ', '), n;
    END IF;

    RAISE NOTICE 'Done : all MB sales and everything they made are deleted, bikes and stock back, numbers set back.';
END $$;

-- Check : nothing of the MB sales is left
SELECT count(*) AS "MB invoices left" FROM public."SalesInvoicesMb";

COMMIT;
