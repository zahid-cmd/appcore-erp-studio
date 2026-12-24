ROLLBACK;

-- =====================================================================
-- ServiceCafe_CostFraction.sql                     (owner 2026-12-23)
--
-- Workshop Configuration switch "Cafe Purchase Cost In Fraction" :
--   ON  : the unit cost on Purchase - Cafe may hold paisa (2 decimals)
--   OFF : whole taka only (as before). It starts OFF.
--
-- Run the whole script (F5). Safe to run again. ASCII only.
-- AFTER : Build & Restart the API.
-- =====================================================================

ALTER TABLE public."WorkshopConfiguration"
    ADD COLUMN IF NOT EXISTS "CafeCostFraction" boolean NOT NULL DEFAULT false;

-- Check
SELECT c."CafeCostFraction" FROM public."WorkshopConfiguration" c;
