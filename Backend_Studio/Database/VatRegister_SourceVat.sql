ROLLBACK;

-- =====================================================================
-- VatRegister_SourceVat.sql                        (owner 2027-01-01)
--
-- The VAT register is what the Purchase Book, the Sales Book and the
-- monthly return read. Until now a Sales Invoice / Sales Return of
-- Motor Bikes, Spare Parts or Accessories wrote only the VAT paid at
-- source into "VatAmount", so the sale VAT of those rows was short.
--
--   1. New column "VatAtSource" : the VAT paid at source of the units
--      sold. "VatAmount" is now the whole VAT in the customer's price;
--      VatAmount - VatAtSource = the VAT on the value addition.
--   2. The rows already written (SIMB / SISP / SIAC and SRMB / SRSP /
--      SRAC, the reversals of a cancelled invoice too) are corrected
--      from their own invoice / return line, where both figures are
--      kept. A row is corrected once only ("VatAtSource" still 0 and
--      "VatAmount" equal to the source VAT of its line).
--
-- Only the register changes : no voucher, no ledger, no invoice.
-- "TaxableValue" of the old rows is left as it was.
-- Purchase rows, Service Invoices, estimates and the cafe : untouched.
--
-- Re-runnable. ASCII only. Run once, BEFORE Build & Restart API.
-- =====================================================================

BEGIN;

ALTER TABLE public."VatRegister"
    ADD COLUMN IF NOT EXISTS "VatAtSource" numeric(18,2) NOT NULL DEFAULT 0;

-- Sales Invoices : MB, SP, AC
UPDATE public."VatRegister" r
SET    "VatAtSource" = l."BaseVat",
       "VatAmount"   = l."VatInside"
FROM   public."SalesInvoicesMbLines" l
WHERE  r."Direction" = 'Sale' AND r."DocumentType" = 'SIMB'
AND    r."DocumentLineId" = l."SalesInvoiceLineId"
AND    r."VatAtSource" = 0 AND r."VatAmount" = l."BaseVat"
AND    (l."BaseVat" <> 0 OR l."VatInside" <> 0);

UPDATE public."VatRegister" r
SET    "VatAtSource" = l."BaseVat",
       "VatAmount"   = l."VatInside"
FROM   public."SalesInvoicesSpLines" l
WHERE  r."Direction" = 'Sale' AND r."DocumentType" = 'SISP'
AND    r."DocumentLineId" = l."SalesInvoiceLineId"
AND    r."VatAtSource" = 0 AND r."VatAmount" = l."BaseVat"
AND    (l."BaseVat" <> 0 OR l."VatInside" <> 0);

UPDATE public."VatRegister" r
SET    "VatAtSource" = l."BaseVat",
       "VatAmount"   = l."VatInside"
FROM   public."SalesInvoicesAcLines" l
WHERE  r."Direction" = 'Sale' AND r."DocumentType" = 'SIAC'
AND    r."DocumentLineId" = l."SalesInvoiceLineId"
AND    r."VatAtSource" = 0 AND r."VatAmount" = l."BaseVat"
AND    (l."BaseVat" <> 0 OR l."VatInside" <> 0);

-- Sales Returns : MB, SP, AC (one table)
UPDATE public."VatRegister" r
SET    "VatAtSource" = l."BaseVat",
       "VatAmount"   = l."VatInside"
FROM   public."SalesReturnLines" l
WHERE  r."Direction" = 'Sale' AND r."DocumentType" IN ('SRMB', 'SRSP', 'SRAC')
AND    r."DocumentLineId" = l."SalesReturnLineId"
AND    r."VatAtSource" = 0 AND r."VatAmount" = l."BaseVat"
AND    (l."BaseVat" <> 0 OR l."VatInside" <> 0);

COMMIT;

-- Check : per document type, the rows, the whole VAT and the VAT at
-- source. "NotCorrected" must be 0 where the sale carries VAT above
-- the source VAT (a row left as it was : its line was not found).
SELECT r."DocumentType",
       count(*)                                        AS "Rows",
       sum(CASE WHEN r."IsReversal" THEN -r."VatAmount"   ELSE r."VatAmount"   END) AS "SaleVat",
       sum(CASE WHEN r."IsReversal" THEN -r."VatAtSource" ELSE r."VatAtSource" END) AS "VatAtSource",
       count(*) FILTER (WHERE r."VatAtSource" = 0 AND r."VatAmount" <> 0) AS "NotCorrected"
FROM   public."VatRegister" r
WHERE  r."Direction" = 'Sale'
AND    r."DocumentType" IN ('SIMB', 'SISP', 'SIAC', 'SRMB', 'SRSP', 'SRAC')
GROUP  BY r."DocumentType"
ORDER  BY r."DocumentType";

SELECT 'VatRegister_SourceVat.sql : done' AS "Result";
