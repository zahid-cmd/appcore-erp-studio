ROLLBACK;

/*===============================================================
  CorporateOffice_Wing00.sql   (2026-12-02)

  Owner 2026-12-02 : payments are made centrally by the accounts
  department, from a Corporate Office branch. The Corporate Office
  is wing 00 of the company (WNG-<company>-00). It runs no business
  line : no sale, no purchase, no stock. Only the central cash,
  the central payments and the accounts work.

  This script adds the wing "Corporate Office" (wing 00) to every
  company that does not have it yet. A new company gets it by
  itself. Nothing else is changed : no branch is made here.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Then : Build & Restart API, sign in again. After that add the
  branch (Settings > Branches, wing Corporate Office), make its
  cash account and tick Central Cash on it.
===============================================================*/

BEGIN;

DO $$
DECLARE
    c        record;
    v_code   text;
BEGIN
    FOR c IN
        SELECT "CompanyId", "CompanyCode", "CompanyName"
        FROM   "Companies"
        WHERE  NOT "IsDeleted"
        ORDER  BY "CompanyId"
    LOOP
        IF upper(btrim(c."CompanyCode")) !~ '^CMP-[0-9]+$' THEN
            RAISE NOTICE 'Company % : code % is not CMP-<number> (skipped).', c."CompanyName", c."CompanyCode";
            CONTINUE;
        END IF;

        v_code := 'WNG-'
                  || lpad((substring(upper(btrim(c."CompanyCode")) FROM 5))::int::text, 2, '0')
                  || '-00';

        IF EXISTS (SELECT 1 FROM "Wings" WHERE upper("WingCode") = v_code) THEN
            RAISE NOTICE 'Wing % exists, left as it is.', v_code;
            CONTINUE;
        END IF;

        INSERT INTO "Wings"
        (
            "CompanyId", "WingCode", "WingName", "Remarks",
            "IsActive", "IsDeleted", "CreatedBy", "CreatedDate"
        )
        VALUES
        (
            c."CompanyId", v_code, 'Corporate Office',
            'Central cash, central payments and accounts. No business line.',
            true, false, 1, now()
        );

        RAISE NOTICE 'Wing % Corporate Office added.', v_code;
    END LOOP;
END $$;

COMMIT;


-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT w."WingCode", w."WingName", w."IsActive",
       (SELECT count(*) FROM "Branches" b
        WHERE  b."WingId" = w."WingId" AND NOT b."IsDeleted") AS "Branches"
FROM   "Wings" w
WHERE  NOT w."IsDeleted"
ORDER  BY w."WingCode";

SELECT "CashAccountCode", "CashAccountName", "Branch", "IsCentralCash"
FROM   "CashAccounts"
WHERE  "IsDeleted" = false
ORDER  BY "CashAccountCode";
