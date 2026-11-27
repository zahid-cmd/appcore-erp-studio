ROLLBACK;

-- =====================================================================
-- Tenant_Ownership_Fix.sql                                (2026-11-21)
--
-- Run in ONE client database (for example the Demo database), as postgres.
-- Safe to run again at any time.
--
-- Why : a table made by a setup script run as postgres belongs to
-- postgres. The client's own database login then cannot use it and
-- the nightly backup fails with "permission denied for table ...".
-- This gives every table, view, sequence and routine of schema public
-- to the owner of the database (the client's own login).
--
-- Nothing is changed when the database belongs to a superuser.
-- =====================================================================

DO $fix$
DECLARE
    own   name;
    super boolean;
    r     record;
    n     integer := 0;
BEGIN
    SELECT a.rolname, a.rolsuper INTO own, super
    FROM pg_database d JOIN pg_roles a ON a.oid = d.datdba
    WHERE d.datname = current_database();

    IF super THEN
        RAISE NOTICE 'Database % belongs to % (a superuser) : nothing changed.', current_database(), own;
        RETURN;
    END IF;

    FOR r IN SELECT c.relname, c.relkind
             FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
             JOIN pg_roles a ON a.oid = c.relowner
             WHERE s.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
               AND a.rolname <> own
             ORDER BY (c.relkind = 'S'), c.relname
    LOOP
        -- a sequence of an identity / serial column follows its table
        BEGIN
            EXECUTE format(CASE r.relkind WHEN 'v' THEN 'ALTER VIEW public.%I OWNER TO %I'
                                          WHEN 'm' THEN 'ALTER MATERIALIZED VIEW public.%I OWNER TO %I'
                                          WHEN 'f' THEN 'ALTER FOREIGN TABLE public.%I OWNER TO %I'
                                          WHEN 'S' THEN 'ALTER SEQUENCE public.%I OWNER TO %I'
                                          ELSE 'ALTER TABLE public.%I OWNER TO %I' END,
                           r.relname, own);
            n := n + 1;
            RAISE NOTICE 'Given to % : %', own, r.relname;
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END LOOP;

    FOR r IN SELECT p.oid::regprocedure::text AS sig
             FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
             JOIN pg_roles a ON a.oid = p.proowner
             WHERE s.nspname = 'public' AND a.rolname <> own
    LOOP
        EXECUTE format('ALTER ROUTINE %s OWNER TO %I', r.sig, own);
        n := n + 1;
    END LOOP;

    RAISE NOTICE 'Database % : % object(s) given to %.', current_database(), n, own;
END
$fix$;
