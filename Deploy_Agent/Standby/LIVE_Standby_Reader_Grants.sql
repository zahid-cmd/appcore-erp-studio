ROLLBACK;
-- ==================================================================
--  LIVE_Standby_Reader_Grants.sql   (2026-12-30)
--  ----------------------------------------------------------------
--  Run by LIVE_Make_Standby_Reader.cmd on the LIVE server, in the
--  database postgres. Lets the login appcore_standby READ the Console
--  database, the template and every client database, so the standby
--  server can take its nightly copy. It gives no right to change
--  anything. The development databases are left out.
--  Re-runnable : run it again after a new client database is made.
-- ==================================================================

GRANT pg_read_all_data TO appcore_standby;

DO $grants$
DECLARE
    d record;
BEGIN
    FOR d IN
        SELECT datname
          FROM pg_database
         WHERE datallowconn
           AND datname ~ '^AppCore(Tpl)?_[A-Za-z0-9_]+$'
           AND datname NOT IN ('AppCore_Control_Dev')
    LOOP
        EXECUTE format('GRANT CONNECT ON DATABASE %I TO appcore_standby', d.datname);
    END LOOP;
END
$grants$;

SELECT datname AS standby_may_read
  FROM pg_database
 WHERE datallowconn
   AND datname ~ '^AppCore(Tpl)?_[A-Za-z0-9_]+$'
   AND datname NOT IN ('AppCore_Control_Dev')
   AND has_database_privilege('appcore_standby', datname, 'CONNECT')
 ORDER BY datname;
