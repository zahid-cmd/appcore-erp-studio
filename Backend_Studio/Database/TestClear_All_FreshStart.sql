ROLLBACK;

/*===============================================================
  TestClear_All_FreshStart.sql   (owner 2026-12-03)

  ONE script for a fresh start of the testing : it does the work
  of these four, in the right order, in one go :
    TestClear_ServiceOperations.sql
    TestClear_Enquiries.sql
    TestClear_SalesAc_Invoices.sql   (and the same for SP)
    TestClear_SalesMb_Resale_Vouchers.sql

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  DELETES :
    Memberships  every membership given to a customer (on a sale or
                 by hand) with its free service windows and uses,
                 and every membership fee collection (owner
                 2026-12-05). Cards, policies and Membership
                 Services (the setup) stay.
    Service      job cards, estimates, requisitions, parts issues
                 and returns, outsourcing, service invoices and
                 returns, free service claims
    Enquiries    sales and service enquiries, follow-ups, test
                 rides, appointments, contacts, sold bikes (Service
                 Vehicles) and their service schedules
    Sales        every Sales Invoice - MB / SP / AC, their returns,
                 every Booking and Quotation, bike deliveries,
                 warranty records, gifts and accessories delivery
                 challans, customer files, registration, In-House
                 EMI, every EMI claim sheet and collection, VAT
                 challans of the invoices
    Resale &     every used bike, make-ready cost, purchase and
    Exchange     sale of used bikes
    Accounts     every Receipt Voucher, Payment Voucher, Journal
                 Voucher, Fund Transfer and Daily Expense with
                 their postings and their Check / MFS / POS / EMI
                 reconciliation rows (settled or not)

  PUTS BACK :
    Stock (bikes, parts, accessories), bikes -> In Stock, check
    book leaves -> Unused, Price Adjustment releases, the number
    counters (the next number starts again).

  KEPT :
    Opening balances, purchases, stock documents, customers,
    suppliers, products, ledgers, all setup and all switches.
    A voucher that a KEPT document still points to (a purchase,
    payroll, a Fixed Asset ...) stays with its
    postings. The Messages tab lists them ("KEPT ...").

  STOPS, CHANGING NOTHING, when anything still refers to a deleted
  number after the delete. The message names the table : tell
  Claude.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

-- Only on the test database
DO $$
BEGIN
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;
END $$;

-- the numbers deleted by parts 1, 3 and 4 : part 5 checks them
DROP TABLE IF EXISTS tmp_fs_docs;

CREATE TEMP TABLE tmp_fs_docs (no text) ON COMMIT DROP;


--===============================================================
-- PART 0 : Memberships given to customers (owner 2026-12-05)
--
-- A membership sits on a sold bike and (Membership On Sale) on its
-- Sales Invoice : with the sales gone it has nothing to stand on.
-- Its fee receipts are then no longer held by anything, so part 5
-- deletes them with their postings.
--===============================================================

DO $$
DECLARE
    n bigint;
BEGIN
    IF to_regclass('public."MembershipServiceUses"') IS NOT NULL THEN
        DELETE FROM public."MembershipServiceUses";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MembershipServiceUses : %', n;
    END IF;

    IF to_regclass('public."MembershipServiceWindows"') IS NOT NULL THEN
        DELETE FROM public."MembershipServiceWindows";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MembershipServiceWindows : %', n;
    END IF;

    IF to_regclass('public."MembershipFees"') IS NOT NULL THEN
        DELETE FROM public."MembershipFees";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MembershipFees : %', n;
    END IF;

    IF to_regclass('public."MembershipStatus"') IS NOT NULL THEN
        DELETE FROM public."MembershipStatus";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MembershipStatus (memberships) : %', n;
    END IF;

    IF to_regclass('public."ActivityHistories"') IS NOT NULL THEN
        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'Membership Status'
           OR  "EntityName" LIKE 'Membership Fee%';
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Membership history rows : %', n;
    END IF;
END $$;


--===============================================================
-- PART 1 : Service Operations
--===============================================================

DO $$
DECLARE
    v_docs   text[] := ARRAY[]::text[];
    v_more   text[];
    v_types  text[] := ARRAY['WPI', 'WPR', 'MIS', 'SVI', 'SVR', 'SRTN', 'FSC', 'FCL', 'EST', 'JOB', 'PRQ', 'WOP'];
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

    INSERT INTO tmp_fs_docs (no) SELECT DISTINCT x FROM unnest(v_docs) x WHERE COALESCE(x, '') <> '';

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
    --    Receipt Vouchers and their reconciliation rows go in
    --    part 5; the last check there looks again)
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

--===============================================================
-- PART 2 : Enquiry Management
--===============================================================

DO $$
DECLARE
    v_own   text[] := ARRAY['SalesEnquiries', 'SalesFollowUps', 'SalesTestRides',
                            'ServiceEnquiries', 'ServiceEnquiryLines', 'ServiceFollowUps',
                            'ServiceAppointments', 'ServiceVehicles', 'ServiceVehicleSchedules',
                            'EnquiryContacts'];
    v_col   record;
    v_hits  bigint;
    v_tab   text;
    n       bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    -- ===========================================================
    -- 1. Nothing outside Enquiry Management may point to the rows
    -- ===========================================================
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('bigint', 'integer')
        AND    c.column_name IN ('SalesEnquiryId', 'ServiceEnquiryId', 'ServiceAppointmentId',
                                 'ServiceVehicleId', 'ServiceVehicleScheduleId', 'EnquiryContactId',
                                 'TestRideId', 'SalesTestRideId')
        AND    NOT (c.table_name = ANY (v_own))
        ORDER  BY c.table_name, c.column_name
    LOOP
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I > 0', v_col.table_name, v_col.column_name)
        INTO v_hits;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still point to Enquiry Management rows - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    -- ===========================================================
    -- 2. History
    -- ===========================================================
    IF to_regclass('public."ActivityHistories"') IS NOT NULL THEN
        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" IN ('SalesEnquiries', 'ServiceEnquiries', 'ServiceVehicles');
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'History rows : %', n;
    END IF;

    -- ===========================================================
    -- 3. The rows (children first)
    -- ===========================================================
    FOREACH v_tab IN ARRAY ARRAY['SalesTestRides', 'SalesFollowUps', 'SalesEnquiries',
                                 'ServiceAppointments', 'ServiceFollowUps', 'ServiceEnquiryLines',
                                 'ServiceVehicleSchedules', 'ServiceEnquiries', 'ServiceVehicles',
                                 'EnquiryContacts']
    LOOP
        IF to_regclass(format('public.%I', v_tab)) IS NULL THEN
            RAISE NOTICE '% : not in this database, skipped', v_tab;
            CONTINUE;
        END IF;

        EXECUTE format('DELETE FROM public.%I', v_tab);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '% : %', v_tab, n;
    END LOOP;

    RAISE NOTICE 'Done : Enquiry Management data is cleared.';
END $$;

--===============================================================
-- PART 3 : Sales Invoices - Accessories
--===============================================================

DO $$
DECLARE
    v_ids      bigint[];
    v_pubs     uuid[];
    v_nos      text[];
    v_ret_ids  bigint[] := ARRAY[]::bigint[];
    v_ret_nos  text[]   := ARRAY[]::text[];
    v_stock    text[];
    v_docs     text[];
    n          bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================
    SELECT COALESCE(array_agg(h."SalesInvoiceId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(h."PublicId"), ARRAY[]::uuid[]),
           COALESCE(array_agg(h."InvoiceNo") FILTER (WHERE COALESCE(h."InvoiceNo", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_pubs, v_nos
    FROM   public."SalesInvoicesAc" h;

    RAISE NOTICE 'Sales Invoices - Accessories : %', cardinality(v_ids);

    -- ---------- Sales returns ----------
    SELECT COALESCE(array_agg(DISTINCT r."SalesReturnId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> ''), ARRAY[]::text[])
    INTO   v_ret_ids, v_ret_nos
    FROM   public."SalesReturns" r
    CROSS  JOIN LATERAL (VALUES (r."ReturnNo"), (r."VoucherNo")) x(no)
    WHERE  r."SalesInvoiceNo" = ANY (v_nos) OR r."ProductType" = 'AC';

    v_stock := v_nos || v_ret_nos;
    v_docs  := v_nos || v_ret_nos;

    INSERT INTO tmp_fs_docs (no) SELECT DISTINCT x FROM unnest(v_docs) x WHERE COALESCE(x, '') <> '';

    RAISE NOTICE 'Sales returns : %', cardinality(v_ret_ids);

    -- ===========================================================
    -- 3. Stock back
    -- ===========================================================
    IF to_regclass('public."PriceAdjustmentReleases"') IS NOT NULL
       AND to_regclass('public."PriceAdjustmentLines"') IS NOT NULL THEN
        UPDATE public."PriceAdjustmentLines" l
        SET    "ReleasedQuantity" = GREATEST(l."ReleasedQuantity" - t.qty, 0)
        FROM  (SELECT r."PriceAdjustmentLineId" AS line_id, sum(r."Quantity") AS qty
               FROM   public."PriceAdjustmentReleases" r
               WHERE  r."SourceType" = 'Sale' AND r."SourceNo" = ANY (v_nos)
               GROUP  BY r."PriceAdjustmentLineId") t
        WHERE  l."PriceAdjustmentLineId" = t.line_id;

        DELETE FROM public."PriceAdjustmentReleases"
        WHERE  "SourceType" = 'Sale' AND "SourceNo" = ANY (v_nos);
    END IF;

    DROP TABLE IF EXISTS tmp_tca_back;

    CREATE TEMP TABLE tmp_tca_back ON COMMIT DROP AS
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
    FROM   tmp_tca_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches given back : %', n;

    DELETE FROM public."StockMovements" WHERE "DocumentNo" = ANY (v_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockMovements : %', n;

    DELETE FROM public."StockAllocations"
    WHERE  "DocumentType" = 'SIAC' AND "DocumentId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockAllocations : %', n;

    DELETE FROM public."VatRegister" WHERE "DocumentNo" = ANY (v_stock);

    -- ===========================================================
    -- 4. The documents
    -- ===========================================================
    IF cardinality(v_ret_ids) > 0 THEN
        DELETE FROM public."SalesReturnLines" WHERE "SalesReturnId" = ANY (v_ret_ids);

        DELETE FROM public."SalesReturns" WHERE "SalesReturnId" = ANY (v_ret_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesReturns : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'SalesReturnAC' AND "EntityId" = ANY (v_ret_ids);
    END IF;

    IF to_regclass('public."DocumentPrintLogs"') IS NOT NULL THEN
        DELETE FROM public."DocumentPrintLogs" WHERE "InvoiceNo" = ANY (v_nos);
    END IF;

    IF to_regclass('public."SalesWarrantyRecords"') IS NOT NULL THEN
        IF to_regclass('public."SalesWarrantyRecordParts"') IS NOT NULL THEN
            DELETE FROM public."SalesWarrantyRecordParts" p
            USING  public."SalesWarrantyRecords" r
            WHERE  p."SalesWarrantyRecordId" = r."SalesWarrantyRecordId"
            AND    r."SalesInvoiceNo" = ANY (v_nos);
        END IF;

        DELETE FROM public."SalesWarrantyRecords" WHERE "SalesInvoiceNo" = ANY (v_nos);
    END IF;

    IF to_regclass('public."DocumentTerms"') IS NOT NULL THEN
        DELETE FROM public."DocumentTerms"
        WHERE  "OperationCode" = 'SIAC' AND "DocumentPublicId" = ANY (v_pubs);
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'SalesInvoicesAC' AND "EntityId" = ANY (v_ids))
    OR     "ActivityDescription" = ANY (v_docs);

    -- ---------- The invoices ----------
    DELETE FROM public."SalesInvoicesAcPayments" WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesAcLines"    WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesAc"         WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesAc : %', n;

    -- ---------- The postings ----------
    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherNo" = ANY (v_docs)
    OR     "VoucherType" IN ('SIAC', 'SRAC');
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings : %', n;

    RAISE NOTICE 'Done : the Accessories invoices are cleared, stock is back.';
END $$;

--===============================================================
-- PART 4 : Sales Invoices - Spare Parts
--===============================================================

DO $$
DECLARE
    v_ids      bigint[];
    v_pubs     uuid[];
    v_nos      text[];
    v_ret_ids  bigint[] := ARRAY[]::bigint[];
    v_ret_nos  text[]   := ARRAY[]::text[];
    v_stock    text[];
    v_docs     text[];
    n          bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================
    SELECT COALESCE(array_agg(h."SalesInvoiceId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(h."PublicId"), ARRAY[]::uuid[]),
           COALESCE(array_agg(h."InvoiceNo") FILTER (WHERE COALESCE(h."InvoiceNo", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_pubs, v_nos
    FROM   public."SalesInvoicesSp" h;

    RAISE NOTICE 'Sales Invoices - Spare Parts : %', cardinality(v_ids);

    -- ---------- Sales returns ----------
    SELECT COALESCE(array_agg(DISTINCT r."SalesReturnId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> ''), ARRAY[]::text[])
    INTO   v_ret_ids, v_ret_nos
    FROM   public."SalesReturns" r
    CROSS  JOIN LATERAL (VALUES (r."ReturnNo"), (r."VoucherNo")) x(no)
    WHERE  r."SalesInvoiceNo" = ANY (v_nos) OR r."ProductType" = 'SP';

    v_stock := v_nos || v_ret_nos;
    v_docs  := v_nos || v_ret_nos;

    INSERT INTO tmp_fs_docs (no) SELECT DISTINCT x FROM unnest(v_docs) x WHERE COALESCE(x, '') <> '';

    RAISE NOTICE 'Sales returns : %', cardinality(v_ret_ids);

    -- ===========================================================
    -- 3. Stock back
    -- ===========================================================
    IF to_regclass('public."PriceAdjustmentReleases"') IS NOT NULL
       AND to_regclass('public."PriceAdjustmentLines"') IS NOT NULL THEN
        UPDATE public."PriceAdjustmentLines" l
        SET    "ReleasedQuantity" = GREATEST(l."ReleasedQuantity" - t.qty, 0)
        FROM  (SELECT r."PriceAdjustmentLineId" AS line_id, sum(r."Quantity") AS qty
               FROM   public."PriceAdjustmentReleases" r
               WHERE  r."SourceType" = 'Sale' AND r."SourceNo" = ANY (v_nos)
               GROUP  BY r."PriceAdjustmentLineId") t
        WHERE  l."PriceAdjustmentLineId" = t.line_id;

        DELETE FROM public."PriceAdjustmentReleases"
        WHERE  "SourceType" = 'Sale' AND "SourceNo" = ANY (v_nos);
    END IF;

    DROP TABLE IF EXISTS tmp_tcs_back;

    CREATE TEMP TABLE tmp_tcs_back ON COMMIT DROP AS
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
    FROM   tmp_tcs_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches given back : %', n;

    DELETE FROM public."StockMovements" WHERE "DocumentNo" = ANY (v_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockMovements : %', n;

    DELETE FROM public."StockAllocations"
    WHERE  "DocumentType" = 'SISP' AND "DocumentId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockAllocations : %', n;

    DELETE FROM public."VatRegister" WHERE "DocumentNo" = ANY (v_stock);

    -- ===========================================================
    -- 4. The documents
    -- ===========================================================
    IF cardinality(v_ret_ids) > 0 THEN
        DELETE FROM public."SalesReturnLines" WHERE "SalesReturnId" = ANY (v_ret_ids);

        DELETE FROM public."SalesReturns" WHERE "SalesReturnId" = ANY (v_ret_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesReturns : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'SalesReturnSP' AND "EntityId" = ANY (v_ret_ids);
    END IF;

    IF to_regclass('public."DocumentPrintLogs"') IS NOT NULL THEN
        DELETE FROM public."DocumentPrintLogs" WHERE "InvoiceNo" = ANY (v_nos);
    END IF;

    IF to_regclass('public."SalesWarrantyRecords"') IS NOT NULL THEN
        IF to_regclass('public."SalesWarrantyRecordParts"') IS NOT NULL THEN
            DELETE FROM public."SalesWarrantyRecordParts" p
            USING  public."SalesWarrantyRecords" r
            WHERE  p."SalesWarrantyRecordId" = r."SalesWarrantyRecordId"
            AND    r."SalesInvoiceNo" = ANY (v_nos);
        END IF;

        DELETE FROM public."SalesWarrantyRecords" WHERE "SalesInvoiceNo" = ANY (v_nos);
    END IF;

    IF to_regclass('public."DocumentTerms"') IS NOT NULL THEN
        DELETE FROM public."DocumentTerms"
        WHERE  "OperationCode" = 'SISP' AND "DocumentPublicId" = ANY (v_pubs);
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'SalesInvoicesSP' AND "EntityId" = ANY (v_ids))
    OR     "ActivityDescription" = ANY (v_docs);

    -- ---------- The invoices ----------
    DELETE FROM public."SalesInvoicesSpPayments" WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesSpLines"    WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesSp"         WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesSp : %', n;

    -- ---------- The postings ----------
    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherNo" = ANY (v_docs)
    OR     "VoucherType" IN ('SISP', 'SRSP');
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings : %', n;

    RAISE NOTICE 'Done : the Spare Parts invoices are cleared, stock is back.';
END $$;

--===============================================================
-- PART 5 : Sales - MB, Resale & Exchange, bookings, quotations, EMI, all vouchers, Daily Expenses
--===============================================================

DO $$
DECLARE
    -- Sales - MB
    v_ids       bigint[];
    v_pubs      uuid[];
    v_nos       text[];
    v_like      text[];
    v_line_ids  bigint[];
    v_unit_ids  bigint[];
    v_stock     text[];
    v_docs      text[] := ARRAY[]::text[];
    v_sales     text[];
    v_dex_ids   bigint[] := ARRAY[]::bigint[];

    v_file_ids  bigint[] := ARRAY[]::bigint[];
    v_reg_ids   bigint[] := ARRAY[]::bigint[];
    v_ttb_ids   bigint[] := ARRAY[]::bigint[];
    v_pay_ids   bigint[] := ARRAY[]::bigint[];
    v_ret_ids   bigint[] := ARRAY[]::bigint[];
    v_ret_nos   text[]   := ARRAY[]::text[];
    v_agr_ids   bigint[] := ARRAY[]::bigint[];
    v_sheet_ids bigint[] := ARRAY[]::bigint[];
    v_ecc_ids   bigint[] := ARRAY[]::bigint[];
    v_vc_ids    bigint[] := ARRAY[]::bigint[];
    v_bk_ids    bigint[] := ARRAY[]::bigint[];
    v_bk_pubs   uuid[]   := ARRAY[]::uuid[];
    v_sq_ids    bigint[] := ARRAY[]::bigint[];
    v_sq_pubs   uuid[]   := ARRAY[]::uuid[];

    -- Vouchers
    v_all       text[] := ARRAY[]::text[];
    v_keep      text[] := ARRAY[]::text[];
    v_gone      text[];
    v_hit       text[];
    v_found     text := '';
    v_rv        bigint[];
    v_pv        bigint[];
    v_jv        bigint[];
    v_ft        bigint[] := ARRAY[]::bigint[];
    v_has_ft    boolean := to_regclass('public."FundTransfer"') IS NOT NULL;
    v_rec       text[];
    v_used      text[];
    v_a         text;
    v_b         text;

    v_more      text[];
    v_tab       text;
    v_bad       text;
    v_hits      bigint;
    v_col       record;
    n           bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================

    -- ---------- Sales Invoices - MB ----------
    SELECT COALESCE(array_agg(h."SalesInvoiceId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(h."PublicId"), ARRAY[]::uuid[]),
           COALESCE(array_agg(h."InvoiceNo") FILTER (WHERE COALESCE(h."InvoiceNo", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_pubs, v_nos
    FROM   public."SalesInvoicesMb" h;

    SELECT COALESCE(array_agg(l."SalesInvoiceLineId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(l."MotorBikeUnitId") FILTER (WHERE l."MotorBikeUnitId" IS NOT NULL), ARRAY[]::bigint[])
    INTO   v_line_ids, v_unit_ids
    FROM   public."SalesInvoicesMbLines" l
    WHERE  l."SalesInvoiceId" = ANY (v_ids);

    -- SIMB-.../1 (customer files) and REG-SIMB-.../1 (registration
    -- profiles)
    SELECT COALESCE(array_agg(p), ARRAY[]::text[]) INTO v_like
    FROM  (SELECT x || '/%' AS p FROM unnest(v_nos) x
           UNION ALL
           SELECT 'REG-' || x || '/%' FROM unnest(v_nos) x) q;

    v_docs := v_nos;

    RAISE NOTICE 'Sales Invoices - MB : %', cardinality(v_ids);

    -- every sales number that goes : MB + the ones of parts 1, 3, 4
    SELECT v_nos || COALESCE(array_agg(DISTINCT d.no), ARRAY[]::text[])
    INTO   v_sales
    FROM   tmp_fs_docs d;

    -- ---------- Customer files, registration profiles ----------
    SELECT COALESCE(array_agg(f."CustomerFileId"), ARRAY[]::bigint[])
    INTO   v_file_ids
    FROM   public."CustomerFiles" f
    WHERE  f."SalesInvoiceNo" = ANY (v_nos) OR f."CustomerFileNo" LIKE ANY (v_like);

    SELECT COALESCE(array_agg(p."RegistrationProfileId"), ARRAY[]::bigint[])
    INTO   v_reg_ids
    FROM   public."RegistrationProfiles" p
    WHERE  p."SalesInvoiceNo" = ANY (v_nos) OR p."ProfileNo" LIKE ANY (v_like)
    OR     p."CustomerFileId" = ANY (v_file_ids);

    IF to_regclass('public."TaxTokenBikes"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(b."TaxTokenBikeId"), ARRAY[]::bigint[])
        INTO   v_ttb_ids
        FROM   public."TaxTokenBikes" b
        WHERE  b."RegistrationProfileId" = ANY (v_reg_ids);
    END IF;

    -- a registration payment may hold several profiles : all of
    -- them must be of these sales
    IF to_regclass('public."RegistrationPaymentLines"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT l."PaymentId"), ARRAY[]::bigint[])
        INTO   v_pay_ids
        FROM   public."RegistrationPaymentLines" l
        WHERE  l."RegistrationProfileId" = ANY (v_reg_ids);

        SELECT string_agg(DISTINCT p."Code" || ' (' || l."ProfileNo" || ')', ', ')
        INTO   v_bad
        FROM   public."RegistrationPaymentLines" l
        JOIN   public."RegistrationPayments" p ON p."PaymentId" = l."PaymentId"
        WHERE  l."PaymentId" = ANY (v_pay_ids)
        AND    NOT (l."RegistrationProfileId" = ANY (v_reg_ids));

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'Registration payment(s) also hold profiles that are not of MB sales : % - nothing changed. Tell Claude.', v_bad;
        END IF;
    END IF;

    -- ---------- Sales returns ----------
    SELECT COALESCE(array_agg(DISTINCT r."SalesReturnId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> ''), ARRAY[]::text[])
    INTO   v_ret_ids, v_ret_nos
    FROM   public."SalesReturns" r
    CROSS  JOIN LATERAL (VALUES (r."ReturnNo"), (r."VoucherNo")) x(no)
    WHERE  r."SalesInvoiceNo" = ANY (v_nos) OR r."ProductType" = 'MB';

    v_stock := v_nos || v_ret_nos;

    -- <return no>-EX : the exchange value moved back between two
    -- branches
    SELECT COALESCE(array_agg(x || '-EX'), ARRAY[]::text[]) INTO v_more FROM unnest(v_ret_nos) x;

    v_docs := v_docs || v_ret_nos || v_more;

    -- ---------- Gifts with the bikes : the vouchers of gifts given
    -- after the invoice day (GFI-...) ----------
    IF to_regclass('public."BikeGiftIssues"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT g."VoucherNo"), ARRAY[]::text[])
        INTO   v_more
        FROM   public."BikeGiftIssues" g
        WHERE  g."SalesInvoiceId" = ANY (v_ids) AND COALESCE(g."VoucherNo", '') <> '';

        v_docs := v_docs || v_more;
    END IF;

    -- ---------- In-House EMI ----------
    IF to_regclass('public."EmiAgreements"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(a."EmiAgreementId"), ARRAY[]::bigint[])
        INTO   v_agr_ids
        FROM   public."EmiAgreements" a;
    END IF;

    -- ---------- EMI claims ----------
    IF to_regclass('public."EmiClaimSheets"') IS NOT NULL
       AND to_regclass('public."EmiClaimSheetLines"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT l."EmiClaimSheetId"), ARRAY[]::bigint[])
        INTO   v_sheet_ids
        FROM   public."EmiClaimSheets" l;

        -- the sheet numbers, the journals of the cuts and of Close
        -- Balance (ECA-...)
        SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
        INTO   v_more
        FROM  (SELECT trim(regexp_split_to_table(s."CutVoucherNos", ',')) AS x
               FROM   public."EmiClaimSheets" s WHERE s."EmiClaimSheetId" = ANY (v_sheet_ids)
               UNION ALL
               SELECT s."CloseVoucherNo" FROM public."EmiClaimSheets" s WHERE s."EmiClaimSheetId" = ANY (v_sheet_ids)
               UNION ALL
               SELECT s."SheetNo" FROM public."EmiClaimSheets" s WHERE s."EmiClaimSheetId" = ANY (v_sheet_ids)
               UNION ALL
               SELECT l."CutVoucherNo" FROM public."EmiClaimSheetLines" l WHERE l."EmiClaimSheetId" = ANY (v_sheet_ids)) q
        WHERE  COALESCE(x, '') <> '';

        v_docs := v_docs || v_more;

        IF to_regclass('public."EmiClaimCollections"') IS NOT NULL
           AND to_regclass('public."EmiClaimCollectionLines"') IS NOT NULL THEN
            SELECT COALESCE(array_agg(DISTINCT l."EmiClaimCollectionId"), ARRAY[]::bigint[])
            INTO   v_ecc_ids
            FROM   public."EmiClaimCollectionLines" l
            WHERE  l."EmiClaimSheetId" = ANY (v_sheet_ids);

            SELECT string_agg(DISTINCT c."CollectionNo" || ' (' || l."SheetNo" || ')', ', ')
            INTO   v_bad
            FROM   public."EmiClaimCollectionLines" l
            JOIN   public."EmiClaimCollections" c ON c."EmiClaimCollectionId" = l."EmiClaimCollectionId"
            WHERE  l."EmiClaimCollectionId" = ANY (v_ecc_ids)
            AND    NOT (l."EmiClaimSheetId" = ANY (v_sheet_ids));

            IF v_bad IS NOT NULL THEN
                RAISE EXCEPTION 'EMI claim collection(s) also hold other claim sheets : % - nothing changed. Tell Claude.', v_bad;
            END IF;

            SELECT COALESCE(array_agg(DISTINCT c."CollectionNo"), ARRAY[]::text[])
            INTO   v_more
            FROM   public."EmiClaimCollections" c
            WHERE  c."EmiClaimCollectionId" = ANY (v_ecc_ids) AND COALESCE(c."CollectionNo", '') <> '';

            v_docs := v_docs || v_more;
        END IF;
    END IF;

    -- ---------- VAT challans of the invoices ----------
    IF to_regclass('public."VatChallans"') IS NOT NULL
       AND to_regclass('public."VatChallanLines"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT l."VatChallanId"), ARRAY[]::bigint[])
        INTO   v_vc_ids
        FROM   public."VatChallanLines" l
        WHERE  l."InvoiceNo" = ANY (v_sales);

        SELECT string_agg(DISTINCT c."PaymentNo" || ' (' || l."InvoiceNo" || ')', ', ')
        INTO   v_bad
        FROM   public."VatChallanLines" l
        JOIN   public."VatChallans" c ON c."VatChallanId" = l."VatChallanId"
        WHERE  l."VatChallanId" = ANY (v_vc_ids)
        AND    NOT (l."InvoiceNo" = ANY (v_sales));

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'VAT challan(s) also hold invoices that are not cleared here : % - nothing changed. Tell Claude.', v_bad;
        END IF;
    END IF;

    -- ---------- Bookings, Quotations (MB / SP / AC) ----------
    IF to_regclass('public."Bookings"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(b."BookingId"), ARRAY[]::bigint[]),
               COALESCE(array_agg(b."PublicId"), ARRAY[]::uuid[]),
               COALESCE(array_agg(b."BookingNo") FILTER (WHERE COALESCE(b."BookingNo", '') <> ''), ARRAY[]::text[])
        INTO   v_bk_ids, v_bk_pubs, v_more
        FROM   public."Bookings" b;

        v_docs := v_docs || v_more;
    END IF;

    IF to_regclass('public."SalesQuotations"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(q."SalesQuotationId"), ARRAY[]::bigint[]),
               COALESCE(array_agg(q."PublicId"), ARRAY[]::uuid[]),
               COALESCE(array_agg(q."QuotationNo") FILTER (WHERE COALESCE(q."QuotationNo", '') <> ''), ARRAY[]::text[])
        INTO   v_sq_ids, v_sq_pubs, v_more
        FROM   public."SalesQuotations" q;

        v_docs := v_docs || v_more;
    END IF;

    -- ---------- Resale & Exchange : everything ----------
    IF to_regclass('public."UsedBikeCosts"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT c."CostNo"), ARRAY[]::text[]) INTO v_more
        FROM   public."UsedBikeCosts" c WHERE COALESCE(c."CostNo", '') <> '';

        v_docs := v_docs || v_more;
    END IF;

    IF to_regclass('public."UsedBikeSales"') IS NOT NULL THEN
        -- the sale and <sale no>-BC (the bank's cut kept after a
        -- Card EMI sale is cancelled)
        SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_more
        FROM  (SELECT s."SaleNo" AS x FROM public."UsedBikeSales" s WHERE COALESCE(s."SaleNo", '') <> ''
               UNION ALL
               SELECT s."SaleNo" || '-BC' FROM public."UsedBikeSales" s WHERE COALESCE(s."SaleNo", '') <> '') q;

        v_docs := v_docs || v_more;
    END IF;

    IF to_regclass('public."UsedBikePurchases"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT p."PurchaseNo"), ARRAY[]::text[]) INTO v_more
        FROM   public."UsedBikePurchases" p WHERE COALESCE(p."PurchaseNo", '') <> '';

        v_docs := v_docs || v_more;
    END IF;

    -- ---------- Daily Expenses : everything ----------
    IF to_regclass('public."DailyExpenses"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(e."DailyExpenseId"), ARRAY[]::bigint[]),
               COALESCE(array_agg(e."ExpenseNo") FILTER (WHERE COALESCE(e."ExpenseNo", '') <> ''), ARRAY[]::text[])
        INTO   v_dex_ids, v_more
        FROM   public."DailyExpenses" e;

        v_docs := v_docs || v_more;
    END IF;

    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_docs FROM unnest(v_docs) x WHERE COALESCE(x, '') <> '';

    RAISE NOTICE 'Sales returns : %   Bookings : %   Quotations : %', cardinality(v_ret_ids), cardinality(v_bk_ids), cardinality(v_sq_ids);
    RAISE NOTICE 'EMI agreements : %   EMI claim sheets : %   EMI claim collections : %', cardinality(v_agr_ids), cardinality(v_sheet_ids), cardinality(v_ecc_ids);
    RAISE NOTICE 'Customer files : %   Registration profiles : %   Registration payments : %', cardinality(v_file_ids), cardinality(v_reg_ids), cardinality(v_pay_ids);

    -- ===========================================================
    -- 2. Stock and bikes back
    -- ===========================================================

    -- ---------- Price Adjustment released by the sales ----------
    IF to_regclass('public."PriceAdjustmentReleases"') IS NOT NULL
       AND to_regclass('public."PriceAdjustmentLines"') IS NOT NULL THEN
        UPDATE public."PriceAdjustmentLines" l
        SET    "ReleasedQuantity" = GREATEST(l."ReleasedQuantity" - t.qty, 0)
        FROM  (SELECT r."PriceAdjustmentLineId" AS line_id, sum(r."Quantity") AS qty
               FROM   public."PriceAdjustmentReleases" r
               WHERE  r."SourceType" = 'Sale' AND r."SourceNo" = ANY (v_nos)
               GROUP  BY r."PriceAdjustmentLineId") t
        WHERE  l."PriceAdjustmentLineId" = t.line_id;

        DELETE FROM public."PriceAdjustmentReleases"
        WHERE  "SourceType" = 'Sale' AND "SourceNo" = ANY (v_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Price Adjustment releases taken back : %', n;
    END IF;

    -- ---------- Stock back to the batches ----------
    DROP TABLE IF EXISTS tmp_tc_back;

    CREATE TEMP TABLE tmp_tc_back ON COMMIT DROP AS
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
    FROM   tmp_tc_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches given back : %', n;

    DELETE FROM public."StockMovements" WHERE "DocumentNo" = ANY (v_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockMovements : %', n;

    DELETE FROM public."StockAllocations"
    WHERE  "DocumentType" IN ('SIMB', 'SIMB-GF') AND "DocumentId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockAllocations : %', n;

    DELETE FROM public."VatRegister" WHERE "DocumentNo" = ANY (v_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VatRegister : %', n;

    -- ---------- Bikes back in stock (sold and taken back) ----------
    UPDATE public."MotorBikeUnits"
    SET    "Status" = 'InStock', "ModifiedDate" = now()
    WHERE  "MotorBikeUnitId" = ANY (v_unit_ids)
    AND    "Status" IN ('Sold', 'TakenBack');
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Bikes back in stock : %', n;

    -- ===========================================================
    -- 3. The documents
    -- ===========================================================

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

        IF to_regclass('public."EmiAgreementCheques"') IS NOT NULL THEN
            DELETE FROM public."EmiAgreementCheques" WHERE "EmiAgreementId" = ANY (v_agr_ids);
        END IF;

        IF to_regclass('public."EmiAgreementPapers"') IS NOT NULL THEN
            DELETE FROM public."EmiAgreementPapers" WHERE "EmiAgreementId" = ANY (v_agr_ids);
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

    -- ---------- Resale & Exchange : everything ----------
    IF to_regclass('public."UsedBikeSalePayments"') IS NOT NULL THEN
        DELETE FROM public."UsedBikeSalePayments";
    END IF;

    IF to_regclass('public."UsedBikeSales"') IS NOT NULL THEN
        DELETE FROM public."UsedBikeSales";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Sales - Used Bikes : %', n;
    END IF;

    IF to_regclass('public."UsedBikeCosts"') IS NOT NULL THEN
        DELETE FROM public."UsedBikeCosts";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Make-ready costs : %', n;
    END IF;

    IF to_regclass('public."UsedBikePurchaseExchanges"') IS NOT NULL THEN
        DELETE FROM public."UsedBikePurchaseExchanges";
    END IF;

    IF to_regclass('public."UsedBikePurchaseLines"') IS NOT NULL THEN
        DELETE FROM public."UsedBikePurchaseLines";
    END IF;

    IF to_regclass('public."UsedBikePurchases"') IS NOT NULL THEN
        DELETE FROM public."UsedBikePurchases";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchase - Used Bikes : %', n;
    END IF;

    IF to_regclass('public."UsedBikes"') IS NOT NULL THEN
        DELETE FROM public."UsedBikes";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Used bikes : %', n;
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" IN ('UsedBike', 'UsedBikeSale', 'UsedBikePurchase');

    -- ---------- Sales returns ----------
    IF cardinality(v_ret_ids) > 0 THEN
        DELETE FROM public."SalesReturnLines" WHERE "SalesReturnId" = ANY (v_ret_ids);

        DELETE FROM public."SalesReturns" WHERE "SalesReturnId" = ANY (v_ret_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesReturns : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'SalesReturnMB' AND "EntityId" = ANY (v_ret_ids);
    END IF;

    -- ---------- Tax Token / Ownership Transfer of these bikes ----------
    IF cardinality(v_ttb_ids) > 0 THEN
        IF to_regclass('public."TaxTokenRenewals"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories" a
            USING  public."TaxTokenRenewals" r
            WHERE  a."EntityName" = 'TaxTokenRenewal' AND a."EntityId" = r."RenewalId"
            AND    r."TaxTokenBikeId" = ANY (v_ttb_ids);

            DELETE FROM public."TaxTokenRenewals" WHERE "TaxTokenBikeId" = ANY (v_ttb_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'TaxTokenRenewals : %', n;
        END IF;

        IF to_regclass('public."TaxTokenCalls"') IS NOT NULL THEN
            DELETE FROM public."TaxTokenCalls" WHERE "TaxTokenBikeId" = ANY (v_ttb_ids);
        END IF;

        IF to_regclass('public."OwnershipTransfers"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories" a
            USING  public."OwnershipTransfers" o
            WHERE  a."EntityName" = 'OwnershipTransfer' AND a."EntityId" = o."TransferId"
            AND    o."TaxTokenBikeId" = ANY (v_ttb_ids);

            DELETE FROM public."OwnershipTransfers" WHERE "TaxTokenBikeId" = ANY (v_ttb_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'OwnershipTransfers : %', n;
        END IF;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'TaxTokenBike' AND "EntityId" = ANY (v_ttb_ids);

        DELETE FROM public."TaxTokenBikes" WHERE "TaxTokenBikeId" = ANY (v_ttb_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'TaxTokenBikes : %', n;
    END IF;

    -- ---------- Registration ----------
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
        END IF;

        IF to_regclass('public."RegistrationDeliveries"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories" a
            USING  public."RegistrationDeliveries" d
            WHERE  a."EntityName" = 'RegistrationDeliveries' AND a."EntityId" = d."DeliveryId"
            AND    d."RegistrationProfileId" = ANY (v_reg_ids);

            DELETE FROM public."RegistrationDeliveries" WHERE "RegistrationProfileId" = ANY (v_reg_ids);
        END IF;

        DELETE FROM public."RegistrationProfiles" WHERE "RegistrationProfileId" = ANY (v_reg_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RegistrationProfiles : %', n;
    END IF;

    -- ---------- Customer files ----------
    IF cardinality(v_file_ids) > 0 THEN
        IF to_regclass('public."CustomerFileFees"') IS NOT NULL THEN
            DELETE FROM public."CustomerFileFees" WHERE "CustomerFileId" = ANY (v_file_ids);
        END IF;

        IF to_regclass('public."CustomerFileNameTransfers"') IS NOT NULL THEN
            DELETE FROM public."CustomerFileNameTransfers" WHERE "CustomerFileId" = ANY (v_file_ids);
        END IF;

        DELETE FROM public."CustomerFiles" WHERE "CustomerFileId" = ANY (v_file_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'CustomerFiles : %', n;
    END IF;

    -- ---------- Document print logs ----------
    IF to_regclass('public."DocumentPrintLogs"') IS NOT NULL THEN
        DELETE FROM public."DocumentPrintLogs" WHERE "InvoiceNo" = ANY (v_nos);
    END IF;

    -- ---------- Warranty, deliveries ----------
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

    -- ---------- Gifts with the bikes (the stock went back with the
    -- invoice number in step 2) ----------
    IF to_regclass('public."BikeGiftIssues"') IS NOT NULL THEN
        DELETE FROM public."BikeGiftIssues" WHERE "SalesInvoiceId" = ANY (v_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'BikeGiftIssues : %', n;
    END IF;

    -- ---------- Accessories Delivery challans (ADL-...) of these
    -- invoices : the head only, its items are the gifts above ----------
    IF to_regclass('public."BikeAccessoryDeliveries"') IS NOT NULL THEN
        DELETE FROM public."BikeAccessoryDeliveries" WHERE "SalesInvoiceNo" = ANY (v_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'BikeAccessoryDeliveries : %', n;
    END IF;

    IF to_regclass('public."BikeDeliveries"') IS NOT NULL THEN
        DELETE FROM public."ActivityHistories" a
        USING  public."BikeDeliveries" d
        WHERE  a."EntityName" = 'BikeDeliveries' AND a."EntityId" = d."BikeDeliveryId"
        AND    d."SalesInvoiceId" = ANY (v_ids);

        IF to_regclass('public."BikeDeliveryAnswers"') IS NOT NULL THEN
            DELETE FROM public."BikeDeliveryAnswers" a
            USING  public."BikeDeliveries" d
            WHERE  a."BikeDeliveryId" = d."BikeDeliveryId"
            AND    d."SalesInvoiceId" = ANY (v_ids);
        END IF;

        DELETE FROM public."BikeDeliveries" WHERE "SalesInvoiceId" = ANY (v_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'BikeDeliveries : %', n;
    END IF;

    -- ---------- VAT challans ----------
    IF cardinality(v_vc_ids) > 0 THEN
        IF to_regclass('public."VatChallanFiles"') IS NOT NULL THEN
            DELETE FROM public."VatChallanFiles" WHERE "VatChallanId" = ANY (v_vc_ids);
        END IF;

        DELETE FROM public."VatChallanLines" WHERE "VatChallanId" = ANY (v_vc_ids);

        DELETE FROM public."VatChallans" WHERE "VatChallanId" = ANY (v_vc_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VatChallans : %', n;
    END IF;

    -- ---------- Bookings ----------
    IF cardinality(v_bk_ids) > 0 THEN
        IF to_regclass('public."BookingLines"') IS NOT NULL THEN
            DELETE FROM public."BookingLines" WHERE "BookingId" = ANY (v_bk_ids);
        END IF;

        IF to_regclass('public."BookingCollections"') IS NOT NULL THEN
            DELETE FROM public."BookingCollections" WHERE "BookingId" = ANY (v_bk_ids);
        END IF;

        DELETE FROM public."Bookings" WHERE "BookingId" = ANY (v_bk_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Bookings : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'Booking' AND "EntityId" = ANY (v_bk_ids);
    END IF;

    -- ---------- Quotations ----------
    IF cardinality(v_sq_ids) > 0 THEN
        IF to_regclass('public."SalesQuotationLines"') IS NOT NULL THEN
            DELETE FROM public."SalesQuotationLines" WHERE "SalesQuotationId" = ANY (v_sq_ids);
        END IF;

        DELETE FROM public."SalesQuotations" WHERE "SalesQuotationId" = ANY (v_sq_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Quotations : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" LIKE 'SalesQuotation%' AND "EntityId" = ANY (v_sq_ids);
    END IF;

    -- ---------- Daily Expenses ----------
    IF to_regclass('public."DailyExpenses"') IS NOT NULL THEN
        IF to_regclass('public."DailyExpenseLines"') IS NOT NULL THEN
            DELETE FROM public."DailyExpenseLines";
        END IF;

        DELETE FROM public."DailyExpenses";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Daily Expenses : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'DailyExpense' AND "EntityId" = ANY (v_dex_ids);
    END IF;

    -- ---------- Terms kept with the documents ----------
    IF to_regclass('public."DocumentTerms"') IS NOT NULL THEN
        DELETE FROM public."DocumentTerms"
        WHERE  ("OperationCode" = 'SIMB' AND "DocumentPublicId" = ANY (v_pubs))
        OR     ("OperationCode" IN ('BKMB', 'BKSP', 'BKAC') AND "DocumentPublicId" = ANY (v_bk_pubs))
        OR     ("OperationCode" IN ('SQMB', 'SQSP', 'SQAC') AND "DocumentPublicId" = ANY (v_sq_pubs));
    END IF;

    -- ---------- History ----------
    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'SalesInvoicesMB' AND "EntityId" = ANY (v_ids))
    OR     ("EntityName" = 'CustomerFile' AND "EntityId" = ANY (v_file_ids))
    OR     ("EntityName" = 'RegistrationProfile' AND "EntityId" = ANY (v_reg_ids))
    OR     "ActivityDescription" = ANY (v_docs)
    OR     "ActivityDescription" LIKE ANY (v_like);

    -- ---------- The invoices ----------
    DELETE FROM public."SalesInvoicesMbPayments" WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesMbLines"    WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesMb"         WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesMb : %', n;

    -- ---------- The postings of these documents ----------
    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherNo" = ANY (v_docs)
    OR     "VoucherType" IN ('SIMB', 'SRMB', 'BKMB', 'SQMB', 'UBC', 'UBS', 'RSMB', 'RSPI', 'GFI',
                           'BKSP', 'BKAC', 'SQSP', 'SQAC', 'DEX');
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings of the documents : %', n;

    -- ===========================================================
    -- 4. Every Receipt / Payment / Journal Voucher and Fund
    --    Transfer (a voucher a KEPT document points to stays)
    -- ===========================================================

    SELECT COALESCE(array_agg(DISTINCT no), ARRAY[]::text[]) INTO v_all
    FROM  (SELECT "VoucherNo" AS no FROM public."ReceiptVoucher"
           UNION ALL
           SELECT "VoucherNo" FROM public."PaymentVoucher"
           UNION ALL
           SELECT "VoucherNo" FROM public."JournalVoucher") x
    WHERE  COALESCE(no, '') <> '';

    IF v_has_ft THEN
        SELECT v_all || COALESCE(array_agg(DISTINCT "VoucherNo"), ARRAY[]::text[]) INTO v_all
        FROM   public."FundTransfer"
        WHERE  COALESCE("VoucherNo", '') <> '';
    END IF;

    -- the ones a document that is still there points to
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('text', 'character varying')
        AND    (c.column_name ILIKE '%VoucherNo%' OR c.column_name IN ('CollectionNo', 'RegistrationReversalNo'))
        AND    c.table_name NOT IN ('ReceiptVoucher', 'ReceiptVoucherLines', 'ReceiptVoucherPayments',
                                    'PaymentVoucher', 'PaymentVoucherLines', 'PaymentVoucherPayments',
                                    'JournalVoucher', 'JournalVoucherLines', 'VoucherEntries',
                                    'FundTransfer', 'FundTransferLines', 'CheckBookLeaves')
        AND    c.table_name NOT ILIKE '%Reconciliation%'
        AND    c.table_name NOT ILIKE '%AutoSettlementRuns'
        ORDER  BY c.table_name, c.column_name
    LOOP
        EXECUTE format('SELECT COALESCE(array_agg(DISTINCT %I), ARRAY[]::text[]), count(*) FROM public.%I WHERE %I = ANY ($1)',
                       v_col.column_name, v_col.table_name, v_col.column_name)
        INTO  v_hit, v_hits
        USING v_all;

        IF v_hits > 0 THEN
            v_keep  := v_keep || v_hit;
            v_found := v_found || format('%s.%s : %s; ', v_col.table_name, v_col.column_name, v_hits);
        END IF;
    END LOOP;

    IF v_found <> '' THEN
        RAISE NOTICE 'KEPT vouchers (a kept document points to them) -> %', v_found;
    END IF;

    SELECT COALESCE(array_agg(x), ARRAY[]::text[]) INTO v_gone
    FROM   unnest(v_all) x
    WHERE  NOT (x = ANY (v_keep));

    SELECT COALESCE(array_agg("ReceiptVoucherId"), ARRAY[]::bigint[]) INTO v_rv
    FROM   public."ReceiptVoucher" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));

    SELECT COALESCE(array_agg("PaymentVoucherId"), ARRAY[]::bigint[]) INTO v_pv
    FROM   public."PaymentVoucher" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));

    SELECT COALESCE(array_agg("JournalVoucherId"), ARRAY[]::bigint[]) INTO v_jv
    FROM   public."JournalVoucher" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));

    IF v_has_ft THEN
        SELECT COALESCE(array_agg("FundTransferId"), ARRAY[]::bigint[]) INTO v_ft
        FROM   public."FundTransfer" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));
    END IF;

    -- ---------- Reconciliation rows of these vouchers ----------
    -- (any status : the settlement / clearing vouchers go too,
    -- unless they also hold a kept voucher)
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
        INTO v_rec USING v_gone;

        EXECUTE format('DELETE FROM public."ActivityHistories" a USING public.%I r
                        WHERE a."EntityName" = $2 AND a."EntityId" = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                       v_tab || 'Reconciliations', v_tab || 'ReconciliationId')
        USING v_gone, v_tab || 'Reconciliations';

        EXECUTE format('DELETE FROM public.%I h USING public.%I r
                        WHERE h.%I = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                       v_tab || 'ReconciliationHistory', v_tab || 'Reconciliations',
                       v_tab || 'ReconciliationId', v_tab || 'ReconciliationId')
        USING v_gone;

        EXECUTE format('DELETE FROM public.%I WHERE "SourceVoucherNo" = ANY ($1)', v_tab || 'Reconciliations')
        USING v_gone;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '% reconciliation rows : %', upper(v_tab), n;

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
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '% reconciliation vouchers : %', upper(v_tab), n;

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

    -- ---------- Check book leaves used by these vouchers ----------
    IF to_regclass('public."CheckBookLeaves"') IS NOT NULL THEN
        UPDATE public."CheckBookLeaves"
        SET    "Status" = 'Unused', "SourceType" = '', "SourceId" = NULL, "SourceNo" = '',
               "PayeeName" = '', "Amount" = 0, "IssuedDate" = NULL, "Reason" = ''
        WHERE  "SourceType" IN ('PV', 'FT')
        AND    "SourceNo" = ANY (v_gone);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Check book leaves unused again : %', n;
    END IF;

    -- ---------- Their postings ----------
    DELETE FROM public."VoucherEntries"
    WHERE  ("VoucherType" IN ('RV', 'PV', 'JV', 'FT') OR "VoucherNo" = ANY (v_gone))
    AND    NOT ("VoucherNo" = ANY (v_keep));
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings of the vouchers : %', n;

    -- ---------- Lines, payments, vouchers ----------
    DELETE FROM public."ReceiptVoucherLines"    WHERE "ReceiptVoucherId" = ANY (v_rv);
    DELETE FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY (v_rv);
    DELETE FROM public."ReceiptVoucher"         WHERE "ReceiptVoucherId" = ANY (v_rv);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receipt Vouchers : %', n;

    DELETE FROM public."PaymentVoucherLines" WHERE "PaymentVoucherId" = ANY (v_pv);

    IF to_regclass('public."PaymentVoucherPayments"') IS NOT NULL THEN
        DELETE FROM public."PaymentVoucherPayments" WHERE "PaymentVoucherId" = ANY (v_pv);
    END IF;

    DELETE FROM public."PaymentVoucher" WHERE "PaymentVoucherId" = ANY (v_pv);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Payment Vouchers : %', n;

    DELETE FROM public."JournalVoucherLines" WHERE "JournalVoucherId" = ANY (v_jv);
    DELETE FROM public."JournalVoucher"      WHERE "JournalVoucherId" = ANY (v_jv);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Journal Vouchers : %', n;

    IF v_has_ft THEN
        IF to_regclass('public."FundTransferLines"') IS NOT NULL THEN
            DELETE FROM public."FundTransferLines" WHERE "FundTransferId" = ANY (v_ft);
        END IF;

        DELETE FROM public."FundTransfer" WHERE "FundTransferId" = ANY (v_ft);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Fund Transfers : %', n;
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'ReceiptVoucher' AND "EntityId" = ANY (v_rv))
    OR     ("EntityName" = 'PaymentVoucher' AND "EntityId" = ANY (v_pv))
    OR     ("EntityName" = 'JournalVoucher' AND "EntityId" = ANY (v_jv))
    OR     ("EntityName" = 'FundTransfer'   AND "EntityId" = ANY (v_ft));

    -- the numbers of the workshop, AC and SP documents are checked
    -- here too, now that the vouchers are gone
    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_docs
    FROM  (SELECT unnest(v_docs) AS x UNION ALL SELECT d.no FROM tmp_fs_docs d) q
    WHERE  COALESCE(x, '') <> '';

    DELETE FROM public."ActivityHistories" WHERE "ActivityDescription" = ANY (v_docs);

    -- ===========================================================
    -- 5. Nothing may still refer to the deleted documents
    -- ===========================================================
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
            RAISE EXCEPTION '% row(s) of %.% still refer to the deleted documents - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    -- ===========================================================
    -- 6. Numbers : every counter goes back to the highest number
    --    of its kind still in use (nothing left = starts at 00001)
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        DROP TABLE IF EXISTS tmp_tc_used;

        CREATE TEMP TABLE tmp_tc_used ON COMMIT DROP AS
        SELECT e."VoucherNo" AS no FROM public."VoucherEntries" e
        UNION
        SELECT "VoucherNo" FROM public."ReceiptVoucher"
        UNION
        SELECT "VoucherNo" FROM public."PaymentVoucher"
        UNION
        SELECT "VoucherNo" FROM public."JournalVoucher"
        UNION
        SELECT "ReturnNo" FROM public."SalesReturns";

        IF v_has_ft THEN
            INSERT INTO tmp_tc_used SELECT "VoucherNo" FROM public."FundTransfer";
        END IF;

        IF to_regclass('public."Bookings"') IS NOT NULL THEN
            INSERT INTO tmp_tc_used SELECT "BookingNo" FROM public."Bookings";
        END IF;

        IF to_regclass('public."SalesQuotations"') IS NOT NULL THEN
            INSERT INTO tmp_tc_used SELECT "QuotationNo" FROM public."SalesQuotations";
        END IF;

        IF to_regclass('public."EmiClaimSheets"') IS NOT NULL THEN
            INSERT INTO tmp_tc_used SELECT "SheetNo" FROM public."EmiClaimSheets";
        END IF;

        IF to_regclass('public."EmiClaimCollections"') IS NOT NULL THEN
            INSERT INTO tmp_tc_used SELECT "CollectionNo" FROM public."EmiClaimCollections";
        END IF;

        FOREACH v_tab IN ARRAY ARRAY['Pos', 'Mfs', 'Emi', 'Check']
        LOOP
            IF to_regclass(format('public.%I', v_tab || 'ReconciliationVouchers')) IS NOT NULL THEN
                EXECUTE format('INSERT INTO tmp_tc_used SELECT "VoucherNo" FROM public.%I', v_tab || 'ReconciliationVouchers');
            END IF;
        END LOOP;

        UPDATE public."VoucherSequences" s
        SET    "LastNumber"   = COALESCE(
                   (
                       SELECT max(substring(d.no FROM '([0-9]+)$')::integer)
                       FROM   tmp_tc_used d
                       WHERE  d.no LIKE s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                                       || lpad(s."PeriodMonth"::text, 2, '0') || '-%'
                       AND    d.no ~ '^[A-Za-z]+-[0-9]+-[0-9]+-[0-9]+-[0-9]+$'
                   ), 0),
               "ModifiedDate" = now()
        WHERE  s."Prefix" IN ('SIMB', 'SRMB', 'BKMB', 'SQMB', 'RV', 'PV', 'JV', 'FT', 'RRV', 'RRP',
                              'ECS', 'ECA', 'ECC', 'UBC', 'UBS', 'RSMB', 'RSPI', 'GFI',
                              'SIAC', 'SRAC', 'SISP', 'SRSP', 'BKSP', 'BKAC', 'SQSP', 'SQAC', 'DEX');
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters set back : %', n;
    END IF;

    RAISE NOTICE 'Done : FRESH START. All sales, workshop, enquiry and voucher test data is cleared. Stock and bikes are back, numbers start again.';
END $$;

COMMIT;

-- Check : what is left (all should be 0, except vouchers a kept
-- document points to)
SELECT (SELECT count(*) FROM public."SalesInvoicesMb")  AS "MB invoices left",
       (SELECT count(*) FROM public."SalesInvoicesSp")  AS "SP invoices left",
       (SELECT count(*) FROM public."SalesInvoicesAc")  AS "AC invoices left",
       (SELECT count(*) FROM public."JobCards")         AS "Job cards left",
       (SELECT count(*) FROM public."SalesEnquiries")   AS "Sales enquiries left",
       (SELECT count(*) FROM public."UsedBikes")        AS "Used bikes left",
       (SELECT count(*) FROM public."ReceiptVoucher")   AS "Receipt Vouchers left",
       (SELECT count(*) FROM public."PaymentVoucher")   AS "Payment Vouchers left",
       (SELECT count(*) FROM public."JournalVoucher")   AS "Journal Vouchers left",
       (SELECT count(*) FROM public."FundTransfer")     AS "Fund Transfers left";
