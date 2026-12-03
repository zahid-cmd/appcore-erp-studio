ROLLBACK;

/*===============================================================
  TestClear_Customers.sql   (owner 2026-12-03)

  Deletes the CUSTOMERS of the TEST database, after keeping a
  backup copy of them inside the same database.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  RUN ORDER :
    1. TestClear_All_FreshStart.sql   (sales, service, enquiries,
                                       vouchers)
    2. TestClear_Customers.sql        (this script)

  BACKUP (made first, every run) :
    schema test_backup :
      "CustomerProfiles_<date>_<time>"   every customer
      "CustomerLedgers_<date>_<time>"    their receivable ledgers
    The Messages tab gives the two names. They are plain copies :
    nothing in the application reads them.

  DELETES :
    every Customer Profile, its receivable ledger (only a ledger
    of the customer receivable sub group SUB-002-002-006), its
    history.

  KEPT :
    - the Walk-in customer
    - a customer that a KEPT row still points to : a posting on
      his ledger (an opening balance ...), a membership, a tax
      token bike ... The Messages tab lists them ("KEPT ...").
    - everything else.

  Numbers : a customer code and a ledger code are the highest in
  use + 1, so they start again by themselves.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_stamp    text := to_char(now(), 'YYYYMMDD_HH24MISS');
    v_ids      bigint[];
    v_codes    text[];
    v_ledgers  text[];
    v_gl_ids   bigint[];
    v_keep     bigint[] := ARRAY[]::bigint[];
    v_hit_ids  bigint[];
    v_hit_txt  text[];
    v_more     bigint[];
    v_found    text := '';
    v_col      record;
    v_hits     bigint;
    n          bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    -- ===========================================================
    -- 1. Backup
    -- ===========================================================
    CREATE SCHEMA IF NOT EXISTS test_backup;

    EXECUTE format('CREATE TABLE test_backup.%I AS SELECT * FROM public."CustomerProfiles"',
                   'CustomerProfiles_' || v_stamp);
    GET DIAGNOSTICS n = ROW_COUNT;
    RAISE NOTICE 'Backup : test_backup."CustomerProfiles_%" : % customer(s)', v_stamp, n;

    EXECUTE format('CREATE TABLE test_backup.%I AS
                    SELECT g.* FROM public."GeneralLedgers" g
                    WHERE  g."LedgerCode" IN (SELECT c."ReceivableLedgerCode" FROM public."CustomerProfiles" c
                                              WHERE  COALESCE(c."ReceivableLedgerCode", '''') <> '''')',
                   'CustomerLedgers_' || v_stamp);
    GET DIAGNOSTICS n = ROW_COUNT;
    RAISE NOTICE 'Backup : test_backup."CustomerLedgers_%" : % ledger(s)', v_stamp, n;

    -- ===========================================================
    -- 2. The customers (the Walk-in customer stays)
    -- ===========================================================
    SELECT COALESCE(array_agg(c."CustomerId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(c."CustomerCode") FILTER (WHERE COALESCE(c."CustomerCode", '') <> ''), ARRAY[]::text[]),
           COALESCE(array_agg(c."ReceivableLedgerCode") FILTER (WHERE COALESCE(c."ReceivableLedgerCode", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_codes, v_ledgers
    FROM   public."CustomerProfiles" c
    WHERE  NOT COALESCE(c."IsWalkIn", false);

    SELECT COALESCE(array_agg(g."GeneralLedgerId"), ARRAY[]::bigint[])
    INTO   v_gl_ids
    FROM   public."GeneralLedgers" g
    WHERE  g."LedgerCode" = ANY (v_ledgers);

    RAISE NOTICE 'Customers looked at : %', cardinality(v_ids);

    -- ===========================================================
    -- 3. The ones a kept row still points to stay
    -- ===========================================================

    -- ---------- by customer id ----------
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('bigint', 'integer')
        AND    c.column_name = 'CustomerId'
        AND    c.table_name <> 'CustomerProfiles'
        ORDER  BY c.table_name
    LOOP
        EXECUTE format('SELECT COALESCE(array_agg(DISTINCT %1$I::bigint), ARRAY[]::bigint[]), count(*)
                        FROM public.%2$I WHERE %1$I = ANY ($1)',
                       v_col.column_name, v_col.table_name)
        INTO  v_hit_ids, v_hits
        USING v_ids;

        IF v_hits > 0 THEN
            v_keep  := v_keep || v_hit_ids;
            v_found := v_found || format('%s.%s : %s; ', v_col.table_name, v_col.column_name, v_hits);
        END IF;
    END LOOP;

    -- ---------- by ledger id ----------
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('bigint', 'integer')
        AND    c.column_name = 'GeneralLedgerId'
        AND    c.table_name <> 'GeneralLedgers'
        ORDER  BY c.table_name
    LOOP
        EXECUTE format('SELECT COALESCE(array_agg(DISTINCT %1$I::bigint), ARRAY[]::bigint[]), count(*)
                        FROM public.%2$I WHERE %1$I = ANY ($1)',
                       v_col.column_name, v_col.table_name)
        INTO  v_hit_ids, v_hits
        USING v_gl_ids;

        IF v_hits > 0 THEN
            SELECT COALESCE(array_agg(c."CustomerId"), ARRAY[]::bigint[])
            INTO   v_more
            FROM   public."CustomerProfiles" c
            JOIN   public."GeneralLedgers" g ON g."LedgerCode" = c."ReceivableLedgerCode"
            WHERE  g."GeneralLedgerId" = ANY (v_hit_ids);

            v_keep  := v_keep || v_more;
            v_found := v_found || format('%s.%s : %s; ', v_col.table_name, v_col.column_name, v_hits);
        END IF;
    END LOOP;

    -- ---------- by customer code or ledger code (postings ...) ----------
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('character varying', 'text', 'character')
        AND    c.table_name NOT IN ('CustomerProfiles', 'GeneralLedgers', 'ActivityHistories')
        ORDER  BY c.table_name, c.column_name
    LOOP
        EXECUTE format('SELECT COALESCE(array_agg(DISTINCT %1$I::text), ARRAY[]::text[]), count(*)
                        FROM public.%2$I WHERE %1$I = ANY ($1) OR %1$I = ANY ($2)',
                       v_col.column_name, v_col.table_name)
        INTO  v_hit_txt, v_hits
        USING v_codes, v_ledgers;

        IF v_hits > 0 THEN
            SELECT COALESCE(array_agg(c."CustomerId"), ARRAY[]::bigint[])
            INTO   v_more
            FROM   public."CustomerProfiles" c
            WHERE  c."CustomerCode" = ANY (v_hit_txt) OR c."ReceivableLedgerCode" = ANY (v_hit_txt);

            v_keep  := v_keep || v_more;
            v_found := v_found || format('%s.%s : %s; ', v_col.table_name, v_col.column_name, v_hits);
        END IF;
    END LOOP;

    IF v_found <> '' THEN
        RAISE NOTICE 'KEPT customers (a kept row points to them) -> %', v_found;
    END IF;

    -- what goes
    SELECT COALESCE(array_agg(c."CustomerId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(c."ReceivableLedgerCode") FILTER (WHERE COALESCE(c."ReceivableLedgerCode", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_ledgers
    FROM   public."CustomerProfiles" c
    WHERE  NOT COALESCE(c."IsWalkIn", false)
    AND    NOT (c."CustomerId" = ANY (v_keep));

    -- a ledger that a customer who stays also uses is not touched
    SELECT COALESCE(array_agg(x), ARRAY[]::text[])
    INTO   v_ledgers
    FROM   unnest(v_ledgers) x
    WHERE  NOT EXISTS (SELECT 1 FROM public."CustomerProfiles" c
                       WHERE  c."ReceivableLedgerCode" = x AND NOT (c."CustomerId" = ANY (v_ids)));

    -- ===========================================================
    -- 4. Delete
    -- ===========================================================
    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" = 'Customer Profiles' AND "EntityId" = ANY (v_ids);

    DELETE FROM public."CustomerProfiles" WHERE "CustomerId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Customers deleted : %', n;

    DELETE FROM public."GeneralLedgers"
    WHERE  "LedgerCode" = ANY (v_ledgers)
    AND    "SubGroupCode" = 'SUB-002-002-006';
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Customer ledgers deleted : %', n;

    SELECT count(*) INTO n FROM public."GeneralLedgers" WHERE "LedgerCode" = ANY (v_ledgers);

    IF n > 0 THEN
        RAISE NOTICE '% ledger(s) of deleted customers are NOT under SUB-002-002-006 : left as they are. Tell Claude.', n;
    END IF;

    RAISE NOTICE 'Done : customers kept = % (Walk-in included).', (SELECT count(*) FROM public."CustomerProfiles");
END $$;

COMMIT;

-- Check : the customers that are left
SELECT c."CustomerCode", c."CustomerName", c."IsWalkIn", c."ReceivableLedgerCode"
FROM   public."CustomerProfiles" c
ORDER  BY c."CustomerCode";
