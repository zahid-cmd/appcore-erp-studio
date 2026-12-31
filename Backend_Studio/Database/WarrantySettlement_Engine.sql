ROLLBACK;

/*===============================================================
  WarrantySettlement_Engine.sql                      (2026-12-30)

  Owner 2026-12-30 : Warranty Control > Warranty Settlement. A
  claim sent by Settle on Service Warranty is finished here, up to
  the delivery :
    Replace          the manufacturer's part is received and fitted,
                     OR the part is given from our own stock in
                     advance (stock out, Dr Warranty Claim
                     Receivable / Cr Inventory) and the
                     manufacturer's part fills the stock back later
    Repair / Repaint own workshop or outside, date, cost
    Defective part   kept in our custody (quantity only), then
                     dispatched to the manufacturer or destroyed

  1. columns on SalesWarrantyClaimParts and SalesWarrantyClaims
  2. Posting Setup : WARRANTY-CLAIM-RECEIVABLE
  3. the page Warranty Settlement (after Service Warranty), with
     the page actions and the permissions of Service Warranty
  4. journal source WSI (warranty parts issue)

  Run WarrantyManagement_Restructure.sql BEFORE this script.
  Hand-written page : never run Menu / Submenu / Code Sync.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  AFTER : Build & Restart API; pick the ledger of "Warranty Claim
  Receivable" on Accounts & Finance > Accounts Setup > Posting Setup; log
  in again.
===============================================================*/

BEGIN;

-- ---------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------

ALTER TABLE public."SalesWarrantyClaimParts"
    ADD COLUMN IF NOT EXISTS "Source"           character varying(20)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "ReceivedDate"     date                   NULL,
    ADD COLUMN IF NOT EXISTS "FittedDate"       date                   NULL,
    ADD COLUMN IF NOT EXISTS "IssueNo"          character varying(40)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "IssueWarehouseId" bigint                 NULL,
    ADD COLUMN IF NOT EXISTS "IssueCost"        numeric(18,2)          NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "WorkBy"           character varying(20)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "WorkVendor"       character varying(150) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "WorkCost"         numeric(18,2)          NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "WorkDate"         date                   NULL,
    ADD COLUMN IF NOT EXISTS "WorkNote"         character varying(300) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "DefectiveStatus"  character varying(20)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "DefectiveDate"    date                   NULL,
    ADD COLUMN IF NOT EXISTS "DisposeDate"      date                   NULL,
    ADD COLUMN IF NOT EXISTS "DisposeRef"       character varying(100) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "DisposeNote"      character varying(300) NOT NULL DEFAULT '';

ALTER TABLE public."SalesWarrantyClaims"
    ADD COLUMN IF NOT EXISTS "SettleNote"        character varying(500) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "SettlementRemoved" boolean                NOT NULL DEFAULT false;

-- ---------------------------------------------------------------
-- 2. Posting Setup (group Warranty Management)
-- ---------------------------------------------------------------

INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder",
    "CreatedBy", "CreatedDate"
)
VALUES
    ('WARRANTY-CLAIM-RECEIVABLE', 'Warranty Claim Receivable', 'Warranty Management',
     'Debited with the cost of a part given to a customer from our own stock in advance on a warranty claim, and credited when the part of the manufacturer fills the stock back (asset : parts the manufacturer owes us).',
     'Warranty Settlement', '', '', false, 451, 1, now())
ON CONFLICT ("PurposeCode") DO UPDATE
SET "PurposeName"  = EXCLUDED."PurposeName",
    "GroupName"    = EXCLUDED."GroupName",
    "Description"  = EXCLUDED."Description",
    "UsedBy"       = EXCLUDED."UsedBy",
    "DisplayOrder" = EXCLUDED."DisplayOrder";

-- ---------------------------------------------------------------
-- 3. The page, its actions and its permissions
-- ---------------------------------------------------------------

DO $$
DECLARE
    v_old    record;
    v_new    bigint;
    v_code   text;
    v_seq    int;
    v_route  text;
    v_row    record;
    v_detail bigint;
