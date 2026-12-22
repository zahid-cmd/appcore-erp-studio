-- ============================================================
-- Service Tools : a bay is not a holder (owner 2026-12-18)
--
-- A service bay is itself workshop equipment, not a place tools
-- are kept. Each bay keeps one holder : its own toolbox, which now
-- carries the bay's technician (set once, then changed only by a
-- handover count of the toolbox). Extra toolboxes, technicians'
-- kits and shared pools stay as they are.
--
-- What moves from each bay holder to its toolbox : the technician,
-- the technician history (ToolBayAssignments) and any tools. The
-- bay holder is then deleted (soft : old counts keep its name).
-- Safe to run again.
-- ============================================================

-- the bay's toolbox gets the bay's technician
UPDATE public."ToolHolders" b
SET    "WorkshopTechnicianId" = y."WorkshopTechnicianId",
       "ModifiedDate"         = now()
FROM   public."ToolHolders" y
WHERE  y."HolderType" = 'BAY'
AND    y."IsDeleted" = false
AND    b."HolderType" = 'BOX'
AND    b."IsDeleted" = false
AND    b."WorkshopBayId" = y."WorkshopBayId"
AND    b."BranchId" = y."BranchId"
AND    y."WorkshopTechnicianId" > 0
AND    b."WorkshopTechnicianId" = 0;

-- the technician history follows
UPDATE public."ToolBayAssignments" a
SET    "ToolHolderId" = b."ToolHolderId"
FROM   public."ToolHolders" y
JOIN   public."ToolHolders" b
       ON  b."HolderType" = 'BOX'
       AND b."IsDeleted" = false
       AND b."WorkshopBayId" = y."WorkshopBayId"
       AND b."BranchId" = y."BranchId"
WHERE  y."HolderType" = 'BAY'
AND    y."IsDeleted" = false
AND    a."ToolHolderId" = y."ToolHolderId";

-- tools kept "on the bay" go into its toolbox
UPDATE public."ServiceTools" t
SET    "ToolHolderId" = b."ToolHolderId",
       "ModifiedDate" = now()
FROM   public."ToolHolders" y
JOIN   public."ToolHolders" b
       ON  b."HolderType" = 'BOX'
       AND b."IsDeleted" = false
       AND b."WorkshopBayId" = y."WorkshopBayId"
       AND b."BranchId" = y."BranchId"
WHERE  y."HolderType" = 'BAY'
AND    y."IsDeleted" = false
AND    t."ToolHolderId" = y."ToolHolderId"
AND    t."IsDeleted" = false;

-- the bay holders go (only those whose toolbox is there)
UPDATE public."ToolHolders" y
SET    "IsDeleted"   = true,
       "DeletedDate" = now()
WHERE  y."HolderType" = 'BAY'
AND    y."IsDeleted" = false
AND    EXISTS (SELECT 1 FROM public."ToolHolders" b
               WHERE  b."HolderType" = 'BOX'
               AND    b."IsDeleted" = false
               AND    b."WorkshopBayId" = y."WorkshopBayId"
               AND    b."BranchId" = y."BranchId");
