-- ============================================================
-- Service Tools : purchase numbers like the purchase invoices
-- (owner 2026-12-17) : PITP-<branch>-<year>-<month>-00001.
-- The column takes the longer number. Safe to run again.
-- ============================================================

ALTER TABLE public."ToolPurchases"
    ALTER COLUMN "PurchaseNo" TYPE character varying(40);
