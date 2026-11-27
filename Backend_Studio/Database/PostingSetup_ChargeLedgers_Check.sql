ROLLBACK;

-- ============================================================
-- Posting Setup : charge ledgers CHECK  (2026-11-22)
--
-- READ ONLY. Changes nothing.
--
-- Why : on a Receipt Voucher the MFS / POS charges paid by the
-- customer were credited to "COGS - Workshop Outsourcing ..."
-- ledgers. Posting Setup points to ledger CODES; this shows
-- which ledger each code is in this database.
--
-- Run the whole script (F5) and send both result grids to Claude.
-- ASCII only.
-- ============================================================

-- 1. The charge purposes and the ledger each one points to now
SELECT p."DisplayOrder"          AS "No",
       p."PurposeCode",
       p."PurposeName",
       p."AllowedSubGroupCodes"  AS "AllowedSubGroups",
       p."LedgerCode",
       COALESCE(l."LedgerName", '** NOT FOUND **') AS "LedgerNameNow",
       COALESCE(s."SubGroupName", '')              AS "SubGroupNow",
       COALESCE(l."ClassCode", '')                 AS "Class"
FROM   "PostingSetups" p
LEFT   JOIN "GeneralLedgers" l
       ON  l."LedgerCode" = p."LedgerCode" AND NOT l."IsDeleted"
LEFT   JOIN "AccountSubGroups" s
       ON  s."SubGroupCode" = l."SubGroupCode" AND NOT s."IsDeleted"
WHERE  p."PurposeCode" IN
       ('BANK-CHARGES', 'MFS-CHARGES', 'POS-CHARGES', 'EMI-CHARGES',
        'MFS-RECOVERY', 'POS-RECOVERY', 'EMI-RECOVERY', 'DISHONOUR-RECOVERY',
        'MFS-RESERVE', 'POS-RESERVE', 'EMI-RESERVE')
ORDER  BY p."DisplayOrder";

-- 2. Ledgers and sub groups that look like the right ones
SELECT l."LedgerCode",
       l."LedgerName",
       l."SubGroupCode",
       COALESCE(s."SubGroupName", '') AS "SubGroupName",
       l."ClassCode"                  AS "Class",
       l."IsActive"
FROM   "GeneralLedgers" l
LEFT   JOIN "AccountSubGroups" s
       ON  s."SubGroupCode" = l."SubGroupCode" AND NOT s."IsDeleted"
WHERE  NOT l."IsDeleted"
AND    (   l."LedgerName"   ILIKE '%recover%'
        OR l."LedgerName"   ILIKE '%charge%'
        OR s."SubGroupName" ILIKE '%recover%'
        OR s."SubGroupName" ILIKE '%charge%'
        OR l."SubGroupCode" IN ('SUB-011-001-001', 'SUB-004-001-001', 'SUB-001-002-004'))
ORDER  BY l."LedgerCode";
