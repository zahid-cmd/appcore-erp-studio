ROLLBACK;

-- =====================================================================
-- ServiceCafe_AutoJournalSources_Fix.sql   (2026-12-23)
-- ---------------------------------------------------------------------
-- Accounts & Finance > Accounting Registers > Auto Journal Registers
-- failed to load ("Failed to load the journals") after the first
-- Service Cafe posting.
--
-- Cause : the five Service Cafe scripts gave their auto journal
-- source a table name (CafePurchases, CafeSales, ...). A table name
-- is only for a voucher type that several pages post, and the
-- register then reads a "VoucherNo" column from that table. The cafe
-- tables have no such column (PurchaseNo, SaleNo, ...), so the query
-- failed.
--
-- Fix : each cafe voucher type has one page only, so the table name
-- is emptied. Nothing else changes; no journal is touched.
--
--   PICF  Purchase - Cafe
--   SICF  Cafe Sale
--   TSCF  Token Serve
--   DECF  Day End - Cafe
--   PRCF  Purchase Return - Cafe
--
-- One transaction. Run the whole script (F5). Safe to run again.
-- ASCII only. No API restart needed : refresh the page.
-- =====================================================================

BEGIN;

-- a row without a table already there : the one with a table goes
DELETE FROM public."AutoJournalSources" s
WHERE  s."VoucherType" IN ('PICF', 'SICF', 'TSCF', 'DECF', 'PRCF')
AND    s."SourceTable" <> ''
AND    EXISTS
       (
           SELECT 1
           FROM   public."AutoJournalSources" o
           WHERE  o."VoucherType" = s."VoucherType"
           AND    o."SourceTable" = ''
       );

UPDATE public."AutoJournalSources"
SET    "SourceTable" = ''
WHERE  "VoucherType" IN ('PICF', 'SICF', 'TSCF', 'DECF', 'PRCF')
AND    "SourceTable" <> '';

COMMIT;


-- ------------------------------------------------------------
-- Check (run on its own) : five rows, SourceTable empty, each
-- with its page code
-- ------------------------------------------------------------

SELECT "VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal"
FROM   public."AutoJournalSources"
WHERE  "VoucherType" IN ('PICF', 'SICF', 'TSCF', 'DECF', 'PRCF')
ORDER  BY "VoucherType";
