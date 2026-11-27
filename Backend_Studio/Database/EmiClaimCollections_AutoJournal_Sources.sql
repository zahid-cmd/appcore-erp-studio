ROLLBACK;

-- =====================================================================
-- EmiClaimCollections_AutoJournal_Sources.sql   (2026-11-24)
-- ---------------------------------------------------------------------
-- EMI Claim Collections on Accounts & Finance > Accounting Registers >
-- Auto Journal Registers, under EMI Management.
--
-- A collection is now a real voucher :
--     Bank / Cash            a Receipt Voucher  (RV-...)
--     Adjust with Supplier   a Journal Voucher  (JV-...)
-- Its number is the collection's number (EmiClaimCollections.
-- CollectionNo). RV and JV typed by hand stay off the register; the
-- ones a collection made are shown on the page EMI Claim Collections.
--
-- A voucher belongs to a page when that page's table holds its number,
-- so the page gets a small view with one column "VoucherNo" (what the
-- register looks for).
--
-- Run after EmiClaimCollections_Engine.sql and
-- AutoJournalRegisters_Sources.sql. Safe to run again.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_page text;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'EmiClaimCollections') THEN
        RAISE EXCEPTION 'EmiClaimCollections does not exist yet : run EmiClaimCollections_Engine.sql first.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'AutoJournalSources') THEN
        RAISE EXCEPTION 'AutoJournalSources does not exist yet : run AutoJournalRegisters_Sources.sql first.';
    END IF;

    -- the numbers of the collections (cancelled ones too : their
    -- voucher and its reversal stay on the register)
    EXECUTE '
        CREATE OR REPLACE VIEW public."EmiClaimCollectionVouchers" AS
        SELECT DISTINCT "CollectionNo" AS "VoucherNo"
        FROM   public."EmiClaimCollections"
        WHERE  "CollectionNo" <> ''''';

    SELECT COALESCE(
        (
            SELECT n."Code"
            FROM   "NavigationSubmenus" n
            WHERE  n."IsDeleted" = false
            AND    lower(n."Route") LIKE '/emi-management/%/emi-claim-collections'
            ORDER  BY n."Id"
            LIMIT  1
        ),
        '')
    INTO v_page;

    IF v_page = '' THEN
        RAISE NOTICE 'The page EMI Claim Collections was not found in the menu : run EmiManagement_Navigation.sql, then this script again.';
    END IF;

    INSERT INTO public."AutoJournalSources"
        ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
    VALUES
        ('RV', 'EmiClaimCollectionVouchers', v_page, true, 91, 'EMI Claim Collections : claim received in bank / cash (Receipt Voucher)'),
        ('JV', 'EmiClaimCollectionVouchers', v_page, true, 91, 'EMI Claim Collections : claim adjusted with the supplier (Journal Voucher)')
    ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
    SET    "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode"
    WHERE  public."AutoJournalSources"."NavigationSubmenuCode" = ''
    AND    EXCLUDED."NavigationSubmenuCode" <> '';
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the sources of EMI Claim Collections
-- ---------------------------------------------------------------------

SELECT j."VoucherType",
       j."SourceTable",
       j."NavigationSubmenuCode" AS "Submenu",
       COALESCE(s."Name", '')    AS "Page",
       j."IsAutoJournal",
       j."Remarks"
FROM   public."AutoJournalSources" j
LEFT JOIN "NavigationSubmenus" s
       ON s."Code" = j."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  j."SourceTable" = 'EmiClaimCollectionVouchers'
OR     j."VoucherType" IN ('ECC', 'ECA')
ORDER  BY j."DisplayOrder", j."VoucherType";
