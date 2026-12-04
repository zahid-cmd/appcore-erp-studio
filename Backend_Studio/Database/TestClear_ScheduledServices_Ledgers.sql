ROLLBACK;

/*===============================================================
  TestClear_ScheduledServices_Ledgers.sql   (owner 2026-12-04)

  Removes the income ledgers that were created one by one from
  Scheduled Services (the old "Configure"), so that they can be
  created again with the new "Create Ledgers" button.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  FIRST IT CHECKS every such ledger :
    - no posting in "VoucherEntries"
    - its code is not written in any other table (any column
      whose name ends with "LedgerCode")
    - no other table points to the ledger row
      ("GeneralLedgerId" / "LedgerId")
  A ledger that is USED is KEPT, with its service untouched. The
  Messages tab says which ("KEPT ...").

  FOR THE UNUSED ONES :
    - the General Ledger row is deleted
    - the scheduled service goes back to Pending : Service Code
      and Income Ledger cleared. Its amounts are not touched.

  RUN ServicePolicySchedules_Amount.sql BEFORE THIS ONE, so the
  amounts are already copied to the Service Policy.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_row   record;
    v_col   record;
    v_hits  bigint;
    v_used  text;
    v_lid   bigint;
    v_gone  int := 0;
    v_kept  int := 0;
BEGIN
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). This script runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    FOR v_row IN
        SELECT s."ScheduledServiceId",
               s."ServiceName",
               s."ServiceCode",
               s."IncomeLedgerCode"
        FROM   "ScheduledServices" s
        WHERE  s."IncomeLedgerCode" <> ''
        ORDER  BY s."IncomeLedgerCode"
    LOOP
        v_used := '';

        -- 1. The ledger code written anywhere else
        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM   information_schema.columns c
            JOIN   information_schema.tables t
                   ON  t.table_schema = c.table_schema
                   AND t.table_name   = c.table_name
                   AND t.table_type   = 'BASE TABLE'
            WHERE  c.table_schema = 'public'
              AND  c.column_name LIKE '%LedgerCode'
              AND  c.data_type IN ('character varying', 'text')
              AND  c.table_name NOT IN ('GeneralLedgers', 'ScheduledServices')
        LOOP
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = $1',
                           v_col.table_name, v_col.column_name)
            INTO  v_hits
            USING v_row."IncomeLedgerCode";

            IF v_hits > 0 THEN
                v_used := v_used || ' ' || v_col.table_name || '.' || v_col.column_name || ' (' || v_hits || ')';
            END IF;
        END LOOP;

        -- 2. The ledger row pointed to by id
        SELECT g."GeneralLedgerId"
        INTO   v_lid
        FROM   "GeneralLedgers" g
        WHERE  g."LedgerCode" = v_row."IncomeLedgerCode"
        LIMIT  1;

        IF v_lid IS NOT NULL THEN
            FOR v_col IN
                SELECT c.table_name, c.column_name
                FROM   information_schema.columns c
                JOIN   information_schema.tables t
                       ON  t.table_schema = c.table_schema
                       AND t.table_name   = c.table_name
                       AND t.table_type   = 'BASE TABLE'
                WHERE  c.table_schema = 'public'
                  AND  c.column_name IN ('GeneralLedgerId', 'LedgerId')
                  AND  c.data_type IN ('bigint', 'integer')
                  AND  c.table_name <> 'GeneralLedgers'
            LOOP
                EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = $1',
                               v_col.table_name, v_col.column_name)
                INTO  v_hits
                USING v_lid;

                IF v_hits > 0 THEN
                    v_used := v_used || ' ' || v_col.table_name || '.' || v_col.column_name || ' (' || v_hits || ')';
                END IF;
            END LOOP;
        END IF;

        IF v_used <> '' THEN
            v_kept := v_kept + 1;
            RAISE NOTICE 'KEPT    % | % | % : used in%', v_row."IncomeLedgerCode", v_row."ServiceCode", v_row."ServiceName", v_used;
            CONTINUE;
        END IF;

        DELETE FROM "GeneralLedgers" g
        WHERE  g."LedgerCode" = v_row."IncomeLedgerCode";

        UPDATE "ScheduledServices" s
        SET    "ServiceCode"          = '',
               "IncomeLedgerCode"     = '',
               "IncomeLedgerName"     = '',
               "ServiceSubCategoryId" = NULL,
               "IsConfigured"         = false
        WHERE  s."ScheduledServiceId" = v_row."ScheduledServiceId";

        v_gone := v_gone + 1;
        RAISE NOTICE 'DELETED % | % | %', v_row."IncomeLedgerCode", v_row."ServiceCode", v_row."ServiceName";
    END LOOP;

    RAISE NOTICE 'Done : % ledger(s) deleted, % kept.', v_gone, v_kept;
END $$;

COMMIT;

-- Check : scheduled services that still hold a ledger (the kept ones)
SELECT s."ServiceName",
       s."ServiceCode",
       s."IncomeLedgerCode",
       s."IsConfigured"
FROM   "ScheduledServices" s
WHERE  s."IncomeLedgerCode" <> ''
ORDER  BY s."IncomeLedgerCode";
