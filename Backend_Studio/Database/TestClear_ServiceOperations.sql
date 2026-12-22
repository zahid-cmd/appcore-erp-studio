ROLLBACK;

/*===============================================================
  TestClear_ServiceOperations.sql   (owner 2026-11-30)

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  Clears the workshop TEST DATA so that the stock it used is
  free again.

  DELETES (every row) :
    Job Cards            with complaints, observations, services,
                         parts, work entries, technicians,
                         checklist, status history
    Service Estimates    with lines and observations
    Parts                Requisitions, Parts Issues (WPI / MIS),
                         Parts Returns
    Outsourcing          outsourced parts and outside works of the
                         job cards
    Counter sales        Sales Invoices - Spare Parts (+ lines,
    (2026-12-16)         payments), their Sales Returns, warranty
                         records, terms, receipts
    Billing              Service Invoices (+ lines, payments),
                         Service Returns, Free Service Claims
                         (+ the money received from the brand)
    Accounts             the postings of all documents above,
                         their VAT lines, print logs and history
    Outside bikes        the bikes not sold by us that a job card
                         kept (New Job), with their service schedule
                         (2026-12-06)

  PUTS BACK :
    Stock : the parts issued to job cards and the parts sold on
    the counter are on hand again in the warehouse they left. Service schedules taken by a
    job card are open again; service enquiries are "not converted"
    again; membership free services claimed on a job card are
    free again. Number counters start again.

  KEPT :
    All workshop setup (bays, technicians, checklist, workshop
    configuration, observations, diagnoses, outside works list,
    service bikes), customers, the service vehicles of bikes sold
    by us or added by hand, products, stock documents.
    Sales Invoices - MB / AC, their receipts and every other
    voucher : not touched.

  FUND TRANSFERS (2026-12-16) :
    Every Fund Transfer made in a branch of the Service wing
    (wing code ending 02) goes too, with its journal : that is the cash
    of the deleted bills and counter sales sent to the Central
    Cash (Daily Cash Remittance). Without this the branch cash
    stays below zero. Fund Transfers of other branches stay.

  RECEIPTS (2026-12-16) :
    The Receipt Vouchers of the service bills, the counter sales,
    their due collections and the estimate charges go here too, with their
    journal and their POS / MFS / EMI / check reconciliation rows.
    Run this script ALONE : do NOT run
    TestClear_SalesMb_Resale_Vouchers.sql after it when the Motor
    Bike sales must stay (that script clears them).

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_docs   text[] := ARRAY[]::text[];
    v_more   text[];
    v_types  text[] := ARRAY['WPI', 'WPR', 'MIS', 'SVI', 'SVR', 'SRTN', 'FSC', 'FCL', 'EST', 'JOB', 'PRQ', 'WOP', 'SISP', 'SRSP'];

    -- counter sales (Sales Invoices - Spare Parts)
    v_sp_ids     bigint[] := ARRAY[]::bigint[];
    v_sp_pubs    uuid[]   := ARRAY[]::uuid[];
    v_sp_nos     text[]   := ARRAY[]::text[];
    v_sp_ret_ids bigint[] := ARRAY[]::bigint[];
    v_sp_ret_nos text[]   := ARRAY[]::text[];
    v_sp_stock   text[]   := ARRAY[]::text[];
    v_pair   text[];
    v_tab    text;
    v_col    record;
    v_hits   bigint;
    n        bigint;
    v_rvs    text[] := ARRAY[]::text[];
    v_ft_ids bigint[] := ARRAY[]::bigint[];
    v_ft_nos text[]   := ARRAY[]::text[];
    v_rvid   bigint[];
    v_rec    text[];
    v_used   text[];
    v_a      text;
    v_b      text;

    -- table, column : the receipt a workshop document keeps
    v_receipts text[][] := ARRAY
    [
        ['ServiceInvoices', 'ReceiptVoucherNo'],
        ['ServiceEstimates', 'ChargeReceiptVoucherNo']
    ];

    -- table, number column : the document numbers that go
    v_numbers text[][] := ARRAY
    [
        ['JobCards', 'JobCardNo'],
        ['ServiceEstimates', 'EstimateNo'],
        ['PartsRequisitions', 'RequisitionNo'],
        ['PartsIssues', 'IssueNo'],
        ['PartsIssues', 'MisNo'],
        ['PartsReturns', 'ReturnNo'],
        ['JobCardOutsourcedParts', 'PurchaseNo'],
        ['ServiceInvoices', 'InvoiceNo'],
        ['ServiceReturns', 'ReturnNo'],
        ['FreeServiceClaims', 'ClaimNo'],
        ['FreeServiceClaimReceipts', 'VoucherNo']
    ];

    -- children first
    v_tables text[] := ARRAY
    [
        'PartsReturnAllocations', 'PartsReturnLines', 'PartsReturns',
        'PartsIssueLines', 'PartsIssues',
        'PartsRequisitionLines', 'PartsRequisitions',
        'ServiceInvoicePayments', 'ServiceInvoiceLines', 'ServiceReturns',
        'FreeServiceClaimReceipts', 'FreeServiceClaims', 'ServiceInvoices',
        'ServiceEstimateObservations', 'ServiceEstimateLines', 'ServiceEstimates',
        'JobCardOutsourcedParts',
        'JobCardStatusHistory', 'JobCardChecklist', 'JobCardTechnicians',
        'JobCardWorkEntries', 'JobCardParts', 'JobCardServices',
        'JobCardObservations', 'JobCardComplaints', 'JobCards'
    ];
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). Nothing changed.', current_database();
    END IF;

    -- ===========================================================
    -- 1. The document numbers that go
    -- ===========================================================
    FOREACH v_pair SLICE 1 IN ARRAY v_numbers
    LOOP
        IF to_regclass(format('public.%I', v_pair[1])) IS NOT NULL
           AND EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE  table_schema = 'public' AND table_name = v_pair[1] AND column_name = v_pair[2])
        THEN
            EXECUTE format('SELECT COALESCE(array_agg(DISTINCT %1$I), ARRAY[]::text[]) FROM public.%2$I WHERE COALESCE(%1$I, '''') <> ''''',
                           v_pair[2], v_pair[1])
            INTO v_more;

            v_docs := v_docs || v_more;
        END IF;
    END LOOP;

    RAISE NOTICE 'Workshop documents to delete : %', cardinality(v_docs);

    -- ---------- Counter sales and their returns ----------
    SELECT COALESCE(array_agg(h."SalesInvoiceId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(h."PublicId"), ARRAY[]::uuid[]),
           COALESCE(array_agg(h."InvoiceNo") FILTER (WHERE COALESCE(h."InvoiceNo", '') <> ''), ARRAY[]::text[])
    INTO   v_sp_ids, v_sp_pubs, v_sp_nos
    FROM   public."SalesInvoicesSp" h;

    SELECT COALESCE(array_agg(DISTINCT r."SalesReturnId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> ''), ARRAY[]::text[])
    INTO   v_sp_ret_ids, v_sp_ret_nos
    FROM   public."SalesReturns" r
    CROSS  JOIN LATERAL (VALUES (r."ReturnNo"), (r."VoucherNo")) x(no)
    WHERE  r."SalesInvoiceNo" = ANY (v_sp_nos) OR r."ProductType" = 'SP';

    v_sp_stock := v_sp_nos || v_sp_ret_nos;
    v_docs     := v_docs || v_sp_stock;

    RAISE NOTICE 'Sales Invoices - Spare Parts : %   their returns : %', cardinality(v_sp_ids), cardinality(v_sp_ret_ids);

    -- ===========================================================
    -- 2. Stock back : parts issued (less returned) and parts sold
    --    on the counter (less returned) to the batches
    -- ===========================================================
    IF to_regclass('public."PriceAdjustmentReleases"') IS NOT NULL
       AND to_regclass('public."PriceAdjustmentLines"') IS NOT NULL THEN
        UPDATE public."PriceAdjustmentLines" l
        SET    "ReleasedQuantity" = GREATEST(l."ReleasedQuantity" - t.qty, 0)
        FROM  (SELECT r."PriceAdjustmentLineId" AS line_id, sum(r."Quantity") AS qty
               FROM   public."PriceAdjustmentReleases" r
               WHERE  r."SourceType" = 'Sale' AND r."SourceNo" = ANY (v_sp_nos)
               GROUP  BY r."PriceAdjustmentLineId") t
        WHERE  l."PriceAdjustmentLineId" = t.line_id;

        DELETE FROM public."PriceAdjustmentReleases"
        WHERE  "SourceType" = 'Sale' AND "SourceNo" = ANY (v_sp_nos);
    END IF;

    DROP TABLE IF EXISTS tmp_tc_ws_back;

    CREATE TEMP TABLE tmp_tc_ws_back ON COMMIT DROP AS
    SELECT m."StockBatchId" AS batch_id,
           sum(m."QuantityOut" - m."QuantityIn") AS qty,
           sum(CASE WHEN m."QuantityOut" > 0 THEN m."Value" ELSE -m."Value" END) AS val
    FROM   public."StockMovements" m
    WHERE  m."DocumentType" IN ('WPI', 'WPR')
    OR     m."DocumentNo" = ANY (v_sp_stock)
    GROUP  BY m."StockBatchId";

    UPDATE public."StockBatches" b
    SET    "QuantityOnHand" = b."QuantityOnHand" + t.qty,
           "QuantityOut"    = b."QuantityOut" - t.qty,
           "RemainingValue" = b."RemainingValue" + t.val,
           "Status"         = CASE WHEN b."Status" = 'Closed' AND b."QuantityOnHand" + t.qty > 0 THEN 'OnHand' ELSE b."Status" END,
           "ModifiedDate"   = now()
    FROM   tmp_tc_ws_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches given back : %', n;

    DELETE FROM public."StockMovements"
    WHERE  "DocumentType" IN ('WPI', 'WPR') OR "DocumentNo" = ANY (v_sp_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock movements (workshop + counter sales) : %', n;

    -- (the returns' links to the allocations go first)
    IF to_regclass('public."PartsReturnAllocations"') IS NOT NULL THEN
        DELETE FROM public."PartsReturnAllocations";
    END IF;

    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        DELETE FROM public."StockAllocations"
        WHERE  "DocumentType" IN ('WPI', 'WPR')
        OR     ("DocumentType" = 'SISP' AND "DocumentId" = ANY (v_sp_ids));
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Workshop stock allocations : %', n;
    END IF;

    -- ===========================================================
    -- 2b. The Receipt Vouchers of the bills and of the estimate
    --     charges (2026-12-16) : the one the document keeps, and
    --     every receipt whose journal carries the document number
    --     as its Reference No (due collections). The receipts of
    --     other documents (MB / SP / AC sales, manual) stay.
    -- ===========================================================
    FOREACH v_pair SLICE 1 IN ARRAY v_receipts
    LOOP
        IF to_regclass(format('public.%I', v_pair[1])) IS NOT NULL
           AND EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE  table_schema = 'public' AND table_name = v_pair[1] AND column_name = v_pair[2])
        THEN
            EXECUTE format('SELECT COALESCE(array_agg(DISTINCT %1$I), ARRAY[]::text[]) FROM public.%2$I WHERE COALESCE(%1$I, '''') <> ''''',
                           v_pair[2], v_pair[1])
            INTO v_more;

            v_rvs := v_rvs || v_more;
        END IF;
    END LOOP;

    -- (a counter sale can keep several receipts, comma separated)
    SELECT v_rvs || COALESCE(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_rvs
    FROM  (SELECT trim(regexp_split_to_table(COALESCE(h."ReceiptVoucherNo", ''), ',')) AS x
           FROM   public."SalesInvoicesSp" h) q
    WHERE  COALESCE(x, '') <> '';

    IF cardinality(v_docs) > 0
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE  table_schema = 'public' AND table_name = 'VoucherEntries' AND column_name = 'ReferenceNo')
    THEN
        SELECT v_rvs || COALESCE(array_agg(DISTINCT e."VoucherNo"), ARRAY[]::text[]) INTO v_rvs
        FROM   public."VoucherEntries" e
        WHERE  e."VoucherType" = 'RV'
        AND    e."ReferenceNo" = ANY (v_docs);
    END IF;

    -- only real Receipt Vouchers
    SELECT COALESCE(array_agg(DISTINCT r."VoucherNo"), ARRAY[]::text[]),
           COALESCE(array_agg(DISTINCT r."ReceiptVoucherId"), ARRAY[]::bigint[])
    INTO   v_rvs, v_rvid
    FROM   public."ReceiptVoucher" r
    WHERE  r."VoucherNo" = ANY (v_rvs);

    RAISE NOTICE 'Receipt Vouchers of the workshop documents and counter sales : %', cardinality(v_rvs);

    IF cardinality(v_rvs) > 0 THEN
        -- ---------- their reconciliation rows ----------
        FOREACH v_tab IN ARRAY ARRAY['Pos', 'Mfs', 'Emi', 'Check']
        LOOP
            IF to_regclass(format('public.%I', v_tab || 'Reconciliations')) IS NULL THEN
                CONTINUE;
            END IF;

            IF v_tab = 'Check' THEN
                v_a := 'ClearingVoucherNo';
                v_b := 'DishonourVoucherNo';
            ELSE
                v_a := 'SettlementVoucherNo';
                v_b := 'RejectVoucherNo';
            END IF;

            -- the vouchers made by the reconciliation of these rows
            EXECUTE format('SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
                            FROM  (SELECT r.%4$I AS x FROM public.%1$I r WHERE r."SourceVoucherNo" = ANY ($1)
                                   UNION ALL
                                   SELECT r.%5$I FROM public.%1$I r WHERE r."SourceVoucherNo" = ANY ($1)
                                   UNION ALL
                                   SELECT h."VoucherNo" FROM public.%2$I h JOIN public.%1$I r ON r.%3$I = h.%3$I
                                   WHERE  r."SourceVoucherNo" = ANY ($1)) q
                            WHERE COALESCE(x, '''') <> ''''',
                           v_tab || 'Reconciliations', v_tab || 'ReconciliationHistory', v_tab || 'ReconciliationId', v_a, v_b)
            INTO v_rec USING v_rvs;

            EXECUTE format('DELETE FROM public."ActivityHistories" a USING public.%I r
                            WHERE a."EntityName" = $2 AND a."EntityId" = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                           v_tab || 'Reconciliations', v_tab || 'ReconciliationId')
            USING v_rvs, v_tab || 'Reconciliations';

            EXECUTE format('DELETE FROM public.%I h USING public.%I r
                            WHERE h.%I = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                           v_tab || 'ReconciliationHistory', v_tab || 'Reconciliations',
                           v_tab || 'ReconciliationId', v_tab || 'ReconciliationId')
            USING v_rvs;

            EXECUTE format('DELETE FROM public.%I WHERE "SourceVoucherNo" = ANY ($1)', v_tab || 'Reconciliations')
            USING v_rvs;
            GET DIAGNOSTICS n = ROW_COUNT;

            IF n > 0 THEN
                RAISE NOTICE '% reconciliation rows : %', upper(v_tab), n;
            END IF;

            -- a reconciliation voucher that a kept row still uses stays
            EXECUTE format('SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
                            FROM  (SELECT r.%3$I AS x FROM public.%1$I r WHERE r.%3$I = ANY ($1)
                                   UNION ALL
                                   SELECT r.%4$I FROM public.%1$I r WHERE r.%4$I = ANY ($1)
                                   UNION ALL
                                   SELECT h."VoucherNo" FROM public.%2$I h WHERE h."VoucherNo" = ANY ($1)) q',
                           v_tab || 'Reconciliations', v_tab || 'ReconciliationHistory', v_a, v_b)
            INTO v_used USING v_rec;

            SELECT COALESCE(array_agg(x), ARRAY[]::text[]) INTO v_rec
            FROM   unnest(v_rec) x
            WHERE  NOT (x = ANY (v_used));

            IF cardinality(v_rec) > 0 THEN
                EXECUTE format('DELETE FROM public.%1$I l USING public.%2$I v
                                WHERE l.%3$I = v.%3$I AND v."VoucherNo" = ANY ($1)',
                               v_tab || 'ReconciliationVoucherLines', v_tab || 'ReconciliationVouchers',
                               v_tab || 'ReconciliationVoucherId')
                USING v_rec;

                EXECUTE format('DELETE FROM public.%I WHERE "VoucherNo" = ANY ($1)', v_tab || 'ReconciliationVouchers')
                USING v_rec;

                IF to_regclass(format('public.%I', v_tab || 'AutoSettlementRuns')) IS NOT NULL THEN
                    EXECUTE format('DELETE FROM public.%I WHERE "VoucherNo" = ANY ($1)', v_tab || 'AutoSettlementRuns')
                    USING v_rec;
                END IF;

                DELETE FROM public."VoucherEntries" WHERE "VoucherNo" = ANY (v_rec);
            END IF;
        END LOOP;

        -- deposit slips with no check left on them
        IF to_regclass('public."CheckDepositSlips"') IS NOT NULL
           AND to_regclass('public."CheckReconciliations"') IS NOT NULL THEN
            DELETE FROM public."CheckDepositSlips" s
            WHERE  NOT EXISTS (SELECT 1 FROM public."CheckReconciliations" r WHERE r."DepositSlipId" = s."CheckDepositSlipId");
        END IF;

        -- ---------- journal, lines, payments, vouchers ----------
        DELETE FROM public."VoucherEntries" WHERE "VoucherNo" = ANY (v_rvs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings of the receipts : %', n;

        DELETE FROM public."ReceiptVoucherLines"    WHERE "ReceiptVoucherId" = ANY (v_rvid);
        DELETE FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY (v_rvid);
        DELETE FROM public."ReceiptVoucher"         WHERE "ReceiptVoucherId" = ANY (v_rvid);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receipt Vouchers deleted : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'ReceiptVoucher' AND "EntityId" = ANY (v_rvid);
    END IF;

    -- ===========================================================
    -- 3. Postings, VAT lines, print logs, history
    -- ===========================================================
    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherType" = ANY (v_types) OR "VoucherNo" = ANY (v_docs);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings of the workshop documents : %', n;

    IF to_regclass('public."VatRegister"') IS NOT NULL THEN
        DELETE FROM public."VatRegister"
        WHERE  "DocumentType" = ANY (v_types) OR "DocumentNo" = ANY (v_docs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VAT lines : %', n;
    END IF;

    IF to_regclass('public."DocumentPrintLogs"') IS NOT NULL THEN
        DELETE FROM public."DocumentPrintLogs" WHERE "InvoiceNo" = ANY (v_docs);
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  "Module" = 'Service Operations' AND "EntityName" <> 'Workshop';
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'History rows : %', n;

    -- ===========================================================
    -- 4. Schedules and enquiries are open again
    -- ===========================================================
    IF to_regclass('public."ServiceVehicleSchedules"') IS NOT NULL THEN
        UPDATE public."ServiceVehicleSchedules"
        SET    "Status"       = CASE WHEN "ServiceEnquiryId" IS NOT NULL THEN 'Enquired' ELSE 'Upcoming' END,
               "TakenDate"    = NULL,
               "TakenKm"      = NULL,
               "TakenDocType" = '',
               "TakenDocNo"   = '',
               "ModifiedDate" = now()
        WHERE  "TakenDocNo" = ANY (v_docs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Service schedules open again : %', n;
    END IF;

    IF to_regclass('public."ServiceEnquiries"') IS NOT NULL THEN
        UPDATE public."ServiceEnquiries"
        SET    "IsConverted"      = false,
               "ConvertedDate"    = NULL,
               "ConvertedDocType" = '',
               "ConvertedDocId"   = NULL,
               "ConvertedDocNo"   = ''
        WHERE  "ConvertedDocNo" = ANY (v_docs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Service enquiries not converted again : %', n;
    END IF;

    -- A membership free service claimed on a job card is free
    -- again (the row goes with its job card)
    IF to_regclass('public."MembershipServiceUses"') IS NOT NULL THEN
        DELETE FROM public."MembershipServiceUses"
        WHERE  "JobCardId" IS NOT NULL OR "JobCardNo" = ANY (v_docs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Membership free services free again : %', n;
    END IF;

    -- A membership that took its Last Service from a deleted
    -- service bill has no last service again (2026-12-16)
    IF to_regclass('public."MembershipStatus"') IS NOT NULL
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE  table_schema = 'public' AND table_name = 'MembershipStatus' AND column_name = 'LastServiceSource')
    THEN
        UPDATE public."MembershipStatus"
        SET    "LastServiceDate"   = NULL,
               "LastServiceSource" = ''
        WHERE  "LastServiceSource" = ANY (v_docs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Memberships with no last service again : %', n;
    END IF;

    -- An outside bike (not sold by us) that a job card kept goes
    -- with its job card, its service schedule too (2026-12-06).
    -- A service enquiry made on one of its services stays, without
    -- the link to the schedule.
    IF to_regclass('public."ServiceVehicles"') IS NOT NULL
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE  table_schema = 'public' AND table_name = 'ServiceVehicles' AND column_name = 'SaleDocNo')
    THEN
        DROP TABLE IF EXISTS tmp_tc_ws_bikes;

        CREATE TEMP TABLE tmp_tc_ws_bikes ON COMMIT DROP AS
        SELECT v."ServiceVehicleId" AS id
        FROM   public."ServiceVehicles" v
        WHERE  v."SaleDocType" = 'Job Card'
        AND    v."SaleDocNo" = ANY (v_docs);

        IF to_regclass('public."ServiceEnquiries"') IS NOT NULL THEN
            UPDATE public."ServiceEnquiries" e
            SET    "ServiceVehicleScheduleId" = NULL
            WHERE  e."ServiceVehicleScheduleId" IN
                   (SELECT s."ServiceVehicleScheduleId"
                    FROM   public."ServiceVehicleSchedules" s
                    WHERE  s."ServiceVehicleId" IN (SELECT id FROM tmp_tc_ws_bikes));
        END IF;

        DELETE FROM public."ServiceVehicleSchedules"
        WHERE  "ServiceVehicleId" IN (SELECT id FROM tmp_tc_ws_bikes);

        DELETE FROM public."ServiceVehicles"
        WHERE  "ServiceVehicleId" IN (SELECT id FROM tmp_tc_ws_bikes);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Outside bikes kept by job cards : %', n;
    END IF;

    -- ===========================================================
    -- 4b. The counter sales (Sales Invoices - Spare Parts)
    -- ===========================================================
    IF cardinality(v_sp_ret_ids) > 0 THEN
        DELETE FROM public."SalesReturnLines" WHERE "SalesReturnId" = ANY (v_sp_ret_ids);

        DELETE FROM public."SalesReturns" WHERE "SalesReturnId" = ANY (v_sp_ret_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Sales Returns - Spare Parts : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'SalesReturnSP' AND "EntityId" = ANY (v_sp_ret_ids);
    END IF;

    IF to_regclass('public."SalesWarrantyRecords"') IS NOT NULL THEN
        IF to_regclass('public."SalesWarrantyRecordParts"') IS NOT NULL THEN
            DELETE FROM public."SalesWarrantyRecordParts" p
            USING  public."SalesWarrantyRecords" r
            WHERE  p."SalesWarrantyRecordId" = r."SalesWarrantyRecordId"
            AND    r."SalesInvoiceNo" = ANY (v_sp_nos);
        END IF;

        IF to_regclass('public."SalesWarrantyRecordBenefits"') IS NOT NULL THEN
            DELETE FROM public."SalesWarrantyRecordBenefits" p
            USING  public."SalesWarrantyRecords" r
            WHERE  p."SalesWarrantyRecordId" = r."SalesWarrantyRecordId"
            AND    r."SalesInvoiceNo" = ANY (v_sp_nos);
        END IF;

        DELETE FROM public."SalesWarrantyRecords" WHERE "SalesInvoiceNo" = ANY (v_sp_nos);
    END IF;

    IF to_regclass('public."DocumentTerms"') IS NOT NULL THEN
        DELETE FROM public."DocumentTerms"
        WHERE  "OperationCode" = 'SISP' AND "DocumentPublicId" = ANY (v_sp_pubs);
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" = 'SalesInvoicesSP' AND "EntityId" = ANY (v_sp_ids);

    DELETE FROM public."SalesInvoicesSpPayments" WHERE "SalesInvoiceId" = ANY (v_sp_ids);
    DELETE FROM public."SalesInvoicesSpLines"    WHERE "SalesInvoiceId" = ANY (v_sp_ids);
    DELETE FROM public."SalesInvoicesSp"         WHERE "SalesInvoiceId" = ANY (v_sp_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Sales Invoices - Spare Parts deleted : %', n;

    -- ===========================================================
    -- 5. The documents (children first)
    -- ===========================================================
    FOREACH v_tab IN ARRAY v_tables
    LOOP
        IF to_regclass(format('public.%I', v_tab)) IS NOT NULL THEN
            EXECUTE format('DELETE FROM public.%I', v_tab);
            GET DIAGNOSTICS n = ROW_COUNT;

            IF n > 0 THEN
                RAISE NOTICE '% : %', v_tab, n;
            END IF;
        END IF;
    END LOOP;

    -- ===========================================================
    -- 5b. The Fund Transfers of the Service wing branches (the
    --     cash of the deleted documents sent to the Central Cash)
    -- ===========================================================
    IF to_regclass('public."FundTransfer"') IS NOT NULL
       AND to_regclass('public."Branches"') IS NOT NULL
       AND to_regclass('public."Wings"') IS NOT NULL
    THEN
        SELECT COALESCE(array_agg(f."FundTransferId"), ARRAY[]::bigint[]),
               COALESCE(array_agg(f."VoucherNo") FILTER (WHERE COALESCE(f."VoucherNo", '') <> ''), ARRAY[]::text[])
        INTO   v_ft_ids, v_ft_nos
        FROM   public."FundTransfer" f
        JOIN   public."Branches" b ON b."BranchId" = f."BranchId"
        JOIN   public."Wings" w ON w."WingId" = b."WingId"
        WHERE  right(w."WingCode", 2) = '02';

        IF cardinality(v_ft_ids) > 0 THEN
            IF to_regclass('public."CheckBookLeaves"') IS NOT NULL THEN
                UPDATE public."CheckBookLeaves"
                SET    "Status" = 'Unused', "SourceType" = '', "SourceId" = NULL, "SourceNo" = '',
                       "PayeeName" = '', "Amount" = 0, "IssuedDate" = NULL, "Reason" = ''
                WHERE  "SourceType" = 'FT'
                AND    "SourceNo" = ANY (v_ft_nos);
            END IF;

            DELETE FROM public."VoucherEntries" WHERE "VoucherNo" = ANY (v_ft_nos);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings of the Fund Transfers : %', n;

            IF to_regclass('public."FundTransferLines"') IS NOT NULL THEN
                DELETE FROM public."FundTransferLines" WHERE "FundTransferId" = ANY (v_ft_ids);
            END IF;

            DELETE FROM public."FundTransfer" WHERE "FundTransferId" = ANY (v_ft_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Fund Transfers of the Service wing deleted : %', n;

            DELETE FROM public."ActivityHistories"
            WHERE  "EntityName" = 'FundTransfer' AND "EntityId" = ANY (v_ft_ids);

            -- their number counters start again
            IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
                UPDATE public."VoucherSequences" s
                SET    "LastNumber" = 0, "ModifiedDate" = now()
                WHERE  s."Prefix" = 'FT'
                AND    s."BranchDigits" IN (SELECT DISTINCT split_part(x, '-', 2) FROM unnest(v_ft_nos) x);
            END IF;

            v_docs := v_docs || v_ft_nos;
        ELSE
            RAISE NOTICE 'Fund Transfers of the Service wing deleted : 0';
        END IF;
    END IF;

    -- ===========================================================
    -- 6. Nothing may still refer to the deleted numbers
    -- ===========================================================
    IF cardinality(v_docs) > 0 THEN
        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM   information_schema.columns c
            JOIN   information_schema.tables t
                   ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
            WHERE  c.table_schema = 'public'
            AND    c.data_type IN ('character varying', 'text', 'character')
            AND    lower(c.table_name) NOT LIKE 'receiptvoucher%'
            AND    lower(c.table_name) NOT LIKE '%reconciliation%'
            AND    lower(c.table_name) NOT IN ('activityhistories', 'checkdepositslips', 'checkbookleaves')
            AND    NOT (lower(c.table_name) = 'voucherentries' AND c.column_name <> 'VoucherNo')
        LOOP
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_docs;

            IF v_hits > 0 THEN
                RAISE EXCEPTION '% row(s) of %.% still refer to the deleted workshop documents - nothing changed. Tell Claude.',
                    v_hits, v_col.table_name, v_col.column_name;
            END IF;
        END LOOP;
    END IF;

    -- ===========================================================
    -- 7. Number counters start again
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences"
        SET    "LastNumber" = 0, "ModifiedDate" = now()
        WHERE  "Prefix" = ANY (v_types);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters set back : %', n;
    END IF;

    -- VAT already paid for Spare Parts & Lubricants is not undone
    IF to_regclass('public."VatChallans"') IS NOT NULL
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE  table_schema = 'public' AND table_name = 'VatChallans' AND column_name = 'ProductType')
    THEN
        SELECT count(*) INTO n FROM public."VatChallans" WHERE "ProductType" = 'SP';

        IF n > 0 THEN
            RAISE NOTICE 'NOTE : % VAT Payment(s) of Spare Parts & Lubricants are KEPT. The VAT Payable of the deleted bills is gone, so that ledger can show a paid-ahead balance. Tell Claude.', n;
        END IF;
    END IF;

    RAISE NOTICE 'Done : the workshop test data and the counter sales are cleared; the parts are back in stock.';
END $$;

COMMIT;

-- Check : all should be 0
SELECT (SELECT count(*) FROM public."JobCards")         AS "Job cards left",
       (SELECT count(*) FROM public."PartsIssues")      AS "Parts issues left",
       (SELECT count(*) FROM public."ServiceInvoices")  AS "Service invoices left",
       (SELECT count(*) FROM public."ServiceEstimates") AS "Service estimates left",
       (SELECT count(*) FROM public."SalesInvoicesSp")  AS "Counter sales left",
       (SELECT count(*) FROM public."VoucherEntries" WHERE "VoucherType" IN ('SVI', 'SVR', 'WPI', 'WPR', 'JOB', 'EST', 'SISP', 'SRSP')) AS "Postings left";
