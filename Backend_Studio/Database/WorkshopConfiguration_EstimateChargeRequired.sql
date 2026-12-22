ROLLBACK;

/*===============================================================
  WorkshopConfiguration_EstimateChargeRequired.sql   (2026-12-18)

  Owner 2026-12-18 :
  - A switch of Workshop Configuration : "Estimate Charges Required
    in Estimate". ON : every estimate carries the Estimate Charge
    (name, amount and income ledger of the same tab). OFF (the
    default) : estimates are free; the name, amount and ledger are
    kept.
  - A collected Estimate Charge comes off the service invoice only
    when the job card is on the day of the estimate. A customer who
    comes back another day : the charge stays. (Code only, no
    column.)

  This script adds the column of the switch. Where a charge was
  already set (an amount, or a customized service picked before),
  the switch starts ON - only the first time the script is run.

  RUN WorkshopConfiguration_EstimateChargeBoxes.sql FIRST, then
  this, then Build & Restart API : the new API reads the column,
  the workshop pages fail without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM   information_schema.columns
        WHERE  table_schema = 'public'
        AND    table_name = 'WorkshopConfiguration'
        AND    column_name = 'EstimateChargeRequired')
    THEN
        ALTER TABLE public."WorkshopConfiguration"
            ADD COLUMN "EstimateChargeRequired" boolean NOT NULL DEFAULT false;

        UPDATE public."WorkshopConfiguration"
        SET    "EstimateChargeRequired" = true
        WHERE  "EstimateChargeAmount" > 0
        OR     "EstimateChargeServiceId" IS NOT NULL;
    END IF;
END $$;

-- Check : the Estimate Charge
SELECT c."EstimateChargeRequired", c."EstimateChargeName", c."EstimateChargeAmount", c."EstimateChargeIncomeLedgerCode", c."EstimateChargeServiceId"
FROM public."WorkshopConfiguration" c;
