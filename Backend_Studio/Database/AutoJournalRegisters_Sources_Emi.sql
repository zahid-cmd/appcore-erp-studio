ROLLBACK;

-- ============================================================
-- Auto Journal Registers : link the EMI settlement vouchers
-- (RRV posted by EMI Reconciliations) to their page (2026-11-23)
--
-- Without this row an EMI settlement / reject voucher shows
-- under "Other" on Accounts & Finance > Accounting Registers >
-- Auto Journal Registers. With it, it shows under
-- Accounts Reconciliation > EMI Reconciliations.
--
-- Same pattern as AutoJournalRegisters_Sources.sql (run that one
-- first if the table does not exist). The page is found by the
-- end of its route.
--
-- Safe to run more than once : a row that exists keeps its
-- settings; only an empty page code is filled in.
-- ASCII only. Run the whole script (F5). No API restart needed.
-- ============================================================

BEGIN;

INSERT INTO public."AutoJournalSources"
    ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
SELECT
    v.voucher_type,
    v.source_table,
    COALESCE(s."Code", ''),
    v.is_auto,
    v.ord,
    v.remarks
FROM
(
    VALUES
        (15, 'RRV', 'EmiReconciliationVouchers', '/emi-reconciliations', true, 'EMI settlement')
) AS v (ord, voucher_type, source_table, route_end, is_auto, remarks)
LEFT JOIN LATERAL
(
    SELECT n."Code"
    FROM   "NavigationSubmenus" n
    WHERE  n."IsDeleted" = false
    AND    lower(n."Route") LIKE '%' || v.route_end
    ORDER  BY n."Id"
    LIMIT  1
) AS s ON true
ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
SET    "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode"
WHERE  public."AutoJournalSources"."NavigationSubmenuCode" = ''
AND    EXCLUDED."NavigationSubmenuCode" <> '';

COMMIT;

-- Check : the row with its page. An empty Page means the route
-- was not found : tell Claude.
SELECT j."VoucherType",
       j."SourceTable",
       j."NavigationSubmenuCode" AS "Submenu",
       COALESCE(s."Name", '')    AS "Page",
       COALESCE(s."Route", '')   AS "Route",
       j."IsAutoJournal",
       j."Remarks"
FROM   public."AutoJournalSources" j
LEFT   JOIN "NavigationSubmenus" s ON s."Code" = j."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  j."VoucherType" = 'RRV'
ORDER  BY j."DisplayOrder";