BEGIN
    -- Service Warranty (by its route, never by its name)
    SELECT s."Id", s."Code", s."NavigationMenuId", s."Route",
           m."Code" AS "MenuCode", m."NavigationModuleId"
    INTO   v_old
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
    WHERE  lower(s."Route") = '/warranty-management/warranty-control/service-warranty'
    AND    s."IsDeleted" = false
    LIMIT  1;

    IF v_old."Id" IS NULL THEN
        RAISE EXCEPTION 'Page Service Warranty not found under Warranty Control : run WarrantyManagement_Restructure.sql first. Nothing was changed.';
    END IF;

    v_route := '/warranty-management/warranty-control/warranty-settlement';

    SELECT "Id", "Code" INTO v_new, v_code
    FROM   "NavigationSubmenus"
    WHERE  lower(trim("RouteKey")) = 'warranty-settlement'
    AND    "NavigationMenuId" = v_old."NavigationMenuId"
    AND    "IsDeleted" = false
    LIMIT  1;

    IF v_new IS NULL THEN
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE lower("Name") = 'warranty settlement' AND "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A page named "Warranty Settlement" already exists elsewhere. Nothing was changed.';
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_old."NavigationMenuId";

        v_code := 'SUB-' || substr(v_old."MenuCode", 5) || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_code) THEN
            RAISE EXCEPTION 'Page code % is already used. Nothing was changed.', v_code;
        END IF;

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon", "RouteKey", "Route",
             "DisplayOrder", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_old."NavigationMenuId", v_seq, v_code, 'Warranty Settlement', 'fa-solid fa-handshake',
             'warranty-settlement', v_route, 4,
             'An approved claim is settled here up to the delivery. Hand-written page : never run Submenu / Code Sync.',
             true, false, 1, now())
        RETURNING "Id" INTO v_new;

        RAISE NOTICE 'Page Warranty Settlement created (%), route %.', v_code, v_route;
    ELSE
        RAISE NOTICE 'Page Warranty Settlement already there (%).', v_code;
    END IF;

    -- Warranty Dashboard 1, Sales Warranty 2, Service Warranty 3,
    -- Warranty Settlement 4, Manufacturer Claims 5
    UPDATE "NavigationSubmenus" SET "DisplayOrder" = 4 WHERE "Id" = v_new;

    UPDATE "NavigationSubmenus" SET "DisplayOrder" = 5
    WHERE  "NavigationMenuId" = v_old."NavigationMenuId"
    AND    lower(trim("RouteKey")) = 'manufacturer-claims' AND "IsDeleted" = false;

    -- The same page actions as Service Warranty
    INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
    SELECT p."MasterActivityCode", v_code, 1
    FROM   "MasterActivityPages" p
    WHERE  p."NavigationSubmenuCode" = v_old."Code"
    ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

    -- Roles : whoever has Service Warranty gets Warranty Settlement,
    -- with the same activities
    FOR v_row IN
        SELECT d."ActivityAssignmentDetailId" AS src, d."ActivityAssignmentId" AS owner
        FROM   "ActivityAssignmentDetails" d
        WHERE  d."SubMenuId" = v_old."Id" AND d."IsDeleted" = false AND d."IsActive" = true
    LOOP
        v_detail := NULL;

        SELECT "ActivityAssignmentDetailId" INTO v_detail
        FROM   "ActivityAssignmentDetails"
        WHERE  "ActivityAssignmentId" = v_row.owner AND "SubMenuId" = v_new
        LIMIT  1;

        IF v_detail IS NULL THEN
            INSERT INTO "ActivityAssignmentDetails"
                ("ActivityAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES (v_row.owner, v_old."NavigationModuleId", v_old."NavigationMenuId", v_new, true, false, 1, now())
            RETURNING "ActivityAssignmentDetailId" INTO v_detail;

            INSERT INTO "ActivityAssignmentPermissions"
                ("ActivityAssignmentDetailId", "MasterActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            SELECT v_detail, p."MasterActivityId", true, false, 1, now()
            FROM   "ActivityAssignmentPermissions" p
            WHERE  p."ActivityAssignmentDetailId" = v_row.src
            AND    p."IsDeleted" = false AND p."IsActive" = true
            AND    p."MasterActivityId" IS NOT NULL;
        END IF;
    END LOOP;

    -- Users with a special assignment on Service Warranty : the same
    FOR v_row IN
        SELECT d."SpecialAssignmentDetailId" AS src, d."SpecialAssignmentId" AS owner
        FROM   "SpecialAssignmentDetails" d
        WHERE  d."SubMenuId" = v_old."Id" AND d."IsDeleted" = false AND d."IsActive" = true
    LOOP
        v_detail := NULL;

        SELECT "SpecialAssignmentDetailId" INTO v_detail
        FROM   "SpecialAssignmentDetails"
        WHERE  "SpecialAssignmentId" = v_row.owner AND "SubMenuId" = v_new
        LIMIT  1;

        IF v_detail IS NULL THEN
            INSERT INTO "SpecialAssignmentDetails"
                ("SpecialAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES (v_row.owner, v_old."NavigationModuleId", v_old."NavigationMenuId", v_new, true, false, 1, now())
            RETURNING "SpecialAssignmentDetailId" INTO v_detail;

            INSERT INTO "SpecialAssignmentPermissions"
                ("SpecialAssignmentDetailId", "MasterActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            SELECT v_detail, p."MasterActivityId", true, false, 1, now()
            FROM   "SpecialAssignmentPermissions" p
            WHERE  p."SpecialAssignmentDetailId" = v_row.src
            AND    p."IsDeleted" = false AND p."IsActive" = true
            AND    p."MasterActivityId" IS NOT NULL;
        END IF;
    END LOOP;

    -- 4. The journals of the parts given from our own stock (WSI)
    --    show under Warranty Settlement on Auto Journal Registers
    IF to_regclass('public."AutoJournalSources"') IS NULL THEN
        RAISE NOTICE 'AutoJournalSources not found : skipped (the journals show under Other).';
    ELSE
        INSERT INTO public."AutoJournalSources"
            ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
        VALUES
            ('WSI', '', v_code, true, 91, 'Warranty part from our own stock : receivable from the manufacturer, stock out')
        ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
        SET "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode";
    END IF;
END $$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the pages of Warranty Control, and the Posting Setup line
-- ---------------------------------------------------------------------

SELECT s."Code", s."Name" AS "Page", s."Route", s."DisplayOrder"
FROM   "NavigationSubmenus" s
WHERE  s."IsDeleted" = false
AND    lower(s."Route") LIKE '/warranty-management/warranty-control/%'
ORDER  BY s."DisplayOrder";

SELECT "PurposeCode", "PurposeName", "GroupName", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "PurposeCode" = 'WARRANTY-CLAIM-RECEIVABLE';
