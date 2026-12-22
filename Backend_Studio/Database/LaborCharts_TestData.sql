ROLLBACK;

-- ============================================================
-- Labor Chart : TEST DATA (owner 2026-12-11)
--
-- For the test database only. Do NOT run on a client.
--
-- 20 works for the electric bike brands, 25 for the fuel bike
-- brands, each with its service charge and its own income ledger
-- (made the same way the Labor Chart page makes them).
--
-- The brands are taken by their Labor Chart sub category code :
--   electric : BRS-001-002 (REVOO), BRS-002-002 (YADEA)
--   fuel     : BRS-003-002 (SUZUKI), BRS-004-002 (TVS)
-- Change the two lists in step 1 if a brand is on the wrong side.
--
-- Safe to run again : a work already there is left as it is.
-- No API restart is needed.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Which sub category is electric, which is fuel
-- ------------------------------------------------------------

CREATE TEMP TABLE _lc_sub ("SubCategoryCode" varchar(50), kind varchar(10)) ON COMMIT DROP;

INSERT INTO _lc_sub VALUES
    ('BRS-001-002', 'EV'),
    ('BRS-002-002', 'EV'),
    ('BRS-003-002', 'FUEL'),
    ('BRS-004-002', 'FUEL');

-- ------------------------------------------------------------
-- 2. The works
-- ------------------------------------------------------------

CREATE TEMP TABLE _lc_work
(
    kind varchar(10),
    seq integer,
    section varchar(60),
    operation varchar(120),
    minutes integer,
    charge numeric(18,2)
) ON COMMIT DROP;

