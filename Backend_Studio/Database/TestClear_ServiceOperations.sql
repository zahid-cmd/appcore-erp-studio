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
    Billing              Service Invoices (+ lines, payments),
                         Service Returns, Free Service Claims
    Accounts             the postings of all documents above,
                         their VAT lines, print logs and history
    Outside bikes        the bikes not sold by us that a job card
                         kept (New Job), with their service schedule
                         (2026-12-06)

  PUTS BACK :
    Stock : the parts issued to job cards are on hand again in the
    warehouse they were issued from. Service schedules taken by a
    job card are open again; service enquiries are "not converted"
    again; membership free services claimed on a job card are
    free again. Number counters start again.

  KEPT :
    All workshop setup (bays, technicians, checklist, workshop
    configuration, observations, diagnoses, outside works list,
    service bikes), customers, the service vehicles of bikes sold
    by us or added by hand, products, stock documents.
    The Receipt Vouchers of the invoices and estimate charges are
    NOT deleted here : run TestClear_SalesMb_Resale_Vouchers.sql
    after this script, it removes them with their reconciliation
    rows.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_docs   text[] := ARRAY[]::text[];
    v_more   text[];
    v_types  text[] := ARRAY['WPI', 'WPR', 'MIS', 'SVI', 'SVR', 'FSC', 'FCL', 'EST', 'JOB', 'PRQ', 'WOP'];
    v_pair   text[];
    v_tab    text;
    v_col    record;
    v_hits   bigint;
    n        bigint;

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
        ['FreeServiceClaims', 'ClaimNo']
    ];

    -- children first
    v_tables text[] := ARRAY
    [
        'PartsReturnAllocations', 'PartsReturnLines', 'PartsReturns',
        'PartsIssueLines', 'PartsIssues',
        'PartsRequisitionLines', 'PartsRequisitions',
        'ServiceInvoicePayments', 'ServiceInvoiceLines', 'ServiceReturns',
        'FreeServiceClaims', 'ServiceInvoices',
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

    -- ===========================================================
    -- 2. Stock back : parts issued (less returned) to the batches
    -- ===========================================================
    DROP TABLE IF EXISTS tmp_tc_ws_back;

    CREATE TEMP TABLE tmp_tc_ws_back ON COMMIT DROP AS
    SELECT m."StockBatchId" AS batch_id,
           sum(m."QuantityOut" - m."QuantityIn") AS qty,
           sum(CASE WHEN m."QuantityOut" > 0 THEN m."Value" ELSE -m."Value" END) AS val
    FROM   public."StockMovements" m
    WHERE  m."DocumentType" IN ('WPI', 'WPR')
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

    DELETE FROM public."StockMovements" WHERE "DocumentType" IN ('WPI', 'WPR');
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Workshop stock movements : %', n;

    -- (the returns' links to the allocations go first)
    IF to_regclass('public."PartsReturnAllocations"') IS NOT NULL THEN
        DELETE FROM public."PartsReturnAllocations";
    END IF;

    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        DELETE FROM public."StockAllocations" WHERE "DocumentType" IN ('WPI', 'WPR');
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Workshop stock allocations : %', n;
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
    -- 6. Nothing may still refer to the deleted numbers (the
    --    Receipt Vouchers and their reconciliation rows are left
    --    for TestClear_SalesMb_Resale_Vouchers.sql)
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

    RAISE NOTICE 'Done : the workshop test data is cleared; the issued parts are back in stock.';
END $$;

COMMIT;

-- Check : all should be 0
SELECT (SELECT count(*) FROM public."JobCards")         AS "Job cards left",
       (SELECT count(*) FROM public."PartsIssues")      AS "Parts issues left",
       (SELECT count(*) FROM public."ServiceInvoices")  AS "Service invoices left",
       (SELECT count(*) FROM public."ServiceEstimates") AS "Service estimates left";
