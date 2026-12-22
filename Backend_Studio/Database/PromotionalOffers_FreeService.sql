ROLLBACK;

-- ============================================================
-- Service Campaign : the free service (owner 2026-12-11)
--
-- A Service Campaign names ONE Customized Service (General
-- Services, Master Services, any other) as its free service, or
-- none (a parts / lubricant discount campaign only). The works
-- on that service's checklist are what the campaign waives.
--
-- Campaigns made before this had "one free service" without
-- saying which : they become "General Service free" - the
-- General Service of their brand on Service Policy.
--
-- Run AFTER CustomizedServices_Checklist.sql and BEFORE Build &
-- Restart API. Safe to run again.
-- ============================================================

BEGIN;

ALTER TABLE public."PromotionalOffers"
    ADD COLUMN IF NOT EXISTS "FreeCustomizedServiceId" bigint NULL;

ALTER TABLE public."PromotionalOffers"
    ADD COLUMN IF NOT EXISTS "FreeServiceName" varchar(200) NOT NULL DEFAULT '';

-- Older campaigns : the brand's General Service
UPDATE public."PromotionalOffers" o
   SET "FreeCustomizedServiceId" = cs."CustomizedServiceId",
       "FreeServiceName" = cs."ServiceName"
  FROM public."ServicePolicies" p
  JOIN public."CustomizedServices" cs
    ON cs."CustomizedServiceId" = p."GeneralCustomizedServiceId"
   AND NOT cs."IsDeleted"
 WHERE o."Channel" = 'ServiceCenter'
   AND o."OfferType" = 'Service Campaign'
   AND NOT o."IsDeleted"
   AND o."FreeServiceCount" > 0
   AND o."FreeCustomizedServiceId" IS NULL
   AND p."BrandManagementId" = o."BrandManagementId"
   AND NOT p."IsDeleted"
   AND p."IsActive";

-- Result : every Service Campaign and its free service
SELECT o."OfferNo", o."OfferName", o."BrandName", o."Status",
       CASE WHEN o."FreeCustomizedServiceId" IS NULL
            THEN '(none : parts discount only, or no General Service on the brand''s Service Policy)'
            ELSE o."FreeServiceName" END AS "Free Service"
  FROM public."PromotionalOffers" o
 WHERE o."Channel" = 'ServiceCenter'
   AND o."OfferType" = 'Service Campaign'
   AND NOT o."IsDeleted"
 ORDER BY o."OfferNo";

COMMIT;
