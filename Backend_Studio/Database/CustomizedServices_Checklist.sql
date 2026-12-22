ROLLBACK;

-- ============================================================
-- Customized Services : the checklist (owner 2026-12-11)
--
-- Every Customized Service (General Services, Master Services,
-- any other) lists the works it covers, picked from the Labor
-- Chart of its brand. The list prints on the job card, and a
-- Service Campaign waives exactly these works.
--
-- Run BEFORE Build & Restart API. Safe to run again.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public."CustomizedServiceChecklists"
(
    "CustomizedServiceChecklistId" bigserial PRIMARY KEY,
    "CustomizedServiceId" bigint NOT NULL,
    "LaborChartId" bigint NOT NULL,
    "SortOrder" integer NOT NULL DEFAULT 0,
    "CreatedBy" bigint NOT NULL DEFAULT 0,
    "CreatedDate" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "UX_CustomizedServiceChecklists_Service_Labor"
    ON public."CustomizedServiceChecklists" ("CustomizedServiceId", "LaborChartId");

CREATE INDEX IF NOT EXISTS "IX_CustomizedServiceChecklists_Labor"
    ON public."CustomizedServiceChecklists" ("LaborChartId");

COMMIT;
