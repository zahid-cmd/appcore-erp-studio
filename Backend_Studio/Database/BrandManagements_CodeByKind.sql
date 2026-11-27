ROLLBACK;

-- =====================================================================
-- BrandManagements_CodeByKind.sql   (2026-11-21)
-- ---------------------------------------------------------------------
-- Owner's decision 2026-11-21 : the brand code is per brand kind.
--
--   BRAND-01-nnn : motor bike brand
--   BRAND-02-nnn : parts and accessories brand
--
-- This script renames the brands that have the old code BRAND-nnn :
--   a motor bike brand keeps its number   : BRAND-001 -> BRAND-01-001
--   a parts and accessories brand (if one was saved with an old code)
--   takes the next free BRAND-02 number.
-- The same code is changed wherever it was copied : every table that
-- has a "BrandCode" column (EMI Reimbursement Schemes) and the remark
-- of the brand's ledgers. Ids do not change, so nothing else moves.
--
-- Run AFTER ProductSettings_BrandKind_TwoColor.sql, on EACH database
-- of the ERP, together with the new code.
-- Query Tool on that database, the whole file (F5). It saves by itself
-- (no COMMIT needed). If anything is wrong it stops and nothing is
-- changed.
-- Safe to run again. ASCII only.
-- =====================================================================

DO $$
DECLARE
    r        record;
    c        record;
    v_new    text;
    v_num    int;
    v_next02 int;
    v_done   int := 0;
    n        bigint;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'BrandManagements'
                   AND   column_name = 'BrandKind') THEN
        RAISE EXCEPTION 'Run ProductSettings_BrandKind_TwoColor.sql first - nothing was changed.';
    END IF;

    SELECT COALESCE(MAX(substring("BrandCode" from '^BRAND-02-([0-9]+)$')::int), 0) INTO v_next02
    FROM   "BrandManagements"
    WHERE  upper(trim("BrandCode")) ~ '^BRAND-02-[0-9]+$';

    FOR r IN
        SELECT "BrandManagementId" AS id, "BrandCode" AS code, "BrandName" AS name, "BrandKind" AS kind
        FROM   "BrandManagements"
        WHERE  upper(trim("BrandCode")) ~ '^BRAND-[0-9]+$'
        ORDER  BY "BrandManagementId"
    LOOP
        IF r.kind = 'PartsAccessories' THEN
            v_next02 := v_next02 + 1;
            v_num    := v_next02;
            v_new    := 'BRAND-02-';
        ELSE
            v_num := substring(upper(trim(r.code)) from '^BRAND-([0-9]+)$')::int;
            v_new := 'BRAND-01-';
        END IF;

        v_new := v_new || lpad(v_num::text, GREATEST(3, length(v_num::text)), '0');

        IF EXISTS (SELECT 1 FROM "BrandManagements"
                   WHERE upper(trim("BrandCode")) = v_new AND "BrandManagementId" <> r.id) THEN
            RAISE EXCEPTION 'Brand code % is already used. Tell Claude - nothing was changed.', v_new;
        END IF;

        UPDATE "BrandManagements" SET "BrandCode" = v_new WHERE "BrandManagementId" = r.id;

        -- every other table that keeps a copy of the brand code
        FOR c IN
            SELECT table_name
            FROM   information_schema.columns
            WHERE  table_schema = 'public' AND column_name = 'BrandCode'
            AND    table_name <> 'BrandManagements'
            AND    data_type IN ('character varying', 'text')
            AND    table_name IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public')
            ORDER  BY table_name
        LOOP
            EXECUTE format('UPDATE public.%I SET "BrandCode" = $1 WHERE "BrandCode" = $2', c.table_name)
            USING v_new, r.code;

            GET DIAGNOSTICS n = ROW_COUNT;

            IF n > 0 THEN
                RAISE NOTICE '        % : % row(s) follow', c.table_name, n;
            END IF;
        END LOOP;

        -- the remark of the brand's ledgers
        IF to_regclass('public."GeneralLedgers"') IS NOT NULL THEN
            UPDATE "GeneralLedgers"
            SET    "Remarks" = 'Auto : Brand Management (' || v_new || ')'
            WHERE  "Remarks" = 'Auto : Brand Management (' || r.code || ')';
        END IF;

        v_done := v_done + 1;

        RAISE NOTICE 'Brand  %  % -> %', rpad(r.name, 30), r.code, v_new;
    END LOOP;

    IF v_done = 0 THEN
        RAISE NOTICE 'No brand has an old code : nothing to do.';
    ELSE
        RAISE NOTICE '% brand(s) renamed.', v_done;
    END IF;

    RAISE NOTICE 'Done.';
END $$;
