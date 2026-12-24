ROLLBACK;

-- =====================================================================
-- ServiceCafe_VatPayable.sql                       (owner 2026-12-23)
--
-- The Service Cafe pays VAT the same way as spare parts and
-- accessories : on the VALUE ADDITION.
--
--   Purchase - Cafe (VAT Bill)   Dr VAT Current Account - Service Cafe
--   Cafe Sale                    Cr VAT Payable - Service Cafe
--                                   (the VAT of the sale)
--                                Dr VAT Payable - Service Cafe
--                                Cr VAT Current Account - Service Cafe
--                                   (the input VAT of the stock sold)
--   so VAT Payable holds : VAT of the sale - input VAT of that stock.
--   When the input VAT is the higher one the part above the VAT of
--   the sale is debited to VAT Reimbursement - Service Cafe (not an
--   expense : it is adjusted when the VAT is paid).
--   VAT Books & Returns > VAT Payment : a "Service Cafe" tab pays the
--   VAT Payable balance of each branch.
--
-- This script adds two Posting Setup purposes :
--   VAT-PAYABLE-CF   VAT Payable - Service Cafe        (a liability)
--   VAT-REIMB-CF     VAT Reimbursement - Service Cafe
-- No ledger is chosen here.
--
-- Run ServiceCafe_PurchaseVat.sql first.
-- Run the whole script (F5). Safe to run again. ASCII only.
--
-- AFTER : Build & Restart the API, then on Posting Setup choose
--   VAT Payable - Service Cafe      : a ledger under Liability For VAT
--                                     (as VAT Payable - Service Charges)
--   VAT Reimbursement - Service Cafe: as the one of spare parts
-- A cafe sale with VAT does not post until VAT Payable - Service Cafe
-- has its ledger.
-- =====================================================================

INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder"
)
VALUES
    ('VAT-PAYABLE-CF', 'VAT Payable - Service Cafe', 'VAT Payable',
     'VAT on the value addition of cafe items sold : the VAT of the cafe sale minus the input VAT (VAT Bill purchases) of the stock sold. Credited on each Cafe Sale, debited when the VAT is paid.',
     'Cafe Sale, VAT Payment (Service Cafe)',
     '', '', false, 76),
    ('VAT-REIMB-CF', 'VAT Reimbursement - Service Cafe', 'VAT Reimbursement',
     'Input VAT of cafe stock sold above the VAT of the cafe sale. Debited on the sale; adjusted against VAT Payable - Service Cafe when the VAT is paid. Not an expense.',
     'Cafe Sale, VAT Payment (Service Cafe)',
     '', '', false, 77)
ON CONFLICT ("PurposeCode") DO UPDATE
SET "PurposeName"  = EXCLUDED."PurposeName",
    "GroupName"    = EXCLUDED."GroupName",
    "Description"  = EXCLUDED."Description",
    "UsedBy"       = EXCLUDED."UsedBy",
    "DisplayOrder" = EXCLUDED."DisplayOrder";

UPDATE public."PostingSetups"
SET    "Description" = 'Input VAT of the Service Cafe : debited by a Purchase - Cafe with the VAT Bill tick, credited when that stock is sold or returned to the supplier. Its balance is the input VAT of the stock in hand.',
       "UsedBy"      = 'Purchase - Cafe, Purchase Return - Cafe, Day End - Cafe, Cafe Sale, Purchase VAT / Sales VAT (Service Cafe)'
WHERE  "PurposeCode" = 'VAT-CF';

-- Check
SELECT "PurposeCode", "PurposeName", "GroupName", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "PurposeCode" IN ('VAT-CF', 'VAT-PAYABLE-CF', 'VAT-REIMB-CF')
ORDER  BY "DisplayOrder";
