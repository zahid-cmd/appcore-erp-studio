ROLLBACK;

-- =====================================================================
-- EmiRegistrationIn_Engine.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- In-House EMI : the registration is in the name of the Customer or
-- of the Company (owner 2026-11-26), chosen on EMI Terms of the Sales
-- Invoice - MB.
--
--   Customer : the registration waits until the EMI is paid (the
--              registration hold, as before).
--   Company  : the registration starts at once in the company's name;
--              the registration is mandatory on the invoice (charged
--              to the customer as always). After the last instalment
--              the transfer to the customer is due, and marked done
--              on the Registration Profile.
--
-- 1. Sales invoices (MB / SP / AC) : EmiRegistrationIn
--    ('' = not an In-House EMI sale; In-House EMI invoices saved
--     before this script become 'Customer')
-- 2. RegistrationProfiles : InCompanyName, CustomerTransferDate,
--    CustomerTransferBy
--
-- Run before the API is started with the new code. Safe to run again.
-- Run the whole script (F5). ASCII only.
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Sales invoices
-- ------------------------------------------------------------

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['SalesInvoicesMb', 'SalesInvoicesSp', 'SalesInvoicesAc']
    LOOP
        IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS "EmiRegistrationIn" character varying(10) NOT NULL DEFAULT %L', t, '');
            EXECUTE format('UPDATE public.%I SET "EmiRegistrationIn" = %L WHERE "EmiType" = %L AND "EmiRegistrationIn" = %L', t, 'Customer', 'InHouse', '');
            RAISE NOTICE '% : EmiRegistrationIn ready', t;
        ELSE
            RAISE NOTICE '% : table not found (skipped)', t;
        END IF;
    END LOOP;
END $$;

-- ------------------------------------------------------------
-- 2. Registration Profiles
-- ------------------------------------------------------------

DO $$
BEGIN
    IF to_regclass('public."RegistrationProfiles"') IS NULL THEN
        RAISE EXCEPTION 'RegistrationProfiles does not exist yet : run the Registration scripts first - nothing changed.';
    END IF;
END $$;

ALTER TABLE public."RegistrationProfiles"
    ADD COLUMN IF NOT EXISTS "InCompanyName"        boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "CustomerTransferDate" date    NULL,
    ADD COLUMN IF NOT EXISTS "CustomerTransferBy"   bigint  NULL;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT table_name, column_name, data_type
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    column_name IN ('EmiRegistrationIn', 'InCompanyName', 'CustomerTransferDate', 'CustomerTransferBy')
ORDER  BY table_name, column_name;
