ROLLBACK;

-- =====================================================================
-- NEWSERVER_Point_Control_Copy.sql   (2026-12-28)
-- ---------------------------------------------------------------------
-- For the COPY of AppCore_Control that was restored on the new live
-- server (owner 2026-12-28 : the Console data is kept, every client
-- database is made new). NEVER run it on skyhost : it refuses any
-- PostgreSQL that does not listen on port 5432 (skyhost : 5433).
--
-- What it changes, nothing else :
--   1. DatabaseServers : Host -> localhost, Port -> 5432
--      (the Console and the ERP run on the same server as PostgreSQL).
--   2. Tenants that still point to a database of the old server :
--      the database link is cleared (DatabaseServerId, DatabaseName,
--      CredentialKey, DbUsername, DbPasswordSealed) and the Status
--      goes to Provisioning, so "Create database" can be pressed.
--      The tenant itself, its customer, web addresses, limits,
--      modules and history are kept.
--
-- Not changed here : PlatformKeys. After the ERP's first start on
-- the new server run 12_Tenant_Credential_Public_Key.sql with the
-- new server's public key.
--
-- Query Tool on AppCore_Control, the whole file (F5). Read the
-- Messages tab, then run COMMIT; (or ROLLBACK;).
-- Safe to run again ("nothing to do"). ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_port     text := current_setting('port');
    v_servers  integer;
    v_tenants  integer;
    r          record;
BEGIN
    IF current_database() <> 'AppCore_Control' THEN
        RAISE EXCEPTION 'This is %, not AppCore_Control - nothing was changed.', current_database();
    END IF;

    IF v_port <> '5432' THEN
        RAISE EXCEPTION 'This PostgreSQL listens on port % : it is not the new live server (5432). Nothing was changed.', v_port;
    END IF;

    -- 1. the database servers
    FOR r IN
        SELECT "ServerCode", "Host", "Port"
        FROM   public."DatabaseServers"
        WHERE  "Host" <> 'localhost' OR "Port" <> 5432
        ORDER  BY "ServerCode"
    LOOP
        RAISE NOTICE 'Server % : %:% -> localhost:5432', r."ServerCode", r."Host", r."Port";
    END LOOP;

    UPDATE public."DatabaseServers"
    SET    "Host" = 'localhost', "Port" = 5432
    WHERE  "Host" <> 'localhost' OR "Port" <> 5432;
    GET DIAGNOSTICS v_servers = ROW_COUNT;

    -- 2. tenants whose recorded database is not on this server
    FOR r IN
        SELECT t."TenantCode", t."DisplayName", t."DatabaseName", t."Status"
        FROM   public."Tenants" t
        WHERE  t."DatabaseName" IS NOT NULL AND trim(t."DatabaseName") <> ''
          AND  NOT EXISTS (SELECT 1 FROM pg_database d WHERE d.datname = t."DatabaseName")
        ORDER  BY t."TenantCode"
    LOOP
        RAISE NOTICE 'Tenant % (%) : link to % cleared, status % -> Provisioning',
            r."TenantCode", r."DisplayName", r."DatabaseName", r."Status";
    END LOOP;

    UPDATE public."Tenants" t
    SET    "DatabaseServerId" = NULL,
           "DatabaseName"     = NULL,
           "CredentialKey"    = NULL,
           "DbUsername"       = NULL,
           "DbPasswordSealed" = NULL,
           "Status"           = 'Provisioning'
    WHERE  t."DatabaseName" IS NOT NULL AND trim(t."DatabaseName") <> ''
      AND  NOT EXISTS (SELECT 1 FROM pg_database d WHERE d.datname = t."DatabaseName");
    GET DIAGNOSTICS v_tenants = ROW_COUNT;

    IF v_servers = 0 AND v_tenants = 0 THEN
        RAISE NOTICE 'Nothing to do : the servers and the tenants are already set for this server.';
    ELSE
        RAISE NOTICE '% server row(s) and % tenant(s) changed.', v_servers, v_tenants;
        RAISE NOTICE 'Run COMMIT; (or ROLLBACK;).';
    END IF;
END $$;


-- Run one of these by hand :
-- COMMIT;
-- ROLLBACK;


-- ---------------------------------------------------------------------
-- Check (after COMMIT, run on its own)
-- ---------------------------------------------------------------------
-- SELECT "ServerCode", "Host", "Port", "Status" FROM public."DatabaseServers" ORDER BY "ServerCode";
-- SELECT "TenantCode", "DisplayName", "Status", "DatabaseName" FROM public."Tenants" ORDER BY "TenantCode";
