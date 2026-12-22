-- ============================================================
-- Service Tools : Tools Master (owner 2026-12-15)
--
-- The tool types become the Tools Master, kept like Accessories :
-- part number, unit and a photo. The purchase picks them from the
-- product shelf. Safe to run again.
-- ============================================================

ALTER TABLE public."ToolTypes"
    ADD COLUMN IF NOT EXISTS "PartNumber" character varying(60)  NOT NULL DEFAULT '';

ALTER TABLE public."ToolTypes"
    ADD COLUMN IF NOT EXISTS "Unit"       character varying(20)  NOT NULL DEFAULT 'Pcs';

-- /uploads/tool-images/<file> (empty : the shelf shows the icon)
ALTER TABLE public."ToolTypes"
    ADD COLUMN IF NOT EXISTS "ImagePath"  character varying(300) NOT NULL DEFAULT '';

-- a part number is used once (blank ones are not checked)
CREATE UNIQUE INDEX IF NOT EXISTS "UX_ToolTypes_PartNumber"
    ON public."ToolTypes" (lower("PartNumber"))
    WHERE "PartNumber" <> '' AND "IsDeleted" = false;
