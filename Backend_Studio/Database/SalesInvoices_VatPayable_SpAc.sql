ROLLBACK;

-- ============================================================
-- SalesInvoices_VatPayable_SpAc.sql   (2026-12-15)
-- Run the whole file in a NEW pgAdmin Query Tool (F5).
-- Safe to run again. ASCII only.
--
-- Owner 2026-12-15 : VAT is payable on the VALUE ADDITION. On a
-- sale of spare parts, lubricants or accessories the VAT inside
-- the selling price above the VAT paid at source (on the purchase)
-- is owed to the government : it is not income of the company.
--
-- Sale VAT lines after this change (Sales Invoices - SP / AC) :
--   Cr VAT Current Account     VAT paid at source of the units
--                              (as before)
--   Cr VAT Payable - SP / AC   VAT inside the price - VAT paid at
--                              source  (was : Price Increase Income)
--   Dr VAT Reimbursement - SP / AC
--                              when the VAT paid at source is the
--                              higher one (was : Price Reduction
--                              Expense). As on the motor bikes : it
--                              is not an expense, it waits there and
--                              is adjusted against the VAT payable
--                              when the VAT is paid.
-- A Sales Return takes the same amount back off VAT Payable.
--
-- The workshop bill (Service Invoices) posts the VAT of its parts
-- the same way since 2026-12-15 : VAT Current Account = the VAT
-- paid at source of the batches issued to the job, the rest to
-- VAT Payable. Run this script again to refresh the "Used by"
-- text of the two purposes (nothing else changes).
--
-- This script adds four Posting Setup purposes (two VAT Payable,
-- two VAT Reimbursement). Choose their ledger (VAT Payable : a
-- liability; VAT Reimbursement : as the one of the motor bikes) on
-- the Posting Setup page : a sale with such a VAT difference does
-- not post until the purpose has one. A ledger is never touched
-- here.
--
-- Invoices posted before this change keep their journal.
-- Run BEFORE or AFTER the API restart : until a ledger is chosen
-- the sale stops with a message that names the purpose.
-- ============================================================

INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder"
)
VALUES
    ('VAT-PAYABLE-SP', 'VAT Payable - Spare Parts & Lubricants', 'VAT Payable',
     'VAT on the value addition of spare parts and lubricants sold : VAT inside the selling price minus the VAT paid at source on the purchase. Credited on each Sales Invoice - SP, debited by a Sales Return and when the VAT is paid.',
     'Sales Invoices - SP, Sales Returns - SP, Service Invoices (job card parts)',
     '', '', false, 72),
    ('VAT-PAYABLE-AC', 'VAT Payable - Accessories', 'VAT Payable',
     'VAT on the value addition of accessories sold : VAT inside the selling price minus the VAT paid at source on the purchase. Credited on each Sales Invoice - AC, debited by a Sales Return and when the VAT is paid.',
     'Sales Invoices - AC, Sales Returns - AC, Service Invoices (job card accessories)',
     '', '', false, 73),
    ('VAT-REIMB-SP', 'VAT Reimbursement - Spare Parts & Lubricants', 'VAT Reimbursement',
     'VAT paid at source above the VAT inside the selling price of spare parts and lubricants sold. Debited on the sale (credited by a return); adjusted against VAT Payable - Spare Parts & Lubricants when the VAT is paid. Not an expense.',
     'Sales Invoices - SP, Sales Returns - SP, Service Invoices (job card parts)',
     '', '', false, 74),
    ('VAT-REIMB-AC', 'VAT Reimbursement - Accessories', 'VAT Reimbursement',
     'VAT paid at source above the VAT inside the selling price of accessories sold. Debited on the sale (credited by a return); adjusted against VAT Payable - Accessories when the VAT is paid. Not an expense.',
     'Sales Invoices - AC, Sales Returns - AC, Service Invoices (job card accessories)',
     '', '', false, 75)
ON CONFLICT ("PurposeCode") DO UPDATE
SET "PurposeName"          = EXCLUDED."PurposeName",
    "GroupName"            = EXCLUDED."GroupName",
    "Description"          = EXCLUDED."Description",
    "UsedBy"               = EXCLUDED."UsedBy",
    "AllowedSubGroupCodes" = EXCLUDED."AllowedSubGroupCodes",
    "IsRequired"           = EXCLUDED."IsRequired",
    "DisplayOrder"         = EXCLUDED."DisplayOrder";


-- Check
SELECT "PurposeCode", "PurposeName", "GroupName", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "PurposeCode" IN ('VAT-PAYABLE-MB', 'VAT-PAYABLE-SP', 'VAT-PAYABLE-AC', 'VAT-REIMB-MB', 'VAT-REIMB-SP', 'VAT-REIMB-AC')
ORDER  BY "DisplayOrder";
