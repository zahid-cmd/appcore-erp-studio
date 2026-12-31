ROLLBACK;

/*===============================================================
  WarrantyParts_ReceivedRef.sql                      (2026-12-31)

  Owner 2026-12-31 : Parts Receiving on Warranty Settlement gets a
  Reference No (the challan / reference of the manufacturer).

  1. column ReceivedRef on SalesWarrantyClaimParts

  Run WarrantySettlement_Engine.sql BEFORE this script.
  Needed on every database (the client databases too), BEFORE the
  API of this release starts.
  Safe to run again. Run the whole script (F5). ASCII only.
  AFTER : Build & Restart API.
===============================================================*/

BEGIN;

ALTER TABLE public."SalesWarrantyClaimParts"
    ADD COLUMN IF NOT EXISTS "ReceivedRef" character varying(100) NOT NULL DEFAULT '';

COMMIT;
