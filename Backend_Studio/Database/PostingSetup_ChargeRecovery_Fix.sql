ROLLBACK;

-- ============================================================
-- Posting Setup : Charges Recovery ledgers FIX  (2026-11-22)
--
-- Problem : Posting Setup pointed the four "Charges Recovery"
-- purposes to GLR-011-001-001-0000x. In this chart of accounts
-- those codes are "COGS - Workshop Outsourcing" ledgers; the
-- recovery (income) ledgers are GLR-009-001-001-0000x in sub
-- group SUB-009-001-001. So MFS / POS / EMI charges paid by the
-- customer were credited to COGS.
--
-- What it does
--   1. Points the four purposes to the right ledgers :
--        MFS-RECOVERY        GLR-009-001-001-00001
--        POS-RECOVERY        GLR-009-001-001-00002
--        EMI-RECOVERY        GLR-009-001-001-00003
--        DISHONOUR-RECOVERY  GLR-009-001-001-00004
--      and sets their allowed sub group to SUB-009-001-001.
--   2. Moves the charge lines already posted to the wrong COGS
--      ledgers (only lines whose narration speaks of a charge)
--      to the right ledger.
--
-- Safe : does nothing for a purpose that already points into
-- SUB-009-001-001, and stops (nothing changed) when a target
-- ledger is missing. Safe to run more than once.
-- Run the whole script (F5). ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    r        record;
    v_new    text;
    v_name   text;
    v_moved  integer;
BEGIN
    FOR r IN
        SELECT *
        FROM  (VALUES
                 ('MFS-RECOVERY',       'GLR-011-001-001-00001', 'GLR-009-001-001-00001'),
                 ('POS-RECOVERY',       'GLR-011-001-001-00002', 'GLR-009-001-001-00002'),
                 ('EMI-RECOVERY',       'GLR-011-001-001-00003', 'GLR-009-001-001-00003'),
                 ('DISHONOUR-RECOVERY', 'GLR-011-001-001-00004', 'GLR-009-001-001-00004')
              ) AS t(purpose, old_code, new_code)
    LOOP
        v_new := r.new_code;

        SELECT l."LedgerName" INTO v_name
        FROM   "GeneralLedgers" l
        WHERE  l."LedgerCode" = v_new
        AND    l."SubGroupCode" = 'SUB-009-001-001'
        AND    NOT l."IsDeleted"
        AND    l."IsActive";

        IF v_name IS NULL THEN
            RAISE EXCEPTION 'Ledger % (sub group SUB-009-001-001) not found or not active - nothing changed. Tell Claude.', v_new;
        END IF;

        -- 1. Posting Setup
        UPDATE "PostingSetups"
        SET    "LedgerCode"           = v_new,
               "AllowedSubGroupCodes" = 'SUB-009-001-001',
               "ModifiedDate"         = now()
        WHERE  "PurposeCode" = r.purpose
        AND    ("LedgerCode" <> v_new OR "AllowedSubGroupCodes" <> 'SUB-009-001-001');

        IF FOUND THEN
            RAISE NOTICE 'Posting Setup % -> % (%)', r.purpose, v_new, v_name;
        ELSE
            RAISE NOTICE 'Posting Setup % already right.', r.purpose;
        END IF;

        -- 2. Charge lines already posted to the wrong ledger
        UPDATE "VoucherEntries"
        SET    "LedgerCode" = v_new,
               "LedgerName" = v_name
        WHERE  "LedgerCode" = r.old_code
        AND    "Narration" ILIKE '%charge%';

        GET DIAGNOSTICS v_moved = ROW_COUNT;

        RAISE NOTICE '  % posted charge line(s) moved from % to %.', v_moved, r.old_code, v_new;
    END LOOP;
END $$;

COMMIT;

-- Result 1 : the four purposes now
SELECT p."PurposeCode", p."PurposeName", p."AllowedSubGroupCodes", p."LedgerCode", l."LedgerName"
FROM   "PostingSetups" p
LEFT   JOIN "GeneralLedgers" l ON l."LedgerCode" = p."LedgerCode" AND NOT l."IsDeleted"
WHERE  p."PurposeCode" IN ('MFS-RECOVERY', 'POS-RECOVERY', 'EMI-RECOVERY', 'DISHONOUR-RECOVERY')
ORDER  BY p."DisplayOrder";

-- Result 2 : what is still posted on the COGS - Workshop
-- Outsourcing ledgers (should be real workshop entries only)
SELECT e."VoucherNo", e."VoucherDate", e."LedgerCode", e."LedgerName", e."Debit", e."Credit", e."Narration"
FROM   "VoucherEntries" e
WHERE  e."LedgerCode" LIKE 'GLR-011-001-001-%'
ORDER  BY e."VoucherDate", e."VoucherNo";
