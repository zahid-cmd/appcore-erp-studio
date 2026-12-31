ROLLBACK;

/*===============================================================
  WarrantyWorkCost_Journal.sql                       (2026-12-31)

  Owner 2026-12-31 : the cost of a repair / repaint on a warranty
  claim is posted. Who bears it is decided on Warranty Settlement,
  on the pop-up of the work : Manufacturer or Company. The ledgers
  come from Posting Setup (group Warranty Management).

    Debit    Manufacturer  Warranty Claim Receivable (the ledger
                           picked on the brand first)
             Company       Warranty Work Expense
    Credit   Outside       Warranty Outside Work Payable
             Own Workshop  Warranty Work Income, only when the
                           manufacturer bears it (our own workshop
                           at our own cost : no journal)

  1. columns on SalesWarrantyClaimParts
  2. Posting Setup : WARRANTY-WORK-EXPENSE / -PAYABLE / -INCOME
  3. journal source WWC under Warranty Settlement

  Run WarrantySettlement_Engine.sql BEFORE this script.
  Needed on every database (the client databases too), BEFORE the
  API of this release starts.
  Safe to run again. Run the whole script (F5). ASCII only.
  AFTER : Build & Restart API; pick the three ledgers on Accounts &
  Finance > Accounts Setup > Posting Setup (group Warranty Management).
===============================================================*/

BEGIN;

-- ---------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------

ALTER TABLE public."SalesWarrantyClaimParts"
    ADD COLUMN IF NOT EXISTS "WorkBorneBy"   character varying(20) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "WorkVoucherNo" character varying(40) NOT NULL DEFAULT '';

-- ---------------------------------------------------------------
-- 2. Posting Setup (group Warranty Management)
-- ---------------------------------------------------------------

INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder",
    "CreatedBy", "CreatedDate"
)
VALUES
    ('WARRANTY-WORK-EXPENSE', 'Warranty Work Expense', 'Warranty Management',
     'Debited with the cost of a warranty repair / repaint done outside when the company bears it (expense).',
     'Warranty Settlement', '', '', false, 452, 1, now()),
    ('WARRANTY-WORK-PAYABLE', 'Warranty Outside Work Payable', 'Warranty Management',
     'Credited with the cost of a warranty repair / repaint done by an outside workshop; Accounts pays the workshop from it (liability).',
     'Warranty Settlement', '', '', false, 453, 1, now()),
    ('WARRANTY-WORK-INCOME', 'Warranty Work Income', 'Warranty Management',
     'Credited with the charge of a warranty repair / repaint done by our own workshop when the manufacturer bears it (income).',
     'Warranty Settlement', '', '', false, 454, 1, now())
ON CONFLICT ("PurposeCode") DO UPDATE
SET "PurposeName"  = EXCLUDED."PurposeName",
    "GroupName"    = EXCLUDED."GroupName",
    "Description"  = EXCLUDED."Description",
    "UsedBy"       = EXCLUDED."UsedBy",
    "DisplayOrder" = EXCLUDED."DisplayOrder";

-- ---------------------------------------------------------------
-- 3. The journals (WWC) show under Warranty Settlement on Auto
--    Journal Registers
-- ---------------------------------------------------------------

DO $$
DECLARE
    v_code text;
BEGIN
    SELECT s."Code" INTO v_code
    FROM   "NavigationSubmenus" s
    WHERE  lower(s."Route") = '/warranty-management/warranty-control/warranty-settlement'
    AND    s."IsDeleted" = false
    LIMIT  1;

    IF v_code IS NULL THEN
        RAISE EXCEPTION 'Page Warranty Settlement not found : run WarrantySettlement_Engine.sql first. Nothing was changed.';
    END IF;

    IF to_regclass('public."AutoJournalSources"') IS NULL THEN
        RAISE NOTICE 'AutoJournalSources not found : skipped (the journals show under Other).';
    ELSE
        INSERT INTO public."AutoJournalSources"
            ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
        VALUES
            ('WWC', '', v_code, true, 92, 'Warranty repair / repaint cost : borne by the manufacturer or the company')
        ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
        SET "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode";
    END IF;
END $$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the Posting Setup lines of Warranty Management
-- ---------------------------------------------------------------------

SELECT "PurposeCode", "PurposeName", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "GroupName" = 'Warranty Management'
ORDER  BY "DisplayOrder";
