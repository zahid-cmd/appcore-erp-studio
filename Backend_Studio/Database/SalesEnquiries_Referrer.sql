ROLLBACK;

-- Referrer rules on Sales Enquiries (owner 2026-12-03).
--   "ReferredByEnquiryId" : the referrer enquiry that brought the sale of this enquiry.
--   "IsAutoCreated"       : the enquiry was made by the system on a Sales Invoice
--                           (repeat customer, or the buyer a referrer brought).
-- Run in a NEW Query Tool tab (F5). Safe to run again.

ALTER TABLE public."SalesEnquiries" ADD COLUMN IF NOT EXISTS "ReferredByEnquiryId" bigint NULL;

ALTER TABLE public."SalesEnquiries" ADD COLUMN IF NOT EXISTS "IsAutoCreated" boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "IX_SalesEnquiries_ReferredByEnquiryId" ON public."SalesEnquiries" ("ReferredByEnquiryId");

-- Menu entry : Enquiry Management > Enquiry Profiles > Referrer Sales
-- (hand-written read-only page, NO Code Sync). Skipped when it exists.
DO $$
DECLARE
    v_module  record;
    v_menu    record;
    v_seq     int;
BEGIN
    SELECT "Id", "SequenceNo", "RouteKey" INTO v_module
    FROM   "NavigationModules"
    WHERE  "Code" = 'MOD-010'
    AND    "IsDeleted" = false;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module MOD-010 not found.';
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'enquiry-profiles'
    AND    "IsDeleted" = false;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Enquiry Profiles not found.';
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  "NavigationMenuId" = v_menu."Id"
               AND    lower("RouteKey") = 'referrer-sales'
               AND    "IsDeleted" = false) THEN
        RAISE NOTICE 'Submenu exists, skipped : Referrer Sales';
        RETURN;
    END IF;

    SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id";

    INSERT INTO "NavigationSubmenus"
        ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
         "RouteKey", "Route", "DisplayOrder", "Remarks",
         "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
    VALUES
        (v_menu."Id", v_seq,
         'SUB-' || lpad(v_module."SequenceNo"::text, 3, '0')
                || '-' || lpad(v_menu."SequenceNo"::text, 3, '0')
                || '-' || lpad(v_seq::text, 3, '0'),
         'Reference Sales', 'fa-solid fa-people-arrows',
         'referrer-sales',
         '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/referrer-sales',
         5, NULL,
         true, false, 1, now());

    RAISE NOTICE 'Submenu created : Referrer Sales';
END
$$;

SELECT count(*) AS "SalesEnquiries", count(*) FILTER (WHERE "IsAutoCreated") AS "AutoCreated", count("ReferredByEnquiryId") AS "Referred" FROM public."SalesEnquiries";