INSERT INTO _lc_work VALUES
    -- electric bikes (20)
    ('EV',  1, 'Electrical',     'Battery Health Check',                      20, 150.00),
    ('EV',  2, 'Electrical',     'Battery Terminal Cleaning & Tightening',    15,  80.00),
    ('EV',  3, 'Electrical',     'Charger & Charging Port Check',             15, 100.00),
    ('EV',  4, 'Electrical',     'Motor Controller Check',                    30, 200.00),
    ('EV',  5, 'Electrical',     'Hub Motor Inspection',                      30, 250.00),
    ('EV',  6, 'Electrical',     'Wiring Harness Inspection',                 25, 150.00),
    ('EV',  7, 'Electrical',     'Headlight, Indicator & Horn Check',         10,  60.00),
    ('EV',  8, 'Electrical',     'Throttle Sensor Check & Adjust',            15, 120.00),
    ('EV',  9, 'Brakes',         'Front Brake Adjust & Clean',                15, 100.00),
    ('EV', 10, 'Brakes',         'Rear Brake Adjust & Clean',                 15, 100.00),
    ('EV', 11, 'Brakes',         'Brake Pad / Shoe Replacement',              20, 150.00),
    ('EV', 12, 'Suspension',     'Front Suspension Check',                    20, 120.00),
    ('EV', 13, 'Suspension',     'Rear Shock Absorber Check',                 15, 100.00),
    ('EV', 14, 'Wheels & Tyres', 'Tyre Pressure & Wheel Alignment Check',     10,  50.00),
    ('EV', 15, 'Wheels & Tyres', 'Tyre Replacement',                          25, 150.00),
    ('EV', 16, 'Diagnostics',    'Software & Error Code Diagnosis',           20, 200.00),
    ('EV', 17, 'Lubrication',    'Cable & Lever Lubrication',                 10,  60.00),
    ('EV', 18, 'Body & Frame',   'Stand & Hinge Lubrication',                 10,  50.00),
    ('EV', 19, 'General',        'Full Bolt & Nut Tightening',                15,  80.00),
    ('EV', 20, 'General',        'Wash & Clean',                              20, 100.00),

    -- fuel bikes (25)
    ('FUEL',  1, 'Lubrication',           'Engine Oil Change',                     10,  50.00),
    ('FUEL',  2, 'Lubrication',           'Oil Filter Replacement',                15,  80.00),
    ('FUEL',  3, 'Lubrication',           'Cable & Lever Lubrication',             10,  60.00),
    ('FUEL',  4, 'Engine',                'Engine Tune Up',                        45, 300.00),
    ('FUEL',  5, 'Engine',                'Tappet & Valve Clearance Adjust',       40, 250.00),
    ('FUEL',  6, 'Engine',                'Spark Plug Clean & Gap Adjust',         10,  50.00),
    ('FUEL',  7, 'Fuel System',           'Air Filter Clean',                      10,  60.00),
    ('FUEL',  8, 'Fuel System',           'Carburetor Clean & Tune',               40, 300.00),
    ('FUEL',  9, 'Fuel System',           'Fuel Line & Tank Check',                15, 100.00),
    ('FUEL', 10, 'Transmission & Clutch', 'Chain Clean, Lube & Adjust',            15,  80.00),
    ('FUEL', 11, 'Transmission & Clutch', 'Clutch Adjust',                         10,  80.00),
    ('FUEL', 12, 'Transmission & Clutch', 'Clutch Plate Replacement',              60, 500.00),
    ('FUEL', 13, 'Transmission & Clutch', 'Chain Sprocket Set Replacement',        30, 250.00),
    ('FUEL', 14, 'Brakes',                'Front Brake Adjust & Clean',            15, 100.00),
    ('FUEL', 15, 'Brakes',                'Rear Brake Adjust & Clean',             15, 100.00),
    ('FUEL', 16, 'Brakes',                'Brake Pad / Shoe Replacement',          20, 150.00),
    ('FUEL', 17, 'Electrical',            'Battery Check & Charging',              20, 100.00),
    ('FUEL', 18, 'Electrical',            'Headlight, Indicator & Horn Check',     10,  60.00),
    ('FUEL', 19, 'Suspension',            'Front Fork Oil Change',                 40, 300.00),
    ('FUEL', 20, 'Suspension',            'Rear Shock Absorber Check',             15, 100.00),
    ('FUEL', 21, 'Wheels & Tyres',        'Tyre Pressure & Wheel Alignment Check', 10,  50.00),
    ('FUEL', 22, 'Wheels & Tyres',        'Tyre Replacement',                      25, 150.00),
    ('FUEL', 23, 'Diagnostics',           'Compression & Exhaust Check',           20, 150.00),
    ('FUEL', 24, 'General',               'Full Bolt & Nut Tightening',            15,  80.00),
    ('FUEL', 25, 'General',               'Wash & Clean',                          20, 100.00);

-- ------------------------------------------------------------
-- 3. The rows to add : one per sub category and work that is not
--    there yet, with the next Labor Code and Income Ledger Code
-- ------------------------------------------------------------

CREATE TEMP TABLE _lc_new ON COMMIT DROP AS
SELECT sc."ServiceSubCategoryId",
       sc."SubCategoryCode",
       c."BrandManagementId",
       sc."CreatedBy",
       sg."AccountSubGroupId",
       'BLC-' || substr(sc."SubCategoryCode", 5) || '-' AS labor_prefix,
       'GLR-' || substr(sg."SubGroupCode", 5) || '-' AS ledger_prefix,
       w.section,
       w.operation,
       w.minutes,
       w.charge,
       w.operation || ' - ' || btrim(b."BrandName") AS service_name,
       row_number() OVER (PARTITION BY sc."ServiceSubCategoryId" ORDER BY w.seq) AS rn
  FROM _lc_sub s
  JOIN public."ServiceSubCategories" sc
    ON sc."SubCategoryCode" = s."SubCategoryCode"
   AND NOT sc."IsDeleted"
   AND sc."SubCategoryType" = 'Labor Chart'
  JOIN public."ServiceCategories" c
    ON c."ServiceCategoryId" = sc."ServiceCategoryId"
   AND NOT c."IsDeleted"
  JOIN public."BrandManagements" b
    ON b."BrandManagementId" = c."BrandManagementId"
  JOIN public."AccountSubGroups" sg
    ON sg."SubGroupCode" = sc."IncomeSubGroupCode"
   AND NOT sg."IsDeleted"
  JOIN _lc_work w
    ON w.kind = s.kind
 WHERE NOT EXISTS
       (
           SELECT 1 FROM public."LaborCharts" l
            WHERE NOT l."IsDeleted"
              AND l."ServiceName" = w.operation || ' - ' || btrim(b."BrandName")
       );

