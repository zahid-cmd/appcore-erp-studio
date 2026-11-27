ROLLBACK;

-- ============================================================
-- EmiCollections_ChargeVoucher.sql   (2026-11-25)
--
-- EMI Management > In-House EMI > EMI Collections
--
-- An EMI collection now posts two vouchers (a Receipt Voucher
-- takes one ledger type only) :
--
--   1. Journal Voucher : Dr Customer
--                        Cr EMI Interest Income
--                        Cr EMI Penalty Income
--      (the interest and the late penalty charged to the customer)
--   2. Receipt Voucher : Dr Cash / Bank
--                        Cr Customer (all that is received)
--
-- This script :
--   1. EmiCollections."ChargeVoucherNo" : the Journal Voucher's
--      number ('' : none, a collection of principal only)
--   2. Auto Journal Registers : the Journal Voucher shows under
--      EMI Collections too (not under "Other")
--
-- Run after EmiCollections_Engine.sql, BEFORE the API is started
-- with the new code. Safe to run more than once. ASCII only.
-- Run the whole script (F5).
-- ============================================================

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'EmiCollections') THEN
        RAISE EXCEPTION 'EmiCollections does not exist yet : run EmiCollections_Engine.sql first.';
    END IF;
END
$$;

ALTER TABLE public."EmiCollections"
    ADD COLUMN IF NOT EXISTS "ChargeVoucherNo" character varying(30) NOT NULL DEFAULT '';

DO $$
DECLARE
    v_page text;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'AutoJournalSources') THEN
        RAISE NOTICE 'AutoJournalSources does not exist : the Auto Journal source was skipped (run AutoJournalRegisters_Sources.sql, then this script again).';
        RETURN;
    END IF;

    -- the vouchers of the collections : the receipt and the
    -- journal of the interest / late penalty (cancelled ones too)
    EXECUTE '
        CREATE OR REPLACE VIEW public."EmiCollectionVouchers" AS
        SELECT DISTINCT "CollectionNo" AS "VoucherNo"
        FROM   public."EmiCollections"
        WHERE  "CollectionNo" <> ''''
        UNION
        SELECT DISTINCT "ChargeVoucherNo" AS "VoucherNo"
        FROM   public."EmiCollections"
        WHERE  "ChargeVoucherNo" <> ''''';

    SELECT COALESCE(
        (
            SELECT n."Code"
            FROM   "NavigationSubmenus" n
            WHERE  n."IsDeleted" = false
            AND    lower(n."Route") LIKE '/emi-management/%/emi-collections'
            ORDER  BY n."Id"
            LIMIT  1
        ),
        '')
    INTO v_page;

    INSERT INTO public."AutoJournalSources"
        ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
    VALUES
        ('RV', 'EmiCollectionVouchers', v_page, true, 92, 'EMI Collections : instalments of an In-House EMI sale (Receipt Voucher)'),
        ('JV', 'EmiCollectionVouchers', v_page, true, 92, 'EMI Collections : interest and late penalty charged to the customer (Journal Voucher)')
    ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
    SET    "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode"
    WHERE  public."AutoJournalSources"."NavigationSubmenuCode" = ''
    AND    EXCLUDED."NavigationSubmenuCode" <> '';
END
$$;

COMMIT;

-- ------------------------------------------------------------
-- Check : the column (1), the sources (2 rows : RV and JV)
-- ------------------------------------------------------------

SELECT (SELECT count(*) FROM information_schema.columns
        WHERE table_schema = 'public'
        AND   table_name = 'EmiCollections'
        AND   column_name = 'ChargeVoucherNo') AS "Column (1)";

SELECT j."VoucherType",
       j."SourceTable",
       j."NavigationSubmenuCode" AS "Submenu",
       j."Remarks"
FROM   public."AutoJournalSources" j
WHERE  j."SourceTable" = 'EmiCollectionVouchers'
ORDER  BY j."VoucherType";
