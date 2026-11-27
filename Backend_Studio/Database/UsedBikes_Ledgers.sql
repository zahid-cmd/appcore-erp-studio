ROLLBACK;

-- =====================================================================
-- UsedBikes_Ledgers.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- The three ledgers of the Resale & Exchange Shop, made the same way as
-- Workshop Outsourcing (a class of its own each, so used bikes never
-- mix with the new-bike figures), and chosen on Posting Setup :
--
--   Class (new)                      Like      Ledger                   Posting Setup
--   Used Bikes Stock                 CLS-010   Used Bikes Stock         USED-BIKES-STOCK
--   Used Bike Sales                  CLS-012   Used Bike Sales          USED-BIKE-SALES
--   Cost of Goods Sold - Used Bikes  CLS-011   Cost of Used Bikes Sold  USED-BIKE-COST-OF-SALES
--
-- Each class gets one group, one sub group and one ledger. Mode, class
-- type and prefix are copied from the "Like" class; the Statement Type
-- is Asset / Income / Cost of Goods Sold.
--
-- A purpose that already has a ledger on Posting Setup is left alone.
-- Run after UsedBikeSales_Engine.sql. One transaction. Safe to run
-- again. Run the whole script (F5). ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    r           record;
    t           record;
    v_class_id  bigint;
    v_class     text;
    v_mode      text;
    v_no        text;
    v_group_id  bigint;
    v_group     text;
    v_sub_id    bigint;
    v_sub       text;
    v_ledger    text;
    v_seq       int;
