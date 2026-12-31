ROLLBACK;

-- =====================================================================
-- RegistrationDashboard_Menu_Remove.sql   (owner 2027-01-01)
-- ---------------------------------------------------------------------
-- The menu page "Registration Dashboard" (Registration Management >
-- Registration Control) is taken out of the menu : a click on the
-- module Registration Management now opens the module dashboard, which
-- shows the same figures.
--
-- Removes the menu row and anything kept for it (permissions,
-- favourites follow the row). No data table is touched. The page
-- Customer File Dashboard stays.
--
-- Safe to run again (nothing found = nothing done). Log in again.
-- Do not run RegistrationManagement_Navigation.sql again after this :
-- it would put the row back.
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
        WHERE  lower(trim("RouteKey")) = 'registration-dashboard'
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

        RAISE NOTICE 'Page Registration Dashboard removed from the menu.';
    END LOOP;

    IF NOT found THEN
        RAISE NOTICE 'Page Registration Dashboard is not in the menu : nothing to do.';
    END IF;
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : only Customer File Dashboard should be listed
-- ---------------------------------------------------------------------

SELECT s."Code" AS "Page code", s."Name" AS "Page", s."Route"
FROM   "NavigationSubmenus" s
WHERE  lower(s."RouteKey") IN ('registration-dashboard', 'customer-file-dashboard')
ORDER  BY s."Id";
