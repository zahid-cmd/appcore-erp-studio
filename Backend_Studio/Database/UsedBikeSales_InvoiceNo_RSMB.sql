ROLLBACK;

-- =====================================================================
-- UsedBikeSales_InvoiceNo_RSMB.sql   (2026-11-27)
-- ---------------------------------------------------------------------
-- The invoice number of a used bike sale is RSMB-... from now on (it
-- was UBS-...), in the same format as the sales invoices.
--
-- Accounts & Finance > Accounting Registers > Auto Journal Registers
-- finds a page's vouchers by the voucher type : this adds RSMB beside
-- UBS for the page Used Bike Sales. The UBS row stays, so the sales
-- posted before today keep showing on the register.
--
-- Nothing else changes : the old numbers are not renamed.
--
-- Run after UsedBikeSales_AutoJournal_Sources.sql. Safe to run again.
-- ASCII only.
-- =====================================================================

BEGIN;

INSERT INTO public."AutoJournalSources"
    ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
SELECT
    'RSMB',
    j."SourceTable",
    j."NavigationSubmenuCode",
    j."IsAutoJournal",
    j."DisplayOrder",
    'Used Bike Sales : the invoice of a used bike sale'
FROM   public."AutoJournalSources" j
WHERE  j."VoucherType" = 'UBS'
AND    j."SourceTable" = 'UsedBikeSaleVouchers'
ON CONFLICT ("VoucherType", "SourceTable") DO NOTHING;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : two rows, UBS and RSMB
-- ---------------------------------------------------------------------

SELECT j."VoucherType",
       j."SourceTable",
       j."NavigationSubmenuCode" AS "Submenu",
       j."IsAutoJournal",
       j."Remarks"
FROM   public."AutoJournalSources" j
WHERE  j."SourceTable" = 'UsedBikeSaleVouchers'
ORDER  BY j."VoucherType";
