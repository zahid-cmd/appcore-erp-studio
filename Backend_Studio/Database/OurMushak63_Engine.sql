ROLLBACK;

-- ============================================================
-- Our Mushak 6.3 (Documents Portal), 2026-11-23
-- Run the whole file in a NEW pgAdmin Query Tool (F5), on each
-- database. Safe to run again. ASCII only.
--
--  1. UserProfiles."IsDocumentSigningAuthority" : the users who
--     may sign the printed Mushak 6.3 (User Profiles page,
--     "Document Signing Authority" Yes / No; several users may).
--  2. BikeModels."HsCode" : the HS code printed for the model.
--  3. BrandManagements."HsCode" : the brand's HS code, used for
--     its models that have none.
-- Rebuild the API after running it.
-- ============================================================

ALTER TABLE public."UserProfiles"
    ADD COLUMN IF NOT EXISTS "IsDocumentSigningAuthority" boolean NOT NULL DEFAULT false;

ALTER TABLE public."BikeModels"
    ADD COLUMN IF NOT EXISTS "HsCode" character varying(20) NOT NULL DEFAULT '';

ALTER TABLE public."BrandManagements"
    ADD COLUMN IF NOT EXISTS "HsCode" character varying(20) NOT NULL DEFAULT '';


-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT 'Signing authorities' AS "Item",
       COALESCE((SELECT string_agg("UserName", ', ' ORDER BY "UserName")
                 FROM public."UserProfiles"
                 WHERE "IsDocumentSigningAuthority" = true AND "IsDeleted" = false), 'none yet : set them on User Profiles') AS "Value"
UNION ALL
SELECT 'Brands with an HS code',
       (SELECT count(*) FROM public."BrandManagements" WHERE "HsCode" <> '' AND "IsDeleted" = false)::text
UNION ALL
SELECT 'Models with an HS code',
       (SELECT count(*) FROM public."BikeModels" WHERE "HsCode" <> '' AND "IsDeleted" = false)::text;