ALTER TABLE _lc_new ADD COLUMN labor_code varchar(50), ADD COLUMN ledger_code varchar(50);

UPDATE _lc_new n
   SET labor_code = n.labor_prefix || lpad((
           COALESCE((
               SELECT max(substr(l."LaborCode", length(n.labor_prefix) + 1)::integer)
                 FROM public."LaborCharts" l
                WHERE l."LaborCode" LIKE n.labor_prefix || '%'
                  AND substr(l."LaborCode", length(n.labor_prefix) + 1) ~ '^[0-9]+$'
           ), 0) + n.rn)::text, 5, '0'),
       ledger_code = n.ledger_prefix || lpad((
           GREATEST(
               COALESCE((
                   SELECT max(substr(g."LedgerCode", length(n.ledger_prefix) + 1)::integer)
                     FROM public."GeneralLedgers" g
                    WHERE g."LedgerCode" LIKE n.ledger_prefix || '%'
                      AND substr(g."LedgerCode", length(n.ledger_prefix) + 1) ~ '^[0-9]+$'
               ), 0),
               COALESCE((
                   SELECT max(substr(l."IncomeLedgerCode", length(n.ledger_prefix) + 1)::integer)
                     FROM public."LaborCharts" l
                    WHERE l."IncomeLedgerCode" LIKE n.ledger_prefix || '%'
                      AND substr(l."IncomeLedgerCode", length(n.ledger_prefix) + 1) ~ '^[0-9]+$'
               ), 0)
           ) + n.rn)::text, 5, '0');

-- ------------------------------------------------------------
-- 4. Income ledgers, then the Labor Chart rows
-- ------------------------------------------------------------

INSERT INTO public."GeneralLedgers"
    ("AccountClassId", "AccountGroupId", "AccountSubGroupId", "ClassCode", "Mode", "GroupCode",
     "SubGroupCode", "LedgerCode", "LedgerName", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
SELECT sg."AccountClassId", sg."AccountGroupId", sg."AccountSubGroupId", sg."ClassCode", sg."Mode", sg."GroupCode",
       sg."SubGroupCode", n.ledger_code, n.service_name,
       'System generated from Labor Chart ' || n.labor_code || '.',
       true, false, n."CreatedBy", now()
  FROM _lc_new n
  JOIN public."AccountSubGroups" sg
    ON sg."AccountSubGroupId" = n."AccountSubGroupId";

INSERT INTO public."LaborCharts"
    ("LaborCode", "ServiceSubCategoryId", "BrandManagementId", "Section", "OperationName", "AppliesTo",
     "StandardMinutes", "ServiceCharge", "ServiceName", "IncomeLedgerCode", "IncomeLedgerName",
     "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
SELECT n.labor_code, n."ServiceSubCategoryId", n."BrandManagementId", n.section, n.operation, '',
       n.minutes, n.charge, n.service_name, n.ledger_code, n.service_name,
       'Test data', true, false, n."CreatedBy", now()
  FROM _lc_new n;

-- ------------------------------------------------------------
-- 5. Result : the Labor Chart per brand
-- ------------------------------------------------------------

SELECT b."BrandName" AS "Brand",
       count(*) AS "Works",
       sum(l."ServiceCharge") AS "Total Charge"
  FROM public."LaborCharts" l
  JOIN public."BrandManagements" b
    ON b."BrandManagementId" = l."BrandManagementId"
 WHERE NOT l."IsDeleted"
 GROUP BY b."BrandName"
 ORDER BY b."BrandName";

COMMIT;
