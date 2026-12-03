ROLLBACK;

/*===============================================================
  TermsConditions_RemoveOwnershipDuplicate.sql   (2026-12-03)

  Owner 2026-12-03 : two terms of Sales Invoice - MB said nearly
  the same thing. One is removed :

    removed : "Ownership passes to the customer only after full
              payment."  (the old one, Optional, all sale types)
    kept    : "Ownership stays with the company until all
              installments are paid; the motorcycle may not be
              sold or transferred before that."  (In-House EMI)

  Only the Default set of Sales Invoice - MB is touched, and only
  when the kept term is on it. The lines after it move up one
  number. Invoices already saved keep their own copy.

  Safe to run again (nothing to remove the second time).
  Run the whole script (F5) and read the Messages tab.
  No API restart is needed. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_set   bigint;
    v_code  text;
    v_line  bigint;
    v_no    int;
BEGIN
    SELECT s."TermsConditionSetId", s."Code"
    INTO   v_set, v_code
    FROM   "TermsConditionSets" s
    WHERE  s."OperationCode" = 'SIMB'
    AND    s."IsDefault" AND s."IsActive" AND NOT s."IsDeleted"
    ORDER  BY s."TermsConditionSetId" DESC
    LIMIT  1;

    IF v_set IS NULL THEN
        RAISE NOTICE 'Sales Invoice - MB has no active Default set : nothing changed.';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM "TermsConditionLines" l
                   WHERE l."TermsConditionSetId" = v_set
                   AND   lower(l."TextEn") LIKE 'ownership stays with the company until all installments are paid%') THEN
        RAISE NOTICE '% : the In-House EMI ownership term is not on the set : nothing removed.', v_code;
        RETURN;
    END IF;

    SELECT l."TermsConditionLineId", l."LineNo"
    INTO   v_line, v_no
    FROM   "TermsConditionLines" l
    WHERE  l."TermsConditionSetId" = v_set
    AND    lower(btrim(l."TextEn")) = 'ownership passes to the customer only after full payment.'
    ORDER  BY l."LineNo"
    LIMIT  1;

    IF v_line IS NULL THEN
        RAISE NOTICE '% : the old ownership term is not on the set (already removed).', v_code;
        RETURN;
    END IF;

    DELETE FROM "TermsConditionLines" WHERE "TermsConditionLineId" = v_line;

    UPDATE "TermsConditionLines"
    SET    "LineNo" = "LineNo" - 1
    WHERE  "TermsConditionSetId" = v_set
    AND    "LineNo" > v_no;

    RAISE NOTICE '% : line % removed, the lines after it moved up.', v_code, v_no;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT l."LineNo", l."IsDefault",
       CASE WHEN l."SaleTypes" = '' THEN 'All' ELSE l."SaleTypes" END AS "SaleTypes",
       l."TextEn"
FROM   "TermsConditionSets" s
JOIN   "TermsConditionLines" l ON l."TermsConditionSetId" = s."TermsConditionSetId"
WHERE  s."OperationCode" = 'SIMB'
AND    s."IsDefault" AND s."IsActive" AND NOT s."IsDeleted"
ORDER  BY l."LineNo";
