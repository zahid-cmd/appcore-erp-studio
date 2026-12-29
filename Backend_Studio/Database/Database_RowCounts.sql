-- =====================================================================
-- Database_RowCounts.sql   (2026-12-29)
-- READ ONLY : changes nothing. One line per table : ROWS|table|rows.
-- Used by Template_Check.cmd to see what the template keeps.
-- ASCII only.
-- =====================================================================
SELECT 'ROWS|' || t.table_name || '|' ||
       (xpath('/row/c/text()',
              query_to_xml(format('SELECT count(*) AS c FROM public.%I', t.table_name), false, true, '')))[1]::text
FROM   information_schema.tables t
WHERE  t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
ORDER  BY t.table_name;