BEGIN
    FOR r IN
        SELECT *
        FROM   (VALUES
                   ('USED-BIKES-STOCK',        'CLS-010', 'Asset',              'Used Bikes Stock',                'Used Bikes Stock',        'Used Bikes Stock'),
                   ('USED-BIKE-SALES',         'CLS-012', 'Income',             'Used Bike Sales',                 'Used Bike Sales',         'Used Bike Sales'),
                   ('USED-BIKE-COST-OF-SALES', 'CLS-011', 'Cost of Goods Sold', 'Cost of Goods Sold - Used Bikes', 'COGS - Used Bikes',       'Cost of Used Bikes Sold')
               ) AS v(purpose, like_class, statement_type, class_name, group_name, ledger_name)
    LOOP
        IF NOT EXISTS (SELECT 1 FROM public."PostingSetups" WHERE "PurposeCode" = r.purpose) THEN
            -- a company without the Resale & Exchange Shop has only
            -- USED-BIKES-STOCK (UsedBikes_Engine.sql) : the rest is skipped
            RAISE NOTICE 'Posting Setup purpose % not found (its engine script was not run) : skipped.', r.purpose;
            CONTINUE;
        END IF;

        IF EXISTS (SELECT 1 FROM public."PostingSetups" WHERE "PurposeCode" = r.purpose AND COALESCE("LedgerCode", '') <> '') THEN
            RAISE NOTICE '% already has a ledger on Posting Setup : left alone.', r.purpose;
            CONTINUE;
        END IF;

        -- ---------- Class ----------
        SELECT "AccountClassId", "ClassCode", "Mode" INTO v_class_id, v_class, v_mode
        FROM   public."AccountClasses"
        WHERE  "ClassName" = r.class_name
        AND    NOT "IsDeleted";

        IF v_class_id IS NULL THEN
            SELECT * INTO t
            FROM   public."AccountClasses"
            WHERE  "ClassCode" = r.like_class
            AND    NOT "IsDeleted";

            IF t."AccountClassId" IS NULL THEN
                RAISE EXCEPTION 'Account class % not found (the new class % is made like it) - nothing changed.', r.like_class, r.class_name;
            END IF;

            SELECT COALESCE(max(substring("ClassCode" FROM '([0-9]+)$')::int), 0) + 1 INTO v_seq
            FROM   public."AccountClasses"
            WHERE  "ClassCode" ~ '^CLS-[0-9]+$';

            v_class := 'CLS-' || lpad(v_seq::text, 3, '0');
            v_mode  := t."Mode";

            INSERT INTO public."AccountClasses"
                ("ClassType", "ClassCode", "ClassName", "Mode", "ClassPrefix", "AllowManualGroupCreation",
                 "StatementType", "BusinessLine", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES
                (t."ClassType", v_class, r.class_name, t."Mode", t."ClassPrefix", true,
                 r.statement_type, '', 'Resale & Exchange Shop (UsedBikes_Ledgers.sql).', true, false, 1, now())
            RETURNING "AccountClassId" INTO v_class_id;
        END IF;

        v_no := substring(v_class FROM '([0-9]+)$');

        -- ---------- Group ----------
        SELECT "AccountGroupId", "GroupCode" INTO v_group_id, v_group
        FROM   public."AccountGroups"
        WHERE  "AccountClassId" = v_class_id
        AND    NOT "IsDeleted"
        ORDER  BY "GroupCode"
        LIMIT  1;

        IF v_group_id IS NULL THEN
            v_group := 'GRP-' || v_no || '-001';

            INSERT INTO public."AccountGroups"
                ("AccountClassId", "ClassCode", "Mode", "GroupCode", "GroupName", "AllowManualSubGroup",
                 "CashFlowActivity", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES
                (v_class_id, v_class, v_mode, v_group, r.group_name, true,
                 'Operating', 'Resale & Exchange Shop (UsedBikes_Ledgers.sql).', true, false, 1, now())
            RETURNING "AccountGroupId" INTO v_group_id;
        END IF;

        -- ---------- Sub group ----------
        SELECT "AccountSubGroupId", "SubGroupCode" INTO v_sub_id, v_sub
        FROM   public."AccountSubGroups"
        WHERE  "AccountGroupId" = v_group_id
        AND    NOT "IsDeleted"
        ORDER  BY "SubGroupCode"
        LIMIT  1;

        IF v_sub_id IS NULL THEN
            v_sub := 'SUB-' || substring(v_group FROM '^GRP-(.+)$') || '-001';

            INSERT INTO public."AccountSubGroups"
                ("AccountClassId", "AccountGroupId", "ClassCode", "Mode", "GroupCode", "SubGroupCode", "SubGroupName",
                 "AllowManualLedger", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES
                (v_class_id, v_group_id, v_class, v_mode, v_group, v_sub, r.group_name,
                 true, 'Resale & Exchange Shop (UsedBikes_Ledgers.sql).', true, false, 1, now())
            RETURNING "AccountSubGroupId" INTO v_sub_id;
        END IF;

        -- ---------- Ledger ----------
        SELECT "LedgerCode" INTO v_ledger
        FROM   public."GeneralLedgers"
        WHERE  "AccountSubGroupId" = v_sub_id
        AND    "LedgerName" = r.ledger_name
        AND    NOT "IsDeleted";

        IF v_ledger IS NULL THEN
            SELECT COALESCE(max(substring("LedgerCode" FROM '([0-9]+)$')::int), 0) + 1 INTO v_seq
            FROM   public."GeneralLedgers"
            WHERE  "SubGroupCode" = v_sub;

            v_ledger := 'GLR-' || substring(v_sub FROM '^SUB-(.+)$') || '-' || lpad(v_seq::text, 5, '0');

            INSERT INTO public."GeneralLedgers"
                ("AccountClassId", "AccountGroupId", "AccountSubGroupId", "ClassCode", "Mode", "GroupCode",
                 "SubGroupCode", "LedgerCode", "LedgerName", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES
                (v_class_id, v_group_id, v_sub_id, v_class, v_mode, v_group,
                 v_sub, v_ledger, r.ledger_name, 'Resale & Exchange Shop (UsedBikes_Ledgers.sql).', true, false, 1, now());
        END IF;

        -- ---------- Posting Setup ----------
        UPDATE public."PostingSetups"
        SET    "LedgerCode" = v_ledger
        WHERE  "PurposeCode" = r.purpose
        AND    COALESCE("LedgerCode", '') = '';

        RAISE NOTICE '% : class % / ledger % %', r.purpose, v_class, v_ledger, r.ledger_name;
    END LOOP;
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the three purposes and their ledgers
-- ---------------------------------------------------------------------

SELECT p."PurposeCode",
       p."PurposeName",
       p."LedgerCode",
       COALESCE(l."LedgerName", '') AS "Ledger",
       COALESCE(c."ClassCode", '')  AS "Class",
       COALESCE(c."ClassName", '')  AS "Class Name",
       COALESCE(c."StatementType", '') AS "Statement"
FROM   public."PostingSetups" p
LEFT JOIN public."GeneralLedgers" l ON l."LedgerCode" = p."LedgerCode" AND NOT l."IsDeleted"
LEFT JOIN public."AccountClasses" c ON c."AccountClassId" = l."AccountClassId"
WHERE  p."PurposeCode" IN ('USED-BIKES-STOCK', 'USED-BIKE-SALES', 'USED-BIKE-COST-OF-SALES')
ORDER  BY p."DisplayOrder";
