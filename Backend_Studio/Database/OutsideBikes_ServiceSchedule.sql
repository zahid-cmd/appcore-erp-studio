ROLLBACK;

-- =====================================================================
-- Outside bikes : service schedule and general service follow-up
-- (owner 2026-12-05)
--
-- A bike not sold by us, on its first job card : the purchase date or
-- the last service date is given (one of the two).
--
--   Purchase date given      : the bike gets the service schedule of
--                              its brand's Service Policy from that
--                              date, like a bike sold by us.
--   Last service date only   : "Last Service Taken" says which service
--                              it was (a scheduled service of the
--                              policy, or General Service). The later
--                              scheduled services are counted from
--                              that date; General Service : the bike
--                              is under the general service follow-up.
--
-- The bike is then kept with the sold bikes (SaleSource 'Outside').
--
-- 1. JobCards         : LastServiceTakenNo, LastServiceTaken
-- 2. ServiceVehicles  : PurchaseDateKnown, OutsideLastServiceNo,
--                       OutsideLastServiceDate
-- 3. ServiceVehicles  : SaleSource may be 'Outside' (the check allowed
--                       'Sale' and 'Manual' only : the first card of an
--                       outside bike could not be saved)
--
-- Safe to run again (nothing changes the second time). Run the whole
-- script (F5), then Build & Restart API.
-- =====================================================================

-- null : not told; 0 : General Service; 1.. : that scheduled service
ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "LastServiceTakenNo" integer NULL;

ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "LastServiceTaken" character varying(160) NOT NULL DEFAULT '';

-- false : the purchase date is not known, SaleDate is counted back
-- from the last service
ALTER TABLE public."ServiceVehicles"
    ADD COLUMN IF NOT EXISTS "PurchaseDateKnown" boolean NOT NULL DEFAULT true;

ALTER TABLE public."ServiceVehicles"
    ADD COLUMN IF NOT EXISTS "OutsideLastServiceNo" integer NULL;

ALTER TABLE public."ServiceVehicles"
    ADD COLUMN IF NOT EXISTS "OutsideLastServiceDate" date NULL;

-- 'Outside' : a bike not sold by us, kept from its first job card
ALTER TABLE public."ServiceVehicles"
    DROP CONSTRAINT IF EXISTS "CK_ServiceVehicles_SaleSource";

ALTER TABLE public."ServiceVehicles"
    ADD CONSTRAINT "CK_ServiceVehicles_SaleSource" CHECK ("SaleSource" IN ('Sale', 'Manual', 'Outside'));
