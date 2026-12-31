ROLLBACK;

-- =====================================================================
-- VatRegister_SaleValueAfterDiscount.sql   (owner 2027-01-01)
-- ---------------------------------------------------------------------
-- The old Sale rows of the VAT register of Spare Parts & Lubricants
-- and Accessories counter sales kept the value BEFORE the discount, so
-- the Sales Book showed a Value (and a Total) higher than the customer
-- was charged. VatRegister_SourceVat.sql corrected the VAT of those
-- rows and left the value as it was.
--
-- This script sets the value of those rows to the value after the
-- discount, without VAT : the same figure a new sale writes
--     TaxableValue = LineTotal + FractionalShare - VatInside
-- (SP / AC take the VAT on the net price).
--
--   SISP / SIAC          : the sale row and the copy a cancel made
--   SRSP / SRAC (return) : the share of the sale row by the quantity
--                          returned
--   Motor Bikes are NOT touched (their VAT base follows the switch
--   VAT On Net Price - Motor Bikes).
--
-- Run VatRegister_SourceVat.sql first. Safe to run again (a row that
-- is already right is not touched). No restart needed. ASCII only.
-- =====================================================================

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                   AND   table_name   = 'VatRegister'
                   AND   column_name  = 'VatAtSource') THEN
        RAISE EXCEPTION 'Run VatRegister_SourceVat.sql first.';
    END IF;
END $$;

-- 1. Spare Parts & Lubricants sales (and their cancel copies)
UPDATE public."VatRegister" r
SET    "TaxableValue" = l."LineTotal" + l."FractionalShare" - l."VatInside"
FROM   public."SalesInvoicesSpLines" l
WHERE  r."Direction" = 'Sale' AND r."DocumentType" = 'SISP'
AND    r."DocumentLineId" = l."SalesInvoiceLineId"
AND    r."VatAmount" = l."VatInside"
AND    l."LineTotal" + l."FractionalShare" - l."VatInside" >= 0
AND    r."TaxableValue" <> l."LineTotal" + l."FractionalShare" - l."VatInside";

-- 2. Accessories sales (and their cancel copies)
UPDATE public."VatRegister" r
SET    "TaxableValue" = l."LineTotal" + l."FractionalShare" - l."VatInside"
FROM   public."SalesInvoicesAcLines" l
WHERE  r."Direction" = 'Sale' AND r."DocumentType" = 'SIAC'
AND    r."DocumentLineId" = l."SalesInvoiceLineId"
AND    r."VatAmount" = l."VatInside"
AND    l."LineTotal" + l."FractionalShare" - l."VatInside" >= 0
AND    r."TaxableValue" <> l."LineTotal" + l."FractionalShare" - l."VatInside";

-- 3. Sales returns of the two : the share of the (now corrected) sale
--    row by the quantity returned
UPDATE public."VatRegister" r
SET    "TaxableValue" = round(s."TaxableValue" * l."Quantity" / l."SoldQuantity", 2)
FROM   public."SalesReturnLines" l,
       public."VatRegister" s
WHERE  r."Direction" = 'Sale' AND r."DocumentType" IN ('SRSP', 'SRAC')
AND    r."DocumentLineId" = l."SalesReturnLineId"
AND    s."Direction" = 'Sale'
AND    s."DocumentType" = CASE r."DocumentType" WHEN 'SRSP' THEN 'SISP' ELSE 'SIAC' END
AND    s."DocumentLineId" = l."SalesInvoiceLineId"
AND    s."IsReversal" = false
AND    l."SoldQuantity" > 0
AND    r."TaxableValue" <> round(s."TaxableValue" * l."Quantity" / l."SoldQuantity", 2);

COMMIT;

-- check : value and VAT per document type (a reversal counts minus)
SELECT r."DocumentType",
       count(*) AS "Rows",
       sum(CASE WHEN r."IsReversal" THEN -r."TaxableValue" ELSE r."TaxableValue" END) AS "Value",
       sum(CASE WHEN r."IsReversal" THEN -r."VatAmount"    ELSE r."VatAmount"    END) AS "Vat"
FROM   public."VatRegister" r
WHERE  r."Direction" = 'Sale'
AND    r."DocumentType" IN ('SISP', 'SIAC', 'SRSP', 'SRAC')
GROUP  BY r."DocumentType"
ORDER  BY r."DocumentType";
