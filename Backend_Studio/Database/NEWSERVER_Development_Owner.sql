ROLLBACK;
-- ==================================================================
--  NEWSERVER_Development_Owner.sql   (2026-12-29)
--  ----------------------------------------------------------------
--  Run by NEWSERVER_Restore_Development.cmd, inside the restored
--  development database AppCoreERP_Studio on the Singapore server.
--  Makes the login appcore_dev the owner of everything in the
--  public schema (tables, views, sequences, routines), the same way
--  the Console does it for a client database. Re-runnable.
-- ==================================================================
BEGIN;

DO $own$
DECLARE r record;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'appcore_dev') THEN
        RAISE EXCEPTION 'The login appcore_dev does not exist on this server.';
    END IF;

    EXECUTE 'ALTER SCHEMA public OWNER TO appcore_dev';

    FOR r IN SELECT c.relname, c.relkind
             FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
    LOOP
        EXECUTE format(CASE r.relkind WHEN 'v' THEN 'ALTER VIEW public.%I OWNER TO appcore_dev'
                                      WHEN 'm' THEN 'ALTER MATERIALIZED VIEW public.%I OWNER TO appcore_dev'
                                      WHEN 'f' THEN 'ALTER FOREIGN TABLE public.%I OWNER TO appcore_dev'
                                      ELSE 'ALTER TABLE public.%I OWNER TO appcore_dev' END,
                       r.relname);
    END LOOP;

    -- sequences not owned by a column (owned ones follow their table)
    FOR r IN SELECT c.relname
             FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind = 'S'
               AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype IN ('a', 'i'))
    LOOP
        EXECUTE format('ALTER SEQUENCE public.%I OWNER TO appcore_dev', r.relname);
    END LOOP;

    -- routines that do not belong to an extension
    FOR r IN SELECT p.oid::regprocedure AS sig
             FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')
               AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
    LOOP
        EXECUTE format('ALTER ROUTINE %s OWNER TO appcore_dev', r.sig);
    END LOOP;
END $own$;

COMMIT;

SELECT count(*) AS tables_owned_by_appcore_dev
FROM pg_tables
WHERE schemaname = 'public' AND tableowner = 'appcore_dev';
