ROLLBACK;

-- =====================================================================
-- VatBooks_PurchaseSaleBook_Rename.sql   (owner 2027-01-01)
-- ---------------------------------------------------------------------
-- The menu page "Purchase Sales Book" (VAT Management > VAT Books &
-- Returns, Mushak 6.2.1) is named "Purchase & Sale Book".
--
-- Only the name of the menu row changes : its code, its address
-- (purchase-sales-book) and the permissions given on it stay.
--
-- Safe to run again (already named = nothing done). Log in again.
-- Do not run VatManagement_Navigation.sql again after this : it may
-- put the old name back.
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_page record;
BEGIN
    SELECT s."Id", s."Code", s."Name" INTO v_page
    FROM   "NavigationSubmenus" s
    WHERE  lower(s."Route") LIKE '/vat-management/%/purchase-sales-book'
    AND    s."IsDeleted" = false
    LIMIT  1;

    IF v_page."Id" IS NULL THEN
        RAISE EXCEPTION 'Page purchase-sales-book of VAT Management not found : run VatManagement_Navigation.sql first.';
    END IF;

    IF v_page."Name" = 'Purchase & Sale Book' THEN
        RAISE NOTICE 'Page % is already named Purchase & Sale Book.', v_page."Code";
        RETURN;
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE lower(trim("Name")) = 'purchase & sale book'
               AND   "IsDeleted" = false
               AND   "Id" <> v_page."Id") THEN
        RAISE EXCEPTION 'A submenu named "Purchase & Sale Book" already exists elsewhere : names must be unique. Tell Claude.';
    END IF;

    UPDATE "NavigationSubmenus"
    SET    "Name" = 'Purchase & Sale Book'
    WHERE  "Id" = v_page."Id";

    RAISE NOTICE 'Page % renamed : % -> Purchase & Sale Book', v_page."Code", v_page."Name";
END $$;

COMMIT;

-- check : the row as it is now
SELECT s."Code", s."Name", s."Route"
FROM   "NavigationSubmenus" s
WHERE  lower(s."Route") LIKE '/vat-management/%/purchase-sales-book'
AND    s."IsDeleted" = false;
