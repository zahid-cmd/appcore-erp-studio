ROLLBACK;

/*===============================================================
  Membership_OnSale.sql   (2026-12-04)

  Owner 2026-12-04 : a Membership Card is a sales tool. The
  salesman picks a card for a bike on the Sales Invoice - MB;
  posting the invoice gives the membership. It starts on the
  delivery date of the bike. A paid card is not active until its
  fee is taken in Membership Fees Collection. Membership
  Management stays independent.

  This script adds :

    1. Switch  CFG-MOD-008-0122  Membership Card On Bike Sale
       (page Sales Invoices - MB, default OFF, no value)
         ON  : the bike on the invoice shows a Membership Card
               pick (optional, one card per chassis).
         OFF : the invoice knows nothing of membership cards.
       It works only when the company has Membership Management
       (the module is given from the console).

    2. "SalesInvoicesMbLines"."MembershipCardId"  bigint, empty
       = no card for that bike.

    3. "MembershipStatus"."GivenWithSale"     boolean (false)
       "MembershipStatus"."AwaitingDelivery"  boolean (false)

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Build & Restart API after it.
===============================================================*/

BEGIN;

ALTER TABLE public."SalesInvoicesMbLines"
    ADD COLUMN IF NOT EXISTS "MembershipCardId" bigint NULL;

ALTER TABLE public."MembershipStatus"
    ADD COLUMN IF NOT EXISTS "GivenWithSale" boolean NOT NULL DEFAULT false;

ALTER TABLE public."MembershipStatus"
    ADD COLUMN IF NOT EXISTS "AwaitingDelivery" boolean NOT NULL DEFAULT false;

DO $$
DECLARE
    v_page      record;
    v_name      text;
    v_code      text := 'CFG-MOD-008-0122';
    v_title     text := 'Membership Card On Bike Sale';
BEGIN
    SELECT s."Code" AS page_code, mn."Code" AS menu_code, mn."NavigationModuleId" AS module_id
    INTO   v_page
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId" AND NOT mn."IsDeleted"
    WHERE  lower(s."Route") LIKE '%/sales-invoices-mb'
    AND    NOT s."IsDeleted"
    ORDER  BY s."Id"
    LIMIT  1;

    IF v_page.page_code IS NULL THEN
        RAISE NOTICE 'Page sales-invoices-mb not found : the switch is not added.';
        RETURN;
    END IF;

    SELECT "ConfigurationName" INTO v_name
    FROM   "SystemConfigurations"
    WHERE  "ConfigurationCode" = v_code;

    IF v_name IS NOT NULL AND v_name <> v_title THEN
        RAISE EXCEPTION '% is already used by "%" - nothing changed. Tell Claude.', v_code, v_name;
    END IF;

    IF v_name IS NOT NULL THEN
        RAISE NOTICE 'Switch % exists, left as it is.', v_code;
    ELSE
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
        VALUES
        (
            v_page.module_id, 'Submenu', v_page.menu_code, v_page.page_code,
            v_code, v_title,
            'The salesman may pick a Membership Card for each bike on the invoice (optional). Posting gives the membership; it starts on the delivery date. A paid card is not active until its fee is collected in Membership Fees Collection.',
            'The invoice does not offer membership cards. Memberships are enrolled on Membership Status only.',
            false, '',
            'None', '', NULL, NULL, '',
            false, '', NULL,
            false, true, 24, 'Works only with Membership Management. The membership fee is never part of the invoice.',
            false, 1, now()
        );

        RAISE NOTICE 'Switch % % added (OFF).', v_code, v_title;
    END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check : the switch (1 row) and the three columns (3 rows)
-- ------------------------------------------------------------

SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled"
FROM   "SystemConfigurations" c
WHERE  c."ConfigurationCode" = 'CFG-MOD-008-0122';

SELECT table_name, column_name, data_type
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    (
           (table_name = 'SalesInvoicesMbLines' AND column_name = 'MembershipCardId')
        OR (table_name = 'MembershipStatus' AND column_name IN ('GivenWithSale', 'AwaitingDelivery'))
       )
ORDER  BY table_name, column_name;
