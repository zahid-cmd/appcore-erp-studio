ROLLBACK;

-- =====================================================================
-- ServiceCafe_VatChecks.sql                        (owner 2026-12-23)
--
-- The database rules that still know only the old VAT types.
--
-- 1. VatRegister : "CK_VatRegister_ProductType" allowed MB, SP, AC, SV.
--    A Cafe Sale / Purchase - Cafe with VAT writes a row of type CF,
--    so CF is added.
-- 2. PurchaseVat / SalesVat : a CHECK rule on the VAT Type that does
--    not know "Service Cafe" (it stops Add Purchase VAT / Sales VAT
--    for the cafe) is taken off. The page itself keeps the fixed list
--    of VAT types. Every rule found is shown as a NOTICE.
--
-- Run the whole script (F5). Safe to run again. ASCII only.
-- No API restart needed.
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. VAT register : CF
-- ------------------------------------------------------------

ALTER TABLE public."VatRegister"
    DROP CONSTRAINT IF EXISTS "CK_VatRegister_ProductType";

ALTER TABLE public."VatRegister"
    ADD CONSTRAINT "CK_VatRegister_ProductType"
    CHECK ("ProductType" IN ('MB', 'SP', 'AC', 'SV', 'CF'));

-- ------------------------------------------------------------
-- 2. Purchase VAT / Sales VAT : a VAT Type rule without the cafe
-- ------------------------------------------------------------

DO $$
DECLARE
    c record;
    n int := 0;
BEGIN
    FOR c IN
        SELECT t.relname AS table_name, k.conname AS rule_name, pg_get_constraintdef(k.oid) AS rule_text
        FROM   pg_constraint k
        JOIN   pg_class t     ON t.oid = k.conrelid
        JOIN   pg_namespace s ON s.oid = t.relnamespace
        WHERE  s.nspname = 'public'
        AND    t.relname IN ('PurchaseVat', 'SalesVat')
        AND    k.contype = 'c'
    LOOP
        RAISE NOTICE 'Rule on % : % = %', c.table_name, c.rule_name, c.rule_text;

        IF c.rule_text ILIKE '%VatType%' AND c.rule_text NOT ILIKE '%Service Cafe%' THEN
            EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', c.table_name, c.rule_name);

            n := n + 1;

            RAISE NOTICE '  -> taken off : it did not know the VAT Type "Service Cafe".';
        END IF;
    END LOOP;

    RAISE NOTICE 'VAT Type rules taken off : %', n;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check (run on its own) : the rules left on the three tables
-- ------------------------------------------------------------

SELECT t.relname AS "Table", k.conname AS "Rule", pg_get_constraintdef(k.oid) AS "Text"
FROM   pg_constraint k
JOIN   pg_class t     ON t.oid = k.conrelid
JOIN   pg_namespace s ON s.oid = t.relnamespace
WHERE  s.nspname = 'public'
AND    t.relname IN ('PurchaseVat', 'SalesVat', 'VatRegister')
AND    k.contype = 'c'
ORDER  BY 1, 2;
