ROLLBACK;

-- ============================================================
-- Ledger : CLEAR EVERY POSTING EXCEPT THE BIKE PURCHASE (PIMB)
-- (owner 2026-11-27)
--
-- !!! LOCAL TEST DATABASE ONLY (AppCoreERP_Studio). NEVER RUN ON
-- !!! A CLIENT (Moto Zone, Moto Corner, Demo). IT CANNOT BE UNDONE.
--
-- Run Delete_Vouchers_All.sql first. This one then removes what
-- that script kept :
--   1. every ledger posting (VoucherEntries) that is NOT of a
--      Purchase Invoice - MB (type PIMB) : the Fixed Asset
--      journals (JV), accessories opening stock (OPAC), product
--      transfer (TRF), workshop parts issue / return / outsourced
--      part (WPI / WPR / WOP) and any other type
--   2. the Journal Vouchers that are left (lines, vouchers,
--      history) and the JV number counter (JV starts from 00001)
--
-- KEPT : the postings of the bike purchase (PIMB), so the bikes
-- in stock keep their value in the ledger.
--
-- NOT touched : the documents themselves. The fixed assets, the
-- opening stock, the transfer and the workshop jobs stay as
-- records, now WITHOUT ledger entries (and the fixed asset
-- records name journals that are gone). Stock quantities do not
-- change.
--
-- Run the whole script (F5). Re-runnable. ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_jv  bigint[];
    n     bigint;
    r     record;
BEGIN
    IF to_regclass('public."VoucherEntries"') IS NULL THEN
        RAISE EXCEPTION 'Table VoucherEntries not found - nothing changed.';
    END IF;

    -- ---- what goes (shown on the Messages tab) ---------------
    FOR r IN
        SELECT "VoucherType" AS type, count(*) AS lines, count(DISTINCT "VoucherNo") AS docs
        FROM   public."VoucherEntries"
        WHERE  "VoucherType" <> 'PIMB'
        GROUP  BY "VoucherType"
        ORDER  BY "VoucherType"
    LOOP
        RAISE NOTICE 'Postings removed : % - % line(s) of % document(s)', r.type, r.lines, r.docs;
    END LOOP;

    -- ---- 1. postings -----------------------------------------
    DELETE FROM public."VoucherEntries" WHERE "VoucherType" <> 'PIMB';

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VoucherEntries : %', n;

    -- ---- 2. the journal vouchers that are left ----------------
    IF to_regclass('public."JournalVoucher"') IS NOT NULL THEN
        SELECT COALESCE(array_agg("JournalVoucherId"), '{}') INTO v_jv FROM public."JournalVoucher";

        IF to_regclass('public."JournalVoucherLines"') IS NOT NULL THEN
            DELETE FROM public."JournalVoucherLines";
        END IF;

        DELETE FROM public."JournalVoucher";

        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'JournalVoucher : %', n;

        IF to_regclass('public."ActivityHistories"') IS NOT NULL THEN
            DELETE FROM public."ActivityHistories"
            WHERE  "EntityName" = 'JournalVoucher' AND "EntityId" = ANY (v_jv);
        END IF;

        DELETE FROM public."VoucherSequences" WHERE "Prefix" = 'JV';

        RAISE NOTICE 'JV numbers start from 00001';
    END IF;
END $$;

COMMIT;

SELECT "VoucherType", count(*) AS "lines left", count(DISTINCT "VoucherNo") AS "documents left"
FROM   public."VoucherEntries"
GROUP  BY "VoucherType"
ORDER  BY "VoucherType";
