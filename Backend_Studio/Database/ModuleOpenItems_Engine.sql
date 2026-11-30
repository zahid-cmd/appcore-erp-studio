ROLLBACK;

-- =====================================================================
-- ModuleOpenItems_Engine.sql   (2026-11-27)
-- ---------------------------------------------------------------------
-- Owner 2026-11-27 (R1 Read-only, R2 Block) : before a module that
-- was used is set to Read-only or Off in the Console, the Console
-- reads this list from the client's database. Anything listed is
-- money or work still open in the module : the Console then keeps
-- the switch locked until it is settled, or a reason is written.
--
-- View public."vw_ModuleOpenItems" (read only, nothing is stored) :
--   Module   the module's route key (as in the Console)
--   ItemKey  a short key
--   Item     what is open, in words
--   Count    how many documents / people
--   Amount   Tk (0 when it is not money)
--   Advice   how to settle it
-- Only rows with something open are returned.
--
-- First module : Human Resource Management (human-resource-manangement)
--   salary sheets not posted         Draft / Approved
--   salary not paid                  posted sheets : net pay - paid
--                                    (Salary + Overtime payments)
--   bonus sheets not posted / bonus not paid
--   leave encashments not approved / not paid
--   salary advances not paid out / not recovered
--   provident fund : member balances, loans not paid out / not
--                    recovered, settlements not paid
-- EMI Management (emi-management), 2026-11-28 (packages : before EMI
-- goes from Full to Basic / Read-only / Off) :
--   In-House EMI agreements still running   financed - principal paid
--   instalments not paid on them            amount - paid
--   (view vw_ModuleOpenItemsEmi : empty on a database without the
--   In-House EMI tables)
-- Other modules are added to this view later, one by one.
--
-- Run on EACH client / template database :
--     AppCoreERP_Studio, AppCoreTpl_TW, AppCore_TW_DEMO, MOTOZONE ...
-- Query Tool on that database, the whole file (F5), then COMMIT;
-- Safe to run again (the view is replaced). ASCII only.
-- =====================================================================

BEGIN;

-- EMI Management : In-House EMI still running (2026-11-28) ----------
DO $$
BEGIN
    IF to_regclass('public."EmiAgreements"') IS NOT NULL
       AND to_regclass('public."EmiAgreementInstalments"') IS NOT NULL THEN
        EXECUTE $v$
        CREATE OR REPLACE VIEW public."vw_ModuleOpenItemsEmi" AS
        SELECT 'emi-management'::text AS "Module", x."ItemKey"::text AS "ItemKey", x."Item"::text AS "Item",
               x."Count"::int AS "Count", ROUND(x."Amount", 2)::numeric AS "Amount", x."Advice"::text AS "Advice", x."Ord"::int AS "Ord"
        FROM (
            SELECT 1 AS "Ord", 'emi-agreements-active' AS "ItemKey",
                   'In-House EMI agreements still running' AS "Item",
                   COUNT(*) AS "Count",
                   COALESCE(SUM(GREATEST(0, a."FinancedAmount" - a."PrincipalPaid")), 0) AS "Amount",
                   'Collect them to the end, or close them (In-House EMI > EMI Agreements / EMI Collections).' AS "Advice"
            FROM   public."EmiAgreements" a
            WHERE  a."Status" = 'Active'
            UNION ALL
            SELECT 2, 'emi-instalments-unpaid',
                   'Instalments not paid (running agreements)',
                   COUNT(*),
                   COALESCE(SUM(GREATEST(0, i."Amount" - i."PrincipalPaid" - i."InterestPaid")), 0),
                   'Collect them (In-House EMI > EMI Collections).'
            FROM   public."EmiAgreementInstalments" i
            JOIN   public."EmiAgreements" a ON a."EmiAgreementId" = i."EmiAgreementId"
            WHERE  a."Status" = 'Active'
            AND    i."Status" NOT IN ('Paid', 'Cancelled', 'Rescheduled')
        ) x
        WHERE x."Count" > 0
        $v$;
    ELSE
        EXECUTE $v$
        CREATE OR REPLACE VIEW public."vw_ModuleOpenItemsEmi" AS
        SELECT ''::text AS "Module", ''::text AS "ItemKey", ''::text AS "Item",
               0::int AS "Count", 0::numeric AS "Amount", ''::text AS "Advice", 0::int AS "Ord"
        WHERE  false
        $v$;
    END IF;
END $$;

