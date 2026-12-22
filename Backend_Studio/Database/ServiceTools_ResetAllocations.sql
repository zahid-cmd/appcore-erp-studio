-- =====================================================================
-- Service Tools : delete ALL tool allocations, for re-testing
-- (owner 2026-12-19). Run once in pgAdmin. Not undoable.
--
-- Every allocation is undone newest first :
--   * a tool that moved whole goes back to the "from" holder
--   * a part given out goes back into the line it came from (a line
--     closed by joining another is opened again) ; the line it went
--     to gives it back, and a line left with nothing is removed
-- Then the allocations, their lines, the tools' "Moved"/"Merged"
-- history of those allocations and the TALC numbering are deleted,
-- so the next allocation is TALC-...-00001 again.
--
-- A tool counted, handed over or edited after its allocation may not
-- come back exactly : check the register after running.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    l record;
BEGIN
    FOR l IN
        SELECT a."ToolAllocationId", a."FromHolderId",
               x."ServiceToolId", x."NewServiceToolId", x."Quantity"
        FROM   public."ToolAllocations" a
        JOIN   public."ToolAllocationLines" x ON x."ToolAllocationId" = a."ToolAllocationId"
        ORDER  BY a."ToolAllocationId" DESC, x."LineNo" DESC
    LOOP
        IF l."NewServiceToolId" = l."ServiceToolId" THEN

            -- the whole line moved : back to where it was
            UPDATE public."ServiceTools"
            SET    "ToolHolderId" = l."FromHolderId",
                   "ModifiedDate" = now()
            WHERE  "ServiceToolId" = l."ServiceToolId";

        ELSE

            -- the part comes back to the line it was taken from
            UPDATE public."ServiceTools"
            SET    "Quantity"     = "Quantity" + l."Quantity",
                   "IsDeleted"    = false,
                   "DeletedBy"    = NULL,
                   "DeletedDate"  = NULL,
                   "ModifiedDate" = now()
            WHERE  "ServiceToolId" = l."ServiceToolId";

            -- the line it went to gives it back
            UPDATE public."ServiceTools"
            SET    "Quantity"     = GREATEST("Quantity" - l."Quantity", 0),
                   "ModifiedDate" = now()
            WHERE  "ServiceToolId" = l."NewServiceToolId";

            -- a line left with nothing is removed
            UPDATE public."ServiceTools"
            SET    "IsDeleted"   = true,
                   "DeletedDate" = now()
            WHERE  "ServiceToolId" = l."NewServiceToolId"
            AND    "Quantity" = 0;

        END IF;
    END LOOP;
END $$;

-- the history the allocations wrote
DELETE FROM public."ServiceToolHistory"
WHERE  "Action" IN ('Moved', 'Merged')
AND    "Note" LIKE 'TALC-%';

-- the allocations
DELETE FROM public."ToolAllocationLines";
DELETE FROM public."ToolAllocations";

-- the TALC numbering starts again
DELETE FROM public."VoucherSequences"
WHERE  "Prefix" = 'TALC';

COMMIT;

-- check : what each holder has now
-- SELECT h."Name", t."ToolNo", t."Name", t."Quantity"
-- FROM   public."ServiceTools" t
-- JOIN   public."ToolHolders" h ON h."ToolHolderId" = t."ToolHolderId"
-- WHERE  t."IsDeleted" = false
-- ORDER  BY h."Name", t."ToolNo";
