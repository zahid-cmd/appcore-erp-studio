ROLLBACK;

/*===============================================================
  TermsConditions_SaleTypeTerms.sql   (2026-12-03)

  Owner 2026-12-03 : terms for every sale type, so each kind of
  sale prints its own conditions.

  Adds lines to the Default Terms & Conditions set of :

    Sales Invoice - MB : Cash 1, Credit 2, Credit + In-House EMI 1
                         (papers held), Credit Card EMI 2,
                         In-House EMI 4
    Sales Invoice - SP : Cash 1, Credit 2, Credit Card EMI 2
    Sales Invoice - AC : Cash 1, Credit 2, Credit Card EMI 2

  Each new line is Default ON and limited to its sale type(s), in
  English and Bangla (U& escapes : this file stays ASCII).

  Nothing existing is changed : the lines and ticks already on the
  set stay as they are. A line whose English text is already on
  the set is skipped, so the script is safe to run again. An
  operation without an active Default set is skipped with a notice.
  Invoices already saved keep their own copy of the terms.

  Run TermsConditions_LineDefault.sql and
  TermsConditions_SaleTypes.sql before this one.
  Run the whole script (F5) and read the Messages tab.
  No API restart is needed. Edit the wording afterwards on
  Settings > General Settings > Terms & Conditions.
===============================================================*/

BEGIN;

