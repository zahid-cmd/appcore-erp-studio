ROLLBACK;

-- =====================================================================
-- Accounts & Finance > Accounting Registers : two read-only pages
-- (owner 2026-12-09)
--
--   Accounting Registers        /accounts-finance/accounting-registers
--     Receivable Against Sales  (what customers owe, invoice by
--                                invoice : motor bikes, spare parts,
--                                accessories, service; In-House EMI
--                                on its own tab)
--     Accounts Payable          (what the company owes for purchases)
--
-- The menu Accounting Registers is found by its route key; it is
-- never created here. A row that already exists (same route key) is
-- skipped, so it is safe to run again. Submenu names must be unique
-- system-wide (Code Sync) : the script refuses a duplicate. Run the
-- whole script (F5).
--
-- The pages are read-only and hand-written : NEVER run Code Sync
-- (Submenu Sync) for them. No table is made : nothing is stored.
--
-- AFTER : tick the pages (View, Print) for the roles in Security &
-- Permission > Activity Assignment, then log in again.
-- =====================================================================

DO $$
DECLARE
    v_module    record;
    v_menu      record;
    v_seq       int;
    v_order     int;
    v_page      record;
BEGIN
    SELECT "Id", "SequenceNo", "RouteKey" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower("RouteKey") = 'accounts-finance'
    AND    "IsDeleted" = false;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key accounts-finance not found.';
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'accounting-registers'
    AND    "IsDeleted" = false;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu with route key accounting-registers not found under Accounts & Finance.';
    END IF;

    FOR v_page IN
        SELECT * FROM (VALUES
            ('Receivable Against Sales', 'receivable-against-sales', 'fa-solid fa-hand-holding-dollar'),
            ('Accounts Payable',         'accounts-payable',         'fa-solid fa-file-invoice-dollar')
        ) AS t("Name", "RouteKey", "Icon")
    LOOP
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  "NavigationMenuId" = v_menu."Id"
                   AND    lower("RouteKey") = v_page."RouteKey"
                   AND    "IsDeleted" = false) THEN
            RAISE NOTICE 'Submenu exists, skipped : %', v_page."Name";
            CONTINUE;
        END IF;

        -- Submenu names must be unique across the system (Code Sync)
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower("Name") = lower(v_page."Name")
                   AND    "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A submenu named "%" already exists elsewhere : names must be unique (Code Sync).', v_page."Name";
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        SELECT COALESCE(MAX("DisplayOrder"), 0) + 1 INTO v_order
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id"
        AND    "IsDeleted" = false;

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_menu."Id", v_seq,
             'SUB-' || lpad(v_module."SequenceNo"::text, 3, '0')
                    || '-' || lpad(v_menu."SequenceNo"::text, 3, '0')
                    || '-' || lpad(v_seq::text, 3, '0'),
             v_page."Name", v_page."Icon",
             v_page."RouteKey",
             '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/' || v_page."RouteKey",
             v_order, NULL,
             true, false, 1, now());

        RAISE NOTICE 'Submenu created : %', v_page."Name";
    END LOOP;
END
$$;


-- ---------------------------------------------------------------------
-- Check (run on its own)
-- ---------------------------------------------------------------------

SELECT s."Code" AS "Submenu Code", s."Name" AS "Submenu",
       s."Icon", s."Route", s."DisplayOrder"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId" AND lower(m."RouteKey") = 'accounting-registers' AND m."IsDeleted" = false
JOIN   "NavigationModules" d ON d."Id" = m."NavigationModuleId" AND lower(d."RouteKey") = 'accounts-finance'
WHERE  s."IsDeleted" = false
ORDER  BY s."DisplayOrder";
