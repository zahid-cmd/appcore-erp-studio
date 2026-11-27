ROLLBACK;

-- =====================================================================
-- ResaleExchange_Configuration_Setup.sql   (2026-11-27)
-- ---------------------------------------------------------------------
-- Resale & Exchange Shop > Resale Setup > Resale & Exchange
-- Configuration (owner 2026-11-27)
--
-- 1. The menu "Resale Setup" (last menu of the module) and its page
--    "Resale & Exchange Configuration" :
--        /resale-exchange-shop/resale-setup/configuration
--    It is the System Configurations page locked to the module
--    (hand-written route : NEVER run Menu / Submenu / Code Sync).
--
-- 2. The switch of the Used Bike Sales page. The code is fixed : the
--    program reads a switch by its code.
--      CFG-RES-0001  Discount on a Used Bike Sale     ON, 10 %
--        ON  : a discount in whole taka may be given on the page, up
--              to this % of the bike's resale price
--        OFF : the bike is sold at its resale price, no discount
--
-- 3. Used Bike Sales : three new columns
--      ListPrice       the resale price of the bike (Used Bikes page)
--      DiscountAmount  the discount given on the page
--      PaymentTerm     Cash (paid in full) / Credit (a due is kept)
--                      / CardEmi (the whole price on the customer's
--                      credit card EMI)
--    SalePrice stays what the customer pays : ListPrice - Discount.
--    Card EMI (owner 2026-11-27 : a plain EMI on the customer's own
--    card - no scheme, no supplier, no claim) :
--      EmiAccountCode / EmiAccountName   the EMI account it comes to
--      CardSetupId / CardName            the card
--      EmiMonths                         the months of the EMI
--      EmiTransactionRef                 the bank's approval no
--      ReceiptVoucherId / ReceiptVoucherNo  the receipt made when the
--                      sale is posted (EMI Reconciliation reads it)

--    Sales that exist : ListPrice = SalePrice, no discount; a sale
--    with a due becomes Credit.
--
-- A menu, a page, a switch or a column that already exists is left
-- as it is : safe to run more than once.
--
-- Run after ResaleExchangeShop_Navigation.sql and
-- UsedBikeSales_Engine.sql, the whole script (F5), BEFORE the API is
-- started with the new code.
--
-- AFTER : Security & Permission > Activity Assignment : tick View
-- (and Update) on Resale & Exchange Configuration for the roles that
-- may open it, then log in again.
-- ASCII only.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 3. The columns (first : nothing else depends on the order)
-- ---------------------------------------------------------------------

ALTER TABLE "UsedBikeSales"
    ADD COLUMN IF NOT EXISTS "ListPrice"      numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "DiscountAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "PaymentTerm"    varchar(15)   NOT NULL DEFAULT 'Cash',
    ADD COLUMN IF NOT EXISTS "EmiAccountCode"    varchar(40)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "EmiAccountName"    varchar(250) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "CardSetupId"       bigint       NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "CardName"          varchar(200) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "EmiMonths"         integer      NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "EmiTransactionRef" varchar(100) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "ReceiptVoucherId"  bigint       NULL,
    ADD COLUMN IF NOT EXISTS "ReceiptVoucherNo"  varchar(40)  NOT NULL DEFAULT '';


UPDATE "UsedBikeSales"
SET    "ListPrice" = "SalePrice" + "DiscountAmount"
WHERE  "ListPrice" = 0
AND    "SalePrice" > 0;

UPDATE "UsedBikeSales"
SET    "PaymentTerm" = 'Credit'
WHERE  "PaymentTerm" = 'Cash'
AND    "DueAmount" > 0;

-- ---------------------------------------------------------------------
-- 1 and 2. The menu, the page and the switch
-- ---------------------------------------------------------------------

DO $$
DECLARE
    v_module    record;
    v_menu      record;
    v_seq       int;
    v_order     int;
    v_sub_code  text;
    v_page_code text;
    v_menu_code text;
    n           int;
