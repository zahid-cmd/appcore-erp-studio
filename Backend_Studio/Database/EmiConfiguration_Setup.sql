ROLLBACK;

-- =====================================================================
-- EmiConfiguration_Setup.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- EMI Management > EMI Setup > EMI Configuration
--
-- 1. The page "EMI Configuration" (last page of EMI Setup) :
--        /emi-management/emi-setup/configuration
--    It is the System Configurations page locked to EMI Management
--    (hand-written route : NEVER run Menu / Submenu / Code Sync).
--
-- 2. The switches of the In-House EMI agreement (page switches of
--    In-House EMI > EMI Agreements). The codes are fixed : the
--    program reads a switch by its code.
--
--    Take the bike back after N missed instalments in a row, one
--    switch for each EMI method (owner 2026-11-26 : 3) :
--      CFG-EMI-0001  Flat Rate            3
--      CFG-EMI-0002  Reducing Balance     3
--      CFG-EMI-0003  Fixed Interest       3
--      CFG-EMI-0004  No Interest          3
--    The agreement paper (stamp paper, 3 sheets) :
--      CFG-EMI-0011  Word for Interest    (Bangla : service charge)
--      CFG-EMI-0012  Paper Size           Legal
--      CFG-EMI-0013  Blank Space at Top   115 mm (about 4.5 inch)
--      CFG-EMI-0014  Blank Space at Bottom 32 mm (about 1.25 inch)
--    (the language of the paper is not a switch : it is picked
--     for each showroom on the tab "Agreement Paper")
--
-- 3. The clauses of the agreement paper : a Terms & Conditions set
--    of the operation "EMI Agreement" (EMAG), 14 clauses, Bangla and
--    English. Edit them on Settings > General Settings > Terms &
--    Conditions. The words in { } are filled from the sale :
--      {Model} {Colour} {ChassisNo} {EngineNo} {InvoiceNo}
--      {InvoiceTotal} {DownPayment} {FinancedAmount} {Rate}
--      {ChargeWord} {ChargeAmount} {TotalPayable} {Months}
--      {Instalment} {FirstDueDate} {LastDueDate} {GraceDays}
--      {LatePenalty} {Cheques} {MissedInstalments} {RebatePercent}
--
-- A switch, a page or a set that already exists is left as it is :
-- safe to run more than once. The Bangla text is written as
-- U&'\XXXX' escapes so this file stays ASCII.
--
-- Run after EmiAgreements_Engine.sql and TermsConditions_Engine.sql,
-- the whole script (F5). Start the API with the new code (the
-- operation "EMI Agreement" is new).
--
-- AFTER : Security & Permission > Activity Assignment : tick View on
-- EMI Configuration for the roles that may open it, then log in
-- again.
-- ASCII only.
-- =====================================================================

