ROLLBACK;

/*===============================================================
  WorkshopConfiguration_EstimateChargeBoxes.sql   (2026-12-18)

  Owner 2026-12-18 : the Estimate Charge is set in Workshop
  Configuration itself (tab Switches) : a name, an amount and an
  income ledger. Before, a customized service was picked; a
  customized service belongs to one brand and its name is built
  from the sub category and the brand, so it does not fit a charge
  that is one for every bike.

  - Three new columns of WorkshopConfiguration.
  - A customized service already picked keeps working : the page
    shows its name, rate and ledger in the new boxes, and the next
    save of the switches keeps them there.
  - The journals do not change : Dr customer / Cr the income
    ledger + Cr VAT of Service Charges, then the Receipt Voucher.

  RUN THIS BEFORE Build & Restart API : the new API reads the
  columns, the workshop pages fail without them.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE public."WorkshopConfiguration"
    ADD COLUMN IF NOT EXISTS "EstimateChargeName" character varying(200) NOT NULL DEFAULT '';

ALTER TABLE public."WorkshopConfiguration"
    ADD COLUMN IF NOT EXISTS "EstimateChargeAmount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."WorkshopConfiguration"
    ADD COLUMN IF NOT EXISTS "EstimateChargeIncomeLedgerCode" character varying(30) NOT NULL DEFAULT '';

-- Check : the Estimate Charge
SELECT c."EstimateChargeServiceId", c."EstimateChargeName", c."EstimateChargeAmount", c."EstimateChargeIncomeLedgerCode"
FROM public."WorkshopConfiguration" c;
