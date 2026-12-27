//===============================================================
// Operation Guideline : Accounts & Finance (MOD-004)
//
// Written from the rules of Receipt Voucher, Payment Voucher,
// Fund Transfer, Journal Voucher, Daily Expenses, the Branch Cash
// pop-up (Daily Cash Remittance) of the sales lists, Check / MFS /
// POS / EMI Reconciliation, the Accounting Registers, the
// Financial Statements and the Accounts Setup pages, as they stood
// on 2026-12-25. When a rule or a switch of these pages changes,
// change its line here too.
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


export const ACCOUNTS_FINANCE_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-004',

        title:t('Accounts & Finance', 'হিসাব ও অর্থ (Accounts & Finance)'),

        intro:t(
            'The money work of the company : money received, money paid, transfers between the company\'s own accounts, journals, the daily expenses of a branch and the branch cash sent to the Central Cash. Then the cheques, mobile wallet and card receipts are reconciled with the bank. After the flow come the registers, the financial statements and the setup of the accounts.',
            'কোম্পানির টাকার কাজ : টাকা গ্রহণ, টাকা প্রদান, কোম্পানির নিজের হিসাবগুলোর মধ্যে স্থানান্তর, জার্নাল, শাখার দৈনিক খরচ এবং শাখার নগদ Central Cash-এ পাঠানো। এরপর চেক, মোবাইল ওয়ালেট ও কার্ডের রিসিট ব্যাংকের সাথে মেলানো হয়। ধারার পরে আছে রেজিস্টার, আর্থিক বিবরণী এবং হিসাবের সেটআপ।'),

        operations:
        [
            //===================================================
            // 1. Receipt Voucher
            //===================================================
            {
                key:'receipt-voucher',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('Receipt Voucher', 'রিসিট ভাউচার (Receipt Voucher)'),

                where:'Accounts & Finance > Voucher Management > Receipt Voucher',

                summary:t(
                    'Money received from a customer, a supplier or a general ledger head. It goes Draft, Approved, Posted. Its number starts with RV (e.g. RV-010101-2627-10-00001) and is taken on the first save.',
                    'গ্রাহক, সরবরাহকারী বা জেনারেল লেজার হেড থেকে পাওয়া টাকা। এটি Draft, Approved, Posted ধাপে চলে। নম্বর শুরু হয় RV দিয়ে (যেমন RV-010101-2627-10-00001) এবং প্রথম Save-এ নেওয়া হয়।'),

                steps:
                [
                    t('Open Receipt Voucher and press Add. Give the Voucher Date and the Detail Narration.', 'Receipt Voucher খুলে Add চাপুন। Voucher Date ও Detail Narration দিন।'),
                    t('Account Details (Credit) : pick the Ledger Type, the Account Sub-Group and the Account Ledger, give the Amount and press Add.', 'Account Details (Credit) : Ledger Type, Account Sub-Group ও Account Ledger বাছুন, Amount দিয়ে Add চাপুন।'),
                    t('Receipt Mode (Debit) : pick the mode (Cash, Bank, Check, MFS, POS) and its account, give the Amount and press Add. Balance Remaining must be 0.', 'Receipt Mode (Debit) : মোড (Cash, Bank, Check, MFS, POS) ও তার হিসাব বাছুন, Amount দিয়ে Add চাপুন। Balance Remaining ০ হতে হবে।'),
                    t('With a Check, MFS or POS row press Checkout. On the Payment Desk fill the row, press Verify Row, then Okay.', 'Check, MFS বা POS সারি থাকলে Checkout চাপুন। Payment Desk-এ সারির তথ্য দিয়ে Verify Row, তারপর Okay চাপুন।'),
                    t('Press Save. The voucher is a Draft.', 'Save চাপুন। ভাউচার Draft হয়।'),
                    t('Open the draft and press Approve. Then open it again and press Post.', 'Draft খুলে Approve চাপুন। তারপর আবার খুলে Post চাপুন।'),
                    t('Press Print for the Receipt Voucher and the Money Receipt.', 'Receipt Voucher ও Money Receipt-এর জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range (this month at first); filters All Statuses and All Ledger Types; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; তারিখের সীমা (শুরুতে চলতি মাস); ফিল্টার All Statuses ও All Ledger Types; সারি View, Edit, Delete।'),
                    t('Draft and Approved vouchers always show, whatever the date range. A search ignores the date range.', 'Draft ও Approved ভাউচার তারিখের সীমা যাই হোক সবসময় দেখায়। সার্চ তারিখের সীমা মানে না।'),
                    t('Form, by status : new = Save or Checkout, Clear. Draft = Update, Approve, Edit. Approved = Post, Return, Print. Posted = Cancel, Print. Cancelled = Print.', 'ফর্ম, অবস্থা অনুযায়ী : নতুন = Save বা Checkout, Clear। Draft = Update, Approve, Edit। Approved = Post, Return, Print। Posted = Cancel, Print। Cancelled = Print।'),
                    t('Return : sends an Approved voucher back to Draft. Nothing is posted.', 'Return : Approved ভাউচারকে Draft-এ ফেরায়। কিছু পোস্ট হয় না।'),
                    t('Cancel : pop-up Cancel Voucher with Cancel Date and Reason, both required; Keep Voucher or Cancel Voucher.', 'Cancel : Cancel Voucher পপ-আপে Cancel Date ও Reason, দুটোই আবশ্যক; Keep Voucher বা Cancel Voucher।'),
                    t('Payment Desk : Check needs Check No, Check Date and Issuing Bank. MFS needs Transaction ID. POS needs Card and Card Number (Last Four Digits). MFS and POS also take Charge %, Charge Amount and Charge Borne By.', 'Payment Desk : Check-এ Check No, Check Date ও Issuing Bank লাগে। MFS-এ Transaction ID লাগে। POS-এ Card ও Card Number (Last Four Digits) লাগে। MFS ও POS-এ Charge %, Charge Amount ও Charge Borne By-ও দেওয়া যায়।'),
                    t('Associate Branch : shown only in a Corporate Office branch, on a Customer row. It names the branch that holds the customer\'s due. Due By Branch shows the due of each branch.', 'Associate Branch : শুধু Corporate Office শাখায়, Customer সারিতে দেখায়। গ্রাহকের বকেয়া যে শাখায় সেটি এখানে দিতে হয়। Due By Branch প্রতি শাখার বকেয়া দেখায়।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete. Approve, Post, Return, Cancel and Print have no separate permission.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে। Approve, Post, Return, Cancel ও Print-এর আলাদা অনুমতি নেই।')
                ],

                rules:
                [
                    t('Only a Draft is edited or deleted. A Posted voucher is cancelled from its own page. A Cancelled voucher is never reopened.', 'শুধু Draft সম্পাদনা বা মোছা যায়। Posted ভাউচার তার নিজের পেজ থেকে Cancel হয়। Cancelled ভাউচার আর খোলা যায় না।'),
                    t('The branch is your login branch. The date must fall in an Open financial year. A draft moved to another month or year takes a new number.', 'শাখা আপনার লগইন শাখা। তারিখ Open আর্থিক বছরের ভেতরে হতে হবে। Draft অন্য মাস বা বছরে সরালে নতুন নম্বর নেয়।'),
                    t('One Ledger Type per voucher : Customer, Supplier or General Ledger. Several rows on one side need a single row on the other side.', 'প্রতি ভাউচারে একটি Ledger Type : Customer, Supplier বা General Ledger। এক পাশে একাধিক সারি হলে অন্য পাশে একটি সারি থাকতে হবে।'),
                    t('Amounts are whole taka, more than 0. Debit and credit must be equal. Detail Narration is required.', 'টাকার অঙ্ক পূর্ণ টাকায়, ০-র বেশি। ডেবিট ও ক্রেডিট সমান হতে হবে। Detail Narration আবশ্যক।'),
                    t('A cash, bank, MFS, POS or EMI ledger is not credited here : use Fund Transfer. A ledger made by another module is posted only by its own module.', 'ক্যাশ, ব্যাংক, MFS, POS বা EMI লেজার এখানে ক্রেডিট হয় না : Fund Transfer ব্যবহার করুন। অন্য মডিউলের তৈরি লেজার শুধু সেই মডিউলই পোস্ট করে।'),
                    t('The money account must be active and a Collection account. Cash is of your own branch; a bank, MFS or POS account of your branch or one not kept for a single branch.', 'টাকার হিসাব সক্রিয় ও Collection হিসাব হতে হবে। ক্যাশ নিজের শাখার; ব্যাংক, MFS বা POS হিসাব নিজের শাখার বা যেটি এক শাখার জন্য নির্দিষ্ট নয়।'),
                    t('EMI is not taken here : it is taken only on the Sales Invoice.', 'EMI এখানে নেওয়া হয় না : শুধু Sales Invoice-এ নেওয়া হয়।'),
                    t('A customer\'s due is received in the branch that holds it. A Corporate Office branch receives it for that branch by choosing the Associate Branch. An advance (no due anywhere) is accepted.', 'গ্রাহকের বকেয়া যে শাখায় আছে সেখানেই গ্রহণ হয়। Corporate Office শাখা Associate Branch বেছে সেই শাখার পক্ষে গ্রহণ করে। অগ্রিম (কোথাও বকেয়া নেই) গ্রহণ হয়।'),
                    t('The page asks before taking more than the due, or when a cheque of the customer is still in hand.', 'বকেয়ার বেশি নিলে, বা গ্রাহকের চেক এখনো হাতে থাকলে পেজ আগে জিজ্ঞেস করে।'),
                    t('A voucher with only Check rows is posted on Approve.', 'শুধু Check সারির ভাউচার Approve-এই পোস্ট হয়।'),
                    t('Cancel is refused while a cheque of it is Deposited, Cleared or Dishonoured, or an MFS, POS or EMI receipt of it is Settled or Rejected : undo it in its reconciliation first.', 'ভাউচারের চেক Deposited, Cleared বা Dishonoured থাকলে, অথবা তার MFS, POS বা EMI রিসিট Settled বা Rejected থাকলে Cancel হয় না : আগে তার রিকনসিলিয়েশনে Undo করুন।'),
                    t('The Cancel Date is not before the voucher date and must be in an Open financial year.', 'Cancel Date ভাউচারের তারিখের আগে নয় এবং Open আর্থিক বছরে হতে হবে।'),
                    t('A receipt made by another page (sales invoice, booking, service invoice, membership fee, registration fee, EMI collection) shows here as Posted. It is not edited or deleted here. Cancel it from its own page, so the document and its receipt stay together.', 'অন্য পেজের তৈরি রিসিট (সেলস ইনভয়েস, বুকিং, সার্ভিস ইনভয়েস, মেম্বারশিপ ফি, রেজিস্ট্রেশন ফি, EMI কালেকশন) এখানে Posted হিসেবে দেখায়। এটি এখানে সম্পাদনা বা মোছা যায় না। তার নিজের পেজ থেকে Cancel করুন, যাতে ডকুমেন্ট ও রিসিট একসাথে থাকে।'),
                    t('Restore brings back the voucher deleted last. A Draft is not printed.', 'Restore সর্বশেষ মোছা ভাউচার ফেরায়। Draft প্রিন্ট হয় না।')
                ],

                switches:
                [
                    t('Multi Mode Receipt Voucher : ON = several receipt modes in one voucher. OFF = one mode per voucher.', 'Multi Mode Receipt Voucher : ON = এক ভাউচারে একাধিক রিসিট মোড। OFF = প্রতি ভাউচারে একটি মোড।'),
                    t('Post Receipt Voucher On Approval : ON = Approve also posts. OFF = Post is a separate step.', 'Post Receipt Voucher On Approval : ON = Approve করলেই পোস্ট হয়। OFF = Post আলাদা ধাপ।'),
                    t('Receipt Voucher : Max Lines : ON with a number = the most debit and credit rows of a voucher. OFF = no limit.', 'Receipt Voucher : Max Lines : ON ও একটি সংখ্যা = ভাউচারে সর্বোচ্চ ডেবিট ও ক্রেডিট সারি। OFF = সীমা নেই।'),
                    t('Back Dated Entry : ON = an earlier date is allowed, up to the days given (empty = no limit). OFF = no date before today.', 'Back Dated Entry : ON = আগের তারিখ দেওয়া যায়, দেওয়া দিন পর্যন্ত (ফাঁকা = সীমা নেই)। OFF = আজকের আগের তারিখ নয়।'),
                    t('Post Dated Entry : ON = a later date is allowed, up to the days given. OFF = no date after today.', 'Post Dated Entry : ON = পরের তারিখ দেওয়া যায়, দেওয়া দিন পর্যন্ত। OFF = আজকের পরের তারিখ নয়।'),
                    t('Receipt Voucher : Allow Print On Approval : ON = an Approved voucher prints. OFF = it prints only after posting.', 'Receipt Voucher : Allow Print On Approval : ON = Approved ভাউচার প্রিন্ট হয়। OFF = শুধু পোস্টের পরে প্রিন্ট হয়।'),
                    t('Money Receipt : Show Customer Charges Line : ON = the customer\'s charge shows on the Money Receipt. OFF = it is left out.', 'Money Receipt : Show Customer Charges Line : ON = গ্রাহকের চার্জ Money Receipt-এ দেখায়। OFF = বাদ থাকে।')
                ],

                posts:
                [
                    t('Post : Debit the cash, bank, MFS or POS account; Credit the customer, supplier or general ledger rows.', 'Post : ক্যাশ, ব্যাংক, MFS বা POS হিসাব ডেবিট; গ্রাহক, সরবরাহকারী বা জেনারেল লেজার সারি ক্রেডিট।'),
                    t('Charge borne by the customer (on top) : Debit the same MFS or POS account; Credit MFS or POS Charges Recovery.', 'গ্রাহকের বহন করা চার্জ (ওপরে) : একই MFS বা POS হিসাব ডেবিট; MFS বা POS Charges Recovery ক্রেডিট।'),
                    t('Expected MFS or POS charge, when its payable ledger is set in Posting Setup : Debit MFS or POS Charges; Credit MFS or POS Charges Payable. The settlement clears it.', 'প্রত্যাশিত MFS বা POS চার্জ, Posting Setup-এ তার Payable লেজার দেওয়া থাকলে : MFS বা POS Charges ডেবিট; MFS বা POS Charges Payable ক্রেডিট। সেটেলমেন্টে এটি মিটে যায়।'),
                    t('A Check row posts nothing : the cheque waits as Pending in Check Reconciliation.', 'Check সারি কিছু পোস্ট করে না : চেক Check Reconciliation-এ Pending হিসেবে অপেক্ষা করে।'),
                    t('An Associate Branch row is credited in that branch\'s books; the Inter-Branch Current Account keeps both branches balanced.', 'Associate Branch সারি সেই শাখার বইয়ে ক্রেডিট হয়; Inter-Branch Current Account দুই শাখার হিসাব মিলিয়ে রাখে।'),
                    t('Cancel : reversing entries dated the Cancel Date; its cheques become Cancelled.', 'Cancel : Cancel Date-এর তারিখে উল্টো এন্ট্রি; তার চেকগুলো Cancelled হয়।')
                ]
            },

            //===================================================
            // 2. Payment Voucher
            //===================================================
            {
                key:'payment-voucher',

                icon:'fas fa-money-bill-transfer',

                art:'bank',

                title:t('Payment Voucher', 'পেমেন্ট ভাউচার (Payment Voucher)'),

                where:'Accounts & Finance > Voucher Management > Payment Voucher',

                summary:t(
                    'Money paid to a supplier, a customer or a general ledger head. It goes Draft, Approved, Posted. Its number starts with PV. Central payments are made from a Corporate Office branch.',
                    'সরবরাহকারী, গ্রাহক বা জেনারেল লেজার হেডকে দেওয়া টাকা। এটি Draft, Approved, Posted ধাপে চলে। নম্বর শুরু হয় PV দিয়ে। কেন্দ্রীয় পেমেন্ট Corporate Office শাখা থেকে হয়।'),

                steps:
                [
                    t('Open Payment Voucher and press Add. Give the Voucher Date and the Detail Narration.', 'Payment Voucher খুলে Add চাপুন। Voucher Date ও Detail Narration দিন।'),
                    t('Pay To (Debit) : pick the Ledger Type, the Account Sub-Group and the Account Ledger, give the Amount and press Add.', 'Pay To (Debit) : Ledger Type, Account Sub-Group ও Account Ledger বাছুন, Amount দিয়ে Add চাপুন।'),
                    t('In a Corporate Office branch pick the Associate Branch : the branch this payment is for.', 'Corporate Office শাখায় Associate Branch বাছুন : যে শাখার জন্য এই পেমেন্ট।'),
                    t('Payment Mode (Credit) : pick the mode (Cash, Bank, Check, MFS) and its account, give the Amount and press Add.', 'Payment Mode (Credit) : মোড (Cash, Bank, Check, MFS) ও তার হিসাব বাছুন, Amount দিয়ে Add চাপুন।'),
                    t('With a Check or MFS row press Checkout, fill the row on the Payment Desk, press Verify Row, then Okay.', 'Check বা MFS সারি থাকলে Checkout চাপুন, Payment Desk-এ সারির তথ্য দিয়ে Verify Row, তারপর Okay চাপুন।'),
                    t('Press Save, then Approve, then Post.', 'Save, তারপর Approve, তারপর Post চাপুন।'),
                    t('Press Print for the Payment Voucher, the Payment Slip and the Cheque.', 'Payment Voucher, Payment Slip ও Cheque-এর জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; filters All Statuses and All Ledger Types; column Reference; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; তারিখের সীমা; ফিল্টার All Statuses ও All Ledger Types; কলাম Reference; সারি View, Edit, Delete।'),
                    t('Form, by status : new = Save or Checkout, Clear. Draft = Update, Approve, Edit. Approved = Post, Return, Print. Posted = Cancel, Print. Cancelled = Print.', 'ফর্ম, অবস্থা অনুযায়ী : নতুন = Save বা Checkout, Clear। Draft = Update, Approve, Edit। Approved = Post, Return, Print। Posted = Cancel, Print। Cancelled = Print।'),
                    t('Payment Desk, Check : Check No (check book) from the unused leaves of the bank account, or typed when the account has no book; Check Date; Pay To (name on check).', 'Payment Desk, Check : ব্যাংক হিসাবের অব্যবহৃত পাতা থেকে Check No (check book), বই না থাকলে হাতে লেখা; Check Date; Pay To (name on check)।'),
                    t('Payment Desk, MFS : Transaction ID (required), Payee Wallet No, Charge %, Charge Amount, Charge Borne By (Company or Payee).', 'Payment Desk, MFS : Transaction ID (আবশ্যক), Payee Wallet No, Charge %, Charge Amount, Charge Borne By (Company বা Payee)।'),
                    t('Cancel : pop-up Cancel Voucher with Cancel Date and Reason, both required.', 'Cancel : Cancel Voucher পপ-আপে Cancel Date ও Reason, দুটোই আবশ্যক।'),
                    t('Permissions : the same as the Receipt Voucher.', 'অনুমতি : Receipt Voucher-এর মতোই।')
                ],

                rules:
                [
                    t('The status, number, date, whole taka, one Ledger Type and balance rules are the same as the Receipt Voucher.', 'অবস্থা, নম্বর, তারিখ, পূর্ণ টাকা, একটি Ledger Type ও ব্যালেন্সের নিয়ম Receipt Voucher-এর মতোই।'),
                    t('The money account must be active and a Payment account. A cash, bank, MFS, POS or EMI ledger is not paid here : use Fund Transfer.', 'টাকার হিসাব সক্রিয় ও Payment হিসাব হতে হবে। ক্যাশ, ব্যাংক, MFS, POS বা EMI লেজার এখানে পরিশোধ হয় না : Fund Transfer ব্যবহার করুন।'),
                    t('In a Corporate Office branch a Supplier or Customer row must name its Associate Branch. A General Ledger row may stay This branch (own cost).', 'Corporate Office শাখায় Supplier বা Customer সারিতে Associate Branch দিতেই হবে। General Ledger সারি This branch (own cost) থাকতে পারে।'),
                    t('The Associate Branch is used in a Corporate Office branch only. The page asks before paying more than the due.', 'Associate Branch শুধু Corporate Office শাখায় ব্যবহার হয়। বকেয়ার বেশি পরিশোধের আগে পেজ জিজ্ঞেস করে।'),
                    t('A cheque must be an unused leaf of the bank account\'s check books. When choosing another leaf is off, only the next leaf is taken.', 'চেক অবশ্যই ব্যাংক হিসাবের চেক বইয়ের অব্যবহৃত পাতা হতে হবে। অন্য পাতা বাছা বন্ধ থাকলে শুধু পরের পাতাটি নেওয়া হয়।'),
                    t('A payment made by another page (payroll, registration, ownership transfer, tax token renewal, VAT payment) shows its source in Reference. It opens in View only : it is not edited, deleted, returned or cancelled here. Change it from that page.', 'অন্য পেজের তৈরি পেমেন্ট (পে-রোল, রেজিস্ট্রেশন, মালিকানা বদল, ট্যাক্স টোকেন নবায়ন, VAT পেমেন্ট) Reference-এ তার উৎস দেখায়। এটি শুধু View-তে খোলে : এখানে সম্পাদনা, মোছা, Return বা Cancel হয় না। সেই পেজ থেকে বদলান।'),
                    t('Cancel is refused when a cheque of the voucher is already Cleared : reverse the clearing first.', 'ভাউচারের কোনো চেক Cleared হয়ে গেলে Cancel হয় না : আগে ক্লিয়ারিং উল্টান।'),
                    t('Deleting a draft frees its cheque leaves. Cancel makes them Void.', 'Draft মুছলে তার চেকের পাতা মুক্ত হয়। Cancel করলে সেগুলো Void হয়।')
                ],

                switches:
                [
                    t('Multi Mode Payment Voucher : ON = several payment modes in one voucher. OFF = one mode per voucher.', 'Multi Mode Payment Voucher : ON = এক ভাউচারে একাধিক পেমেন্ট মোড। OFF = প্রতি ভাউচারে একটি মোড।'),
                    t('Post Payment Voucher On Approval : ON = Approve also posts. OFF = Post is a separate step.', 'Post Payment Voucher On Approval : ON = Approve করলেই পোস্ট হয়। OFF = Post আলাদা ধাপ।'),
                    t('Supplier And Customer Payments From Corporate Branch Only : ON = a branch that is not a Corporate Office pays General Ledger heads only. OFF = every branch pays suppliers, customers and General Ledger heads.', 'Supplier And Customer Payments From Corporate Branch Only : ON = Corporate Office নয় এমন শাখা শুধু General Ledger হেড পরিশোধ করে। OFF = প্রতিটি শাখা সরবরাহকারী, গ্রাহক ও General Ledger হেড পরিশোধ করে।'),
                    t('Payment Voucher : Max Lines : ON with a number = the most rows of a voucher. OFF = no limit.', 'Payment Voucher : Max Lines : ON ও একটি সংখ্যা = ভাউচারে সর্বোচ্চ সারি। OFF = সীমা নেই।'),
                    t('Back Dated Entry and Post Dated Entry : the same as the Receipt Voucher, with their own switches.', 'Back Dated Entry ও Post Dated Entry : Receipt Voucher-এর মতোই, নিজস্ব সুইচে।'),
                    t('Payment Voucher : Allow Print On Approval : ON = an Approved voucher prints. OFF = it prints only after posting.', 'Payment Voucher : Allow Print On Approval : ON = Approved ভাউচার প্রিন্ট হয়। OFF = শুধু পোস্টের পরে প্রিন্ট হয়।'),
                    t('Payment Slip : Show Charges Line : ON = the charge shows on the Payment Slip. OFF = it is left out.', 'Payment Slip : Show Charges Line : ON = চার্জ Payment Slip-এ দেখায়। OFF = বাদ থাকে।'),
                    t('Check Leaf : Allow Choosing Another Leaf : ON = any unused leaf may be picked. OFF = only the next leaf.', 'Check Leaf : Allow Choosing Another Leaf : ON = যেকোনো অব্যবহৃত পাতা বাছা যায়। OFF = শুধু পরের পাতা।')
                ],

                posts:
                [
                    t('Post : Debit the supplier, customer or general ledger rows; Credit the cash, bank or MFS account.', 'Post : সরবরাহকারী, গ্রাহক বা জেনারেল লেজার সারি ডেবিট; ক্যাশ, ব্যাংক বা MFS হিসাব ক্রেডিট।'),
                    t('MFS charge borne by the company : Debit MFS Charges; Credit the MFS account. A charge borne by the payee posts nothing.', 'কোম্পানির বহন করা MFS চার্জ : MFS Charges ডেবিট; MFS হিসাব ক্রেডিট। প্রাপকের বহন করা চার্জে কিছু পোস্ট হয় না।'),
                    t('A Check row posts nothing : the cheque waits as Pending in Check Reconciliation and its leaf is Issued.', 'Check সারি কিছু পোস্ট করে না : চেক Check Reconciliation-এ Pending থাকে এবং তার পাতা Issued হয়।'),
                    t('An Associate Branch row is debited in that branch\'s books; the Inter-Branch Current Account keeps both branches balanced.', 'Associate Branch সারি সেই শাখার বইয়ে ডেবিট হয়; Inter-Branch Current Account দুই শাখার হিসাব মিলিয়ে রাখে।'),
                    t('Cancel : reversing entries dated the Cancel Date.', 'Cancel : Cancel Date-এর তারিখে উল্টো এন্ট্রি।')
                ]
            },

            //===================================================
            // 3. Fund Transfer
            //===================================================
            {
                key:'fund-transfer',

                icon:'fas fa-right-left',

                art:'branches',

                title:t('Fund Transfer', 'ফান্ড ট্রান্সফার (Fund Transfer)'),

                where:'Accounts & Finance > Voucher Management > Fund Transfer',

                summary:t(
                    'Moving money between the company\'s own cash, bank and MFS accounts, of any branch. It goes Draft, Approved, Posted. Its number starts with FT.',
                    'কোম্পানির নিজের ক্যাশ, ব্যাংক ও MFS হিসাবের মধ্যে, যেকোনো শাখার, টাকা স্থানান্তর। এটি Draft, Approved, Posted ধাপে চলে। নম্বর শুরু হয় FT দিয়ে।'),

                steps:
                [
                    t('Open Fund Transfer and press Add. Give the Voucher Date and the Detail Narration.', 'Fund Transfer খুলে Add চাপুন। Voucher Date ও Detail Narration দিন।'),
                    t('Transfer To (Debit) : pick the Account Type, the Account Sub-Group and the Account (any branch), give the Amount and press Add.', 'Transfer To (Debit) : Account Type, Account Sub-Group ও Account (any branch) বাছুন, Amount দিয়ে Add চাপুন।'),
                    t('Transfer From (Credit) : pick the Account Type and the Account, and give the Amount. A bank account needs the Method : Bank Transfer or Cheque. An MFS account needs the Transaction ID.', 'Transfer From (Credit) : Account Type ও Account বাছুন, Amount দিন। ব্যাংক হিসাবে Method লাগে : Bank Transfer বা Cheque। MFS হিসাবে Transaction ID লাগে।'),
                    t('For a cheque fill Cheque Details : Cheque No, Cheque Date, Charge.', 'চেকের জন্য Cheque Details দিন : Cheque No, Cheque Date, Charge।'),
                    t('Press Save, then Approve, then Post.', 'Save, তারপর Approve, তারপর Post চাপুন।'),
                    t('Press Print for the Fund Transfer voucher and the Fund Transfer Advice.', 'Fund Transfer ভাউচার ও Fund Transfer Advice-এর জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; filters All Statuses and All Transfers (From Cash, From Bank, From MFS); rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; তারিখের সীমা; ফিল্টার All Statuses ও All Transfers (From Cash, From Bank, From MFS); সারি View, Edit, Delete।'),
                    t('Form, by status : new = Save, Clear. Draft = Update, Approve, Edit. Approved = Post, Return, Print. Posted = Cancel, Print. Cancelled = Print.', 'ফর্ম, অবস্থা অনুযায়ী : নতুন = Save, Clear। Draft = Update, Approve, Edit। Approved = Post, Return, Print। Posted = Cancel, Print। Cancelled = Print।'),
                    t('Current Balance : shown for the picked account. A Petty Cash account also shows its Limit and Can take.', 'Current Balance : বাছা হিসাবের জন্য দেখায়। Petty Cash হিসাবে তার Limit ও Can take-ও দেখায়।'),
                    t('Charge / Notes : the bank or MFS charge of a From row and its notes.', 'Charge / Notes : From সারির ব্যাংক বা MFS চার্জ ও নোট।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('Account types : Cash, Bank, MFS. From : the cash of your own branch; a bank or MFS account of your branch or one not kept for a single branch. To : an account of any branch.', 'হিসাবের ধরন : Cash, Bank, MFS। From : নিজের শাখার ক্যাশ; নিজের শাখার বা এক শাখার জন্য নির্দিষ্ট নয় এমন ব্যাংক বা MFS হিসাব। To : যেকোনো শাখার হিসাব।'),
                    t('Several From accounts need a single To account, or one From account goes to several To accounts. From and To totals must be equal.', 'একাধিক From হিসাব হলে একটি To হিসাব, অথবা একটি From হিসাব থেকে একাধিক To হিসাব। From ও To-র মোট সমান হতে হবে।'),
                    t('The same account is not used twice, and not on both sides.', 'একই হিসাব দুবার, বা দুই পাশে ব্যবহার হয় না।'),
                    t('A charge is only on a Bank or MFS From row, from 0 to the amount, in whole taka. The company pays it on top.', 'চার্জ শুধু Bank বা MFS From সারিতে, ০ থেকে অঙ্ক পর্যন্ত, পূর্ণ টাকায়। কোম্পানি এটি ওপরে দেয়।'),
                    t('A Petty Cash account may not go above its Petty Cash Limit : a transfer that takes it higher is refused on Post.', 'Petty Cash হিসাব তার Petty Cash Limit-এর ওপরে যেতে পারে না : বেশি করে দেওয়া ট্রান্সফার Post-এ প্রত্যাখ্যাত হয়।'),
                    t('A cheque of a fund transfer is posted at once : it does not wait in Check Reconciliation.', 'ফান্ড ট্রান্সফারের চেক সাথে সাথে পোস্ট হয় : Check Reconciliation-এ অপেক্ষা করে না।'),
                    t('Only a Draft is edited or deleted. Cancel needs Cancel Date and Reason, and makes the cheque leaves Void.', 'শুধু Draft সম্পাদনা বা মোছা যায়। Cancel-এ Cancel Date ও Reason লাগে, এবং চেকের পাতা Void হয়।'),
                    t('A Draft is not printed. The Fund Transfer Advice has a Sender Copy and a Receiver Copy.', 'Draft প্রিন্ট হয় না। Fund Transfer Advice-এ Sender Copy ও Receiver Copy থাকে।')
                ],

                switches:
                [
                    t('Multi Mode Fund Transfer : ON = several From or To rows. OFF = one From and one To per transfer.', 'Multi Mode Fund Transfer : ON = একাধিক From বা To সারি। OFF = প্রতি ট্রান্সফারে একটি From ও একটি To।'),
                    t('Post Fund Transfer On Approval : ON = Approve also posts. OFF = Post is a separate step.', 'Post Fund Transfer On Approval : ON = Approve করলেই পোস্ট হয়। OFF = Post আলাদা ধাপ।'),
                    t('Fund Transfer : Max Lines : ON with a number = the most rows of a transfer. OFF = no limit.', 'Fund Transfer : Max Lines : ON ও একটি সংখ্যা = ট্রান্সফারে সর্বোচ্চ সারি। OFF = সীমা নেই।'),
                    t('Back Dated Entry and Post Dated Entry : ON = earlier or later dates allowed, up to the days given. OFF = today only on that side.', 'Back Dated Entry ও Post Dated Entry : ON = আগের বা পরের তারিখ দেওয়া যায়, দেওয়া দিন পর্যন্ত। OFF = সেই দিকে শুধু আজ।'),
                    t('Fund Transfer : Allow Print On Approval : ON = an Approved transfer prints. OFF = it prints only after posting.', 'Fund Transfer : Allow Print On Approval : ON = Approved ট্রান্সফার প্রিন্ট হয়। OFF = শুধু পোস্টের পরে প্রিন্ট হয়।'),
                    t('Fund Transfer Advice : Separate Per To Account : ON = one advice for each To account. OFF = one advice for the transfer.', 'Fund Transfer Advice : Separate Per To Account : ON = প্রতি To হিসাবে একটি অ্যাডভাইস। OFF = পুরো ট্রান্সফারে একটি অ্যাডভাইস।')
                ],

                posts:
                [
                    t('Post : Debit each To account; Credit each From account.', 'Post : প্রতিটি To হিসাব ডেবিট; প্রতিটি From হিসাব ক্রেডিট।'),
                    t('Charge of a From row : Debit Bank Charges or MFS Charges; Credit that From account.', 'From সারির চার্জ : Bank Charges বা MFS Charges ডেবিট; সেই From হিসাব ক্রেডিট।'),
                    t('Cancel : reversing entries dated the Cancel Date.', 'Cancel : Cancel Date-এর তারিখে উল্টো এন্ট্রি।')
                ]
            },

            //===================================================
            // 4. Journal Voucher
            //===================================================
            {
                key:'journal-voucher',

                icon:'fas fa-book',

                art:'terms',

                title:t('Journal Voucher', 'জার্নাল ভাউচার (Journal Voucher)'),

                where:'Accounts & Finance > Voucher Management > Journal Voucher',

                summary:t(
                    'An entry with no money account : an adjustment between customers, suppliers and general ledger heads. It goes Draft, Approved, Posted. Its number starts with JV.',
                    'টাকার হিসাব ছাড়া এন্ট্রি : গ্রাহক, সরবরাহকারী ও জেনারেল লেজার হেডের মধ্যে সমন্বয়। এটি Draft, Approved, Posted ধাপে চলে। নম্বর শুরু হয় JV দিয়ে।'),

                steps:
                [
                    t('Open Journal Voucher and press Add. Give the Voucher Date and the Detail Narration.', 'Journal Voucher খুলে Add চাপুন। Voucher Date ও Detail Narration দিন।'),
                    t('Debit card : pick the Ledger Type, the Account Sub-Group and the Account Ledger, give the Amount and press Add.', 'Debit কার্ড : Ledger Type, Account Sub-Group ও Account Ledger বাছুন, Amount দিয়ে Add চাপুন।'),
                    t('Credit card : add the credit rows the same way, until the group shows Balanced.', 'Credit কার্ড : একইভাবে ক্রেডিট সারি যোগ করুন, যতক্ষণ না গ্রুপ Balanced দেখায়।'),
                    t('Press Save, then Approve, then Post. Press Print for the Journal Voucher.', 'Save, তারপর Approve, তারপর Post চাপুন। Journal Voucher-এর জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; filters All Statuses and All Ledger Types (Supplier, Customer, General Ledger, Mixed); rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; তারিখের সীমা; ফিল্টার All Statuses ও All Ledger Types (Supplier, Customer, General Ledger, Mixed); সারি View, Edit, Delete।'),
                    t('Form, by status : new = Save, Clear. Draft = Update, Approve, Edit. Approved = Post, Return, Print. Posted = Cancel, Print. Cancelled = Print.', 'ফর্ম, অবস্থা অনুযায়ী : নতুন = Save, Clear। Draft = Update, Approve, Edit। Approved = Post, Return, Print। Posted = Cancel, Print। Cancelled = Print।'),
                    t('Transaction Summary : each group with Balanced or its open balance, the Total and the Balance Remaining.', 'Transaction Summary : প্রতিটি গ্রুপ Balanced বা তার খোলা ব্যালেন্সসহ, Total ও Balance Remaining।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('A row takes a Supplier, a Customer or a General Ledger only.', 'সারিতে শুধু Supplier, Customer বা General Ledger নেওয়া যায়।'),
                    t('A cash, bank, MFS, POS or EMI ledger is not used here : use Receipt, Payment or Fund Transfer.', 'ক্যাশ, ব্যাংক, MFS, POS বা EMI লেজার এখানে ব্যবহার হয় না : Receipt, Payment বা Fund Transfer ব্যবহার করুন।'),
                    t('A ledger made by another module (stock, sales and the like) is posted only by its own module.', 'অন্য মডিউলের তৈরি লেজার (স্টক, বিক্রি ইত্যাদি) শুধু সেই মডিউলই পোস্ট করে।'),
                    t('Debit rows come first. A group is several debits with one credit, or one debit with several credits. Debit and credit of each group must be equal.', 'ডেবিট সারি আগে। একটি গ্রুপ হলো একাধিক ডেবিট ও একটি ক্রেডিট, অথবা একটি ডেবিট ও একাধিক ক্রেডিট। প্রতি গ্রুপের ডেবিট ও ক্রেডিট সমান হতে হবে।'),
                    t('Amounts are whole taka, more than 0. Detail Narration is required.', 'টাকার অঙ্ক পূর্ণ টাকায়, ০-র বেশি। Detail Narration আবশ্যক।'),
                    t('Only a Draft is edited or deleted. Cancel needs Cancel Date and Reason.', 'শুধু Draft সম্পাদনা বা মোছা যায়। Cancel-এ Cancel Date ও Reason লাগে।')
                ],

                switches:
                [
                    t('Multi Group Journal Voucher : ON = several balanced groups in one voucher. OFF = one group per voucher.', 'Multi Group Journal Voucher : ON = এক ভাউচারে একাধিক ব্যালেন্সড গ্রুপ। OFF = প্রতি ভাউচারে একটি গ্রুপ।'),
                    t('Post Journal Voucher On Approval : ON = Approve also posts. OFF = Post is a separate step.', 'Post Journal Voucher On Approval : ON = Approve করলেই পোস্ট হয়। OFF = Post আলাদা ধাপ।'),
                    t('Journal Voucher : Max Lines : ON with a number = the most rows of a voucher. OFF = no limit.', 'Journal Voucher : Max Lines : ON ও একটি সংখ্যা = ভাউচারে সর্বোচ্চ সারি। OFF = সীমা নেই।'),
                    t('Back Dated Entry and Post Dated Entry : ON = earlier or later dates allowed, up to the days given. OFF = today only on that side.', 'Back Dated Entry ও Post Dated Entry : ON = আগের বা পরের তারিখ দেওয়া যায়, দেওয়া দিন পর্যন্ত। OFF = সেই দিকে শুধু আজ।'),
                    t('Journal Voucher : Allow Print On Approval : ON = an Approved voucher prints. OFF = it prints only after posting.', 'Journal Voucher : Allow Print On Approval : ON = Approved ভাউচার প্রিন্ট হয়। OFF = শুধু পোস্টের পরে প্রিন্ট হয়।')
                ],

                posts:
                [
                    t('Post : for each group, Debit its debit rows; Credit its credit rows.', 'Post : প্রতি গ্রুপে তার ডেবিট সারি ডেবিট; তার ক্রেডিট সারি ক্রেডিট।'),
                    t('Cancel : reversing entries dated the Cancel Date.', 'Cancel : Cancel Date-এর তারিখে উল্টো এন্ট্রি।')
                ]
            },

            //===================================================
            // 5. Daily Expenses
            //===================================================
            {
                key:'daily-expenses',

                icon:'fas fa-receipt',

                art:'workspace',

                title:t('Daily Expenses', 'দৈনিক খরচ (Daily Expenses)'),

                where:'Accounts & Finance > Voucher Management > Daily Expenses',

                summary:t(
                    'The small expenses of a branch, paid from its Petty Cash. A Draft is saved first; Approve posts it. Its number starts with DEX.',
                    'শাখার ছোট খরচ, তার Petty Cash থেকে পরিশোধ। আগে Draft সেভ হয়; Approve করলে পোস্ট হয়। নম্বর শুরু হয় DEX দিয়ে।'),

                steps:
                [
                    t('Open Daily Expenses and press Add. Give the Expense Date and the Detail Narration.', 'Daily Expenses খুলে Add চাপুন। Expense Date ও Detail Narration দিন।'),
                    t('Pay To : Expense Head : pick the Expense Head, give the Amount and Spent On, and press Add. Repeat for each head.', 'Pay To : Expense Head : Expense Head বাছুন, Amount ও Spent On দিয়ে Add চাপুন। প্রতিটি হেডের জন্য আবার করুন।'),
                    t('Press Save. The entry is a Draft.', 'Save চাপুন। এন্ট্রি Draft হয়।'),
                    t('Press Approve. The expense is posted and the Petty Cash goes down.', 'Approve চাপুন। খরচ পোস্ট হয় এবং Petty Cash কমে।')
                ],

                controls:
                [
                    t('List (your working branch only) : Add, Refresh; date range; filter All Statuses (Draft, Posted, Cancelled); the Petty Cash name and its balance on the toolbar.', 'তালিকা (শুধু আপনার কাজের শাখা) : Add, Refresh; তারিখের সীমা; ফিল্টার All Statuses (Draft, Posted, Cancelled); টুলবারে Petty Cash-এর নাম ও ব্যালেন্স।'),
                    t('Rows : View and History always; Edit, Approve, Delete on a Draft; Cancel on a Posted entry.', 'সারি : View ও History সবসময়; Draft-এ Edit, Approve, Delete; Posted এন্ট্রিতে Cancel।'),
                    t('Form : Payment Mode : Petty Cash shows the account, the total and the Current Balance, read only. Save or Update, Approve, Clear; Cancel Voucher on a Posted entry.', 'ফর্ম : Payment Mode : Petty Cash-এ হিসাব, মোট ও Current Balance শুধু দেখায়। Save বা Update, Approve, Clear; Posted এন্ট্রিতে Cancel Voucher।'),
                    t('Permissions : Add, Update, Delete, Approve and Cancel each need their own permission on Daily Expenses. Without it the action is refused.', 'অনুমতি : Add, Update, Delete, Approve ও Cancel প্রতিটিতে Daily Expenses-এর নিজস্ব অনুমতি লাগে। না থাকলে কাজটি প্রত্যাখ্যাত হয়।')
                ],

                rules:
                [
                    t('The branch must have a Petty Cash account : one active cash account with the Petty Cash tick. Without it Add is off.', 'শাখার একটি Petty Cash হিসাব থাকতে হবে : Petty Cash টিক দেওয়া একটি সক্রিয় ক্যাশ হিসাব। না থাকলে Add বন্ধ থাকে।'),
                    t('Only expense heads are offered : active general ledgers whose Account Class has the Statement Type Expense.', 'শুধু খরচের হেড আসে : সক্রিয় জেনারেল লেজার, যার Account Class-এর Statement Type হলো Expense।'),
                    t('The Expense Date is not in the future. Amounts are whole taka. Spent On is required for each head. At most 30 heads in one entry.', 'Expense Date ভবিষ্যতের নয়। অঙ্ক পূর্ণ টাকায়। প্রতি হেডে Spent On আবশ্যক। এক এন্ট্রিতে সর্বোচ্চ ৩০টি হেড।'),
                    t('A Draft may be more than the Petty Cash balance. Approve refuses it : send money to the Petty Cash first by a Fund Transfer.', 'Draft Petty Cash ব্যালেন্সের বেশি হতে পারে। Approve তা প্রত্যাখ্যান করে : আগে Fund Transfer দিয়ে Petty Cash-এ টাকা পাঠান।'),
                    t('A Draft is changed only in its own branch and its date stays in the same month. For another month delete the draft and add a new entry.', 'Draft শুধু নিজের শাখায় বদলানো যায় এবং তার তারিখ একই মাসে থাকে। অন্য মাসের জন্য Draft মুছে নতুন এন্ট্রি দিন।'),
                    t('A Posted entry is not changed or deleted : cancel it with a reason. A Draft is deleted, not cancelled.', 'Posted এন্ট্রি বদলানো বা মোছা যায় না : কারণসহ Cancel করুন। Draft মোছা হয়, Cancel নয়।'),
                    t('There is no Return, no Restore and no print on this page.', 'এই পেজে Return, Restore বা প্রিন্ট নেই।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Approve : Debit each expense head; Credit the Petty Cash, for the total.', 'Approve : প্রতিটি খরচের হেড ডেবিট; মোট অঙ্কে Petty Cash ক্রেডিট।'),
                    t('Cancel : reversing entries; the money is back in the Petty Cash.', 'Cancel : উল্টো এন্ট্রি; টাকা Petty Cash-এ ফেরে।')
                ]
            },

            //===================================================
            // 6. Daily Cash Remittance
            //===================================================
            {
                key:'daily-cash-remittance',

                icon:'fas fa-vault',

                art:'company',

                title:t('Daily Cash Remittance', 'দৈনিক নগদ জমা (Branch Cash > Transfer Now)'),

                where:'Sales Operations > Sales Invoices - MB / SP / AC and Service Invoices (list) > Cash button',

                summary:t(
                    'The cash a branch collects is sent to the Central Cash every day. It is done from the Cash button of the sales lists and makes a posted Fund Transfer.',
                    'শাখার সংগৃহীত নগদ প্রতিদিন Central Cash-এ পাঠানো হয়। এটি বিক্রির তালিকার Cash বাটন থেকে হয় এবং একটি পোস্ট হওয়া Fund Transfer তৈরি করে।'),

                steps:
                [
                    t('On the sales invoice list press the Cash button. The Branch Cash pop-up opens.', 'সেলস ইনভয়েসের তালিকায় Cash বাটন চাপুন। Branch Cash পপ-আপ খোলে।'),
                    t('Read Cash In Hand, Collected Today, Remitted Today and Earlier Days Pending.', 'Cash In Hand, Collected Today, Remitted Today ও Earlier Days Pending দেখুন।'),
                    t('Under Remit To Central Cash pick From : Branch Cash and give the Amount (Tk), or use Full Cash, Earlier Days or Today\'s Collection.', 'Remit To Central Cash-এ From : Branch Cash বাছুন এবং Amount (Tk) দিন, অথবা Full Cash, Earlier Days বা Today\'s Collection ব্যবহার করুন।'),
                    t('Press Transfer Now and confirm. The Fund Transfer is posted at once.', 'Transfer Now চেপে নিশ্চিত করুন। Fund Transfer সাথে সাথে পোস্ট হয়।')
                ],

                controls:
                [
                    t('Cash button : shows the branch cash; red while sales are blocked.', 'Cash বাটন : শাখার নগদ দেখায়; বিক্রি বন্ধ থাকলে লাল।'),
                    t('Pop-up : Sales Blocked, Sales Open or Remittance Check Off; By Source, By User (Cash Taken By), By Sales Person; May Stay At Branch; Note.', 'পপ-আপ : Sales Blocked, Sales Open বা Remittance Check Off; By Source, By User (Cash Taken By), By Sales Person; May Stay At Branch; Note।'),
                    t('Transfer Now : needs the Add permission on the Fund Transfer page. Seeing the figures needs no extra permission.', 'Transfer Now : Fund Transfer পেজের Add অনুমতি লাগে। হিসাব দেখতে আলাদা অনুমতি লাগে না।')
                ],

                rules:
                [
                    t('Branch cash = the active Collection cash accounts of the branch, other than the Central Cash.', 'শাখার নগদ = শাখার সক্রিয় Collection ক্যাশ হিসাব, Central Cash ছাড়া।'),
                    t('The Central Cash is the one cash account with the Central Cash tick. Without it nothing can be remitted.', 'Central Cash হলো Central Cash টিক দেওয়া একটিই ক্যাশ হিসাব। এটি না থাকলে কিছু জমা দেওয়া যায় না।'),
                    t('The amount is whole taka, more than 0, and not more than the balance of the chosen cash account.', 'অঙ্ক পূর্ণ টাকায়, ০-র বেশি, এবং বাছা ক্যাশ হিসাবের ব্যালেন্সের বেশি নয়।'),
                    t('The transfer is dated today and shows in the Fund Transfer list as Posted. It is cancelled there like any fund transfer.', 'ট্রান্সফারের তারিখ আজ এবং এটি Fund Transfer তালিকায় Posted হিসেবে দেখায়। অন্য ফান্ড ট্রান্সফারের মতো সেখান থেকেই Cancel হয়।'),
                    t('Earlier Days Pending = the cash of the days before today that is not yet sent to the Central Cash.', 'Earlier Days Pending = আজকের আগের দিনগুলোর নগদ, যা এখনো Central Cash-এ পাঠানো হয়নি।')
                ],

                switches:
                [
                    t('Sales Configuration > Daily Cash Remittance Required - MB : ON = a new Sales Invoice - MB is refused while Earlier Days Pending is above the amount that may stay (the Value; empty = nothing may stay). OFF = never blocked; the button still shows the figures.', 'Sales Configuration > Daily Cash Remittance Required - MB : ON = Earlier Days Pending শাখায় রাখার অনুমোদিত অঙ্কের (Value; ফাঁকা = কিছুই রাখা যাবে না) বেশি হলে নতুন Sales Invoice - MB প্রত্যাখ্যাত হয়। OFF = কখনো বন্ধ হয় না; বাটন তবু হিসাব দেখায়।'),
                    t('Sales Configuration > Daily Cash Remittance Required - SP : the same for Sales Invoices - SP. It also blocks the workshop : new job cards, job card work, the job bill and the Service Cafe sale.', 'Sales Configuration > Daily Cash Remittance Required - SP : Sales Invoices - SP-এর জন্য একই। এটি ওয়ার্কশপও বন্ধ করে : নতুন জব কার্ড, জব কার্ডের কাজ, জব বিল ও Service Cafe বিক্রি।'),
                    t('Sales Configuration > Daily Cash Remittance Required - AC : the same for Sales Invoices - AC.', 'Sales Configuration > Daily Cash Remittance Required - AC : Sales Invoices - AC-এর জন্য একই।')
                ],

                posts:
                [
                    t('Transfer Now : a Fund Transfer. Debit the Central Cash; Credit the branch cash account.', 'Transfer Now : একটি Fund Transfer। Central Cash ডেবিট; শাখার ক্যাশ হিসাব ক্রেডিট।'),
                    t('The Inter-Branch Current Account keeps the branch and the Corporate Office balanced.', 'Inter-Branch Current Account শাখা ও Corporate Office-এর হিসাব মিলিয়ে রাখে।')
                ]
            },

            //===================================================
            // 7. Check Reconciliation
            //===================================================
            {
                key:'check-reconciliation',

                icon:'fas fa-money-check',

                art:'cheques',

                title:t('Check Reconciliation', 'চেক রিকনসিলিয়েশন (Check Reconciliations)'),

                where:'Accounts & Finance > Accounts Reconciliation > Check Reconciliations',

                summary:t(
                    'The cheques of posted Receipt and Payment Vouchers. A received cheque is deposited, then cleared or dishonoured. An issued cheque is cleared or made void. The money is posted only when the cheque clears.',
                    'পোস্ট হওয়া Receipt ও Payment Voucher-এর চেক। পাওয়া চেক জমা হয়, তারপর Cleared বা Dishonoured হয়। দেওয়া চেক Cleared বা Void হয়। চেক ক্লিয়ার হলে তবেই টাকা পোস্ট হয়।'),

                steps:
                [
                    t('Open Check Reconciliations. Received Checks and Issued Checks are two tabs.', 'Check Reconciliations খুলুন। Received Checks ও Issued Checks দুটি ট্যাব।'),
                    t('Press Clearing to open the Check Clearing Center and pick the mode : Deposit, Clearing or Dishonour.', 'Clearing চেপে Check Clearing Center খুলুন এবং মোড বাছুন : Deposit, Clearing বা Dishonour।'),
                    t('Deposit : give the Deposit Date, add the Pending cheques, pick Deposit Into and press Deposit. A Bank Deposit Slip is made.', 'Deposit : Deposit Date দিন, Pending চেক যোগ করুন, Deposit Into বেছে Deposit চাপুন। একটি Bank Deposit Slip তৈরি হয়।'),
                    t('Clearing : give the Clearing Date, add the Deposited cheques (or the Pending issued cheques), give any Bank Charges and press Clear.', 'Clearing : Clearing Date দিন, Deposited চেক (বা Pending দেওয়া চেক) যোগ করুন, Bank Charges থাকলে দিয়ে Clear চাপুন।'),
                    t('Dishonour : give the Dishonour Date and the Dishonour Reason, add the Deposited cheques, give the Bank Charges and press Dishonour.', 'Dishonour : Dishonour Date ও Dishonour Reason দিন, Deposited চেক যোগ করুন, Bank Charges দিয়ে Dishonour চাপুন।'),
                    t('A dishonoured cheque is put in again with Re-present on its row, then deposited again.', 'Dishonoured চেক তার সারির Re-present দিয়ে আবার আনা হয়, তারপর আবার জমা হয়।')
                ],

                controls:
                [
                    t('List : Refresh, Clearing, Activity history; date range; Status (Open, Pending, Deposited, Cleared, Dishonoured or Void, All); All Branches.', 'তালিকা : Refresh, Clearing, Activity history; তারিখের সীমা; Status (Open, Pending, Deposited, Cleared, Dishonoured বা Void, All); All Branches।'),
                    t('Rows : Print and Check history always; Undo deposit on Deposited; Undo clearing on Cleared; Re-present and Undo dishonour on Dishonoured; Void check on a Pending issued cheque; Undo void on Void.', 'সারি : Print ও Check history সবসময়; Deposited-এ Undo deposit; Cleared-এ Undo clearing; Dishonoured-এ Re-present ও Undo dishonour; Pending দেওয়া চেকে Void check; Void-এ Undo void।'),
                    t('Void Check needs the Void Date and a Reason. Undo clearing and Undo dishonour need the Reversal Date and a reason.', 'Void Check-এ Void Date ও Reason লাগে। Undo clearing ও Undo dishonour-এ Reversal Date ও কারণ লাগে।'),
                    t('Center : Available Checks with Add all shown; Selected Checks with Bank Charges, Recovery, Short Notes and Remove all. The cheque amount is not changed.', 'সেন্টার : Add all shown-সহ Available Checks; Bank Charges, Recovery, Short Notes ও Remove all-সহ Selected Checks। চেকের অঙ্ক বদলানো যায় না।'),
                    t('Recover Charges From Customer : a tick on the Dishonour mode, ON each time. ON = the bank charge is charged to the customer.', 'Recover Charges From Customer : Dishonour মোডের টিক, প্রতিবার ON থাকে। ON = ব্যাংক চার্জ গ্রাহকের ওপর ধরা হয়।'),
                    t('Print on a row opens every document of the cheque : the voucher, the Bank Deposit Slip, the Clearing Voucher, the Dishonour Voucher.', 'সারির Print চেকের সব ডকুমেন্ট খোলে : ভাউচার, Bank Deposit Slip, Clearing Voucher, Dishonour Voucher।')
                ],

                rules:
                [
                    t('Only cheques of a Posted voucher are listed. A post-dated cheque is not added before its date.', 'শুধু Posted ভাউচারের চেক আসে। পোস্ট-ডেটেড চেক তার তারিখের আগে যোগ হয় না।'),
                    t('Received : Pending, Deposited, then Cleared or Dishonoured. Issued : Pending, then Cleared or Void.', 'পাওয়া চেক : Pending, Deposited, তারপর Cleared বা Dishonoured। দেওয়া চেক : Pending, তারপর Cleared বা Void।'),
                    t('One Bank Deposit Slip per save, for the cheques of one branch. Its number starts with DS. A deposit posts nothing.', 'প্রতি Save-এ একটি Bank Deposit Slip, এক শাখার চেকের জন্য। নম্বর শুরু হয় DS দিয়ে। জমায় কিছু পোস্ট হয় না।'),
                    t('A received cheque clears into the bank it was deposited into; an issued cheque clears from the bank of its Payment Voucher.', 'পাওয়া চেক যে ব্যাংকে জমা হয়েছে সেখানেই ক্লিয়ার হয়; দেওয়া চেক তার Payment Voucher-এর ব্যাংক থেকে ক্লিয়ার হয়।'),
                    t('A date is never after today, and not before the voucher date, the cheque date or the deposit date. It must be in an Open financial year.', 'তারিখ কখনো আজকের পরে নয়, এবং ভাউচার, চেক বা জমার তারিখের আগে নয়। Open আর্থিক বছরে হতে হবে।'),
                    t('Bank Charges are whole taka, 0 or more. A dishonour needs a reason.', 'Bank Charges পূর্ণ টাকায়, ০ বা বেশি। Dishonour-এ কারণ লাগে।'),
                    t('Undo clearing reverses the whole clearing voucher : every cheque in it goes back.', 'Undo clearing পুরো ক্লিয়ারিং ভাউচার উল্টায় : তার সব চেক আগের অবস্থায় ফেরে।'),
                    t('A dishonoured cheque posts nothing to the customer except the recovered charge : the customer\'s due simply stays.', 'Dishonoured চেক গ্রাহকের হিসাবে আদায় করা চার্জ ছাড়া কিছু পোস্ট করে না : গ্রাহকের বকেয়া যেমন ছিল তেমনই থাকে।'),
                    t('While a cheque is Deposited, Cleared or Dishonoured its Receipt Voucher is not cancelled. A Payment Voucher with a Cleared cheque is not cancelled.', 'চেক Deposited, Cleared বা Dishonoured থাকলে তার Receipt Voucher Cancel হয় না। Cleared চেকসহ Payment Voucher Cancel হয় না।')
                ],

                switches:
                [
                    t('Multi Check Deposit / Clearing : ON = several cheques in one deposit, clearing or dishonour. OFF = one cheque at a time.', 'Multi Check Deposit / Clearing : ON = এক জমা, ক্লিয়ারিং বা Dishonour-এ একাধিক চেক। OFF = একবারে একটি চেক।'),
                    t('One Voucher Per Batch : ON = one clearing voucher per bank account for the whole save. OFF = one for each Receipt or Payment Voucher.', 'One Voucher Per Batch : ON = পুরো Save-এ প্রতি ব্যাংক হিসাবে একটি ক্লিয়ারিং ভাউচার। OFF = প্রতি Receipt বা Payment Voucher-এ একটি।')
                ],

                posts:
                [
                    t('Clear a received cheque : Debit the bank; Credit the customer rows of the Receipt Voucher.', 'পাওয়া চেক Clear : ব্যাংক ডেবিট; Receipt Voucher-এর গ্রাহক সারি ক্রেডিট।'),
                    t('Clear an issued cheque : Debit the supplier or payee rows of the Payment Voucher; Credit the bank.', 'দেওয়া চেক Clear : Payment Voucher-এর সরবরাহকারী বা প্রাপক সারি ডেবিট; ব্যাংক ক্রেডিট।'),
                    t('Bank charge : Debit Bank Charges; Credit the bank.', 'ব্যাংক চার্জ : Bank Charges ডেবিট; ব্যাংক ক্রেডিট।'),
                    t('Dishonour with recovery : Debit the customer; Credit Cheque Dishonour Charges Recovery.', 'আদায়সহ Dishonour : গ্রাহক ডেবিট; Cheque Dishonour Charges Recovery ক্রেডিট।'),
                    t('Deposit, Void, Re-present and their undo post nothing.', 'Deposit, Void, Re-present ও তাদের Undo কিছু পোস্ট করে না।')
                ]
            },

            //===================================================
            // 8. MFS / POS / EMI Reconciliation
            //===================================================
            {
                key:'mfs-pos-emi-reconciliation',

                icon:'fas fa-mobile-screen-button',

                art:'mfs',

                title:t('MFS, POS and EMI Reconciliation', 'MFS, POS ও EMI রিকনসিলিয়েশন'),

                where:'Accounts & Finance > Accounts Reconciliation > MFS Reconciliations / POS Reconciliations / EMI Reconciliations',

                summary:t(
                    'The mobile wallet, card and bank card EMI receipts of posted Receipt Vouchers. Each waits as Pending until the bank pays it : then it is settled into the linked bank account, or rejected.',
                    'পোস্ট হওয়া Receipt Voucher-এর মোবাইল ওয়ালেট, কার্ড ও ব্যাংক কার্ড EMI রিসিট। ব্যাংক টাকা না দেওয়া পর্যন্ত প্রতিটি Pending থাকে : তারপর লিংক করা ব্যাংক হিসাবে Settle হয়, অথবা Reject হয়।'),

                steps:
                [
                    t('Open the page (MFS Receipts, POS Receipts or EMI Receipts) and press Settlement to open its Settlement Center.', 'পেজ খুলুন (MFS Receipts, POS Receipts বা EMI Receipts) এবং Settlement চেপে তার Settlement Center খুলুন।'),
                    t('Settlement mode : give the Settlement Date, pick the MFS Wallet (MFS) or Settles Into (POS, EMI), and write the Detail Narration.', 'Settlement মোড : Settlement Date দিন, MFS Wallet (MFS) বা Settles Into (POS, EMI) বাছুন, এবং Detail Narration লিখুন।'),
                    t('Add the transactions from Available Transactions. Check the Charges and the Net Amount.', 'Available Transactions থেকে লেনদেন যোগ করুন। Charges ও Net Amount মিলিয়ে নিন।'),
                    t('Press Settle. A settlement voucher is posted.', 'Settle চাপুন। একটি সেটেলমেন্ট ভাউচার পোস্ট হয়।'),
                    t('A receipt that never came : use the Rejection mode with the Reject Date and the Reject Reason, then press Reject.', 'যে রিসিট কখনো আসেনি : Rejection মোডে Reject Date ও Reject Reason দিয়ে Reject চাপুন।')
                ],

                controls:
                [
                    t('List : Refresh, Settlement, Auto Log (MFS, POS), Activity history; date range; Status (Open, Pending, Settled, Rejected, Direct on MFS, All); All Branches; All Wallets or All Bank Accounts.', 'তালিকা : Refresh, Settlement, Auto Log (MFS, POS), Activity history; তারিখের সীমা; Status (Open, Pending, Settled, Rejected, MFS-এ Direct, All); All Branches; All Wallets বা All Bank Accounts।'),
                    t('Rows : Print always; Undo on a Settled or Rejected row; Transaction history.', 'সারি : Print সবসময়; Settled বা Rejected সারিতে Undo; Transaction history।'),
                    t('Undo : Reversal Date and Reason, both required; button Reverse. It reverses the whole voucher : every transaction in it goes back.', 'Undo : Reversal Date ও Reason, দুটোই আবশ্যক; বাটন Reverse। এটি পুরো ভাউচার উল্টায় : তার সব লেনদেন আগের অবস্থায় ফেরে।'),
                    t('Auto Log : the Auto Settlement Log of the last 30 days.', 'Auto Log : গত ৩০ দিনের Auto Settlement Log।'),
                    t('Print on a row : the Receipt Voucher, the Settlement Voucher (Receipt) and the Reject Voucher (Journal).', 'সারির Print : Receipt Voucher, Settlement Voucher (Receipt) ও Reject Voucher (Journal)।')
                ],

                rules:
                [
                    t('MFS : a receipt into a Merchant wallet is Pending and is settled. A receipt into a Personal wallet is Direct : it is not settled, only rejected when needed.', 'MFS : Merchant ওয়ালেটের রিসিট Pending থাকে এবং Settle হয়। Personal ওয়ালেটের রিসিট Direct : Settle হয় না, দরকার হলে শুধু Reject হয়।'),
                    t('One batch is one wallet (MFS) or one linked bank account (POS, EMI). The bank is the Linked Bank Account of the wallet or the POS / EMI account : it is not chosen.', 'এক ব্যাচে একটি ওয়ালেট (MFS) বা একটি লিংক করা ব্যাংক হিসাব (POS, EMI)। ব্যাংক হলো ওয়ালেট বা POS / EMI হিসাবের Linked Bank Account : এটি বাছা হয় না।'),
                    t('MFS charge = the MFS Charges (%) of the wallet, in whole taka. POS and EMI charge = the charge saved on the Receipt Voucher.', 'MFS চার্জ = ওয়ালেটের MFS Charges (%), পূর্ণ টাকায়। POS ও EMI চার্জ = Receipt Voucher-এ সেভ করা চার্জ।'),
                    t('A changed charge is from 0 to the amount, in whole taka, and needs a reason.', 'বদলানো চার্জ ০ থেকে অঙ্ক পর্যন্ত, পূর্ণ টাকায়, এবং কারণ লাগে।'),
                    t('The date is not before the receipt date and never after today.', 'তারিখ রিসিটের তারিখের আগে নয় এবং কখনো আজকের পরে নয়।'),
                    t('EMI here is the bank card EMI of a Sales Invoice, not In-House EMI. An EMI posted with its Sales Invoice is not rejected here : cancel the Sales Invoice instead.', 'এখানে EMI হলো Sales Invoice-এর ব্যাংক কার্ড EMI, In-House EMI নয়। Sales Invoice-এর সাথে পোস্ট হওয়া EMI এখানে Reject হয় না : বরং Sales Invoice Cancel করুন।'),
                    t('While a receipt is Settled or Rejected its Receipt Voucher is not cancelled : undo it here first.', 'রিসিট Settled বা Rejected থাকলে তার Receipt Voucher Cancel হয় না : আগে এখানে Undo করুন।'),
                    t('Auto settlement (MFS, POS) runs every night at 23:59, not on Friday or Saturday. It makes one voucher per wallet or bank and branch, as System (Auto Settlement). A receipt whose auto settlement was undone is not auto-settled again.', 'অটো সেটেলমেন্ট (MFS, POS) প্রতি রাতে ২৩:৫৯-এ চলে, শুক্র বা শনিবারে নয়। প্রতি ওয়ালেট বা ব্যাংক ও শাখায় একটি ভাউচার হয়, System (Auto Settlement) নামে। যে রিসিটের অটো সেটেলমেন্ট Undo হয়েছে তা আর অটো সেটেল হয় না।'),
                    t('EMI has no auto settlement.', 'EMI-তে অটো সেটেলমেন্ট নেই।')
                ],

                switches:
                [
                    t('Auto Settlement (MFS Reconciliation) : ON = Pending Merchant receipts are settled by themselves at night, the given working days after the receipt date (0 = same day; empty = 1). OFF = settled by hand only.', 'Auto Settlement (MFS Reconciliation) : ON = Pending Merchant রিসিট রাতে নিজে থেকেই Settle হয়, রিসিটের তারিখের পরে দেওয়া কর্মদিবসে (০ = একই দিন; ফাঁকা = ১)। OFF = শুধু হাতে Settle।'),
                    t('Auto Settlement (POS Reconciliation) : the same for Pending card receipts.', 'Auto Settlement (POS Reconciliation) : Pending কার্ড রিসিটের জন্য একই।'),
                    t('Edit Charges (MFS, POS) : ON = the charge may be changed for each transaction. OFF = the charge is fixed.', 'Edit Charges (MFS, POS) : ON = প্রতি লেনদেনে চার্জ বদলানো যায়। OFF = চার্জ নির্দিষ্ট।'),
                    t('Ask to Print after Settlement (EMI) : ON = the page asks to print the voucher after a save. OFF = no question.', 'Ask to Print after Settlement (EMI) : ON = Save-এর পরে পেজ ভাউচার প্রিন্টের কথা জিজ্ঞেস করে। OFF = জিজ্ঞেস করে না।')
                ],

                posts:
                [
                    t('Settle : Debit the linked bank (net); Debit MFS, POS or EMI Charges (the charge); Credit the wallet, POS or EMI account (gross).', 'Settle : লিংক করা ব্যাংক ডেবিট (নিট); MFS, POS বা EMI Charges ডেবিট (চার্জ); ওয়ালেট, POS বা EMI হিসাব ক্রেডিট (মোট)।'),
                    t('When the receipt already booked the expected charge : Debit MFS or POS Charges Payable instead; only the difference from the real charge goes to MFS or POS Charges.', 'রিসিট আগেই প্রত্যাশিত চার্জ ধরে থাকলে : তার বদলে MFS বা POS Charges Payable ডেবিট; প্রকৃত চার্জের সাথে শুধু পার্থক্যটি MFS বা POS Charges-এ যায়।'),
                    t('Reject : Debit the customer rows; Debit the Charges Recovery (the customer\'s charge); Credit the wallet, POS or EMI account.', 'Reject : গ্রাহক সারি ডেবিট; Charges Recovery ডেবিট (গ্রাহকের চার্জ); ওয়ালেট, POS বা EMI হিসাব ক্রেডিট।'),
                    t('Undo : reversing entries dated the Reversal Date.', 'Undo : Reversal Date-এর তারিখে উল্টো এন্ট্রি।')
                ]
            },

            //===================================================
            // 9. Accounting Registers (ledgers and auto journals)
            //===================================================
            {
                key:'accounting-registers',

                icon:'fas fa-book-open',

                art:'ledger',

                title:t('Ledger Statements and Registers', 'লেজার স্টেটমেন্ট ও রেজিস্টার'),

                where:'Accounts & Finance > Accounting Registers > Ledger Statements / Cash, Bank, MFS, POS, EMI Registers / Auto Journal Registers',

                inFlow:false,

                summary:t(
                    'Read-only books. Ledger Statements shows any ledger, with customers and suppliers. The registers are the cash book, the bank book and the wallet, card and EMI books. Auto Journal Registers shows the journals that other pages post by themselves.',
                    'শুধু দেখার বই। Ledger Statements যেকোনো লেজার দেখায়, গ্রাহক ও সরবরাহকারীসহ। রেজিস্টারগুলো হলো ক্যাশ বই, ব্যাংক বই এবং ওয়ালেট, কার্ড ও EMI বই। Auto Journal Registers অন্য পেজের নিজে থেকে পোস্ট করা জার্নাল দেখায়।'),

                steps:
                [
                    t('Open the page. In Statement Filter give From and To and pick the Branch.', 'পেজ খুলুন। Statement Filter-এ From ও To দিন এবং Branch বাছুন।'),
                    t('Pick the Ledger or Account and press Submit for its statement. With no ledger picked, Submit gives one row per ledger.', 'Ledger বা Account বেছে তার স্টেটমেন্টের জন্য Submit চাপুন। লেজার না বাছলে Submit প্রতি লেজারে একটি সারি দেয়।'),
                    t('Click a summary row to open its statement. Click a Voucher No to see the lines of that voucher under the row.', 'সারাংশের সারিতে ক্লিক করলে তার স্টেটমেন্ট খোলে। Voucher No-তে ক্লিক করলে সারির নিচে সেই ভাউচারের লাইন দেখায়।'),
                    t('Auto Journal Registers : pick a module, menu or page in Journal Sources, give From, To and the Branch.', 'Auto Journal Registers : Journal Sources-এ মডিউল, মেনু বা পেজ বাছুন, From, To ও Branch দিন।'),
                    t('Press Print. Excel is saved from the print viewer.', 'Print চাপুন। Excel প্রিন্ট ভিউয়ার থেকে সেভ হয়।')
                ],

                controls:
                [
                    t('Statement : Opening Balance, then Date, Particulars, Voucher No, Debit, Credit and the running Balance (Dr / Cr); Total and Closing Balance.', 'স্টেটমেন্ট : Opening Balance, তারপর Date, Particulars, Voucher No, Debit, Credit ও চলতি Balance (Dr / Cr); Total ও Closing Balance।'),
                    t('Bank Registers also shows the cheque number and its Status.', 'Bank Registers চেকের নম্বর ও তার Status-ও দেখায়।'),
                    t('View switches : Detail or Summary; Show cancelled vouchers; Show ledger codes; Show narration; Show zero balance ledgers; Show ledgers with no transactions.', 'ভিউ সুইচ : Detail বা Summary; Show cancelled vouchers; Show ledger codes; Show narration; Show zero balance ledgers; Show ledgers with no transactions।'),
                    t('Auto Journal Registers : each journal with its lines (Particulars, L.F., Party, Narration, Debit, Credit); a cancelled journal shows Reversed and its Reversal Entry.', 'Auto Journal Registers : প্রতিটি জার্নাল তার লাইনসহ (Particulars, L.F., Party, Narration, Debit, Credit); বাতিল জার্নালে Reversed ও তার Reversal Entry দেখায়।'),
                    t('Permissions : the page needs View; the Print button needs Print.', 'অনুমতি : পেজে View লাগে; Print বাটনে Print লাগে।')
                ],

                rules:
                [
                    t('Only posted entries show. A draft or an approved voucher has no entry yet.', 'শুধু পোস্ট হওয়া এন্ট্রি দেখায়। Draft বা Approved ভাউচারের এখনো এন্ট্রি নেই।'),
                    t('A cancelled voucher and its reversal are hidden, unless Show cancelled vouchers is on.', 'বাতিল ভাউচার ও তার উল্টো এন্ট্রি লুকানো থাকে, Show cancelled vouchers চালু না করলে।'),
                    t('Opening balance : everything before From. For an income or expense ledger it counts from the start of the financial year.', 'ওপেনিং ব্যালেন্স : From-এর আগের সবকিছু। আয় বা ব্যয়ের লেজারে আর্থিক বছরের শুরু থেকে গণনা হয়।'),
                    t('At first From is the first day of this month and To is today. One load shows 5000 rows at most; the totals still cover the whole period.', 'শুরুতে From চলতি মাসের প্রথম দিন এবং To আজ। এক লোডে সর্বোচ্চ ৫০০০ সারি দেখায়; মোট তবু পুরো সময়ের।'),
                    t('Auto Journal Registers leaves out the vouchers made by hand (Receipt, Payment, Journal, Fund Transfer). The receipt of a sales invoice shows under its invoice.', 'Auto Journal Registers হাতে করা ভাউচার (Receipt, Payment, Journal, Fund Transfer) বাদ রাখে। সেলস ইনভয়েসের রিসিট তার ইনভয়েসের নিচে দেখায়।'),
                    t('A journal under Other : its page is not linked to a source yet. Tell the administrator.', 'Other-এর নিচের জার্নাল : তার পেজ এখনো কোনো উৎসের সাথে যুক্ত নয়। অ্যাডমিনকে জানান।'),
                    t('Nothing is changed on these pages : a wrong entry is corrected on the page that made it.', 'এই পেজগুলোতে কিছু বদলানো যায় না : ভুল এন্ট্রি যে পেজ তৈরি করেছে সেখানে ঠিক করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : these are reports.', 'কিছু নয় : এগুলো রিপোর্ট।')
                ]
            },

            //===================================================
            // 10. Receivable Against Sales / Accounts Payable
            //===================================================
            {
                key:'party-dues',

                icon:'fas fa-users',

                art:'people',

                title:t('Receivable Against Sales and Accounts Payable', 'বিক্রির পাওনা ও দেনা (Receivable / Payable)'),

                where:'Accounts & Finance > Accounting Registers > Receivable Against Sales / Accounts Payable',

                inFlow:false,

                summary:t(
                    'What customers owe the company and what the company owes for its purchases, as of today or a back date, by business line.',
                    'গ্রাহকদের কাছে কোম্পানির পাওনা এবং ক্রয়ের জন্য কোম্পানির দেনা, আজকের বা আগের তারিখে, ব্যবসার লাইন অনুযায়ী।'),

                steps:
                [
                    t('Open the page and give the As On date. Pick the Branch and the Type when needed.', 'পেজ খুলে As On তারিখ দিন। দরকার হলে Branch ও Type বাছুন।'),
                    t('Receivable Against Sales : read By Customer or By Invoice. In-House EMI is on its own tab.', 'Receivable Against Sales : By Customer বা By Invoice দেখুন। In-House EMI নিজস্ব ট্যাবে।'),
                    t('Accounts Payable : read By Supplier or By Purchase.', 'Accounts Payable : By Supplier বা By Purchase দেখুন।'),
                    t('Click a name to see its bills. Press Print.', 'নামে ক্লিক করলে তার বিল দেখায়। Print চাপুন।')
                ],

                controls:
                [
                    t('By Customer : one column per type, Other, Total Due and Oldest (days). The bills show Invoice Total, Received, Due and Outstanding (days).', 'By Customer : প্রতি টাইপে একটি কলাম, Other, Total Due ও Oldest (days)। বিলে Invoice Total, Received, Due ও Outstanding (days) দেখায়।'),
                    t('By Purchase : Purchase Total, Allowance, Returned, Paid, Payable, Outstanding.', 'By Purchase : Purchase Total, Allowance, Returned, Paid, Payable, Outstanding।'),
                    t('In-House EMI tab : Financed, Principal Paid, Outstanding, Overdue, Next Due.', 'In-House EMI ট্যাব : Financed, Principal Paid, Outstanding, Overdue, Next Due।'),
                    t('Summary line : the Total first, then one figure per type.', 'সারাংশ লাইন : আগে Total, তারপর প্রতি টাইপে একটি অঙ্ক।'),
                    t('Print : shown only with the Print permission. It prints what the page shows.', 'Print : শুধু Print অনুমতি থাকলে দেখায়। পেজে যা দেখায় তা-ই প্রিন্ট হয়।')
                ],

                rules:
                [
                    t('The As On date is never after today.', 'As On তারিখ কখনো আজকের পরে নয়।'),
                    t('A Corporate Office branch sees every branch. Any other branch sees itself only.', 'Corporate Office শাখা সব শাখা দেখে। অন্য শাখা শুধু নিজেকে দেখে।'),
                    t('A receipt credits the customer\'s ledger, not one invoice. The balance is put on the invoices so that the oldest invoice is paid first.', 'রিসিট গ্রাহকের লেজারে ক্রেডিট হয়, কোনো একটি ইনভয়েসে নয়। ব্যালেন্স এমনভাবে ইনভয়েসে বসে যাতে সবচেয়ে পুরোনো ইনভয়েস আগে পরিশোধ হয়।'),
                    t('In-House EMI principal still due is taken off first and shown on its own tab. What belongs to no invoice (an opening balance, a charge) is Other.', 'বাকি থাকা In-House EMI আসল আগে আলাদা করে নিজস্ব ট্যাবে দেখানো হয়। যা কোনো ইনভয়েসের নয় (ওপেনিং ব্যালেন্স, চার্জ) তা Other।'),
                    t('Only Posted documents count. A document cancelled later is not listed. A dishonoured cheque makes its invoice due again.', 'শুধু Posted ডকুমেন্ট গণনা হয়। পরে বাতিল হওয়া ডকুমেন্ট আসে না। Dishonoured চেক তার ইনভয়েসকে আবার বকেয়া করে।'),
                    t('Receivable types : Motor Bikes, Service & Spare Parts, Accessories, Resale & Exchange.', 'পাওনার টাইপ : Motor Bikes, Service & Spare Parts, Accessories, Resale & Exchange।'),
                    t('Payable types : Motor Bikes, Spare Parts, Accessories, Service Cafe, Assets & Tools, Resale & Exchange.', 'দেনার টাইপ : Motor Bikes, Spare Parts, Accessories, Service Cafe, Assets & Tools, Resale & Exchange।'),
                    t('Returned = goods sent back against that purchase. Allowance = what the purchase\'s own voucher took off. Neither is a payment.', 'Returned = সেই ক্রয়ের বিপরীতে ফেরত পাঠানো পণ্য। Allowance = ক্রয়ের নিজের ভাউচারে যা বাদ গেছে। কোনোটিই পেমেন্ট নয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : these are reports and nothing is stored.', 'কিছু নয় : এগুলো রিপোর্ট এবং কিছু সংরক্ষণ হয় না।')
                ]
            },

            //===================================================
            // 11. Financial Statements
            //===================================================
            {
                key:'financial-statements',

                icon:'fas fa-chart-line',

                art:'financial-years',

                title:t('Financial Statements', 'আর্থিক বিবরণী (Financial Statements)'),

                where:'Accounts & Finance > Financial Statements',

                inFlow:false,

                summary:t(
                    'Nine read-only statements built from the posted entries : Trial Balance, Profit & Loss, Balance Sheet, Cash Flow Statement, Changes in Equity, Receipt & Payment Account, Daily Collection Statement, Invoice-wise Profit & Loss and Return on Investment.',
                    'পোস্ট হওয়া এন্ট্রি থেকে তৈরি নয়টি শুধু দেখার বিবরণী : Trial Balance, Profit & Loss, Balance Sheet, Cash Flow Statement, Changes in Equity, Receipt & Payment Account, Daily Collection Statement, Invoice-wise Profit & Loss ও Return on Investment।'),

                steps:
                [
                    t('Open the statement and give From and To (the Balance Sheet takes As on).', 'বিবরণী খুলে From ও To দিন (Balance Sheet-এ As on)।'),
                    t('Pick the Branch, or All Allotted Branches.', 'Branch, অথবা All Allotted Branches বাছুন।'),
                    t('Pick the view and, where offered, Compare with.', 'ভিউ বাছুন এবং যেখানে আছে সেখানে Compare with বাছুন।'),
                    t('Open a class, group or sub group to go down to the ledger. Clicking a ledger opens its statement in a new tab.', 'ক্লাস, গ্রুপ বা সাব গ্রুপ খুলে লেজার পর্যন্ত যান। লেজারে ক্লিক করলে তার স্টেটমেন্ট নতুন ট্যাবে খোলে।'),
                    t('Press Print. Excel is saved from the print viewer.', 'Print চাপুন। Excel প্রিন্ট ভিউয়ার থেকে সেভ হয়।')
                ],

                controls:
                [
                    t('Trial Balance : Six-column or Two-column; Total Dr, Total Cr and Difference (Balanced, or the amount in red).', 'Trial Balance : Six-column বা Two-column; Total Dr, Total Cr ও Difference (Balanced, অথবা লালে অঙ্ক)।'),
                    t('Profit & Loss : Vertical or T-form; Compare with None, Last year or Previous period; Business lines shows the gross profit of each line.', 'Profit & Loss : Vertical বা T-form; Compare with None, Last year বা Previous period; Business lines প্রতি লাইনের মোট লাভ দেখায়।'),
                    t('Balance Sheet : Vertical, Net assets or T-form; Compare with the same date last year or the end of the previous year.', 'Balance Sheet : Vertical, Net assets বা T-form; গত বছরের একই তারিখ বা আগের বছরের শেষের সাথে Compare।'),
                    t('Cash Flow Statement : Received, Paid and Net, by Operating, Investing and Financing.', 'Cash Flow Statement : Operating, Investing ও Financing অনুযায়ী Received, Paid ও Net।'),
                    t('Daily Collection Statement : By day or Every receipt; columns Cash, Bank, MFS, POS (card), EMI, Collected, Refunds, Net.', 'Daily Collection Statement : By day বা Every receipt; কলাম Cash, Bank, MFS, POS (card), EMI, Collected, Refunds, Net।'),
                    t('Invoice-wise Profit & Loss : tabs All, Motor Bikes, Spare Parts & Lubricants, Accessories, Resale & Exchange; filter Sales person.', 'Invoice-wise Profit & Loss : ট্যাব All, Motor Bikes, Spare Parts & Lubricants, Accessories, Resale & Exchange; ফিল্টার Sales person।'),
                    t('Return on Investment : ROI, ROCE, ROE and ROA; Period rate or Annualised.', 'Return on Investment : ROI, ROCE, ROE ও ROA; Period rate বা Annualised।'),
                    t('Permissions : each statement needs View; its Print button needs Print.', 'অনুমতি : প্রতিটি বিবরণীতে View লাগে; তার Print বাটনে Print লাগে।')
                ],

                rules:
                [
                    t('The statements go by the settings of the accounts, never by their names.', 'বিবরণী হিসাবের সেটিং অনুযায়ী চলে, কখনো নাম অনুযায়ী নয়।'),
                    t('Statement Type of the Account Class : Asset, Liability and Equity go to the Balance Sheet. Income is Sales, Cost of Goods Sold is the cost, Other Income is other income and Expense is the operating expenses of Profit & Loss.', 'Account Class-এর Statement Type : Asset, Liability ও Equity যায় Balance Sheet-এ। Income হলো Sales, Cost of Goods Sold হলো খরচমূল্য, Other Income অন্যান্য আয় এবং Expense হলো Profit & Loss-এর পরিচালন ব্যয়।'),
                    t('Business Line : set on the Account Class; a General Ledger may have its own and it wins.', 'Business Line : Account Class-এ দেওয়া; General Ledger-এর নিজস্ব থাকলে সেটিই প্রযোজ্য।'),
                    t('Cash Flow Activity of the Account Group : Operating, Investing or Financing. Fixed assets are always Investing; equity is always Financing.', 'Account Group-এর Cash Flow Activity : Operating, Investing বা Financing। স্থায়ী সম্পদ সবসময় Investing; ইকুইটি সবসময় Financing।'),
                    t('Balance sheet term of the Account Group : Current or Non-current.', 'Account Group-এর Balance sheet term : Current বা Non-current।'),
                    t('Only posted entries count. Cancelled vouchers are left out unless they are switched on.', 'শুধু পোস্ট হওয়া এন্ট্রি গণনা হয়। বাতিল ভাউচার চালু না করলে বাদ থাকে।'),
                    t('You see only the branches allotted to you.', 'আপনি শুধু আপনাকে বরাদ্দ করা শাখা দেখেন।'),
                    t('There is no year closing voucher. Income and expense count from the start of the financial year; the result of earlier years is added to Retained Earnings.', 'বছর শেষের ক্লোজিং ভাউচার নেই। আয় ও ব্যয় আর্থিক বছরের শুরু থেকে গণনা হয়; আগের বছরগুলোর ফল Retained Earnings-এ যোগ হয়।'),
                    t('Balance Sheet : the profit from the start of the year shows under Equity as Profit for the year to date.', 'Balance Sheet : বছরের শুরু থেকে লাভ Equity-র নিচে Profit for the year to date হিসেবে দেখায়।'),
                    t('Retained Earnings must have its ledger in Posting Setup, or the Trial Balance warns.', 'Posting Setup-এ Retained Earnings-এর লেজার থাকতে হবে, নইলে Trial Balance সতর্ক করে।'),
                    t('Cash Flow : cash is every cash, bank, MFS, POS and EMI ledger. A transfer between them is left out.', 'Cash Flow : ক্যাশ হলো প্রতিটি ক্যাশ, ব্যাংক, MFS, POS ও EMI লেজার। এগুলোর মধ্যে স্থানান্তর বাদ থাকে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : these are reports.', 'কিছু নয় : এগুলো রিপোর্ট।')
                ]
            },

            //===================================================
            // 12. Chart of accounts (class, group, sub group, ledger)
            //===================================================
            {
                key:'chart-of-accounts-setup',

                icon:'fas fa-sitemap',

                art:'accounts',

                title:t('Account Classes, Groups, Sub Groups and Ledgers', 'হিসাবের ক্লাস, গ্রুপ, সাব গ্রুপ ও লেজার'),

                where:'Accounts & Finance > Accounts Setup > Account Class / Account Group / Account Sub Group / General Ledgers / Chart of Accounts',

                inFlow:false,

                summary:t(
                    'The chart of accounts is built in four levels : Account Class, Account Group, Account Sub Group and General Ledger. The settings given here decide where each ledger shows on the statements.',
                    'হিসাবের চার্ট চার স্তরে তৈরি : Account Class, Account Group, Account Sub Group ও General Ledger। এখানে দেওয়া সেটিং ঠিক করে প্রতিটি লেজার বিবরণীর কোথায় দেখাবে।'),

                steps:
                [
                    t('Account Class : pick the Class Type and the Class Prefix, give the Class Name, the Statement Type and the Business Line, then Save.', 'Account Class : Class Type ও Class Prefix বাছুন, Class Name, Statement Type ও Business Line দিয়ে Save করুন।'),
                    t('Account Group : pick the Account Class, give the Group Name and the Cash Flow Activity, then Save.', 'Account Group : Account Class বাছুন, Group Name ও Cash Flow Activity দিয়ে Save করুন।'),
                    t('Account Sub Group : pick the Account Class and the Account Group, give the Sub Group Name, then Save.', 'Account Sub Group : Account Class ও Account Group বাছুন, Sub Group Name দিয়ে Save করুন।'),
                    t('General Ledgers : pick the class, the group and the sub group, give the Ledger Name, then Save.', 'General Ledgers : ক্লাস, গ্রুপ ও সাব গ্রুপ বাছুন, Ledger Name দিয়ে Save করুন।'),
                    t('Check the result on Chart of Accounts.', 'Chart of Accounts-এ ফল মিলিয়ে নিন।')
                ],

                controls:
                [
                    t('Lists : Add, Refresh, Restore, History; rows View, Edit, Delete. Forms : Save or Update, Clear.', 'তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete। ফর্ম : Save বা Update, Clear।'),
                    t('Account Class : Mode (Debit or Credit), Manual group creation, Status.', 'Account Class : Mode (Debit বা Credit), Manual group creation, Status।'),
                    t('Account Group : Manual sub groups; Balance sheet term (Current or Non-current, for an Asset or Liability class); Status.', 'Account Group : Manual sub groups; Balance sheet term (Current বা Non-current, Asset বা Liability ক্লাসের জন্য); Status।'),
                    t('Account Sub Group : Manual ledgers; Finance cost (for an Expense class); Status.', 'Account Sub Group : Manual ledgers; Finance cost (Expense ক্লাসের জন্য); Status।'),
                    t('Chart of Accounts : read only. Navigator tree, Expand all, Collapse all, search, Print (Full Chart or Current Selection), Refresh.', 'Chart of Accounts : শুধু দেখার। Navigator ট্রি, Expand all, Collapse all, সার্চ, Print (Full Chart বা Current Selection), Refresh।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('Codes are made by the system. Class Type, Class Prefix and Class Code are fixed after saving. The prefix is 2 to 5 capital letters.', 'কোড সিস্টেম তৈরি করে। Save-এর পরে Class Type, Class Prefix ও Class Code আর বদলায় না। প্রিফিক্স ২ থেকে ৫টি বড় হাতের অক্ষর।'),
                    t('Statement Type : Asset, Liability, Equity, Income, Other Income, Cost of Goods Sold or Expense. The Mode follows it : Liability, Equity, Income and Other Income are Credit; the rest are Debit.', 'Statement Type : Asset, Liability, Equity, Income, Other Income, Cost of Goods Sold বা Expense। Mode এটি অনুসরণ করে : Liability, Equity, Income ও Other Income হলো Credit; বাকিগুলো Debit।'),
                    t('The Mode of a class is not changed once it has account groups.', 'ক্লাসের অ্যাকাউন্ট গ্রুপ থাকলে তার Mode আর বদলায় না।'),
                    t('Business Line : None, Motor Bikes, Spare Parts, Accessories, Service or Resale & Exchange. A General Ledger takes As the Account Class, or its own line.', 'Business Line : None, Motor Bikes, Spare Parts, Accessories, Service বা Resale & Exchange। General Ledger নেয় As the Account Class, অথবা নিজস্ব লাইন।'),
                    t('Cash Flow Activity : Operating, Investing or Financing (Operating at first).', 'Cash Flow Activity : Operating, Investing বা Financing (শুরুতে Operating)।'),
                    t('A name is unique inside its parent. The parent is fixed after saving.', 'নাম তার ওপরের স্তরের ভেতরে আলাদা হতে হবে। Save-এর পরে ওপরের স্তর আর বদলায় না।'),
                    t('A group, sub group or ledger is added by hand only where its parent allows it (Manual group creation, Manual sub groups, Manual ledgers).', 'গ্রুপ, সাব গ্রুপ বা লেজার শুধু সেখানে হাতে যোগ হয় যেখানে তার ওপরের স্তর অনুমতি দেয় (Manual group creation, Manual sub groups, Manual ledgers)।'),
                    t('Stock, work in progress and cost of goods sold groups come from the product categories. Customer, supplier, product and service ledgers are made by their own pages.', 'স্টক, চলমান কাজ ও বিক্রীত পণ্যের ব্যয়ের গ্রুপ পণ্যের ক্যাটাগরি থেকে আসে। গ্রাহক, সরবরাহকারী, পণ্য ও সার্ভিসের লেজার তাদের নিজের পেজ তৈরি করে।'),
                    t('A class with groups, a group with sub groups and a sub group with ledgers are not deleted : delete what is under them first.', 'গ্রুপসহ ক্লাস, সাব গ্রুপসহ গ্রুপ ও লেজারসহ সাব গ্রুপ মোছা যায় না : আগে নিচের গুলো মুছুন।'),
                    t('There is no opening balance box on these pages.', 'এই পেজগুলোতে ওপেনিং ব্যালেন্সের বক্স নেই।')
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
            // 13. Money accounts, Posting Setup, Accounts Configuration
            //===================================================
            {
                key:'money-accounts-posting-setup',

                icon:'fas fa-building-columns',

                art:'card',

                title:t('Money Accounts, Posting Setup and Accounts Configuration', 'টাকার হিসাব, Posting Setup ও Accounts Configuration'),

                where:'Accounts & Finance > Accounts Setup > Cash Accounts / Bank Setup / Bank Accounts / Check Books / MFS Accounts / POS Accounts / Card Setup / Card Charges / EMI Accounts / EMI Reimbursement Schemes / Posting Setup / Accounts Configuration',

                inFlow:false,

                summary:t(
                    'The cash, bank, wallet, card and EMI accounts the vouchers use, the ledger each automatic posting goes to, and the switches of this module.',
                    'ভাউচারে ব্যবহৃত ক্যাশ, ব্যাংক, ওয়ালেট, কার্ড ও EMI হিসাব, প্রতিটি স্বয়ংক্রিয় পোস্টিং যে লেজারে যায়, এবং এই মডিউলের সুইচ।'),

                steps:
                [
                    t('Cash Accounts : pick the Branch, give the Cash Account Name and set Collection, Payment, Central Cash or Petty Cash.', 'Cash Accounts : Branch বাছুন, Cash Account Name দিন এবং Collection, Payment, Central Cash বা Petty Cash ঠিক করুন।'),
                    t('Bank Setup, then Bank Accounts : add the bank, then its account with the Branch and the account number.', 'Bank Setup, তারপর Bank Accounts : ব্যাংক যোগ করুন, তারপর Branch ও হিসাব নম্বরসহ তার হিসাব।'),
                    t('Check Books : pick the Bank Account, give the First Check No, the Leaves and Received On.', 'Check Books : Bank Account বাছুন, First Check No, Leaves ও Received On দিন।'),
                    t('MFS Accounts, POS Accounts and EMI Accounts : give the account and its Linked Bank Account.', 'MFS Accounts, POS Accounts ও EMI Accounts : হিসাব ও তার Linked Bank Account দিন।'),
                    t('Card Setup, then Card Charges : add the cards, then the Charge % of each card for a POS account.', 'Card Setup, তারপর Card Charges : কার্ড যোগ করুন, তারপর POS হিসাবের জন্য প্রতি কার্ডের Charge %।'),
                    t('Posting Setup : press Change on a purpose, pick the ledger, write the Reason and press Save change.', 'Posting Setup : কোনো পারপাসে Change চাপুন, লেজার বাছুন, Reason লিখে Save change চাপুন।'),
                    t('Accounts Configuration : turn a switch ON or OFF, give its Value, press Review changes and apply.', 'Accounts Configuration : সুইচ ON বা OFF করুন, তার Value দিন, Review changes চেপে প্রয়োগ করুন।')
                ],

                controls:
                [
                    t('Lists : Add, Refresh, Restore, History; rows View, Edit, Delete. Add and Save need Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete। Add ও Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।'),
                    t('Money account ticks : Collection account = offered on receipts. Payment account = offered on payments. Branch exclusive = only its own branch can use it.', 'টাকার হিসাবের টিক : Collection account = রিসিটে আসে। Payment account = পেমেন্টে আসে। Branch exclusive = শুধু নিজের শাখা ব্যবহার করতে পারে।'),
                    t('Cash Accounts : Central Cash, Petty Cash and Petty Cash Limit (Tk).', 'Cash Accounts : Central Cash, Petty Cash ও Petty Cash Limit (Tk)।'),
                    t('Check Books : a leaf is Unused, Issued, Cancelled, Lost or Void. Cancelled and Lost are set here on an unused leaf with a reason.', 'Check Books : পাতা Unused, Issued, Cancelled, Lost বা Void হয়। Cancelled ও Lost এখানে অব্যবহৃত পাতায় কারণসহ দেওয়া হয়।'),
                    t('Posting Setup : each purpose shows Posts to, Used by and its status; filters All, Needs attention and the group; the change needs the Update permission.', 'Posting Setup : প্রতিটি পারপাসে Posts to, Used by ও তার অবস্থা দেখায়; ফিল্টার All, Needs attention ও গ্রুপ; বদলাতে Update অনুমতি লাগে।'),
                    t('Accounts Configuration : switches grouped by page, search, tags Critical, Pending, Changed, and Reset.', 'Accounts Configuration : পেজ অনুযায়ী সাজানো সুইচ, সার্চ, ট্যাগ Critical, Pending, Changed, এবং Reset।')
                ],

                rules:
                [
                    t('A money account is itself the ledger : it sits under its fixed sub group and its code is made by the system.', 'টাকার হিসাব নিজেই লেজার : এটি তার নির্দিষ্ট সাব গ্রুপের নিচে থাকে এবং কোড সিস্টেম তৈরি করে।'),
                    t('Only one Central Cash in the company, and it must be in a Corporate Office branch. One Petty Cash per branch. One account is not both.', 'কোম্পানিতে একটিই Central Cash, এবং তা Corporate Office শাখায় হতে হবে। প্রতি শাখায় একটি Petty Cash। একই হিসাব দুটোই হয় না।'),
                    t('Petty Cash Limit is whole taka; 0 = no limit.', 'Petty Cash Limit পূর্ণ টাকায়; ০ = সীমা নেই।'),
                    t('A bank used by an account or a card is not renamed or deleted.', 'কোনো হিসাব বা কার্ডে ব্যবহৃত ব্যাংকের নাম বদলানো বা মোছা যায় না।'),
                    t('Check Books : 1 to 200 leaves; the numbers do not overlap another book of the same account. A used book is not deleted : make it Inactive.', 'Check Books : ১ থেকে ২০০ পাতা; নম্বর একই হিসাবের অন্য বইয়ের সাথে মিলে যায় না। ব্যবহৃত বই মোছা যায় না : Inactive করুন।'),
                    t('MFS Accounts : Account Type is Personal or Merchant. A Merchant wallet needs a Linked Bank Account and MFS Charges (%) above 0.', 'MFS Accounts : Account Type হলো Personal বা Merchant। Merchant ওয়ালেটে Linked Bank Account ও ০-র বেশি MFS Charges (%) লাগে।'),
                    t('POS Accounts : the Terminal Number is unique and a Linked Bank Account is required. Its charges are on Card Charges, one card once per terminal.', 'POS Accounts : Terminal Number আলাদা হতে হবে এবং Linked Bank Account আবশ্যক। তার চার্জ Card Charges-এ, প্রতি টার্মিনালে একটি কার্ড একবার।'),
                    t('EMI Accounts : one account per Platform, with a Linked Bank Account. An account used on a receipt is not deleted : make it Inactive.', 'EMI Accounts : প্রতি Platform-এ একটি হিসাব, Linked Bank Account-সহ। রিসিটে ব্যবহৃত হিসাব মোছা যায় না : Inactive করুন।'),
                    t('EMI Reimbursement Schemes : the supplier\'s share of the EMI and card charges, per Brand and Tenure, with Valid From. Two active schemes of a brand do not overlap for the same tenure.', 'EMI Reimbursement Schemes : EMI ও কার্ড চার্জে সরবরাহকারীর অংশ, Brand ও Tenure অনুযায়ী, Valid From-সহ। একই ব্র্যান্ডের দুটি সক্রিয় স্কিম একই Tenure-এ একে অপরের ওপর পড়ে না।'),
                    t('Posting Setup : one ledger per purpose, an active General Ledger under the sub group the purpose allows. The Reason is 5 to 500 characters.', 'Posting Setup : প্রতি পারপাসে একটি লেজার, পারপাসের অনুমোদিত সাব গ্রুপের নিচের একটি সক্রিয় General Ledger। Reason ৫ থেকে ৫০০ অক্ষর।'),
                    t('A changed ledger is used by new postings only; posted entries stay on the old ledger. Every change is kept in the history.', 'বদলানো লেজার শুধু নতুন পোস্টিংয়ে লাগে; পোস্ট হওয়া এন্ট্রি পুরোনো লেজারেই থাকে। প্রতিটি পরিবর্তন হিস্ট্রিতে থাকে।'),
                    t('A purpose with no ledger stops every posting that needs it : the operation page refuses and names the purpose.', 'লেজার ছাড়া পারপাস তার দরকারি সব পোস্টিং থামায় : অপারেশন পেজ প্রত্যাখ্যান করে এবং পারপাসের নাম বলে।'),
                    t('Accounts Configuration : a Critical switch needs a reason. A user with Change Configuration sends a critical change for approval; a user with Manage Configurations applies it at once. Every change is logged.', 'Accounts Configuration : Critical সুইচে কারণ লাগে। Change Configuration থাকা ব্যবহারকারী Critical পরিবর্তন অনুমোদনের জন্য পাঠান; Manage Configurations থাকা ব্যবহারকারী সাথে সাথে প্রয়োগ করেন। প্রতিটি পরিবর্তন লগ হয়।')
                ],

                switches:
                [
                    t('Low Check Leaf Warning : the number of unused leaves at which the page warns (10 at first).', 'Low Check Leaf Warning : যত অব্যবহৃত পাতা বাকি থাকলে পেজ সতর্ক করে (শুরুতে ১০)।'),
                    t('Posting Setup shows these switches, read only : Post on approval (Receipt Voucher, Payment Voucher, Journal Voucher, Fund Transfer, Purchases) and Auto settlement (MFS Reconciliation, POS Reconciliation).', 'Posting Setup এই সুইচগুলো শুধু দেখায় : Post on approval (Receipt Voucher, Payment Voucher, Journal Voucher, Fund Transfer, Purchases) ও Auto settlement (MFS Reconciliation, POS Reconciliation)।')
                ],

                posts:
                [
                    t('Nothing : it is setup. A money account becomes a ledger when it is saved.', 'কিছু নয় : এটি সেটআপ। টাকার হিসাব Save হলে লেজার হয়।')
                ]
            }
        ]
    };