BEGIN;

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
    -- ---------- the module and its setup menu ----------
    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'emi-management' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key emi-management not found - nothing changed.';
    END IF;

    IF upper(trim(v_module."Name")) <> 'EMI MANAGEMENT' THEN
        RAISE EXCEPTION 'The module is named "%" (expected EMI Management) - nothing changed. Tell Claude the name.', v_module."Name";
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey", "Code", "Name" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower(trim("RouteKey")) = 'emi-setup'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu EMI Setup (route key emi-setup) not found - nothing changed.';
    END IF;

    -- ---------- 1. the page EMI Configuration ----------
    SELECT "Code" INTO v_sub_code
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id"
    AND    lower(trim("RouteKey")) = 'configuration'
    ORDER  BY "Id" LIMIT 1;

    IF v_sub_code IS NOT NULL THEN
        RAISE NOTICE 'Page EMI Configuration exists, skipped : %', v_sub_code;
    ELSE
        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        -- last page of the menu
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
            (v_menu."Id", v_seq, v_sub_code, 'EMI Configuration', 'fa-solid fa-sliders',
             'configuration',
             '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/configuration',
             v_order, 'The switches of this module.',
             true, false, 1, now());

        RAISE NOTICE 'Page created : % EMI Configuration', v_sub_code;
    END IF;

    -- ---------- 2. the switches (of the page EMI Agreements) ----------
    SELECT s."Code", mn."Code"
    INTO   v_page_code, v_menu_code
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" mn ON mn."Id" = s."NavigationMenuId"
    WHERE  lower(s."Route") LIKE '/emi-management/%/emi-agreements'
    AND    NOT s."IsDeleted"
    ORDER  BY s."Id"
    LIMIT  1;

    IF v_page_code IS NULL THEN
        RAISE EXCEPTION 'Page EMI Agreements not found by its route : run EmiAgreements_Engine.sql first - nothing changed.';
    END IF;

    CREATE TEMP TABLE tmp_emi_switches
    (
        code        text,
        name        text,
        on_text     text,
        off_text    text,
        def_value   text,
        value_type  text,
        unit        text,
        vmin        int,
        vmax        int,
        ord         int,
        remarks     text
    ) ON COMMIT DROP;

    INSERT INTO tmp_emi_switches
    VALUES
    ('CFG-EMI-0001', 'Take Back After Missed Instalments : Flat Rate',
     'A Flat Rate agreement : the bike may be taken back after this many unpaid instalments in a row (the clause of the agreement paper).',
     'A Flat Rate agreement has no take-back clause.',
     '3', 'Number', 'instalments', 1, 24, 1, 'In-House EMI agreement paper.'),
    ('CFG-EMI-0002', 'Take Back After Missed Instalments : Reducing Balance',
     'A Reducing Balance agreement : the bike may be taken back after this many unpaid instalments in a row (the clause of the agreement paper).',
     'A Reducing Balance agreement has no take-back clause.',
     '3', 'Number', 'instalments', 1, 24, 2, 'In-House EMI agreement paper.'),
    ('CFG-EMI-0003', 'Take Back After Missed Instalments : Fixed Interest',
     'A Fixed Interest agreement : the bike may be taken back after this many unpaid instalments in a row (the clause of the agreement paper).',
     'A Fixed Interest agreement has no take-back clause.',
     '3', 'Number', 'instalments', 1, 24, 3, 'In-House EMI agreement paper.'),
    ('CFG-EMI-0004', 'Take Back After Missed Instalments : No Interest',
     'A No Interest agreement : the bike may be taken back after this many unpaid instalments in a row (the clause of the agreement paper).',
     'A No Interest agreement has no take-back clause.',
     '3', 'Number', 'instalments', 1, 24, 4, 'In-House EMI agreement paper.'),
    ('CFG-EMI-0011', 'Agreement Paper : Word for Interest',
     'The agreement paper uses this word where the clauses say {ChargeWord} (one word for every EMI method).',
     'The agreement paper uses the plain Bangla word for interest.',
     U&'\09B8\09BE\09B0\09CD\09AD\09BF\09B8 \099A\09BE\09B0\09CD\099C', 'Text', '', NULL, NULL, 11, 'Owner 2026-11-26 : service charge, in Bangla.'),
    ('CFG-EMI-0012', 'Agreement Paper : Paper Size',
     'The agreement paper is printed on this paper size : Legal or A4.',
     'The agreement paper is printed on Legal.',
     'Legal', 'Text', '', NULL, NULL, 12, 'Stamp paper is Legal (8.5 x 14 inch).'),
    ('CFG-EMI-0013', 'Agreement Paper : Blank Space at Top',
     'Every sheet keeps this much blank at the top for the stamp (25 mm = 1 inch).',
     'The sheets start at the normal top margin (plain paper, no stamp).',
     '115', 'Number', 'mm', 0, 250, 13, 'Stamp paper : about 4.5 inch.'),
    ('CFG-EMI-0014', 'Agreement Paper : Blank Space at Bottom',
     'Every sheet keeps this much blank at the bottom for the printed line of the stamp paper (25 mm = 1 inch).',
     'The sheets end at the normal bottom margin.',
     '32', 'Number', 'mm', 0, 120, 14, 'Stamp paper : about 1.25 inch.');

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
        t.code, t.name, t.on_text, t.off_text,
        true, t.def_value,
        t.value_type, t.unit, t.vmin, t.vmax, '',
        true, t.def_value, NULL,
        false, true, t.ord, t.remarks,
        false, 1, now()
    FROM   tmp_emi_switches t
    WHERE  NOT EXISTS
           (
               SELECT 1 FROM "SystemConfigurations" c WHERE c."ConfigurationCode" = t.code
           )
    ORDER  BY t.ord;

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Switches : % added (8 in all; the ones that exist are left as they are).', n;
END
$$;