BEGIN
    -- ---------- the module (created on the Navigation page) ----------
    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'resale-exchange-shop' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key resale-exchange-shop not found - nothing changed.';
    END IF;

    IF upper(trim(v_module."Name")) NOT IN ('RESALE & EXCHANGE SHOP', 'RESALE & EXCHANGE') THEN
        RAISE EXCEPTION 'The module is named "%" (expected Resale & Exchange Shop) - nothing changed. Tell Claude the name.', v_module."Name";
    END IF;

    -- ---------- the menu Resale Setup ----------
    SELECT "Id", "SequenceNo", "RouteKey", "Code", "Name" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower(trim("RouteKey")) = 'resale-setup'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_menu."Id" IS NULL THEN
        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id";

        -- last menu of the module
        SELECT COALESCE(MAX("DisplayOrder"), 0) + 1 INTO v_order
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id";

        INSERT INTO "NavigationMenus"
            ("NavigationModuleId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_module."Id", v_seq,
             'MNU-' || lpad(v_module."SequenceNo"::text, 3, '0') || '-' || lpad(v_seq::text, 3, '0'),
             'Resale Setup', 'fa-solid fa-gear',
             'resale-setup', '/' || v_module."RouteKey" || '/resale-setup',
             v_order, NULL,
             true, false, 1, now());

        SELECT "Id", "SequenceNo", "RouteKey", "Code", "Name" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower(trim("RouteKey")) = 'resale-setup'
        AND    "IsDeleted" = false
        ORDER  BY "Id" LIMIT 1;

        RAISE NOTICE 'Menu created : % Resale Setup', v_menu."Code";
    ELSE
        RAISE NOTICE 'Menu Resale Setup exists, skipped : %', v_menu."Code";
    END IF;

    -- ---------- 1. the page Resale & Exchange Configuration ----------
    SELECT "Code" INTO v_sub_code
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id"
    AND    lower(trim("RouteKey")) = 'configuration'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_sub_code IS NOT NULL THEN
        RAISE NOTICE 'Page Resale & Exchange Configuration exists, skipped : %', v_sub_code;
    ELSE
        -- Submenu names must be unique across the system
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower("Name") = lower('Resale & Exchange Configuration')
                   AND    "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A page named "Resale & Exchange Configuration" already exists elsewhere - nothing changed.';
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        SELECT COALESCE(MAX("DisplayOrder"), 0) + 1 INTO v_order
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        v_sub_code := 'SUB-' || lpad(v_module."SequenceNo"::text, 3, '0')
                             || '-' || lpad(v_menu."SequenceNo"::text, 3, '0')
                             || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_sub_code) THEN
            RAISE EXCEPTION 'Page code % is already used - nothing changed.', v_sub_code;
        END IF;

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_menu."Id", v_seq, v_sub_code, 'Resale & Exchange Configuration', 'fa-solid fa-sliders',
             'configuration',
             '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/configuration',
             v_order, 'The switches of this module.',
             true, false, 1, now());

        RAISE NOTICE 'Page created : % Resale & Exchange Configuration', v_sub_code;
    END IF;

    -- ---------- 2. the switch (of the page Used Bike Sales) ----------
    SELECT s."Code", mn."Code"
    INTO   v_page_code, v_menu_code
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
    WHERE  lower(s."Route") LIKE '/resale-exchange-shop/%/used-bike-sales'
    AND    NOT s."IsDeleted"
    ORDER  BY s."Id"
    LIMIT  1;

    IF v_page_code IS NULL THEN
        RAISE EXCEPTION 'Page Used Bike Sales not found by its route : run ResaleExchangeShop_Navigation.sql first - nothing changed.';
    END IF;

    INSERT INTO "SystemConfigurations"
    (
        "NavigationModuleId", "ScopeType", "NavigationMenuCode", "NavigationSubmenuCode",
        "ConfigurationCode", "ConfigurationName", "OnDescription", "OffDescription",
        "IsEnabled", "Value",
        "ValueType", "ValueUnit", "ValueMin", "ValueMax", "ValueEmptyText",
        "DefaultEnabled", "DefaultValue", "ParentConfigurationCode",
        "IsCritical", "IsSystemDefined", "DisplayOrder", "Remarks",
        "IsDeleted", "CreatedBy", "CreatedDate"
    )
    SELECT
        v_module."Id", 'Submenu', v_menu_code, v_page_code,
        'CFG-RES-0001', 'Discount on a Used Bike Sale',
        'A discount in whole taka may be given on the Used Bike Sales page, up to this % of the resale price of the bike.',
        'A used bike is sold at its resale price (Used Bikes page) : no discount on the page.',
        true, '10',
        'Number', '%', 1, 100, '',
        true, '10', NULL,
        false, true, 1, 'Owner 2026-11-27 : the price comes from the Used Bikes page; the discount is given here.',
        false, 1, now()
    WHERE  NOT EXISTS
           (
               SELECT 1 FROM "SystemConfigurations" c WHERE c."ConfigurationCode" = 'CFG-RES-0001'
           );

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Switch CFG-RES-0001 : % added (0 = it exists, left as it is).', n;
END
$$;

COMMIT;

-- What is there now
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled", c."Value"
FROM   "SystemConfigurations" c
WHERE  c."ConfigurationCode" LIKE 'CFG-RES-%'
ORDER  BY c."ConfigurationCode";
