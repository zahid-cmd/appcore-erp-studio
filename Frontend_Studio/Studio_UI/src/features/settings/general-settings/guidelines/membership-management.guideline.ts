//===============================================================
// Operation Guideline : Membership Management (MOD-009)
//
// Written from the rules of Membership Cards, Membership Policies,
// Membership Services, Membership Status, Membership Fees
// Collection, the Membership chip of Sales Invoice - MB, the
// Membership Service box of Job Card Opening and the member
// discount of the Service Invoice and the counter sales, as they
// stood on 2026-12-25. When a rule or a switch of these pages
// changes, change its line here too.
//
// Screen names (buttons, boxes, statuses, switches) stay in
// English inside the Bangla text, so the user can match them with
// the screen.
//===============================================================

import
{
    GuideText,
    ModuleGuideline
}
from '../models/operation-guideline.model';


const t =
    (en: string, bn: string): GuideText =>
        ({ en, bn });


export const MEMBERSHIP_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-009',

        title:t('Membership Management', 'মেম্বারশিপ ব্যবস্থাপনা'),

        intro:t(
            'The membership card of a bike : the card, its policy and its free service are set up once, then a bike is enrolled and its fee collected. After the flow come the card given with a bike sale, the free services and the member discount on the bills.',
            'বাইকের মেম্বারশিপ কার্ড : কার্ড, তার পলিসি ও ফ্রি সার্ভিস একবার সেটআপ হয়, তারপর বাইক এনরোল হয় এবং ফি সংগ্রহ হয়। ধারার পরে আছে বাইক বিক্রির সাথে দেওয়া কার্ড, ফ্রি সার্ভিস এবং বিলে মেম্বার ডিসকাউন্ট।'),

        operations:
        [
            //===================================================
            // 1. Membership Cards
            //===================================================
            {
                key:'membership-cards',

                icon:'fas fa-id-card',

                art:'card',

                title:t('Membership Cards', 'মেম্বারশিপ কার্ড (Membership Cards)'),

                where:'Membership Management > Membership Setup > Membership Cards',

                summary:t(
                    'The cards the company gives : a design (Silver, Gold, Platinum, Blue, Emerald, Black) and a type (Complimentary or Paid). Saving a card makes its two ledgers.',
                    'কোম্পানি যে কার্ডগুলো দেয় : একটি ডিজাইন (Silver, Gold, Platinum, Blue, Emerald, Black) ও একটি টাইপ (Complimentary বা Paid)। কার্ড Save করলে তার দুটি লেজার তৈরি হয়।'),

                steps:
                [
                    t('Open Membership Cards and press Add.', 'Membership Cards খুলে Add চাপুন।'),
                    t('Give the Card Name and the Card Rank (1 = the lowest card).', 'Card Name ও Card Rank দিন (1 = সবচেয়ে নিচের কার্ড)।'),
                    t('Pick the Card Design and the Card Type, then press Save.', 'Card Design ও Card Type বেছে Save চাপুন।'),
                    t('Next give the card its policy and its service (the next two steps).', 'এরপর কার্ডের পলিসি ও সার্ভিস দিন (পরের দুই ধাপ)।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filter All Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status; সারি View, Edit, Delete।'),
                    t('Form : steps Card Information and Discount Ledger; Save or Update, Clear, back arrow.', 'ফর্ম : ধাপ Card Information ও Discount Ledger; Save বা Update, Clear, ফেরার তীর।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('The code is made from the design and the type (e.g. MC-01-002 = Silver Paid). One card per design and type.', 'কোড ডিজাইন ও টাইপ থেকে তৈরি হয় (যেমন MC-01-002 = Silver Paid)। প্রতি ডিজাইন ও টাইপে একটি কার্ড।'),
                    t('Card Design and Card Type are fixed once the card is saved.', 'কার্ড Save হলে Card Design ও Card Type আর বদলায় না।'),
                    t('Card Name and Card Rank must each be unique. Rank is a whole number from 1 to 999.', 'Card Name ও Card Rank প্রতিটি আলাদা হতে হবে। Rank ১ থেকে ৯৯৯-এর পূর্ণ সংখ্যা।'),
                    t('A card with a policy is not deleted : delete the policy first.', 'পলিসি থাকা কার্ড মোছা যায় না : আগে পলিসি মুছুন।'),
                    t('Making a card Inactive also makes its policy and its service Inactive.', 'কার্ড Inactive করলে তার পলিসি ও সার্ভিসও Inactive হয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal. Save makes two ledgers named after the card : Membership Fees and Membership Discount.', 'জার্নাল নেই। Save করলে কার্ডের নামে দুটি লেজার তৈরি হয় : Membership Fees ও Membership Discount।'),
                    t('The ledgers are renamed, made inactive, deleted and restored with the card.', 'লেজারগুলো কার্ডের সাথে নাম বদলায়, নিষ্ক্রিয় হয়, মোছে ও ফেরে।')
                ]
            },

            //===================================================
            // 2. Membership Policies
            //===================================================
            {
                key:'membership-policies',

                icon:'fas fa-file-contract',

                art:'terms',

                title:t('Membership Policies', 'মেম্বারশিপ পলিসি (Membership Policies)'),

                where:'Membership Management > Membership Setup > Membership Policies',

                summary:t(
                    'What a card gives : its validity, its fees, its discounts and its free services. One policy per card. Its number starts with MSP.',
                    'কার্ড কী দেয় : মেয়াদ, ফি, ডিসকাউন্ট ও ফ্রি সার্ভিস। প্রতি কার্ডে একটি পলিসি। নম্বর শুরু হয় MSP দিয়ে।'),

                steps:
                [
                    t('Open Membership Policies and press Add. Pick the Membership Card and give the Validity (Months).', 'Membership Policies খুলে Add চাপুন। Membership Card বাছুন এবং Validity (Months) দিন।'),
                    t('Inbound panel (bought the bike from us) : give the Enrollment Fee, Renewal Fee and the four discounts.', 'Inbound প্যানেল (আমাদের কাছ থেকে বাইক কেনা) : Enrollment Fee, Renewal Fee ও চারটি ডিসকাউন্ট দিন।'),
                    t('Outside panel (everyone else) : give the same, or press Same as Inbound.', 'Outside প্যানেল (বাকি সবাই) : একই তথ্য দিন, অথবা Same as Inbound চাপুন।'),
                    t('Free Services step : give the No. of Free Services, the Service Interval, the Early Allowance and the Grace Period.', 'Free Services ধাপ : No. of Free Services, Service Interval, Early Allowance ও Grace Period দিন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filters by card and status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; কার্ড ও অবস্থার ফিল্টার; সারি View, Edit, Delete।'),
                    t('Form : steps Policy Information and Free Services; Same as Inbound; Save or Update, Clear.', 'ফর্ম : ধাপ Policy Information ও Free Services; Same as Inbound; Save বা Update, Clear।')
                ],

                rules:
                [
                    t('Discounts : Spare Parts, Lubricant, Accessories and Service Charge, each from 0 to 100 %.', 'ডিসকাউন্ট : Spare Parts, Lubricant, Accessories ও Service Charge, প্রতিটি ০ থেকে ১০০ %।'),
                    t('Validity is from 1 to 120 months. Fees are in whole taka.', 'মেয়াদ ১ থেকে ১২০ মাস। ফি পূর্ণ টাকায়।'),
                    t('Free services are from 0 to 99, and all of them must fit inside the validity.', 'ফ্রি সার্ভিস ০ থেকে ৯৯, এবং সবগুলো মেয়াদের ভেতরে পড়তে হবে।'),
                    t('Early Allowance + Grace Period must be shorter than the Service Interval.', 'Early Allowance + Grace Period অবশ্যই Service Interval-এর চেয়ে কম হতে হবে।'),
                    t('The card must be Active, and it is locked on the policy after saving.', 'কার্ড Active হতে হবে, এবং Save-এর পরে পলিসিতে কার্ড বদলানো যায় না।'),
                    t('The policy is copied onto a membership when it is enrolled : a later change does not touch memberships already given.', 'এনরোলের সময় পলিসি মেম্বারশিপে কপি হয় : পরের পরিবর্তন আগে দেওয়া মেম্বারশিপে লাগে না।'),
                    t('A policy used by a membership is not deleted : set it Inactive.', 'মেম্বারশিপে ব্যবহৃত পলিসি মোছা যায় না : Inactive করুন।'),
                    t('The Renewal Fee is kept and shown only : to renew, enroll the bike again after the expiry.', 'Renewal Fee শুধু রাখা ও দেখানো হয় : নবায়নের জন্য মেয়াদ শেষে বাইক আবার এনরোল করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is setup.', 'কিছু নয় : এটি সেটআপ।')
                ]
            },

            //===================================================
            // 3. Membership Services
            //===================================================
            {
                key:'membership-services',

                icon:'fas fa-screwdriver-wrench',

                art:'workspace',

                title:t('Membership Services', 'মেম্বারশিপ সার্ভিস (Membership Services)'),

                where:'Membership Management > Membership Setup > Membership Services',

                summary:t(
                    'The free service of a card and its value. One service per card. Without it the card\'s free service cannot go onto a job card.',
                    'কার্ডের ফ্রি সার্ভিস ও তার মূল্য। প্রতি কার্ডে একটি সার্ভিস। এটি ছাড়া কার্ডের ফ্রি সার্ভিস জব কার্ডে যায় না।'),

                steps:
                [
                    t('Open Membership Services and press Add.', 'Membership Services খুলে Add চাপুন।'),
                    t('Pick the Membership Card.', 'Membership Card বাছুন।'),
                    t('Give the Service Value (Tk) and press Save.', 'Service Value (Tk) দিয়ে Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, History; filters by card, All Readiness and status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, History; কার্ড, All Readiness ও অবস্থার ফিল্টার; সারি View, Edit, Delete।'),
                    t('Form : steps Service and Value & Ledgers; Save or Update, Clear.', 'ফর্ম : ধাপ Service ও Value & Ledgers; Save বা Update, Clear।')
                ],

                rules:
                [
                    t('The Service Value is whole taka, more than 0.', 'Service Value পূর্ণ টাকা, ০-র বেশি।'),
                    t('Readiness : Ready = it can be billed while active. Pending = set the Service Value.', 'Readiness : Ready = সক্রিয় থাকলে বিল করা যায়। Pending = Service Value দিন।'),
                    t('First a Service Sub Category of type Membership Services must exist (Service Operations > Service Setup).', 'আগে Membership Services টাইপের একটি Service Sub Category থাকতে হবে (Service Operations > Service Setup)।'),
                    t('A service that is on a job card is not deleted : make it Inactive.', 'জব কার্ডে থাকা সার্ভিস মোছা যায় না : Inactive করুন।'),
                    t('There is no Restore here : the service comes back with its card.', 'এখানে Restore নেই : সার্ভিস তার কার্ডের সাথে ফেরে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal. Save makes the service\'s income ledger and expense ledger.', 'জার্নাল নেই। Save করলে সার্ভিসের আয় লেজার ও ব্যয় লেজার তৈরি হয়।')
                ]
            },

            //===================================================
            // 4. Membership Status (enrol)
            //===================================================
            {
                key:'membership-status',

                icon:'fas fa-user-check',

                art:'people',

                title:t('Membership Status', 'মেম্বারশিপ স্ট্যাটাস (Membership Status)'),

                where:'Membership Management > Membership Assignment > Membership Status',

                summary:t(
                    'Enrolling a bike into a card, and the register of every membership with its status, its free services and its certificate.',
                    'বাইককে কার্ডে এনরোল করা, এবং প্রতিটি মেম্বারশিপের অবস্থা, ফ্রি সার্ভিস ও সার্টিফিকেটসহ রেজিস্টার।'),

                steps:
                [
                    t('Open Membership Status and press Add.', 'Membership Status খুলে Add চাপুন।'),
                    t('Inbound : pick the Sold Bike (Chassis); the customer and the bike fill in.', 'Inbound : Sold Bike (Chassis) বাছুন; গ্রাহক ও বাইকের তথ্য বসে যায়।'),
                    t('Outside : pick the Customer and give the Model and the Chassis No.', 'Outside : Customer বাছুন এবং Model ও Chassis No দিন।'),
                    t('Pick the Membership Card and the Start Date. The Expiry Date and the Fee are worked out.', 'Membership Card ও Start Date বাছুন। Expiry Date ও Fee নিজে থেকে হিসাব হয়।'),
                    t('Press Save. With a fee the membership is Pending; with no fee it is Active at once.', 'Save চাপুন। ফি থাকলে মেম্বারশিপ Pending; ফি না থাকলে সাথে সাথে Active।'),
                    t('Open it and press Print for the Office Copy and the Certificate - Customer Copy.', 'এটি খুলে Office Copy ও Certificate - Customer Copy-র জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('Tabs : All Memberships, Pending, Active, Expired, Suspended, Cancelled.', 'ট্যাব : All Memberships, Pending, Active, Expired, Suspended, Cancelled।'),
                    t('List : Add, Refresh, Restore, Print (the list, or Excel), History; filter All Membership Cards; search.', 'তালিকা : Add, Refresh, Restore, Print (তালিকা বা Excel), History; ফিল্টার All Membership Cards; সার্চ।'),
                    t('Form : Save or Update, Clear, Print (saved and not Cancelled); Change Status with Status Reason.', 'ফর্ম : Save বা Update, Clear, Print (Save হওয়া ও Cancelled নয়); Status Reason-সহ Change Status।'),
                    t('Service Schedule tab (read only) : Taken, In Job, Remaining, Lapsed, Next Free Service.', 'Service Schedule ট্যাব (শুধু দেখার) : Taken, In Job, Remaining, Lapsed, Next Free Service।')
                ],

                rules:
                [
                    t('One open membership (Pending, Active or Suspended) per chassis.', 'প্রতি চেসিসে একটি খোলা মেম্বারশিপ (Pending, Active বা Suspended)।'),
                    t('A Complimentary card is only for a bike sold by us (Inbound). An Outside bike takes a Paid card.', 'Complimentary কার্ড শুধু আমাদের বিক্রি করা বাইকের (Inbound)। Outside বাইক Paid কার্ড নেয়।'),
                    t('The card must be Active with an Active policy. Expiry Date = Start Date + validity, less one day.', 'কার্ড Active ও Active পলিসিসহ হতে হবে। Expiry Date = Start Date + মেয়াদ, এক দিন কম।'),
                    t('A Pending membership becomes Active when its fee is collected on Membership Fees Collection.', 'Pending মেম্বারশিপ Membership Fees Collection-এ ফি সংগ্রহ হলে Active হয়।'),
                    t('Change by hand : Pending to Cancelled; Active to Suspended or Cancelled; Suspended to Active or Cancelled. Suspended and Cancelled need a reason.', 'হাতে পরিবর্তন : Pending থেকে Cancelled; Active থেকে Suspended বা Cancelled; Suspended থেকে Active বা Cancelled। Suspended ও Cancelled-এ কারণ লাগে।'),
                    t('Expired is set by the system after the Expiry Date. To renew, enroll the bike again.', 'Expiry Date-এর পরে সিস্টেম Expired করে। নবায়নের জন্য বাইক আবার এনরোল করুন।'),
                    t('Edit : a Pending membership can be changed in full; after that only the status and the Remarks.', 'Edit : Pending মেম্বারশিপ পুরো বদলানো যায়; এরপর শুধু অবস্থা ও Remarks।'),
                    t('Delete : only a Pending membership whose fee is not collected. One given with a sale is never deleted : cancel it.', 'Delete : শুধু ফি সংগ্রহ না হওয়া Pending মেম্বারশিপ। বিক্রির সাথে দেওয়া মেম্বারশিপ কখনো মোছা যায় না : Cancel করুন।'),
                    t('A Cancelled membership has no certificate to print.', 'Cancelled মেম্বারশিপের সার্টিফিকেট প্রিন্ট হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : the fee is posted when it is collected.', 'কিছু নয় : ফি সংগ্রহের সময় পোস্ট হয়।')
                ]
            },

            //===================================================
            // 5. Membership Fees Collection
            //===================================================
            {
                key:'membership-fees-collection',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('Membership Fees Collection', 'মেম্বারশিপ ফি সংগ্রহ (Membership Fees Collection)'),

                where:'Membership Management > Membership Assignment > Membership Fees Collection',

                summary:t(
                    'Collecting the fee of a membership enrolled by hand, and cancelling or refunding it. Its number starts with MFC.',
                    'হাতে এনরোল করা মেম্বারশিপের ফি সংগ্রহ, এবং তা বাতিল বা ফেরত। নম্বর শুরু হয় MFC দিয়ে।'),

                steps:
                [
                    t('Open Membership Fees Collection. The fees still due are on the To Collect tab.', 'Membership Fees Collection খুলুন। বকেয়া ফি To Collect ট্যাবে থাকে।'),
                    t('Press Collect on the row.', 'সারিতে Collect চাপুন।'),
                    t('Pick the Receipt Mode and the Account, give the Amount and press Add.', 'Receipt Mode ও Account বেছে Amount দিন এবং Add চাপুন।'),
                    t('Press Collect. The membership becomes Active.', 'Collect চাপুন। মেম্বারশিপ Active হয়।')
                ],

                controls:
                [
                    t('Tabs : To Collect, Collected, Refunded, Cancelled, All. Tools : Enroll (opens Membership Status), Refresh.', 'ট্যাব : To Collect, Collected, Refunded, Cancelled, All। টুল : Enroll (Membership Status খোলে), Refresh।'),
                    t('Collect : on a fee To Collect that is not past its expiry. Needs Add.', 'Collect : মেয়াদ পার না হওয়া To Collect ফিতে। Add অনুমতি লাগে।'),
                    t('Cancel the collection : on the latest collected fee, not used, while the membership is Active or Suspended. Needs Cancel.', 'Cancel the collection : সর্বশেষ সংগৃহীত, অব্যবহৃত ফিতে, মেম্বারশিপ Active বা Suspended থাকাকালে। Cancel অনুমতি লাগে।'),
                    t('Refund : on the latest collected fee, not used, when the membership is already Cancelled. Needs Refund.', 'Refund : সর্বশেষ সংগৃহীত, অব্যবহৃত ফিতে, মেম্বারশিপ আগেই Cancelled হলে। Refund অনুমতি লাগে।'),
                    t('Why no action, History : explain a row and show what was done.', 'Why no action, History : সারির ব্যাখ্যা ও কী করা হয়েছে দেখায়।')
                ],

                rules:
                [
                    t('The fee is collected in full, one membership at a time, in your own branch.', 'ফি পুরোটা সংগ্রহ হয়, একবারে একটি মেম্বারশিপ, নিজের শাখায়।'),
                    t('Modes : Cash, Bank, Check, MFS, POS. An MFS or POS charge is paid by the customer on top.', 'মোড : Cash, Bank, Check, MFS, POS। MFS বা POS চার্জ গ্রাহক আলাদাভাবে দেন।'),
                    t('An expired membership takes no collection : cancel it on Membership Status and enroll again.', 'মেয়াদ শেষ মেম্বারশিপে সংগ্রহ হয় না : Membership Status-এ Cancel করে আবার এনরোল করুন।'),
                    t('Cancel and Refund need a reason of at least 5 characters. A refund is the full fee.', 'Cancel ও Refund-এ কমপক্ষে ৫ অক্ষরের কারণ লাগে। ফেরত পুরো ফির।'),
                    t('A used membership (a free service claimed, or a member discount on a sales invoice) : its fee is no longer cancelled or refunded.', 'ব্যবহৃত মেম্বারশিপ (ফ্রি সার্ভিস নেওয়া, বা সেলস ইনভয়েসে মেম্বার ডিসকাউন্ট) : তার ফি আর বাতিল বা ফেরত হয় না।'),
                    t('A refund goes to the customer\'s ledger : pay the cash out by a Payment Voucher.', 'ফেরত গ্রাহকের লেজারে যায় : নগদ Payment Voucher দিয়ে দিন।'),
                    t('A fee charged on a sales invoice is not handled here : cancel or return the invoice.', 'সেলস ইনভয়েসে ধরা ফি এখানে হয় না : ইনভয়েস Cancel বা Return করুন।')
                ],

                switches:
                [
                    t('Receipt Voucher multi-mode switch : ON = several receipt modes in one collection. OFF = one mode.', 'Receipt Voucher multi-mode সুইচ : ON = এক সংগ্রহে একাধিক রিসিট মোড। OFF = একটি মোড।')
                ],

                posts:
                [
                    t('Collect : a Receipt Voucher. Debit the cash, bank, MFS or POS account; Credit Membership Fees of the card.', 'Collect : একটি Receipt Voucher। ক্যাশ, ব্যাংক, MFS বা POS হিসাব ডেবিট; কার্ডের Membership Fees ক্রেডিট।'),
                    t('Cancel the collection : the Receipt Voucher is cancelled; the membership goes back to Pending.', 'Cancel the collection : Receipt Voucher বাতিল হয়; মেম্বারশিপ Pending-এ ফেরে।'),
                    t('Refund : a Journal Voucher. Debit Membership Fees of the card; Credit the customer.', 'Refund : একটি Journal Voucher। কার্ডের Membership Fees ডেবিট; গ্রাহক ক্রেডিট।')
                ]
            },

            //===================================================
            // 6. Membership on the bike sale
            //===================================================
            {
                key:'membership-on-sale',

                icon:'fas fa-motorcycle',

                art:'bike',

                title:t('Card with the Bike Sale', 'বাইক বিক্রির সাথে কার্ড (Sales Invoice - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB > Membership',

                inFlow:false,

                summary:t(
                    'The salesman picks a card for the bike on the sales invoice. The fee is collected with the invoice and the card starts on the delivery of the bike.',
                    'সেলসম্যান সেলস ইনভয়েসে বাইকের জন্য কার্ড বাছেন। ফি ইনভয়েসের সাথে সংগ্রহ হয় এবং বাইক ডেলিভারিতে কার্ড শুরু হয়।'),

                steps:
                [
                    t('On Sales Invoice - MB add the bike and press the Membership chip on its line.', 'Sales Invoice - MB-তে বাইক যোগ করে তার লাইনে Membership চিপ চাপুন।'),
                    t('Pick a card (or No card) and press Apply.', 'একটি কার্ড (বা No card) বেছে Apply চাপুন।'),
                    t('A paid card adds its Card Fee to the invoice as Membership Fees.', 'Paid কার্ড তার Card Fee ইনভয়েসে Membership Fees হিসেবে যোগ করে।'),
                    t('Post the invoice. The membership is Pending, waiting for the delivery.', 'ইনভয়েস পোস্ট করুন। মেম্বারশিপ Pending, ডেলিভারির অপেক্ষায়।'),
                    t('Deliver the bike. The membership starts on the delivery date and becomes Active.', 'বাইক ডেলিভারি দিন। মেম্বারশিপ ডেলিভারির তারিখে শুরু হয়ে Active হয়।')
                ],

                controls:
                [
                    t('Membership chip : on each bike line with a chassis.', 'Membership চিপ : চেসিসসহ প্রতিটি বাইক লাইনে।'),
                    t('Pop-up Membership Card : No card and each card with its validity, free services, discounts and Card Fee; Close, Apply.', 'পপ-আপ Membership Card : No card এবং মেয়াদ, ফ্রি সার্ভিস, ডিসকাউন্ট ও Card Fee-সহ প্রতিটি কার্ড; Close, Apply।'),
                    t('Print of the posted invoice : also offers Membership - Office Copy and Membership Certificate - Customer Copy.', 'পোস্ট হওয়া ইনভয়েসের Print : Membership - Office Copy ও Membership Certificate - Customer Copy-ও দেয়।')
                ],

                rules:
                [
                    t('The card is optional : one card per chassis, at the Inbound fee.', 'কার্ড ঐচ্ছিক : প্রতি চেসিসে একটি কার্ড, Inbound ফিতে।'),
                    t('Membership Fees carry no VAT and no discount.', 'Membership Fees-এ VAT বা ডিসকাউন্ট নেই।'),
                    t('The fee is part of the invoice : it is collected with the invoice, not on Membership Fees Collection.', 'ফি ইনভয়েসের অংশ : ইনভয়েসের সাথে সংগ্রহ হয়, Membership Fees Collection-এ নয়।'),
                    t('Undoing the bike delivery puts the membership back to Pending.', 'বাইক ডেলিভারি ফেরালে মেম্বারশিপ Pending-এ ফেরে।'),
                    t('The card must be Active with an Active policy, and the chassis must have no open membership.', 'কার্ড Active ও Active পলিসিসহ হতে হবে, এবং চেসিসে কোনো খোলা মেম্বারশিপ থাকা চলবে না।'),
                    t('Invoice Cancel : its memberships are Cancelled and the fee is reversed.', 'ইনভয়েস Cancel : তার মেম্বারশিপ Cancelled হয় এবং ফি উল্টে যায়।'),
                    t('Sales Return : the bike\'s membership is Cancelled. An unused fee goes back to the customer\'s ledger; a used fee is not refunded.', 'Sales Return : বাইকের মেম্বারশিপ Cancelled হয়। অব্যবহৃত ফি গ্রাহকের লেজারে ফেরে; ব্যবহৃত ফি ফেরত হয় না।')
                ],

                switches:
                [
                    t('Sales Configuration > Membership Card On Bike Sale : ON = a card can be picked for each bike. OFF = the invoice offers no card; memberships are enrolled on Membership Status only.', 'Sales Configuration > Membership Card On Bike Sale : ON = প্রতি বাইকে কার্ড বাছা যায়। OFF = ইনভয়েসে কার্ড নেই; মেম্বারশিপ শুধু Membership Status-এ এনরোল হয়।')
                ],

                posts:
                [
                    t('With the invoice : Debit the customer; Credit Membership Fees of the card.', 'ইনভয়েসের সাথে : গ্রাহক ডেবিট; কার্ডের Membership Fees ক্রেডিট।'),
                    t('Sales Return with an unused fee : a Journal Voucher. Debit Membership Fees of the card; Credit the customer.', 'অব্যবহৃত ফিসহ Sales Return : একটি Journal Voucher। কার্ডের Membership Fees ডেবিট; গ্রাহক ক্রেডিট।')
                ]
            },

            //===================================================
            // 7. Free service
            //===================================================
            {
                key:'membership-free-service',

                icon:'fas fa-wrench',

                art:'parts',

                title:t('Free Service of the Card', 'কার্ডের ফ্রি সার্ভিস (Job Card Opening)'),

                where:'Service Operations > Job Cards > Job Card Opening > Membership Service',

                inFlow:false,

                summary:t(
                    'A member\'s free service is taken on the job card. It is claimed when the job card is opened and never marked by hand.',
                    'মেম্বারের ফ্রি সার্ভিস জব কার্ডে নেওয়া হয়। জব কার্ড খোলার সময় দাবি হয়, হাতে চিহ্নিত করা হয় না।'),

                steps:
                [
                    t('On Job Card Opening pick the bike. An open free service shows in the Membership Service box.', 'Job Card Opening-এ বাইক বাছুন। খোলা ফ্রি সার্ভিস Membership Service বক্সে দেখায়।'),
                    t('Pick it. The service line is Tk 0 and the Service Type becomes Membership Service.', 'এটি বাছুন। সার্ভিস লাইন ০ টাকা এবং Service Type হয় Membership Service।'),
                    t('Finish the job and the bill as usual.', 'জব ও বিল স্বাভাবিকভাবে শেষ করুন।'),
                    t('See what is taken and what is left on Membership Status > Service Schedule.', 'কী নেওয়া হয়েছে ও কী বাকি তা Membership Status > Service Schedule-এ দেখুন।')
                ],

                controls:
                [
                    t('Membership Service box on Job Card Opening : found by the chassis.', 'Job Card Opening-এর Membership Service বক্স : চেসিস দিয়ে খোঁজা হয়।'),
                    t('Service Schedule tab on Membership Status : Taken, In Job, Available, Upcoming, Lapsed, Out of Period.', 'Membership Status-এর Service Schedule ট্যাব : Taken, In Job, Available, Upcoming, Lapsed, Out of Period।')
                ],

                rules:
                [
                    t('The first free service is due on the Start Date; the next is due one interval after the day the last was taken.', 'প্রথম ফ্রি সার্ভিস Start Date-এ প্রাপ্য; পরেরটি আগেরটি নেওয়ার দিন থেকে এক ইন্টারভাল পরে।'),
                    t('A service can be taken from the Early Allowance before its due date to the Grace Period after it; then it lapses.', 'সার্ভিস প্রাপ্য তারিখের আগে Early Allowance থেকে পরে Grace Period পর্যন্ত নেওয়া যায়; এরপর বাতিল (Lapsed) হয়।'),
                    t('No free service after the expiry of the membership.', 'মেম্বারশিপের মেয়াদ শেষের পরে ফ্রি সার্ভিস নেই।'),
                    t('One free service per visit : the brand free service and the membership free service do not go on the same job card.', 'প্রতি ভিজিটে একটি ফ্রি সার্ভিস : ব্র্যান্ডের ফ্রি সার্ভিস ও মেম্বারশিপের ফ্রি সার্ভিস এক জব কার্ডে যায় না।'),
                    t('Cancelling the job card frees the service again.', 'জব কার্ড Cancel করলে সার্ভিস আবার মুক্ত হয়।'),
                    t('The card must have its Membership Service set up with a Service Value.', 'কার্ডের Membership Service ও Service Value সেটআপ থাকতে হবে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('On the Service Invoice : Debit the membership service expense; Credit the membership service income, for the Service Value.', 'Service Invoice-এ : মেম্বারশিপ সার্ভিস ব্যয় ডেবিট; মেম্বারশিপ সার্ভিস আয় ক্রেডিট, Service Value-র জন্য।')
                ]
            },

            //===================================================
            // 8. Member discount
            //===================================================
            {
                key:'member-discount',

                icon:'fas fa-percent',

                art:'accounts',

                title:t('Member Discount on the Bills', 'বিলে মেম্বার ডিসকাউন্ট'),

                where:'Service Operations > Service Invoices, and Sales Invoices - SP / AC',

                inFlow:false,

                summary:t(
                    'An Active member gets the card\'s discount by itself on the workshop bill and on the spare parts and accessories counter sales.',
                    'Active মেম্বার ওয়ার্কশপ বিলে এবং স্পেয়ার পার্টস ও অ্যাক্সেসরিজ কাউন্টার বিক্রিতে নিজে থেকেই কার্ডের ডিসকাউন্ট পান।'),

                steps:
                [
                    t('Make the job card or the invoice for the member as usual.', 'মেম্বারের জন্য জব কার্ড বা ইনভয়েস স্বাভাবিকভাবে করুন।'),
                    t('Job Card Requirements shows the expected Member Discount for each line.', 'Job Card Requirements প্রতি লাইনে প্রত্যাশিত Member Discount দেখায়।'),
                    t('The bill shows the Membership Discount; nothing is typed.', 'বিলে Membership Discount দেখায়; কিছু লিখতে হয় না।')
                ],

                controls:
                [
                    t('Membership Discount : shown on Job Card Closing, the Service Invoice and its print.', 'Membership Discount : Job Card Closing, Service Invoice ও তার প্রিন্টে দেখায়।')
                ],

                rules:
                [
                    t('The membership must be Active and inside its period on the bill date.', 'বিলের তারিখে মেম্বারশিপ Active ও মেয়াদের ভেতরে থাকতে হবে।'),
                    t('By line : service lines take the Service Charge %, parts the Spare Parts %, lubricants the Lubricant %, accessories the Accessories %. Whole taka.', 'লাইন অনুযায়ী : সার্ভিস লাইনে Service Charge %, পার্টসে Spare Parts %, লুব্রিকেন্টে Lubricant %, অ্যাক্সেসরিজে Accessories %। পূর্ণ টাকা।'),
                    t('No discount on Outside Works, on parts bought outside, on free lines, or on a line paid by a free service.', 'Outside Works, বাইরে থেকে কেনা পার্টস, ফ্রি লাইন, বা ফ্রি সার্ভিসে পরিশোধিত লাইনে ডিসকাউন্ট নেই।'),
                    t('A Service Campaign and the card never add up : the better one for each line is given.', 'Service Campaign ও কার্ড কখনো যোগ হয় না : প্রতি লাইনে যেটি ভালো সেটি দেওয়া হয়।'),
                    t('Counter sale : Sales Invoice - SP uses the Spare Parts %, Sales Invoice - AC the Accessories %. A bike sale gives no member discount.', 'কাউন্টার বিক্রি : Sales Invoice - SP-তে Spare Parts %, Sales Invoice - AC-তে Accessories %। বাইক বিক্রিতে মেম্বার ডিসকাউন্ট নেই।')
                ],

                switches:
                [
                    t('Workshop Configuration > Item Discount Allowed to Card Holders : ON = an item discount may go on top of the card\'s. OFF = only what the card gives.', 'Workshop Configuration > Item Discount Allowed to Card Holders : ON = কার্ডের ডিসকাউন্টের ওপর আইটেম ডিসকাউন্ট দেওয়া যায়। OFF = শুধু কার্ড যা দেয়।')
                ],

                posts:
                [
                    t('Workshop bill : Debit Membership Discount of the card; Credit the income ledger of the line.', 'ওয়ার্কশপ বিল : কার্ডের Membership Discount ডেবিট; লাইনের আয় লেজার ক্রেডিট।')
                ]
            }
        ]
    };