CREATE OR REPLACE VIEW public."vw_ModuleOpenItems" AS
WITH
paid AS (
    SELECT p."PaymentType", p."SourceId", SUM(p."TotalAmount") AS "Amount"
    FROM   public."HrPayments" p
    WHERE  p."IsCancelled" = false
    GROUP  BY p."PaymentType", p."SourceId"
),
sheet_due AS (
    SELECT s."SalarySheetId",
           GREATEST(0,
               COALESCE((SELECT SUM(l."NetPay") FROM public."HrSalarySheetLines" l
                         WHERE l."SalarySheetId" = s."SalarySheetId" AND l."NetPay" > 0), 0)
             - COALESCE((SELECT SUM(x."Amount") FROM paid x
                         WHERE x."PaymentType" IN ('Salary', 'Overtime') AND x."SourceId" = s."SalarySheetId"), 0)
           ) AS "Due"
    FROM   public."HrSalarySheets" s
    WHERE  s."IsDeleted" = false AND s."Status" = 'Posted'
),
bonus_due AS (
    SELECT b."BonusSheetId",
           GREATEST(0, b."TotalAmount"
             - COALESCE((SELECT SUM(x."Amount") FROM paid x
                         WHERE x."PaymentType" = 'Bonus' AND x."SourceId" = b."BonusSheetId"), 0)) AS "Due"
    FROM   public."HrBonusSheets" b
    WHERE  b."IsDeleted" = false AND b."Status" = 'Posted'
),
encash_due AS (
    SELECT e."LeaveEncashmentId",
           GREATEST(0, e."Amount"
             - COALESCE((SELECT SUM(x."Amount") FROM paid x
                         WHERE x."PaymentType" = 'Encashment' AND x."SourceId" = e."LeaveEncashmentId"), 0)) AS "Due"
    FROM   public."HrLeaveEncashments" e
    WHERE  e."IsDeleted" = false AND e."Status" = 'Approved'
),
advance AS (
    SELECT a."AdvanceId", a."VoucherNo",
           GREATEST(0, a."Amount"
             - COALESCE((SELECT SUM(x."Amount") FROM paid x
                         WHERE x."PaymentType" = 'Advance' AND x."SourceId" = a."AdvanceId"), 0)) AS "NotPaidOut",
           GREATEST(0, a."Amount"
             - COALESCE((SELECT SUM(r."Amount") FROM public."HrAdvanceRecoveries" r
                         WHERE r."AdvanceId" = a."AdvanceId"), 0)) AS "NotRecovered",
           a."IsClosed"
    FROM   public."HrSalaryAdvances" a
    WHERE  a."IsDeleted" = false
),
pf_member AS (
    SELECT m."PfMemberId",
           COALESCE((SELECT SUM(t."EmployeeAmount" + t."CompanyAmount") FROM public."HrPfTransactions" t
                     WHERE t."PfMemberId" = m."PfMemberId"), 0) AS "Balance"
    FROM   public."HrPfMembers" m
    WHERE  m."IsDeleted" = false AND m."Status" = 'Active'
),
pf_loan AS (
    SELECT l."PfLoanId",
           GREATEST(0, l."Amount"
             - COALESCE((SELECT SUM(x."Amount") FROM paid x
                         WHERE x."PaymentType" = 'PfLoan' AND x."SourceId" = l."PfLoanId"), 0)) AS "NotPaidOut",
           GREATEST(0, l."Amount"
             - COALESCE((SELECT SUM(r."Amount" - r."InterestAmount") FROM public."HrPfLoanRecoveries" r
                         WHERE r."PfLoanId" = l."PfLoanId"), 0)) AS "NotRecovered"
    FROM   public."HrPfLoans" l
    WHERE  l."IsDeleted" = false
),
pf_settle AS (
    SELECT s."PfSettlementId",
           GREATEST(0, s."NetPayable"
             - COALESCE((SELECT SUM(x."Amount") FROM paid x
                         WHERE x."PaymentType" = 'PfSettlement' AND x."SourceId" = s."PfSettlementId"), 0)) AS "Due"
    FROM   public."HrPfSettlements" s
    WHERE  s."IsDeleted" = false
),
items AS (
    SELECT 1 AS "Ord", 'hr-salary-draft' AS "ItemKey", 'Salary sheets not posted (Draft / Approved)' AS "Item",
           COUNT(*)::int AS "Count", COALESCE(SUM(s."TotalNet"), 0) AS "Amount",
           'Post them or delete them (Payroll Management > Salary Sheets).' AS "Advice"
    FROM   public."HrSalarySheets" s
    WHERE  s."IsDeleted" = false AND s."Status" <> 'Posted'
    UNION ALL
    SELECT 2, 'hr-salary-unpaid', 'Salary not paid (posted sheets)',
           COUNT(*)::int, COALESCE(SUM("Due"), 0),
           'Pay it (Payroll Management > Payroll Payments).'
    FROM   sheet_due WHERE "Due" > 0
    UNION ALL
    SELECT 3, 'hr-bonus-draft', 'Bonus sheets not posted (Draft)',
           COUNT(*)::int, COALESCE(SUM(b."TotalAmount"), 0),
           'Post them or delete them (Payroll Management > Festival Bonus).'
    FROM   public."HrBonusSheets" b
    WHERE  b."IsDeleted" = false AND b."Status" <> 'Posted'
    UNION ALL
    SELECT 4, 'hr-bonus-unpaid', 'Bonus not paid (posted sheets)',
           COUNT(*)::int, COALESCE(SUM("Due"), 0),
           'Pay it (Payroll Management > Payroll Payments).'
    FROM   bonus_due WHERE "Due" > 0
    UNION ALL
    SELECT 5, 'hr-encash-pending', 'Leave encashments not approved (Pending)',
           COUNT(*)::int, COALESCE(SUM(e."Amount"), 0),
           'Approve or reject them (Payroll Management > Leave Encashments).'
    FROM   public."HrLeaveEncashments" e
    WHERE  e."IsDeleted" = false AND e."Status" = 'Pending'
    UNION ALL
    SELECT 6, 'hr-encash-unpaid', 'Leave encashments not paid (approved)',
           COUNT(*)::int, COALESCE(SUM("Due"), 0),
           'Pay them (Payroll Management > Payroll Payments).'
    FROM   encash_due WHERE "Due" > 0
    UNION ALL
    SELECT 7, 'hr-advance-unpaid', 'Salary advances not paid out',
           COUNT(*)::int, COALESCE(SUM("NotPaidOut"), 0),
           'Pay them out or delete them (Salary Advances / Payroll Payments).'
    FROM   advance WHERE "NotPaidOut" > 0 AND COALESCE("VoucherNo", '') = ''
    UNION ALL
    SELECT 8, 'hr-advance-open', 'Salary advances not recovered',
           COUNT(*)::int, COALESCE(SUM("NotRecovered"), 0),
           'Recover them on salary sheets, or close them (the balance is then left to Accounts).'
    FROM   advance WHERE "NotRecovered" > 0 AND "IsClosed" = false
    UNION ALL
    SELECT 9, 'hr-pf-balance', 'Provident fund : members with a balance',
           COUNT(*)::int, COALESCE(SUM("Balance"), 0),
           'Settle the members (Provident Fund > PF Settlements) and pay them (PF Payments).'
    FROM   pf_member WHERE "Balance" > 0
    UNION ALL
    SELECT 10, 'hr-pf-loan-unpaid', 'Provident fund loans not paid out',
           COUNT(*)::int, COALESCE(SUM("NotPaidOut"), 0),
           'Pay them out or delete them (Provident Fund > PF Loans / PF Payments).'
    FROM   pf_loan WHERE "NotPaidOut" > 0
    UNION ALL
    SELECT 11, 'hr-pf-loan-open', 'Provident fund loans not recovered',
           COUNT(*)::int, COALESCE(SUM("NotRecovered"), 0),
           'Recover them on salary sheets or in the member''s settlement.'
    FROM   pf_loan WHERE "NotRecovered" > 0
    UNION ALL
    SELECT 12, 'hr-pf-settle-unpaid', 'Provident fund settlements not paid',
           COUNT(*)::int, COALESCE(SUM("Due"), 0),
           'Pay them (Provident Fund > PF Payments).'
    FROM   pf_settle WHERE "Due" > 0
)
SELECT 'human-resource-manangement'::text AS "Module",
       "ItemKey"::text AS "ItemKey", "Item"::text AS "Item", "Count"::int AS "Count",
       ROUND("Amount", 2)::numeric AS "Amount", "Advice"::text AS "Advice", "Ord"::int AS "Ord"
FROM   items
WHERE  "Count" > 0
UNION ALL
SELECT "Module", "ItemKey", "Item", "Count", "Amount", "Advice", "Ord"
FROM   public."vw_ModuleOpenItemsEmi";

COMMENT ON VIEW public."vw_ModuleOpenItems" IS
    'Money / work still open per module : read by the Console before a module is set to Read-only or Off (2026-11-27).';

DO $$
DECLARE r record; n int := 0;
BEGIN
    FOR r IN SELECT * FROM public."vw_ModuleOpenItems" ORDER BY "Module", "Ord" LOOP
        n := n + 1;
        RAISE NOTICE '%  %  : % , Tk %', r."Module", r."Item", r."Count", r."Amount";
    END LOOP;

    RAISE NOTICE 'View vw_ModuleOpenItems ready : % open item line(s) now. Run COMMIT; (or ROLLBACK;).', n;
END $$;


-- Run one of these by hand :
-- COMMIT;
-- ROLLBACK;

-- Check (after COMMIT) :
-- SELECT * FROM public."vw_ModuleOpenItems" ORDER BY "Module", "Ord";
