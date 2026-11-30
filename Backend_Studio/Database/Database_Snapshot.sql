-- =====================================================================
-- Database_Snapshot.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- READ ONLY : changes nothing. Lists what a database has, one line per
-- item, so two databases can be compared (Database_Compare.cmd runs it
-- on the development database and on every client database).
--
--   COL|table|column|type        every column of every table
--   VIEW|name                    views
--   FUNC|name(arguments)         functions
--   IDX|table|index              indexes
--   TRG|table|trigger            triggers
--   NAVMOD|route key             menu : modules   (not deleted)
--   NAVMENU|module/menu          menu : menus     (not deleted)
--   NAVSUB|route                 menu : pages     (not deleted)
--   CFG|configuration name       System Configuration switches
--   POST|purpose code            Posting Setup rows
--   ACT|activity                 Master Activities
--
-- ASCII only.
-- =====================================================================

SELECT line
FROM (
    SELECT 'COL|' || c.table_name || '|' || c.column_name || '|' || c.data_type AS line
    FROM   information_schema.columns c
    JOIN   information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
    WHERE  c.table_schema = 'public' AND t.table_type = 'BASE TABLE'

    UNION ALL
    SELECT 'VIEW|' || v.table_name
    FROM   information_schema.views v
    WHERE  v.table_schema = 'public'

    UNION ALL
    SELECT 'FUNC|' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
    FROM   pg_proc p
    JOIN   pg_namespace n ON n.oid = p.pronamespace
    WHERE  n.nspname = 'public'

    UNION ALL
    SELECT 'IDX|' || i.tablename || '|' || i.indexname
    FROM   pg_indexes i
    WHERE  i.schemaname = 'public'

    UNION ALL
    SELECT 'TRG|' || c.relname || '|' || g.tgname
    FROM   pg_trigger g
    JOIN   pg_class c ON c.oid = g.tgrelid
    JOIN   pg_namespace n ON n.oid = c.relnamespace
    WHERE  n.nspname = 'public' AND NOT g.tgisinternal
) x
ORDER BY 1;

-- Seed rows (a table a database does not have only gives an error line
-- on the screen; the rest still runs) ----------------------------------

SELECT 'NAVMOD|' || lower(to_jsonb(m) ->> 'RouteKey')
FROM   public."NavigationModules" m
WHERE  COALESCE(to_jsonb(m) ->> 'IsDeleted', 'false') <> 'true'
ORDER  BY 1;

SELECT 'NAVMENU|' || lower(to_jsonb(d) ->> 'RouteKey') || '/' || lower(to_jsonb(m) ->> 'RouteKey')
FROM   public."NavigationMenus" m
JOIN   public."NavigationModules" d ON (to_jsonb(d) ->> 'Id') = (to_jsonb(m) ->> 'NavigationModuleId')
WHERE  COALESCE(to_jsonb(m) ->> 'IsDeleted', 'false') <> 'true'
AND    COALESCE(to_jsonb(d) ->> 'IsDeleted', 'false') <> 'true'
ORDER  BY 1;

SELECT 'NAVSUB|' || lower(to_jsonb(s) ->> 'Route')
FROM   public."NavigationSubmenus" s
WHERE  COALESCE(to_jsonb(s) ->> 'IsDeleted', 'false') <> 'true'
ORDER  BY 1;

SELECT 'CFG|' || (to_jsonb(c) ->> 'ConfigurationName')
       || '|' || COALESCE(lower(s."Route"), lower(d."RouteKey"), '')
FROM   public."SystemConfigurations" c
LEFT   JOIN public."NavigationModules" d ON d."Id" = c."NavigationModuleId"
LEFT   JOIN public."NavigationSubmenus" s ON s."Code" = c."NavigationSubmenuCode"
WHERE  COALESCE(to_jsonb(c) ->> 'IsDeleted', 'false') <> 'true'
ORDER  BY 1;

SELECT 'POST|' || p."PurposeCode"
FROM   public."PostingSetups" p
ORDER  BY 1;

SELECT 'ACT|' || COALESCE(to_jsonb(a) ->> 'ActivityName', to_jsonb(a) ->> 'Name', to_jsonb(a) ->> 'Code', '?')
FROM   public."MasterActivities" a
WHERE  COALESCE(to_jsonb(a) ->> 'IsDeleted', 'false') <> 'true'
ORDER  BY 1;