DO $$
DECLARE
    r        record;
    v_set    bigint;
    v_code   text;
    v_no     int;
    v_added  int := 0;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('SIMB', 'Cash', 'This is a cash sale : the full invoice amount is received at the time of sale.',
             U&'\098F\099F\09BF \09A8\0997\09A6 \09AC\09BF\0995\09CD\09B0\09AF\09BC : \09AC\09BF\0995\09CD\09B0\09AF\09BC\09C7\09B0 \09B8\09AE\09AF\09BC \0987\09A8\09AD\09AF\09BC\09C7\09B8\09C7\09B0 \09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \09AE\09C2\09B2\09CD\09AF \0997\09CD\09B0\09B9\09A3 \0995\09B0\09BE \09B9\09AF\09BC\09C7\099B\09C7\0964'),
            ('SIMB', 'Credit', 'The due amount must be paid within the agreed credit period.',
             U&'\09AC\0995\09C7\09AF\09BC\09BE \099F\09BE\0995\09BE \09A8\09BF\09B0\09CD\09A7\09BE\09B0\09BF\09A4 \09AC\09BE\0995\09BF\09B0 \09AE\09C7\09AF\09BC\09BE\09A6\09C7\09B0 \09AE\09A7\09CD\09AF\09C7 \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09BE \09AF\09BE\09AC\09C7\0964'),
            ('SIMB', 'Credit', 'The company may stop further credit sales while a due remains unpaid.',
             U&'\09AC\0995\09C7\09AF\09BC\09BE \09A5\09BE\0995\09BE \0985\09AC\09B8\09CD\09A5\09BE\09AF\09BC \09A8\09A4\09C1\09A8 \09AC\09BE\0995\09BF \09AC\09BF\0995\09CD\09B0\09AF\09BC \09B8\09BE\09AE\09AF\09BC\09BF\0995\09AD\09BE\09AC\09C7 \09AC\09A8\09CD\09A7 \09B0\09BE\0996\09BE \09B9\09A4\09C7 \09AA\09BE\09B0\09C7\0964'),
            ('SIMB', 'Credit,InHouse', 'The registration papers and the customer file stay with the company until the full due is paid.',
             U&'\09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \09AC\0995\09C7\09AF\09BC\09BE \09AA\09B0\09BF\09B6\09CB\09A7\09C7\09B0 \09AA\09B0 \09B0\09C7\099C\09BF\09B8\09CD\099F\09CD\09B0\09C7\09B6\09A8\09C7\09B0 \0995\09BE\0997\099C\09AA\09A4\09CD\09B0 \0993 \0997\09CD\09B0\09BE\09B9\0995\09C7\09B0 \09AB\09BE\0987\09B2 \09AC\09C1\099D\09C7 \09A8\09C7\0993\09AF\09BC\09BE \09AF\09BE\09AC\09C7\0964'),
            ('SIMB', 'CardEmi', 'The EMI is run by the card-issuing bank : the installments, interest and charges are as per the bank''s rules.',
             U&'\0987\098F\09AE\0986\0987 \0995\09BE\09B0\09CD\09A1 \09AA\09CD\09B0\09A6\09BE\09A8\0995\09BE\09B0\09C0 \09AC\09CD\09AF\09BE\0982\0995 \09AA\09B0\09BF\099A\09BE\09B2\09A8\09BE \0995\09B0\09C7 : \0995\09BF\09B8\09CD\09A4\09BF, \09B8\09C1\09A6 \0993 \099A\09BE\09B0\09CD\099C \09AC\09CD\09AF\09BE\0982\0995\09C7\09B0 \09A8\09BF\09AF\09BC\09AE \0985\09A8\09C1\09AF\09BE\09AF\09BC\09C0 \09AA\09CD\09B0\09AF\09CB\099C\09CD\09AF\0964'),
            ('SIMB', 'CardEmi', 'An EMI once approved by the bank cannot be cancelled or changed by the company.',
             U&'\09AC\09CD\09AF\09BE\0982\0995 \0985\09A8\09C1\09AE\09CB\09A6\09A8\09C7\09B0 \09AA\09B0 \0987\098F\09AE\0986\0987 \09AA\09CD\09B0\09A4\09BF\09B7\09CD\09A0\09BE\09A8\09C7\09B0 \09AA\0995\09CD\09B7 \09A5\09C7\0995\09C7 \09AC\09BE\09A4\09BF\09B2 \09AC\09BE \09AA\09B0\09BF\09AC\09B0\09CD\09A4\09A8 \0995\09B0\09BE \09AF\09BE\09AC\09C7 \09A8\09BE\0964'),
            ('SIMB', 'InHouse', 'The installments must be paid on or before the due dates of the EMI schedule given with this invoice.',
             U&'\098F\0987 \0987\09A8\09AD\09AF\09BC\09C7\09B8\09C7\09B0 \09B8\09BE\09A5\09C7 \09A6\09C7\0993\09AF\09BC\09BE \0987\098F\09AE\0986\0987 \09B8\09C2\099A\09BF\09B0 \09A8\09BF\09B0\09CD\09A7\09BE\09B0\09BF\09A4 \09A4\09BE\09B0\09BF\0996\09C7 \09AC\09BE \09A4\09BE\09B0 \0986\0997\09C7 \0995\09BF\09B8\09CD\09A4\09BF \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09BE \09AF\09BE\09AC\09C7\0964'),
            ('SIMB', 'InHouse', 'A late payment charge applies on overdue installments as per the EMI agreement.',
             U&'\09A8\09BF\09B0\09CD\09A7\09BE\09B0\09BF\09A4 \09A4\09BE\09B0\09BF\0996\09C7\09B0 \09AA\09B0\09C7 \09AA\09B0\09BF\09B6\09CB\09A7\09BF\09A4 \0995\09BF\09B8\09CD\09A4\09BF\09A4\09C7 \0987\098F\09AE\0986\0987 \099A\09C1\0995\09CD\09A4\09BF \0985\09A8\09C1\09AF\09BE\09AF\09BC\09C0 \09AC\09BF\09B2\09AE\09CD\09AC \09AB\09BF \09AA\09CD\09B0\09AF\09CB\099C\09CD\09AF \09B9\09A4\09C7 \09AA\09BE\09B0\09C7\0964'),
            ('SIMB', 'InHouse', 'Ownership stays with the company until all installments are paid; the motorcycle may not be sold or transferred before that.',
             U&'\09B8\0995\09B2 \0995\09BF\09B8\09CD\09A4\09BF \09AA\09B0\09BF\09B6\09CB\09A7\09C7\09B0 \09AA\09B0 \09AE\09BE\09B2\09BF\0995\09BE\09A8\09BE \0995\09CD\09B0\09C7\09A4\09BE\09B0 \09A8\09BF\0995\099F \09B9\09B8\09CD\09A4\09BE\09A8\09CD\09A4\09B0 \0995\09B0\09BE \09B9\09AC\09C7; \098F\09B0 \0986\0997\09C7 \09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2 \09AC\09BF\0995\09CD\09B0\09BF \09AC\09BE \09B9\09B8\09CD\09A4\09BE\09A8\09CD\09A4\09B0 \0995\09B0\09BE \09AF\09BE\09AC\09C7 \09A8\09BE\0964'),
            ('SIMB', 'InHouse', 'If installments stay unpaid, the company may take the motorcycle back as per the EMI agreement.',
             U&'\0995\09BF\09B8\09CD\09A4\09BF \0985\09AA\09B0\09BF\09B6\09CB\09A7\09BF\09A4 \09A5\09BE\0995\09B2\09C7 \0987\098F\09AE\0986\0987 \099A\09C1\0995\09CD\09A4\09BF \0985\09A8\09C1\09AF\09BE\09AF\09BC\09C0 \09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2 \09AB\09C7\09B0\09A4 \09A8\09C7\0993\09AF\09BC\09BE \09B9\09A4\09C7 \09AA\09BE\09B0\09C7\0964'),
            ('SISP', 'Cash', 'This is a cash sale : the full invoice amount is received at the time of sale.',
             U&'\098F\099F\09BF \09A8\0997\09A6 \09AC\09BF\0995\09CD\09B0\09AF\09BC : \09AC\09BF\0995\09CD\09B0\09AF\09BC\09C7\09B0 \09B8\09AE\09AF\09BC \0987\09A8\09AD\09AF\09BC\09C7\09B8\09C7\09B0 \09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \09AE\09C2\09B2\09CD\09AF \0997\09CD\09B0\09B9\09A3 \0995\09B0\09BE \09B9\09AF\09BC\09C7\099B\09C7\0964'),
            ('SISP', 'Credit', 'The due amount must be paid within the agreed credit period.',
             U&'\09AC\0995\09C7\09AF\09BC\09BE \099F\09BE\0995\09BE \09A8\09BF\09B0\09CD\09A7\09BE\09B0\09BF\09A4 \09AC\09BE\0995\09BF\09B0 \09AE\09C7\09AF\09BC\09BE\09A6\09C7\09B0 \09AE\09A7\09CD\09AF\09C7 \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09BE \09AF\09BE\09AC\09C7\0964'),
            ('SISP', 'Credit', 'The company may stop further credit sales while a due remains unpaid.',
             U&'\09AC\0995\09C7\09AF\09BC\09BE \09A5\09BE\0995\09BE \0985\09AC\09B8\09CD\09A5\09BE\09AF\09BC \09A8\09A4\09C1\09A8 \09AC\09BE\0995\09BF \09AC\09BF\0995\09CD\09B0\09AF\09BC \09B8\09BE\09AE\09AF\09BC\09BF\0995\09AD\09BE\09AC\09C7 \09AC\09A8\09CD\09A7 \09B0\09BE\0996\09BE \09B9\09A4\09C7 \09AA\09BE\09B0\09C7\0964'),
            ('SISP', 'CardEmi', 'The EMI is run by the card-issuing bank : the installments, interest and charges are as per the bank''s rules.',
             U&'\0987\098F\09AE\0986\0987 \0995\09BE\09B0\09CD\09A1 \09AA\09CD\09B0\09A6\09BE\09A8\0995\09BE\09B0\09C0 \09AC\09CD\09AF\09BE\0982\0995 \09AA\09B0\09BF\099A\09BE\09B2\09A8\09BE \0995\09B0\09C7 : \0995\09BF\09B8\09CD\09A4\09BF, \09B8\09C1\09A6 \0993 \099A\09BE\09B0\09CD\099C \09AC\09CD\09AF\09BE\0982\0995\09C7\09B0 \09A8\09BF\09AF\09BC\09AE \0985\09A8\09C1\09AF\09BE\09AF\09BC\09C0 \09AA\09CD\09B0\09AF\09CB\099C\09CD\09AF\0964'),
            ('SISP', 'CardEmi', 'An EMI once approved by the bank cannot be cancelled or changed by the company.',
             U&'\09AC\09CD\09AF\09BE\0982\0995 \0985\09A8\09C1\09AE\09CB\09A6\09A8\09C7\09B0 \09AA\09B0 \0987\098F\09AE\0986\0987 \09AA\09CD\09B0\09A4\09BF\09B7\09CD\09A0\09BE\09A8\09C7\09B0 \09AA\0995\09CD\09B7 \09A5\09C7\0995\09C7 \09AC\09BE\09A4\09BF\09B2 \09AC\09BE \09AA\09B0\09BF\09AC\09B0\09CD\09A4\09A8 \0995\09B0\09BE \09AF\09BE\09AC\09C7 \09A8\09BE\0964'),
            ('SIAC', 'Cash', 'This is a cash sale : the full invoice amount is received at the time of sale.',
             U&'\098F\099F\09BF \09A8\0997\09A6 \09AC\09BF\0995\09CD\09B0\09AF\09BC : \09AC\09BF\0995\09CD\09B0\09AF\09BC\09C7\09B0 \09B8\09AE\09AF\09BC \0987\09A8\09AD\09AF\09BC\09C7\09B8\09C7\09B0 \09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \09AE\09C2\09B2\09CD\09AF \0997\09CD\09B0\09B9\09A3 \0995\09B0\09BE \09B9\09AF\09BC\09C7\099B\09C7\0964'),
            ('SIAC', 'Credit', 'The due amount must be paid within the agreed credit period.',
             U&'\09AC\0995\09C7\09AF\09BC\09BE \099F\09BE\0995\09BE \09A8\09BF\09B0\09CD\09A7\09BE\09B0\09BF\09A4 \09AC\09BE\0995\09BF\09B0 \09AE\09C7\09AF\09BC\09BE\09A6\09C7\09B0 \09AE\09A7\09CD\09AF\09C7 \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09BE \09AF\09BE\09AC\09C7\0964'),
            ('SIAC', 'Credit', 'The company may stop further credit sales while a due remains unpaid.',
             U&'\09AC\0995\09C7\09AF\09BC\09BE \09A5\09BE\0995\09BE \0985\09AC\09B8\09CD\09A5\09BE\09AF\09BC \09A8\09A4\09C1\09A8 \09AC\09BE\0995\09BF \09AC\09BF\0995\09CD\09B0\09AF\09BC \09B8\09BE\09AE\09AF\09BC\09BF\0995\09AD\09BE\09AC\09C7 \09AC\09A8\09CD\09A7 \09B0\09BE\0996\09BE \09B9\09A4\09C7 \09AA\09BE\09B0\09C7\0964'),
            ('SIAC', 'CardEmi', 'The EMI is run by the card-issuing bank : the installments, interest and charges are as per the bank''s rules.',
             U&'\0987\098F\09AE\0986\0987 \0995\09BE\09B0\09CD\09A1 \09AA\09CD\09B0\09A6\09BE\09A8\0995\09BE\09B0\09C0 \09AC\09CD\09AF\09BE\0982\0995 \09AA\09B0\09BF\099A\09BE\09B2\09A8\09BE \0995\09B0\09C7 : \0995\09BF\09B8\09CD\09A4\09BF, \09B8\09C1\09A6 \0993 \099A\09BE\09B0\09CD\099C \09AC\09CD\09AF\09BE\0982\0995\09C7\09B0 \09A8\09BF\09AF\09BC\09AE \0985\09A8\09C1\09AF\09BE\09AF\09BC\09C0 \09AA\09CD\09B0\09AF\09CB\099C\09CD\09AF\0964'),
            ('SIAC', 'CardEmi', 'An EMI once approved by the bank cannot be cancelled or changed by the company.',
             U&'\09AC\09CD\09AF\09BE\0982\0995 \0985\09A8\09C1\09AE\09CB\09A6\09A8\09C7\09B0 \09AA\09B0 \0987\098F\09AE\0986\0987 \09AA\09CD\09B0\09A4\09BF\09B7\09CD\09A0\09BE\09A8\09C7\09B0 \09AA\0995\09CD\09B7 \09A5\09C7\0995\09C7 \09AC\09BE\09A4\09BF\09B2 \09AC\09BE \09AA\09B0\09BF\09AC\09B0\09CD\09A4\09A8 \0995\09B0\09BE \09AF\09BE\09AC\09C7 \09A8\09BE\0964')
        ) AS x (op, types, en, bn)
    LOOP
        v_set := NULL;

        SELECT s."TermsConditionSetId", s."Code"
        INTO   v_set, v_code
        FROM   "TermsConditionSets" s
        WHERE  s."OperationCode" = r.op
        AND    s."IsDefault" AND s."IsActive" AND NOT s."IsDeleted"
        ORDER  BY s."TermsConditionSetId" DESC
        LIMIT  1;

        IF v_set IS NULL THEN
            RAISE NOTICE '% : no active Default set (line skipped).', r.op;
            CONTINUE;
        END IF;

        IF EXISTS (SELECT 1 FROM "TermsConditionLines" l
                   WHERE l."TermsConditionSetId" = v_set
                   AND   lower(btrim(l."TextEn")) = lower(btrim(r.en))) THEN
            CONTINUE;
        END IF;

        SELECT COALESCE(MAX(l."LineNo"), 0) + 1 INTO v_no
        FROM   "TermsConditionLines" l
        WHERE  l."TermsConditionSetId" = v_set;

        IF v_no > 50 THEN
            RAISE NOTICE '% % : already 50 lines (line skipped).', r.op, v_code;
            CONTINUE;
        END IF;

        INSERT INTO "TermsConditionLines"
            ("TermsConditionSetId", "LineNo", "TextEn", "TextBn", "IsDefault", "SaleTypes")
        VALUES
            (v_set, v_no, r.en, r.bn, true, r.types);

        v_added := v_added + 1;

        RAISE NOTICE '% % : line % added for %.', r.op, v_code, v_no, r.types;
    END LOOP;

    RAISE NOTICE 'Done : % line(s) added.', v_added;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check : the lines of the three sets and their sale types
-- ------------------------------------------------------------
SELECT s."OperationCode", s."Code", l."LineNo", l."IsDefault",
       CASE WHEN l."SaleTypes" = '' THEN 'All' ELSE l."SaleTypes" END AS "SaleTypes",
       l."TextEn"
FROM   "TermsConditionSets" s
JOIN   "TermsConditionLines" l ON l."TermsConditionSetId" = s."TermsConditionSetId"
WHERE  s."OperationCode" IN ('SIMB', 'SISP', 'SIAC')
AND    s."IsDefault" AND s."IsActive" AND NOT s."IsDeleted"
ORDER  BY s."OperationCode", l."LineNo";
