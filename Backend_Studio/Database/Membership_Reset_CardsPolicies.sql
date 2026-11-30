ROLLBACK;

-- ============================================================
-- Membership reset (owner 2026-11-30) : delete ALL membership
-- cards and policies, so the setup starts again.
--
-- Deletes (deleted rows too) :
--   MembershipServices rows of the cards (complimentary services)
--   MembershipPolicies
--   MembershipCards
--   the ledgers they made in GeneralLedgers :
--     card Fee / Discount ledgers, service Income / Expense ledgers
--
-- It STOPS and changes nothing when :
--   * a membership exists (MembershipStatus / MembershipFees rows) :
--     they are sold to customers; tell Claude first
--   * any of those ledgers has a posted voucher line
--     (VoucherEntries) : money was booked on them
--
-- Card / policy / service codes start again from 001.
-- This cannot be undone : take a backup first if unsure.
-- Run the whole script (F5) on AppCoreERP_Studio. ASCII only.
-- Safe to run more than once. No API restart needed.
-- ============================================================

BEGIN;

DO $$
DECLARE
    has_services  boolean := to_regclass('public."MembershipServices"') IS NOT NULL;
    has_status    boolean := to_regclass('public."MembershipStatus"')   IS NOT NULL;
    has_fees      boolean := to_regclass('public."MembershipFees"')     IS NOT NULL;
    n             bigint  := 0;
    codes         text[];
BEGIN
    -- 1. Memberships sold : stop
    IF has_status THEN
        EXECUTE 'SELECT COUNT(*) FROM public."MembershipStatus"' INTO n;
        IF n > 0 THEN
            RAISE EXCEPTION 'Stopped : % membership(s) exist in MembershipStatus. Nothing was deleted.', n;
        END IF;
    END IF;

    IF has_fees THEN
        EXECUTE 'SELECT COUNT(*) FROM public."MembershipFees"' INTO n;
        IF n > 0 THEN
            RAISE EXCEPTION 'Stopped : % membership fee collection(s) exist. Nothing was deleted.', n;
        END IF;
    END IF;

    -- 2. The ledgers the cards and their services made
    SELECT array_agg(DISTINCT code) INTO codes
    FROM
    (
        SELECT "FeeLedgerCode" AS code FROM public."MembershipCards"
        UNION ALL
        SELECT "DiscountLedgerCode" FROM public."MembershipCards"
    ) x
    WHERE COALESCE(code, '') <> '';

    IF has_services THEN
        EXECUTE
            'SELECT array_agg(DISTINCT code) FROM
             (
                 SELECT unnest($1) AS code
                 UNION ALL
                 SELECT "IncomeLedgerCode" FROM public."MembershipServices" WHERE "MembershipCardId" IS NOT NULL
                 UNION ALL
                 SELECT "ExpenseLedgerCode" FROM public."MembershipServices" WHERE "MembershipCardId" IS NOT NULL
             ) y
             WHERE COALESCE(code, '''') <> '''''
        INTO codes
        USING COALESCE(codes, ARRAY[]::text[]);
    END IF;

    codes := COALESCE(codes, ARRAY[]::text[]);

    -- 3. Money booked on them : stop
    SELECT COUNT(*) INTO n
    FROM   public."VoucherEntries" v
    WHERE  v."LedgerCode" = ANY(codes);

    IF n > 0 THEN
        RAISE EXCEPTION 'Stopped : % voucher line(s) are posted on membership ledgers. Nothing was deleted.', n;
    END IF;

    -- 4. Delete : services, policies, cards, ledgers
    IF has_services THEN
        EXECUTE 'DELETE FROM public."MembershipServices" WHERE "MembershipCardId" IS NOT NULL';
    END IF;

    DELETE FROM public."MembershipPolicies";

    DELETE FROM public."MembershipCards";

    DELETE FROM public."GeneralLedgers" g
    WHERE  g."LedgerCode" = ANY(codes);

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Deleted all membership cards and policies, their services and % ledger(s) : %', n, codes;
END
$$;

COMMIT;

-- Result : all four should show 0
SELECT 'MembershipCards' AS "Table", COUNT(*) AS "Rows" FROM public."MembershipCards"
UNION ALL
SELECT 'MembershipPolicies', COUNT(*) FROM public."MembershipPolicies"
UNION ALL
SELECT 'Membership ledgers left', COUNT(*)
FROM   public."GeneralLedgers" g
WHERE  g."SubGroupCode" IN ('SUB-009-003-001', 'SUB-004-002-002', 'SUB-004-002-001')
AND    NOT g."IsDeleted";
