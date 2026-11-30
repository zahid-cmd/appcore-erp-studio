ROLLBACK;

-- =====================================================================
-- BikeAccessoryItems_Menu_Remove.sql   (owner 2026-11-30)
-- ---------------------------------------------------------------------
-- The separate page "Bike Accessory Items" is taken out of the menu :
-- its two lists are now two tabs INSIDE the page Bike Accessory
-- Schemes (Additional Accessories / Promotional Accessories).
--
-- Removes the menu row made by BikeAccessoryItems_Menu.sql and anything
-- kept for it (permissions, favourites follow the row). No data table
-- is touched.
--
-- Run only on a database where BikeAccessoryItems_Menu.sql was run.
-- Safe to run again (nothing found = nothing done). Log in again.
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    x record;
    r record;
    c record;
    n bigint;
    found boolean := false;
BEGIN
    FOR x IN
        SELECT "Id", "Code", "Name"
        FROM   "NavigationSubmenus"
        WHERE  lower(trim("RouteKey")) = 'bike-accessory-items'
    LOOP
        found := true;

        RAISE NOTICE '--- Page % % (Id %) ---', x."Code", x."Name", x."Id";

        FOR r IN
            SELECT * FROM (VALUES
                ('ActivityAssignmentDetails',  'SubMenuId',             'id'),
                ('SpecialAssignmentDetails',   'SubMenuId',             'id'),
                ('CodeSynchronizations',       'SubmenuId',             'id'),
                ('INF_SubmenuSynchronization', 'SubmenuId',             'id'),
                ('MasterActivityPages',        'NavigationSubmenuCode', 'code'),
                ('SystemConfigurations',       'NavigationSubmenuCode', 'code')
            ) AS t (tbl, col, kind)
        LOOP
            IF to_regclass(format('public.%I', r.tbl)) IS NULL
               OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                              WHERE table_schema = 'public'
                              AND   table_name   = r.tbl
                              AND   column_name  = r.col) THEN
                CONTINUE;
            END IF;

            -- rows of other tables that hang on these rows go first
            -- (e.g. ActivityAssignmentPermissions on
            -- ActivityAssignmentDetails) : one level, one-column keys
            IF r.kind = 'id' THEN
                FOR c IN
                    SELECT k.conrelid::regclass::text AS child,
                           ca.attname                 AS child_col,
                           pa.attname                 AS parent_col
                    FROM   pg_constraint k
                    JOIN   pg_attribute ca ON ca.attrelid = k.conrelid  AND ca.attnum = k.conkey[1]
                    JOIN   pg_attribute pa ON pa.attrelid = k.confrelid AND pa.attnum = k.confkey[1]
                    WHERE  k.contype = 'f'
                    AND    k.confrelid = to_regclass(format('public.%I', r.tbl))
                    AND    k.conrelid <> k.confrelid
                    AND    array_length(k.conkey, 1) = 1
                LOOP
                    EXECUTE format(
                        'DELETE FROM %s WHERE %I IN (SELECT %I FROM public.%I WHERE %I = $1)',
                        c.child, c.child_col, c.parent_col, r.tbl, r.col)
                    USING x."Id";

                    GET DIAGNOSTICS n = ROW_COUNT;

                    IF n > 0 THEN
                        RAISE NOTICE '% : % row(s) removed', c.child, n;
                    END IF;
                END LOOP;
            END IF;

            IF r.kind = 'id' THEN
                EXECUTE format('DELETE FROM public.%I WHERE %I = $1', r.tbl, r.col) USING x."Id";
            ELSE
                EXECUTE format('DELETE FROM public.%I WHERE %I = $1', r.tbl, r.col) USING x."Code";
            END IF;

            GET DIAGNOSTICS n = ROW_COUNT;

            IF n > 0 THEN
                RAISE NOTICE '% : % row(s) removed', r.tbl, n;
            END IF;
        END LOOP;

        DELETE FROM "NavigationSubmenus" WHERE "Id" = x."Id";

        RAISE NOTICE 'Page Bike Accessory Items removed from the menu.';
    END LOOP;

    IF NOT found THEN
        RAISE NOTICE 'Page Bike Accessory Items is not in the menu : nothing to do.';
    END IF;
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : only Bike Accessory Schemes should be listed
-- ---------------------------------------------------------------------

SELECT s."Code" AS "Page code", s."Name" AS "Page", s."Route"
FROM   "NavigationSubmenus" s
WHERE  lower(s."RouteKey") IN ('bike-accessory-schemes', 'bike-accessory-items')
ORDER  BY s."Id";
