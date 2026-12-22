ROLLBACK;

/*===============================================================
  SalesInvoices_VatOnNetPrice_Mb.sql   (2026-12-17)

  Owner 2026-12-17 : VAT is charged on the net the customer pays.
  Spare parts, lubricants and accessories always work so. For the
  motor bikes it is a management decision : a switch of the page.

  This script adds, for the page Sales Invoices - MB (found by the
  end of the route, in whatever module it is) :

    CFG-MOD-008-0127  VAT On Net Price - Motor Bikes
      (default OFF, no value, Critical)

  ON  : the VAT inside a bike's price is worked on what the
        customer pays, after campaign, membership and special
        discount. VAT Payable - Motor Bikes = that VAT minus the
        VAT inside the card DP.
  OFF : the VAT inside is worked on the full MRP; a discount does
        not reduce it (as before).

  Only invoices priced while the switch is ON follow it. Posted
  invoices, their returns and cancels keep their own VAT. The
  fractional discount is not counted. Used Bike Sale is not
  touched.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Until this script is run the code takes the switch as OFF.
===============================================================*/

BEGIN;

DO $$
DECLARE
    p           record;
    v_page      record;
    v_name      text;
BEGIN
    FOR p IN
        SELECT * FROM (VALUES
            ('sales-invoices-mb', 'CFG-MOD-008-0127', 'VAT On Net Price - Motor Bikes')
        ) AS x (page, code, name)
    LOOP
        SELECT s."Code" AS page_code, mn."Code" AS menu_code, mn."NavigationModuleId" AS module_id
        INTO   v_page
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId" AND NOT mn."IsDeleted"
        WHERE  lower(s."Route") LIKE '%/' || p.page
        AND    NOT s."IsDeleted"
        ORDER  BY s."Id"
        LIMIT  1;

        IF v_page.page_code IS NULL THEN
            RAISE NOTICE 'Page % not found (skipped).', p.page;
            CONTINUE;
        END IF;

        v_name := NULL;

        SELECT "ConfigurationName" INTO v_name
        FROM   "SystemConfigurations"
        WHERE  "ConfigurationCode" = p.code;

        IF v_name IS NOT NULL AND v_name <> p.name THEN
            RAISE EXCEPTION '% is already used by "%" - nothing changed. Tell Claude.', p.code, v_name;
        END IF;

        IF v_name IS NOT NULL THEN
            RAISE NOTICE 'Switch % exists, left as it is.', p.code;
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
                p.code, p.name,
                'The VAT inside a bike''s price is worked on what the customer pays, after campaign, membership and special discount.',
                'The VAT inside a bike''s price is worked on the full MRP : a discount does not reduce it.',
                false, '',
                'None', '', NULL, NULL, '',
                false, '', NULL,
                true, true, 26, 'Management decision. Only invoices made while it is ON follow it; posted invoices keep their own VAT.',
                false, 1, now()
            );

            RAISE NOTICE 'Switch % % added (OFF).', p.code, p.name;
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT c."ConfigurationCode", c."ConfigurationName", c."IsEnabled", c."IsCritical",
       s."Name" AS "Page"
FROM   "SystemConfigurations" c
LEFT   JOIN "NavigationSubmenus" s ON s."Code" = c."NavigationSubmenuCode" AND s."IsDeleted" = false
WHERE  c."ConfigurationCode" = 'CFG-MOD-008-0127';
