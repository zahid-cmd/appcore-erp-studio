ROLLBACK;

-- =====================================================================
-- FixedAssets_Disposal_PartQuantity.sql   (2026-12-15)
-- ---------------------------------------------------------------------
-- Fixed Assets : part of a GROUP CARD can be disposed (owner
-- 2026-12-15).
--
-- A card with a quantity (one card for many items) could only leave
-- whole. Now Asset Disposal takes a quantity : the cost, the
-- depreciation and the residual value leave in the share of that
-- quantity (whole taka) and the card stays with the rest.
--
--   FaDisposals."Quantity"        what left (0 on an older row = the
--                                 whole card)
--   FaDisposals."CardQuantity"    what the card had before
--   FaDisposals."IsPart"          true : the card stays with the rest
--   FaDisposals."ImprovementOut"  |
--   FaDisposals."ResidualOut"     | what else the part took off the
--   FaDisposals."OpeningOut"      | card (put back on delete)
--
-- Disposals saved so far keep 0 / false : they are whole cards.
--
-- Run BEFORE the API with the new build starts (the API reads the
-- columns). Safe to run again. ASCII only.
-- =====================================================================

BEGIN;

ALTER TABLE public."FaDisposals"
    ADD COLUMN IF NOT EXISTS "Quantity" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."FaDisposals"
    ADD COLUMN IF NOT EXISTS "CardQuantity" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."FaDisposals"
    ADD COLUMN IF NOT EXISTS "IsPart" boolean NOT NULL DEFAULT false;

ALTER TABLE public."FaDisposals"
    ADD COLUMN IF NOT EXISTS "ImprovementOut" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."FaDisposals"
    ADD COLUMN IF NOT EXISTS "ResidualOut" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."FaDisposals"
    ADD COLUMN IF NOT EXISTS "OpeningOut" numeric(18,2) NOT NULL DEFAULT 0;

COMMIT;


-- Check (run on its own)
SELECT "Code", "DisposalDate", "Kind", "Quantity", "CardQuantity", "IsPart", "Cost", "Accumulated"
FROM   public."FaDisposals"
WHERE  "IsDeleted" = false
ORDER  BY "FaDisposalId" DESC
LIMIT  20;
