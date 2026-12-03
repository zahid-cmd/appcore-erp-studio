ROLLBACK;

/*===============================================================
  TestClear_Enquiries.sql   (owner 2026-12-03)

  Clears the Enquiry Management data of the TEST database for a
  fresh start of the Enquiry -> Sales testing.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  RUN ORDER for a fresh start :
    1. TestClear_ServiceOperations.sql   (only if job cards exist)
    2. TestClear_Enquiries.sql           (this script)
    3. TestClear_SalesMb_Resale_Vouchers.sql
  This script goes BEFORE the MB clear : a matured enquiry and a
  sold bike (Service Vehicle) keep the invoice number, and the MB
  clear stops when anything still refers to a deleted invoice.

  DELETES :
    Sales Enquiries     every enquiry, its follow-ups and test
                        rides
    Service Enquiries   every enquiry, its lines, follow-ups and
                        appointments
    Sold Bikes          every Service Vehicle and its service
                        schedule (posting an MB invoice makes them
                        again)
    Enquiry Contacts    every enquirer
    History             of the rows above

  KEPT :
    Enquiry Settings (sources, statuses, interest levels, follow-up
    methods, suspend reasons, time slots), the switches, customers,
    everything outside Enquiry Management.

  Numbers : an enquiry number is the highest of its month + 1, so
  the next enquiry starts again at 00001.

  STOPS, CHANGING NOTHING, when a table outside Enquiry Management
  still points to one of these rows (a job card of a sold bike ...).
  The message names the table : run TestClear_ServiceOperations.sql
  first, or tell Claude.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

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
            RAISE EXCEPTION '% row(s) of %.% still point to Enquiry Management rows - nothing changed. Run TestClear_ServiceOperations.sql first, or tell Claude.',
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

    RAISE NOTICE 'Done : Enquiry Management data is cleared. Now run TestClear_SalesMb_Resale_Vouchers.sql.';
END $$;

COMMIT;

-- Check : all should be 0
SELECT (SELECT count(*) FROM public."SalesEnquiries")   AS "Sales enquiries left",
       (SELECT count(*) FROM public."SalesTestRides")   AS "Test rides left",
       (SELECT count(*) FROM public."ServiceEnquiries") AS "Service enquiries left",
       (SELECT count(*) FROM public."ServiceVehicles")  AS "Sold bikes left",
       (SELECT count(*) FROM public."EnquiryContacts")  AS "Contacts left";