-- ---------------------------------------------------------------------
-- 3. The clauses : a Terms & Conditions set of "EMI Agreement" (EMAG)
-- ---------------------------------------------------------------------

DO $$
DECLARE
    v_no      int;
    v_default boolean;
    v_set     bigint;
    i         int;
    p_en      text[];
    p_bn      text[];
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'TermsConditionSets') THEN
        RAISE EXCEPTION 'TermsConditionSets does not exist yet : run TermsConditions_Engine.sql first.';
    END IF;

    IF EXISTS (SELECT 1 FROM public."TermsConditionSets"
               WHERE "OperationCode" = 'EMAG' AND NOT "IsDeleted") THEN
        RAISE NOTICE 'EMI Agreement : has a set of clauses already, skipped.';
        RETURN;
    END IF;

    p_en :=
        ARRAY[
            'The First Party sold to the Second Party on installments the motorcycle {Model}, colour {Colour}, Chassis no {ChassisNo}, Engine/Motor no {EngineNo} against Invoice no {InvoiceNo}.',
            'The total price of the motorcycle is Tk {InvoiceTotal}. The Second Party has paid Tk {DownPayment} as Down Payment. The remaining Tk {FinancedAmount} is payable by installments.',
            'On the remaining amount a {ChargeWord} of Tk {ChargeAmount} in total is fixed at {Rate}. The total payable with the {ChargeWord} is Tk {TotalPayable}.',
            'The amount is paid in {Months} monthly installments of Tk {Instalment} each. The first installment is on {FirstDueDate} and the last on {LastDueDate}. The installment schedule is attached to this agreement.',
            'If an installment is not paid within {GraceDays} days after its date, a late fee of Tk {LatePenalty} is paid for each late installment.',
            'As security the Second Party gave the First Party these checks : {Cheques}. If installments are not paid the First Party may present the checks to the bank, and may act under the law in force if a check is refused.',
            'Until the whole amount is paid the motorcycle remains the property of the First Party. In this time the Second Party may not sell, transfer or pledge the motorcycle.',
            'If {MissedInstalments} installments in a row are unpaid, the First Party may take the motorcycle back into its own custody.',
            'The Registration, Tax Token, Insurance, Maintenance and every liability of accident or theft of the motorcycle are the Second Party''s.',
            'If the whole amount is paid before the term ends, {RebatePercent}% of the {ChargeWord} of the later months is rebated.',
            'After the whole amount is paid the First Party returns the security checks and co-ordinates with the Second Party for the transfer of ownership.',
            'If the Second Party fails to pay the installments, the Third Party (Guarantor) is responsible and bound to pay the due amount with the service charges.',
            'The Second Party informs the First Party in writing of any change of address or mobile number.',
            'On the death of either party the agreement passes to their lawful heirs.'
        ];

    p_bn :=
        ARRAY[
            U&'\09AA\09CD\09B0\09A5\09AE \09AA\0995\09CD\09B7 \09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7\09C7\09B0 \09A8\09BF\0995\099F {Model}, \09B0\0982 {Colour}, \099A\09C7\09B8\09BF\09B8 \09A8\0982 {ChassisNo}, \0987\099E\09CD\099C\09BF\09A8/\09AE\09CB\099F\09B0 \09A8\0982 {EngineNo} \09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2\099F\09BF \0987\09A8\09AD\09AF\09BC\09C7\09B8 \09A8\0982 {InvoiceNo} \098F\09B0 \09AC\09BF\09AA\09B0\09C0\09A4\09C7 \0995\09BF\09B8\09CD\09A4\09BF\09A4\09C7 \09AC\09BF\0995\09CD\09B0\09AF\09BC \0995\09B0\09B2\09C7\09A8\0964',
            U&'\09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2\09C7\09B0 \09AE\09CB\099F \09AE\09C2\09B2\09CD\09AF {InvoiceTotal} \099F\09BE\0995\09BE\0964 \09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7 \09A1\09BE\0989\09A8 \09AA\09C7\09AE\09C7\09A8\09CD\099F \09AC\09BE\09AC\09A6 {DownPayment} \099F\09BE\0995\09BE \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09C7\099B\09C7\09A8\0964 \0985\09AC\09B6\09BF\09B7\09CD\099F {FinancedAmount} \099F\09BE\0995\09BE \0995\09BF\09B8\09CD\09A4\09BF\09A4\09C7 \09AA\09B0\09BF\09B6\09CB\09A7\09AF\09CB\0997\09CD\09AF\0964',
            U&'\0985\09AC\09B6\09BF\09B7\09CD\099F \099F\09BE\0995\09BE\09B0 \0989\09AA\09B0 {Rate} \09B9\09BE\09B0\09C7 \09AE\09CB\099F {ChargeAmount} \099F\09BE\0995\09BE {ChargeWord} \09A7\09BE\09B0\09CD\09AF \09B9\09B2\0964 {ChargeWord} \09B8\09B9 \09AE\09CB\099F \09AA\09B0\09BF\09B6\09CB\09A7\09AF\09CB\0997\09CD\09AF {TotalPayable} \099F\09BE\0995\09BE\0964',
            U&'\0989\0995\09CD\09A4 \099F\09BE\0995\09BE {Months} \099F\09BF \09AE\09BE\09B8\09BF\0995 \0995\09BF\09B8\09CD\09A4\09BF\09A4\09C7, \09AA\09CD\09B0\09A4\09BF \0995\09BF\09B8\09CD\09A4\09BF {Instalment} \099F\09BE\0995\09BE \09B9\09BE\09B0\09C7 \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09AC\09C7\09A8\0964 \09AA\09CD\09B0\09A5\09AE \0995\09BF\09B8\09CD\09A4\09BF {FirstDueDate} \098F\09AC\0982 \09B6\09C7\09B7 \0995\09BF\09B8\09CD\09A4\09BF {LastDueDate} \09A4\09BE\09B0\09BF\0996\09C7\0964 \0995\09BF\09B8\09CD\09A4\09BF\09B0 \09A4\09AB\09B8\09BF\09B2 \0985\09A4\09CD\09B0 \099A\09C1\0995\09CD\09A4\09BF\09AA\09A4\09CD\09B0\09C7\09B0 \09B8\09BE\09A5\09C7 \09B8\0982\09AF\09C1\0995\09CD\09A4\0964',
            U&'\09A8\09BF\09B0\09CD\09A7\09BE\09B0\09BF\09A4 \09A4\09BE\09B0\09BF\0996\09C7\09B0 \09AA\09B0 {GraceDays} \09A6\09BF\09A8\09C7\09B0 \09AE\09A7\09CD\09AF\09C7 \0995\09BF\09B8\09CD\09A4\09BF \09AA\09B0\09BF\09B6\09CB\09A7 \09A8\09BE \0995\09B0\09B2\09C7 \09AA\09CD\09B0\09A4\09BF \09AC\09BF\09B2\09AE\09CD\09AC\09BF\09A4 \0995\09BF\09B8\09CD\09A4\09BF\09B0 \099C\09A8\09CD\09AF {LatePenalty} \099F\09BE\0995\09BE \09AC\09BF\09B2\09AE\09CD\09AC \09AB\09BF \09AA\09CD\09B0\09A6\09BE\09A8 \0995\09B0\09A4\09C7 \09B9\09AC\09C7\0964',
            U&'\099C\09BE\09AE\09BE\09A8\09A4 \09B9\09BF\09B8\09BE\09AC\09C7 \09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7 \09A8\09BF\09AE\09CD\09A8\09CB\0995\09CD\09A4 \099A\09C7\0995 \09AA\09CD\09B0\09A5\09AE \09AA\0995\09CD\09B7\0995\09C7 \09AA\09CD\09B0\09A6\09BE\09A8 \0995\09B0\09B2\09C7\09A8: {Cheques}\0964 \0995\09BF\09B8\09CD\09A4\09BF \0985\09A8\09BE\09A6\09BE\09AF\09BC\09C7 \09AA\09CD\09B0\09A5\09AE \09AA\0995\09CD\09B7 \0989\0995\09CD\09A4 \099A\09C7\0995 \09AC\09CD\09AF\09BE\0982\0995\09C7 \0989\09AA\09B8\09CD\09A5\09BE\09AA\09A8 \0995\09B0\09A4\09C7 \09AA\09BE\09B0\09AC\09C7\09A8 \098F\09AC\0982 \099A\09C7\0995 \09AA\09CD\09B0\09A4\09CD\09AF\09BE\0996\09CD\09AF\09BE\09A4 \09B9\09B2\09C7 \09AA\09CD\09B0\099A\09B2\09BF\09A4 \0986\0987\09A8 \0985\09A8\09C1\09AF\09BE\09AF\09BC\09C0 \09AC\09CD\09AF\09AC\09B8\09CD\09A5\09BE \0997\09CD\09B0\09B9\09A3 \0995\09B0\09A4\09C7 \09AA\09BE\09B0\09AC\09C7\09A8\0964',
            U&'\09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \099F\09BE\0995\09BE \09AA\09B0\09BF\09B6\09CB\09A7 \09A8\09BE \09B9\0993\09AF\09BC\09BE \09AA\09B0\09CD\09AF\09A8\09CD\09A4 \09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2\099F\09BF\09B0 \09AE\09BE\09B2\09BF\0995\09BE\09A8\09BE \09AA\09CD\09B0\09A5\09AE \09AA\0995\09CD\09B7\09C7\09B0 \09A5\09BE\0995\09AC\09C7\0964 \098F\0987 \09B8\09AE\09AF\09BC\09C7 \09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7 \09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2\099F\09BF \09AC\09BF\0995\09CD\09B0\09AF\09BC, \09B9\09B8\09CD\09A4\09BE\09A8\09CD\09A4\09B0 \09AC\09BE \09AC\09A8\09CD\09A7\0995 \09B0\09BE\0996\09A4\09C7 \09AA\09BE\09B0\09AC\09C7\09A8 \09A8\09BE\0964',
            U&'\09AA\09B0\09AA\09B0 {MissedInstalments} \099F\09BF \0995\09BF\09B8\09CD\09A4\09BF \0985\09A8\09BE\09A6\09BE\09AF\09BC\09C0 \09A5\09BE\0995\09B2\09C7 \09AA\09CD\09B0\09A5\09AE \09AA\0995\09CD\09B7 \09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2\099F\09BF \09A8\09BF\099C \099C\09BF\09AE\09CD\09AE\09BE\09AF\09BC \09AB\09C7\09B0\09A4 \09A8\09BF\09A4\09C7 \09AA\09BE\09B0\09AC\09C7\09A8\0964',
            U&'\09AE\09CB\099F\09B0\09B8\09BE\0987\0995\09C7\09B2\09C7\09B0 \09B0\09C7\099C\09BF\09B8\09CD\099F\09CD\09B0\09C7\09B6\09A8, \099F\09CD\09AF\09BE\0995\09CD\09B8 \099F\09CB\0995\09C7\09A8, \09AC\09C0\09AE\09BE, \09B0\0995\09CD\09B7\09A3\09BE\09AC\09C7\0995\09CD\09B7\09A3 \098F\09AC\0982 \09A6\09C1\09B0\09CD\0998\099F\09A8\09BE \09AC\09BE \099A\09C1\09B0\09BF\09B0 \09AF\09BE\09AC\09A4\09C0\09AF\09BC \09A6\09BE\09AF\09BC \09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7\09C7\09B0\0964',
            U&'\09AE\09C7\09AF\09BC\09BE\09A6\09C7\09B0 \09AA\09C2\09B0\09CD\09AC\09C7 \09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \099F\09BE\0995\09BE \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09B2\09C7 \09AA\09B0\09AC\09B0\09CD\09A4\09C0 \09AE\09BE\09B8\0997\09C1\09B2\09CB\09B0 {ChargeWord} \098F\09B0 {RebatePercent}% \09B0\09C7\09AF\09BC\09BE\09A4 \09AA\09BE\09AC\09C7\09A8\0964',
            U&'\09B8\09AE\09CD\09AA\09C2\09B0\09CD\09A3 \099F\09BE\0995\09BE \09AA\09B0\09BF\09B6\09CB\09A7\09C7\09B0 \09AA\09B0 \09AA\09CD\09B0\09A5\09AE \09AA\0995\09CD\09B7 \099C\09BE\09AE\09BE\09A8\09A4\09C7\09B0 \099A\09C7\0995 \09AB\09C7\09B0\09A4 \09A6\09BF\09AC\09C7\09A8 \098F\09AC\0982 \09AE\09BE\09B2\09BF\0995\09BE\09A8\09BE \09B9\09B8\09CD\09A4\09BE\09A8\09CD\09A4\09B0\09C7\09B0 \099C\09A8\09CD\09AF \09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7\09C7\09B0 \09B8\09BE\09A5\09C7 \09B8\09AE\09A8\09CD\09AC\09AF\09BC \0995\09B0\09AC\09C7\09A8\0964',
            U&'\09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7 \0995\09BF\09B8\09CD\09A4\09BF \09AA\09B0\09BF\09B6\09CB\09A7\09C7 \09AC\09CD\09AF\09B0\09CD\09A5 \09B9\09B2\09C7 \09A4\09C3\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7 (\099C\09BE\09AE\09BF\09A8\09A6\09BE\09B0) \09AC\0995\09C7\09AF\09BC\09BE \099F\09BE\0995\09BE \09B8\09BE\09B0\09CD\09AD\09BF\09B8 \099A\09BE\09B0\09CD\099C\09B8\09B9 \09AA\09B0\09BF\09B6\09CB\09A7 \0995\09B0\09A4\09C7 \09A6\09BE\09AF\09BC\09C0 \0993 \09AC\09BE\09A7\09CD\09AF \09A5\09BE\0995\09AC\09C7\09A8\0964',
            U&'\09A0\09BF\0995\09BE\09A8\09BE \09AC\09BE \09AE\09CB\09AC\09BE\0987\09B2 \09A8\09AE\09CD\09AC\09B0 \09AA\09B0\09BF\09AC\09B0\09CD\09A4\09A8 \09B9\09B2\09C7 \09A6\09CD\09AC\09BF\09A4\09C0\09AF\09BC \09AA\0995\09CD\09B7 \09A4\09BE \09AA\09CD\09B0\09A5\09AE \09AA\0995\09CD\09B7\0995\09C7 \09B2\09BF\0996\09BF\09A4\09AD\09BE\09AC\09C7 \099C\09BE\09A8\09BE\09AC\09C7\09A8\0964',
            U&'\09AF\09C7 \0995\09CB\09A8 \09AA\0995\09CD\09B7\09C7\09B0 \09AE\09C3\09A4\09CD\09AF\09C1\09A4\09C7 \099A\09C1\0995\09CD\09A4\09BF\09AA\09A4\09CD\09B0\099F\09BF \09A4\09BE\09A6\09C7\09B0 \0986\0987\09A8\09BE\09A8\09C1\0997 \0989\09A4\09CD\09A4\09B0\09BE\09A7\09BF\0995\09BE\09B0\09C0\09A6\09C7\09B0 \0989\09AA\09B0 \09A8\09CD\09AF\09B8\09CD\09A4 \09B9\09AC\09C7\0964'
        ];

    -- next code over all sets (deleted ones count, never reused)
    SELECT COALESCE(MAX(substring("Code" FROM 4)::int), 0) + 1 INTO v_no
    FROM   public."TermsConditionSets"
    WHERE  "Code" ~ '^TC-[0-9]+$';

    v_default := NOT EXISTS (SELECT 1 FROM public."TermsConditionSets"
                             WHERE "OperationCode" = 'EMAG'
                             AND "IsDefault" AND "IsActive" AND NOT "IsDeleted");

    INSERT INTO public."TermsConditionSets"
        ("Code", "Title", "OperationCode", "IsDefault", "Note",
         "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
    VALUES
        ('TC-' || lpad(v_no::text, 4, '0'), 'EMI Agreement 1', 'EMAG', v_default,
         'Clauses of the In-House EMI agreement paper (first draft 2026-11-26 : have a lawyer read it). The words in { } are filled from the sale : keep them as they are.',
         true, false, 1, now())
    RETURNING "TermsConditionSetId" INTO v_set;

    FOR i IN 1 .. array_length(p_en, 1) LOOP
        INSERT INTO public."TermsConditionLines"
            ("TermsConditionSetId", "LineNo", "TextEn", "TextBn")
        VALUES
            (v_set, i, p_en[i], COALESCE(p_bn[i], ''));
    END LOOP;

    RAISE NOTICE 'EMI Agreement : TC-% added with % clauses%.', lpad(v_no::text, 4, '0'),
        array_length(p_en, 1), CASE WHEN v_default THEN ' (Default)' ELSE '' END;
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the page (1 row), the switches (8 rows), the clauses (14)
-- ---------------------------------------------------------------------

SELECT m."Code"  AS "Module Code",
       m."Name"  AS "Module",
       s."Code"  AS "Page Code",
       s."Name"  AS "Page",
       s."Route"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus"   n ON n."Id" = s."NavigationMenuId"
JOIN   "NavigationModules" m ON m."Id" = n."NavigationModuleId"
WHERE  lower(s."Route") = '/emi-management/emi-setup/configuration'
AND    s."IsDeleted" = false;

SELECT c."ConfigurationCode" AS "Code",
       c."ConfigurationName" AS "Switch",
       c."IsEnabled"         AS "On",
       c."Value",
       c."ValueUnit"         AS "Unit"
FROM   "SystemConfigurations" c
WHERE  c."ConfigurationCode" LIKE 'CFG-EMI-%'
AND    c."IsDeleted" = false
ORDER  BY c."ConfigurationCode";

SELECT t."Code", t."Title", t."IsDefault",
       (SELECT count(*) FROM public."TermsConditionLines" l
        WHERE l."TermsConditionSetId" = t."TermsConditionSetId") AS "Clauses (14)"
FROM   public."TermsConditionSets" t
WHERE  t."OperationCode" = 'EMAG'
AND    NOT t."IsDeleted";
