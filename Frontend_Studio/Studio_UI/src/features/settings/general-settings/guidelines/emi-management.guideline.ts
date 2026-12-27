//===============================================================
// Operation Guideline : EMI Management
//
// The module's own configuration page (EMI Configuration) finds
// its switches by the module's name, 'EMI MANAGEMENT' (its code
// differs from database to database), so the loader in
// operation-guidelines.ts is keyed by that name.
//
// Written from the rules of the In-House EMI and Credit Card EMI
// sale types of Sales Invoice - MB, EMI Agreements with the
// agreement paper, EMI Collections, EMI Claim Sheets, EMI Claim
// Collections, the take-back on Sales Return - MB, EMI Plans,
// EMI Reimbursement Schemes, EMI Configuration and EMI Dashboard,
// as they stood on 2026-12-25. When a rule or a switch of these
// pages changes, change its line here too.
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


export const EMI_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'EMI MANAGEMENT',

        title:t('EMI Management', 'ইএমআই ব্যবস্থাপনা'),

        intro:t(
            'Two kinds of installment sale. In-House EMI : the company itself finances the bike, so there is an agreement, its paper and the monthly collections. Credit Card EMI : the bank pays the company, and the bank\'s charge is claimed from the brand\'s supplier on a claim sheet. After the flow come the take-back of a bike, the setup pages and the dashboard.',
            'দুই ধরনের কিস্তির বিক্রি। In-House EMI : কোম্পানি নিজেই বাইকের টাকা কিস্তিতে নেয়, তাই চুক্তি, চুক্তিপত্র ও মাসিক কিস্তি সংগ্রহ আছে। Credit Card EMI : ব্যাংক কোম্পানিকে টাকা দেয়, আর ব্যাংকের চার্জ ক্লেইম শিটে ব্র্যান্ডের সাপ্লায়ারের কাছে দাবি করা হয়। ধারার পরে আছে বাইক টেক-ব্যাক, সেটআপ পাতা ও ড্যাশবোর্ড।'),

        operations:
        [
            //===================================================
            // 1. In-House EMI sale
            //===================================================
            {
                key:'in-house-emi-sale',

                icon:'fas fa-building-columns',

                art:'bike',

                title:t('In-House EMI Sale', 'In-House EMI বিক্রি (Sales Invoice - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB > In-House EMI',

                summary:t(
                    'The bike is sold on the company\'s own installments. The customer pays a down payment; the rest is financed on an EMI Plan. The invoice makes the EMI agreement.',
                    'বাইক কোম্পানির নিজের কিস্তিতে বিক্রি হয়। গ্রাহক ডাউন পেমেন্ট দেন; বাকি টাকা একটি EMI Plan-এ কিস্তিতে যায়। ইনভয়েস থেকেই EMI চুক্তি তৈরি হয়।'),

                steps:
                [
                    t('On Sales Invoice - MB pick the In-House EMI tab, then the customer and the bike.', 'Sales Invoice - MB-তে In-House EMI ট্যাব, তারপর গ্রাহক ও বাইক বাছুন।'),
                    t('Press EMI Terms. Pick the EMI Plan and the Months, and give the Down Payment (Tk).', 'EMI Terms চাপুন। EMI Plan ও Months বাছুন এবং Down Payment (Tk) দিন।'),
                    t('Pick Registration in the name of : Customer or Company. Press Apply.', 'Registration in the name of বাছুন : Customer বা Company। Apply চাপুন।'),
                    t('Take the down payment on Checkout. Leave the financed amount unpaid.', 'Checkout-এ ডাউন পেমেন্ট নিন। কিস্তির টাকা অপরিশোধিত রাখুন।'),
                    t('Save the invoice, then get it approved and posted. The agreement becomes Active.', 'ইনভয়েস Save করুন, তারপর অনুমোদন ও পোস্ট করান। চুক্তি Active হয়।')
                ],

                controls:
                [
                    t('In-House EMI tab : shows when Allow In-House EMI is ON. The sale type is fixed once a bike is added; press Clear to change it.', 'In-House EMI ট্যাব : Allow In-House EMI ON থাকলে আসে। বাইক যোগ করলে বিক্রির ধরন স্থির হয়; বদলাতে Clear চাপুন।'),
                    t('EMI Terms : opens after a product is added. It shows the Monthly Installment, the Financed amount, the Interest and the Amortization Schedule.', 'EMI Terms : পণ্য যোগের পরে খোলে। Monthly Installment, Financed amount, Interest ও Amortization Schedule দেখায়।'),
                    t('Print for Customer : prints the schedule from the EMI Terms pop-up.', 'Print for Customer : EMI Terms পপ-আপ থেকে শিডিউল প্রিন্ট করে।'),
                    t('Apply : saves the terms on the invoice. It is off while a problem is shown.', 'Apply : শর্তগুলো ইনভয়েসে বসায়। সমস্যা দেখালে এটি বন্ধ থাকে।')
                ],

                rules:
                [
                    t('Only motor bikes are sold on In-House EMI. A walk-in customer cannot take it.', 'শুধু মোটর বাইক In-House EMI-তে বিক্রি হয়। Walk-in গ্রাহক এটি নিতে পারেন না।'),
                    t('A customer who already owes money gets no In-House EMI until it is cleared.', 'যে গ্রাহকের আগে থেকে বকেয়া আছে তিনি তা শোধ না করা পর্যন্ত In-House EMI পান না।'),
                    t('The plan must be Active, and the months must be inside the plan\'s Least Months and Most Months.', 'প্ল্যান Active হতে হবে, এবং মাস প্ল্যানের Least Months ও Most Months-এর ভেতরে হতে হবে।'),
                    t('The down payment must reach the plan\'s least. The booking advance and the exchange value count as down payment.', 'ডাউন পেমেন্ট প্ল্যানের ন্যূনতম পরিমাণে পৌঁছাতে হবে। বুকিং অগ্রিম ও এক্সচেঞ্জ মূল্য ডাউন পেমেন্টে ধরা হয়।'),
                    t('Something must be left to finance. If nothing is left, choose Cash.', 'কিস্তিতে নেওয়ার মতো টাকা বাকি থাকতে হবে। কিছু বাকি না থাকলে Cash বাছুন।'),
                    t('No EMI row on Checkout : that row is for Credit Card EMI.', 'Checkout-এ EMI সারি চলবে না : ওই সারি Credit Card EMI-র জন্য।'),
                    t('Registration in the name of Company : the registration must be added on the invoice. Customer : the registration waits until the EMI is fully paid.', 'Registration in the name of Company : ইনভয়েসে রেজিস্ট্রেশন যোগ করতেই হবে। Customer : EMI পুরো শোধ না হওয়া পর্যন্ত রেজিস্ট্রেশন অপেক্ষায় থাকে।'),
                    t('The first installment is due one month after the invoice date, then the same day every month.', 'প্রথম কিস্তি ইনভয়েসের তারিখের এক মাস পরে, এরপর প্রতি মাসে একই দিনে।'),
                    t('Installments are whole taka, rounded up. The last installment is what is left, a little lower.', 'কিস্তি পূর্ণ টাকায়, ওপরের দিকে পূর্ণ করা। শেষ কিস্তি যা বাকি থাকে তা, একটু কম।'),
                    t('The plan\'s interest, penalty and rebate are copied onto the agreement : a later change of the plan does not touch it.', 'প্ল্যানের সুদ, জরিমানা ও রেয়াত চুক্তিতে কপি হয় : পরে প্ল্যান বদলালে চুক্তি বদলায় না।'),
                    t('Invoice Cancel : the agreement is Cancelled. It is refused once an installment is collected : cancel the EMI collections first.', 'ইনভয়েস Cancel : চুক্তি Cancelled হয়। কিস্তি সংগ্রহ হয়ে থাকলে হয় না : আগে EMI collection বাতিল করুন।')
                ],

                switches:
                [
                    t('Sales Configuration > Allow In-House EMI : ON = the invoice offers the In-House EMI tab. OFF = In-House EMI is not offered.', 'Sales Configuration > Allow In-House EMI : ON = ইনভয়েসে In-House EMI ট্যাব আসে। OFF = In-House EMI দেওয়া হয় না।'),
                    t('Agreement Paper : Signed Before Invoice Approval : ON = saving the invoice makes a Draft agreement, and the invoice is approved or posted only after its paper is Signed and Received. OFF = the agreement is made when the invoice is posted.', 'Agreement Paper : Signed Before Invoice Approval : ON = ইনভয়েস Save করলে Draft চুক্তি তৈরি হয়, এবং চুক্তিপত্র Signed and Received হওয়ার পরেই ইনভয়েস অনুমোদন বা পোস্ট হয়। OFF = ইনভয়েস পোস্ট হলে চুক্তি তৈরি হয়।')
                ],

                posts:
                [
                    t('The invoice posts as a sale. The financed amount stays on the customer\'s ledger.', 'ইনভয়েস বিক্রি হিসেবে পোস্ট হয়। কিস্তির টাকা গ্রাহকের লেজারে থাকে।'),
                    t('The agreement posts nothing. Interest and penalty become income only when they are collected.', 'চুক্তি কিছু পোস্ট করে না। সুদ ও জরিমানা সংগ্রহের সময়ই আয় হয়।')
                ]
            },

            //===================================================
            // 2. The agreement paper
            //===================================================
            {
                key:'emi-agreement-paper',

                icon:'fas fa-file-signature',

                art:'terms',

                title:t('EMI Agreement Paper', 'EMI চুক্তিপত্র (Agreement)'),

                where:'EMI Management > In-House EMI > EMI Agreements > Agreement',

                summary:t(
                    'The paper the customer signs, printed on stamp papers : the customer, the guarantor, three witnesses and the checks taken as security.',
                    'গ্রাহক যে কাগজে সই করেন, স্ট্যাম্প পেপারে ছাপা : গ্রাহক, জামিনদার, তিনজন সাক্ষী এবং জামানত হিসেবে নেওয়া চেক।'),

                steps:
                [
                    t('Open EMI Agreements. On the Agreement tab press View on the row.', 'EMI Agreements খুলুন। Agreement ট্যাবে সারিতে View চাপুন।'),
                    t('Step Customer : give the Father\'s Name, Mother\'s Name, NID No and Address.', 'ধাপ Customer : Father\'s Name, Mother\'s Name, NID No ও Address দিন।'),
                    t('Step Guarantor and step Witnesses : give the guarantor and the three witnesses.', 'ধাপ Guarantor ও ধাপ Witnesses : জামিনদার ও তিনজন সাক্ষীর তথ্য দিন।'),
                    t('Step Checks : enter each check with its type, bank, number and amount. Press Save.', 'ধাপ Checks : প্রতিটি চেক তার ধরন, ব্যাংক, নম্বর ও টাকাসহ দিন। Save চাপুন।'),
                    t('Press Print Agreement and Print Schedule. Get the paper signed.', 'Print Agreement ও Print Schedule চাপুন। কাগজে সই নিন।'),
                    t('With the signed paper and the checks in hand, press Signed and Received.', 'সই করা কাগজ ও চেক হাতে পেলে Signed and Received চাপুন।')
                ],

                controls:
                [
                    t('Agreement tab : filter All Papers, Not prepared, Prepared, Printed, Signed; search; View opens the paper.', 'Agreement ট্যাব : ফিল্টার All Papers, Not prepared, Prepared, Printed, Signed; সার্চ; View কাগজ খোলে।'),
                    t('Save or Update, Clear : on every paper except a Cancelled agreement with no check in hand. Needs Update.', 'Save বা Update, Clear : চেক হাতে নেই এমন Cancelled চুক্তি ছাড়া সব কাগজে। Update অনুমতি লাগে।'),
                    t('Print Agreement, Print Schedule : after the paper is saved.', 'Print Agreement, Print Schedule : কাগজ Save হওয়ার পরে।'),
                    t('Signed and Received : once, on a saved paper of a Draft or Active agreement. Needs Update.', 'Signed and Received : একবার, Draft বা Active চুক্তির Save হওয়া কাগজে। Update অনুমতি লাগে।'),
                    t('Pencil : a part of the paper is read only until its pencil is pressed.', 'পেন্সিল : কাগজের একটি অংশ তার পেন্সিল না চাপা পর্যন্ত শুধু দেখার।')
                ],

                rules:
                [
                    t('Save the paper before printing, and save what you typed before pressing Signed and Received.', 'প্রিন্টের আগে কাগজ Save করুন, এবং Signed and Received চাপার আগে লেখা তথ্য Save করুন।'),
                    t('Check types : Installment, Total amount, Blank signed. A check needs its number and its bank; the amount is needed unless it is Blank.', 'চেকের ধরন : Installment, Total amount, Blank signed। চেকে নম্বর ও ব্যাংক লাগে; Blank না হলে টাকাও লাগে।'),
                    t('The same check number of the same bank cannot be entered twice. At most 80 checks on one agreement.', 'একই ব্যাংকের একই চেক নম্বর দুইবার দেওয়া যায় না। এক চুক্তিতে সর্বোচ্চ ৮০টি চেক।'),
                    t('Check status : In hand, Returned, Deposited, Bounced. Changing it posts nothing.', 'চেকের অবস্থা : In hand, Returned, Deposited, Bounced। এটি বদলালে কিছু পোস্ট হয় না।'),
                    t('What the customer profile does not have yet (parents, NID, address) is saved back to it. Never for a walk-in customer.', 'গ্রাহকের প্রোফাইলে যা নেই (বাবা-মা, NID, ঠিকানা) তা সেখানে জমা হয়। Walk-in গ্রাহকের ক্ষেত্রে কখনো নয়।'),
                    t('If the draft invoice is changed, the agreement is made again and a signed paper is no longer signed : print and sign it again.', 'ড্রাফট ইনভয়েস বদলালে চুক্তি আবার তৈরি হয় এবং সই করা কাগজ আর সই করা থাকে না : আবার প্রিন্ট করে সই নিন।'),
                    t('A cancelled agreement : its paper opens only while a check is still In hand, to mark it Returned.', 'বাতিল চুক্তি : চেক In hand থাকলেই কাগজ খোলে, সেটি Returned করার জন্য।'),
                    t('The clauses come from Settings > General Settings > Terms & Conditions (EMI Agreement). Who signs for the company and the language come from EMI Configuration.', 'ধারাগুলো আসে Settings > General Settings > Terms & Conditions (EMI Agreement) থেকে। কোম্পানির পক্ষে কে সই করেন ও ভাষা আসে EMI Configuration থেকে।')
                ],

                switches:
                [
                    t('Agreement Paper : Printed Before Signed : ON = Signed and Received only after the paper was printed. OFF = without a print too.', 'Agreement Paper : Printed Before Signed : ON = কাগজ প্রিন্ট হওয়ার পরেই Signed and Received। OFF = প্রিন্ট ছাড়াও হয়।'),
                    t('Agreement Paper : Check Before Signed : ON = at least one check must be entered first. OFF = without a check too.', 'Agreement Paper : Check Before Signed : ON = আগে অন্তত একটি চেক দিতে হবে। OFF = চেক ছাড়াও হয়।'),
                    t('Agreement Paper : Guarantor Before Signed : ON = the guarantor must be entered first. OFF = without a guarantor too.', 'Agreement Paper : Guarantor Before Signed : ON = আগে জামিনদার দিতে হবে। OFF = জামিনদার ছাড়াও হয়।'),
                    t('Take Back After Missed Instalments (one switch per interest method) : ON = the paper says the bike may be taken back after this many unpaid installments in a row. OFF = no take-back clause.', 'Take Back After Missed Instalments (প্রতি সুদ পদ্ধতির জন্য একটি সুইচ) : ON = কাগজে লেখা থাকে পরপর এতগুলো কিস্তি বাকি থাকলে বাইক ফেরত নেওয়া যাবে। OFF = টেক-ব্যাকের ধারা থাকে না।'),
                    t('Agreement Paper : Word for Interest : ON = the paper uses the word in Value for interest. OFF = the plain Bangla word for interest.', 'Agreement Paper : Word for Interest : ON = কাগজে সুদের জায়গায় Value-র শব্দটি বসে। OFF = সুদের সাধারণ বাংলা শব্দ।'),
                    t('Agreement Paper : Paper Size, Blank Space at Top, Blank Space at Bottom : the paper size (Legal or A4) and the blank kept for the stamp, in mm. OFF = Legal and the normal margins.', 'Agreement Paper : Paper Size, Blank Space at Top, Blank Space at Bottom : কাগজের মাপ (Legal বা A4) এবং স্ট্যাম্পের জন্য ফাঁকা জায়গা, মিমি-তে। OFF = Legal ও সাধারণ মার্জিন।')
                ],

                posts:
                [
                    t('Nothing : the paper and its checks are records only.', 'কিছু নয় : কাগজ ও চেক শুধু রেকর্ড।')
                ]
            },

            //===================================================
            // 3. EMI Agreements (the schedule)
            //===================================================
            {
                key:'emi-agreements',

                icon:'fas fa-file-contract',

                art:'ledger',

                title:t('EMI Agreements', 'EMI চুক্তি (EMI Agreements)'),

                where:'EMI Management > In-House EMI > EMI Agreements > EMI Amortization',

                summary:t(
                    'The register of every In-House EMI agreement with its installments, month by month. Read only : the sales invoice makes it. Its number starts with EAG.',
                    'প্রতিটি In-House EMI চুক্তি ও তার মাসওয়ারি কিস্তির রেজিস্টার। শুধু দেখার : সেলস ইনভয়েস এটি তৈরি করে। নম্বর শুরু হয় EAG দিয়ে।'),

                steps:
                [
                    t('Open EMI Agreements and pick the EMI Amortization tab.', 'EMI Agreements খুলে EMI Amortization ট্যাব বাছুন।'),
                    t('Press View on a row to see the EMI Amortization Schedule.', 'সারিতে View চাপলে EMI Amortization Schedule দেখায়।'),
                    t('Press Collect to take installments, or Early Settlement when the customer pays everything now.', 'কিস্তি নিতে Collect চাপুন, অথবা গ্রাহক এখনই সব শোধ করলে Early Settlement চাপুন।'),
                    t('To give more time press Reschedule : give the New Installments (months), the First Due Date and the Reason.', 'সময় বাড়াতে Reschedule চাপুন : New Installments (months), First Due Date ও Reason দিন।')
                ],

                controls:
                [
                    t('List : Refresh, History; filter All Status, Draft, Active, Overdue, Closed, Cancelled; search; row View only.', 'তালিকা : Refresh, History; ফিল্টার All Status, Draft, Active, Overdue, Closed, Cancelled; সার্চ; সারিতে শুধু View।'),
                    t('Collect, Early Settlement : on an Active or Overdue agreement. They open EMI Collections.', 'Collect, Early Settlement : Active বা Overdue চুক্তিতে। এগুলো EMI Collections খোলে।'),
                    t('Reschedule : on an Active or Overdue agreement. Needs Update.', 'Reschedule : Active বা Overdue চুক্তিতে। Update অনুমতি লাগে।'),
                    t('Print : the agreement and its installments.', 'Print : চুক্তি ও তার কিস্তিগুলো।')
                ],

                rules:
                [
                    t('Status : Draft = waiting for the invoice to be posted. Active = running. Overdue = an installment is past its due date and not fully paid. Closed = fully paid. Cancelled.', 'অবস্থা : Draft = ইনভয়েস পোস্টের অপেক্ষায়। Active = চলমান। Overdue = কোনো কিস্তির তারিখ পার হয়েছে ও পুরো শোধ হয়নি। Closed = পুরো শোধ। Cancelled।'),
                    t('Installment status : Due, Partly Paid, Paid, Overdue, Rescheduled, Cancelled.', 'কিস্তির অবস্থা : Due, Partly Paid, Paid, Overdue, Rescheduled, Cancelled।'),
                    t('Only the principal collected counts as paid on the sales invoice. Interest and penalty are income.', 'সেলস ইনভয়েসে শুধু সংগৃহীত আসল টাকা পরিশোধ হিসেবে ধরা হয়। সুদ ও জরিমানা আয়।'),
                    t('Reschedule : the unpaid principal goes on new installments, 1 to 120, on the agreement\'s own interest rule. The First Due Date cannot be in the past.', 'Reschedule : অপরিশোধিত আসল নতুন কিস্তিতে যায়, ১ থেকে ১২০টি, চুক্তির নিজের সুদের নিয়মে। First Due Date অতীতের হতে পারে না।'),
                    t('Reschedule : interest already due is added to the first new installment. The late penalty of the old installments is dropped.', 'Reschedule : আগে প্রাপ্য সুদ প্রথম নতুন কিস্তিতে যোগ হয়। পুরনো কিস্তির বিলম্ব জরিমানা বাদ যায়।'),
                    t('Reschedule needs a reason of at least 5 characters, and it is not undone : reschedule again.', 'Reschedule-এ কমপক্ষে ৫ অক্ষরের কারণ লাগে, এবং এটি ফেরানো যায় না : আবার Reschedule করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : a reschedule posts no journal.', 'কিছু নয় : Reschedule কোনো জার্নাল পোস্ট করে না।')
                ]
            },

            //===================================================
            // 4. EMI Collections
            //===================================================
            {
                key:'emi-collections',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('EMI Collections', 'EMI কিস্তি সংগ্রহ (EMI Collections)'),

                where:'EMI Management > In-House EMI > EMI Collections',

                summary:t(
                    'Collecting the installments of one agreement. It is saved and posted at once as a Receipt Voucher; the collection number is the voucher number.',
                    'একটি চুক্তির কিস্তি সংগ্রহ। এটি Save হওয়ার সাথে সাথেই Receipt Voucher হিসেবে পোস্ট হয়; সংগ্রহের নম্বরই ভাউচার নম্বর।'),

                steps:
                [
                    t('Open EMI Collections and press Add Collection.', 'EMI Collections খুলে Add Collection চাপুন।'),
                    t('Pick the EMI Agreement and the Collection Date.', 'EMI Agreement ও Collection Date বাছুন।'),
                    t('Give the Installment Amount (Tk). A late installment shows its Late Penalty (Tk) : lower it or make it 0 to waive.', 'Installment Amount (Tk) দিন। বিলম্বিত কিস্তিতে Late Penalty (Tk) দেখায় : কমান, অথবা মাফ করতে ০ দিন।'),
                    t('Add how the money came : Mode, Received In and Amount (Tk).', 'টাকা কীভাবে এল তা যোগ করুন : Mode, Received In ও Amount (Tk)।'),
                    t('Press Save and Post, then Print the money receipt.', 'Save and Post চাপুন, তারপর মানি রিসিট Print করুন।'),
                    t('Early Settlement tab : the customer pays everything that is left in one collection.', 'Early Settlement ট্যাব : গ্রাহক এক সংগ্রহে বাকি সব টাকা শোধ করেন।')
                ],

                controls:
                [
                    t('List : Add Collection, Refresh, History; tabs All Collections, Posted, Cancelled; search; rows Open and Cancel.', 'তালিকা : Add Collection, Refresh, History; ট্যাব All Collections, Posted, Cancelled; সার্চ; সারিতে Open ও Cancel।'),
                    t('Save and Post : on a new collection only. Needs Add.', 'Save and Post : শুধু নতুন সংগ্রহে। Add অনুমতি লাগে।'),
                    t('Cancel Collection : on a posted collection, with a Reason. Needs Delete or Update.', 'Cancel Collection : পোস্ট হওয়া সংগ্রহে, Reason-সহ। Delete বা Update অনুমতি লাগে।'),
                    t('Print : the money receipt of a saved collection.', 'Print : Save হওয়া সংগ্রহের মানি রিসিট।'),
                    t('Form tabs : Collect Installments and Early Settlement.', 'ফর্মের ট্যাব : Collect Installments ও Early Settlement।')
                ],

                rules:
                [
                    t('The money goes to the oldest unpaid installment first, interest before principal.', 'টাকা সবচেয়ে পুরনো অপরিশোধিত কিস্তিতে আগে যায়, আসলের আগে সুদ।'),
                    t('Only an Active agreement is collected, and only after the bike is delivered.', 'শুধু Active চুক্তিতে সংগ্রহ হয়, এবং বাইক ডেলিভারির পরেই।'),
                    t('The date cannot be in the future or before the agreement. Amounts are whole taka.', 'তারিখ ভবিষ্যতের বা চুক্তির আগের হতে পারে না। টাকা পূর্ণ টাকায়।'),
                    t('The amount cannot be more than what is left on the agreement. The payment modes must add up to the collection.', 'টাকা চুক্তির বাকি টাকার বেশি হতে পারে না। পেমেন্ট মোডের যোগফল সংগ্রহের সমান হতে হবে।'),
                    t('Modes : Cash, Bank or MFS.', 'মোড : Cash, Bank বা MFS।'),
                    t('Late penalty, after the grace days : Fixed = once per late installment; Fixed with Recurring = for every month late; Percent = % of the unpaid installment for every started 30 days.', 'বিলম্ব জরিমানা, গ্রেস দিনের পরে : Fixed = প্রতি বিলম্বিত কিস্তিতে একবার; Recurring-সহ Fixed = প্রতি বিলম্বিত মাসের জন্য; Percent = শুরু হওয়া প্রতি ৩০ দিনে অপরিশোধিত কিস্তির %।'),
                    t('The penalty taken can be from 0 up to the penalty due, never more. A waived penalty is not kept as a due.', 'নেওয়া জরিমানা ০ থেকে প্রাপ্য জরিমানা পর্যন্ত, বেশি নয়। মাফ করা জরিমানা বকেয়া হিসেবে থাকে না।'),
                    t('Early Settlement : the interest already due and of the running month is paid in full; the interest of the later months is rebated by the plan\'s Early Closing Rebate (%). The exact amount To Close must be paid.', 'Early Settlement : প্রাপ্য ও চলতি মাসের সুদ পুরো দিতে হয়; পরের মাসগুলোর সুদে প্ল্যানের Early Closing Rebate (%) অনুযায়ী রেয়াত মেলে। ঠিক To Close টাকাই দিতে হবে।'),
                    t('When nothing is left the agreement becomes Closed.', 'কিছু বাকি না থাকলে চুক্তি Closed হয়।'),
                    t('A collection is never edited, only cancelled with a reason of at least 5 characters. A cancelled one stays on the list.', 'সংগ্রহ কখনো সম্পাদনা হয় না, শুধু কমপক্ষে ৫ অক্ষরের কারণসহ বাতিল হয়। বাতিলটি তালিকায় থাকে।'),
                    t('Cancel puts the installments back and a Closed agreement becomes Active again. After an Early Settlement, cancel that collection first.', 'Cancel করলে কিস্তি আবার খোলে এবং Closed চুক্তি আবার Active হয়। Early Settlement-এর পরে আগে ওই সংগ্রহটি বাতিল করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Interest and penalty : a Journal Voucher. Debit the customer; Credit EMI Interest Income and EMI Penalty Income.', 'সুদ ও জরিমানা : একটি Journal Voucher। গ্রাহক ডেবিট; EMI Interest Income ও EMI Penalty Income ক্রেডিট।'),
                    t('The money : a Receipt Voucher. Debit the cash, bank or MFS account; Credit the customer for all that is received.', 'টাকা : একটি Receipt Voucher। ক্যাশ, ব্যাংক বা MFS হিসাব ডেবিট; প্রাপ্ত সব টাকায় গ্রাহক ক্রেডিট।'),
                    t('Cancel Collection : both vouchers are cancelled, and the due is back on the sales invoice.', 'Cancel Collection : দুটি ভাউচারই বাতিল হয়, এবং সেলস ইনভয়েসে বকেয়া ফিরে আসে।')
                ]
            },

            //===================================================
            // 5. Credit Card EMI sale
            //===================================================
            {
                key:'credit-card-emi-sale',

                icon:'fas fa-credit-card',

                art:'card',

                title:t('Credit Card EMI Sale', 'Credit Card EMI বিক্রি (Sales Invoice - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB > Credit Card EMI',

                summary:t(
                    'The customer pays by a bank\'s card EMI. The bank pays the company and keeps its card charge and interest. A reimbursement scheme of the brand lets the company claim that cost from the supplier.',
                    'গ্রাহক ব্যাংকের কার্ড EMI-তে টাকা দেন। ব্যাংক কোম্পানিকে টাকা দেয় এবং তার কার্ড চার্জ ও সুদ কেটে রাখে। ব্র্যান্ডের রিইমবার্সমেন্ট স্কিম থাকলে কোম্পানি ওই খরচ সাপ্লায়ারের কাছে দাবি করে।'),

                steps:
                [
                    t('On Sales Invoice - MB pick the Credit Card EMI tab, then the customer and the bike.', 'Sales Invoice - MB-তে Credit Card EMI ট্যাব, তারপর গ্রাহক ও বাইক বাছুন।'),
                    t('On Checkout take the down payment, and add the EMI row for the amount the bank pays.', 'Checkout-এ ডাউন পেমেন্ট নিন, এবং ব্যাংক যে টাকা দেবে তার জন্য EMI সারি যোগ করুন।'),
                    t('On the EMI row give the Tenure (months) and the Interest %, give Interest by Customer when the customer pays a part, and pick the scheme (or no scheme).', 'EMI সারিতে Tenure (months) ও Interest % দিন, গ্রাহক কিছু অংশ দিলে Interest by Customer দিন, এবং স্কিম বাছুন (অথবা স্কিম ছাড়া)।'),
                    t('Save and post the invoice. The claim waits for an EMI Claim Sheet.', 'ইনভয়েস Save ও পোস্ট করুন। দাবিটি EMI Claim Sheet-এর অপেক্ষায় থাকে।')
                ],

                controls:
                [
                    t('Credit Card EMI tab : shows when Allow Credit Card EMI is ON.', 'Credit Card EMI ট্যাব : Allow Credit Card EMI ON থাকলে আসে।'),
                    t('EMI row on Checkout : the page shows what the customer pays, what the company bears and what is claimed from the supplier.', 'Checkout-এর EMI সারি : গ্রাহক কত দেন, কোম্পানি কত বহন করে এবং সাপ্লায়ারের কাছে কত দাবি হয় তা পাতায় দেখায়।')
                ],

                rules:
                [
                    t('Only one EMI row on an invoice. Its account must be an active EMI account.', 'এক ইনভয়েসে একটিই EMI সারি। তার হিসাব একটি সক্রিয় EMI account হতে হবে।'),
                    t('The full invoice total is collected on Checkout : down payment plus EMI. No due is left.', 'ইনভয়েসের পুরো টাকা Checkout-এ সংগ্রহ হয় : ডাউন পেমেন্ট ও EMI মিলে। কোনো বকেয়া থাকে না।'),
                    t('A walk-in customer cannot take EMI : it needs a named customer.', 'Walk-in গ্রাহক EMI নিতে পারেন না : নাম থাকা গ্রাহক লাগে।'),
                    t('A scheme needs bikes of one brand on the invoice, and must be running on the invoice date.', 'স্কিমের জন্য ইনভয়েসে এক ব্র্যান্ডের বাইক লাগে, এবং ইনভয়েসের তারিখে স্কিম চালু থাকতে হবে।'),
                    t('The tenure can be the scheme\'s or longer, never shorter.', 'মেয়াদ স্কিমের সমান বা বেশি হতে পারে, কম নয়।'),
                    t('The claim is worked out on the company\'s part of the charges only, up to the scheme\'s caps, in whole taka.', 'দাবি শুধু চার্জের কোম্পানির অংশের ওপর হিসাব হয়, স্কিমের সীমা পর্যন্ত, পূর্ণ টাকায়।'),
                    t('The brand must have its EMI Claim Receivable ledger (Brand Management), or a scheme cannot be used.', 'ব্র্যান্ডের EMI Claim Receivable লেজার (Brand Management) থাকতে হবে, নইলে স্কিম ব্যবহার করা যায় না।'),
                    t('No scheme : the company bears its part of the charges and nothing is claimed.', 'স্কিম না থাকলে : কোম্পানি তার অংশের চার্জ বহন করে এবং কিছু দাবি হয় না।'),
                    t('Sales Invoices - SP and AC : Credit Card EMI only, by their own switches. Schemes are for motor bikes, so nothing is claimed there.', 'Sales Invoices - SP ও AC : শুধু Credit Card EMI, নিজ নিজ সুইচে। স্কিম মোটর বাইকের জন্য, তাই সেখানে কিছু দাবি হয় না।')
                ],

                switches:
                [
                    t('Sales Configuration > Allow Credit Card EMI : ON = the Credit Card EMI tab and the EMI mode are offered. OFF = Credit Card EMI is not offered.', 'Sales Configuration > Allow Credit Card EMI : ON = Credit Card EMI ট্যাব ও EMI মোড আসে। OFF = Credit Card EMI দেওয়া হয় না।')
                ],

                posts:
                [
                    t('With the invoice : Debit EMI Charges; Credit the EMI account, for the bank\'s card charge and interest.', 'ইনভয়েসের সাথে : EMI Charges ডেবিট; EMI account ক্রেডিট, ব্যাংকের কার্ড চার্জ ও সুদের জন্য।'),
                    t('The claim : Debit the brand\'s EMI Claim Receivable; Credit EMI Charges.', 'দাবি : ব্র্যান্ডের EMI Claim Receivable ডেবিট; EMI Charges ক্রেডিট।'),
                    t('The receipt : Debit the EMI account; Credit the customer, and EMI Charges Recovery for the part the customer pays.', 'রিসিট : EMI account ডেবিট; গ্রাহক ক্রেডিট, এবং গ্রাহকের দেওয়া অংশের জন্য EMI Charges Recovery ক্রেডিট।')
                ]
            },

            //===================================================
            // 6. EMI Claim Sheets
            //===================================================
            {
                key:'emi-claim-sheets',

                icon:'fas fa-file-lines',

                art:'brand',

                title:t('EMI Claim Sheets', 'EMI ক্লেইম শিট (EMI Claim Sheets)'),

                where:'EMI Management > EMI Claims > EMI Claim Sheets',

                summary:t(
                    'The statement sent to the supplier of one brand : the Credit Card EMI sales of a period that carry a claim. Its number starts with ECS.',
                    'এক ব্র্যান্ডের সাপ্লায়ারকে পাঠানো বিবরণী : একটি সময়ের যে Credit Card EMI বিক্রিগুলোতে দাবি আছে। নম্বর শুরু হয় ECS দিয়ে।'),

                steps:
                [
                    t('Open EMI Claim Sheets and press Add Claim Sheet.', 'EMI Claim Sheets খুলে Add Claim Sheet চাপুন।'),
                    t('Pick the Brand, the Sheet Date, Sales From and Sales To, then press Load Sales.', 'Brand, Sheet Date, Sales From ও Sales To বেছে Load Sales চাপুন।'),
                    t('Untick the sales that are not sent now. Press Save (Draft) or Save and Submit.', 'যে বিক্রি এখন পাঠানো হচ্ছে না তার টিক তুলে দিন। Save (Draft) বা Save and Submit চাপুন।'),
                    t('When the supplier answers, open the sheet, type the approved amount of each sale and the Approval Date, and press Approve.', 'সাপ্লায়ার উত্তর দিলে শিট খুলুন, প্রতি বিক্রির অনুমোদিত টাকা ও Approval Date দিন এবং Approve চাপুন।'),
                    t('Receive the money on EMI Claim Collections.', 'টাকা EMI Claim Collections-এ গ্রহণ করুন।')
                ],

                controls:
                [
                    t('List : Add Claim Sheet, Refresh, History; tabs All Claim Sheets and one per status; rows Open, Print, Cancel.', 'তালিকা : Add Claim Sheet, Refresh, History; ট্যাব All Claim Sheets ও প্রতি অবস্থার একটি; সারিতে Open, Print, Cancel।'),
                    t('Save, Save and Submit : on a new sheet or a Draft. Needs Add for a new sheet, Update for a Draft.', 'Save, Save and Submit : নতুন শিট বা Draft-এ। নতুন শিটে Add, Draft-এ Update অনুমতি লাগে।'),
                    t('Approve : on a Submitted sheet. Needs Approve or Update.', 'Approve : Submitted শিটে। Approve বা Update অনুমতি লাগে।'),
                    t('Cancel Sheet : on a Draft or Submitted sheet, with a Reason. Needs Delete or Update.', 'Cancel Sheet : Draft বা Submitted শিটে, Reason-সহ। Delete বা Update অনুমতি লাগে।'),
                    t('Close Balance : on an Approved or Partly Collected sheet with a balance, with a Date and a Reason. Needs Approve or Update.', 'Close Balance : বকেয়া থাকা Approved বা Partly Collected শিটে, Date ও Reason-সহ। Approve বা Update অনুমতি লাগে।'),
                    t('Print : on every sheet except a Cancelled one. Form tabs : Sales and Summary.', 'Print : Cancelled ছাড়া সব শিটে। ফর্মের ট্যাব : Sales ও Summary।')
                ],

                rules:
                [
                    t('Status : Draft, Submitted, Approved, Partly Collected, Collected, Closed, Cancelled.', 'অবস্থা : Draft, Submitted, Approved, Partly Collected, Collected, Closed, Cancelled।'),
                    t('Only a Draft can be changed. The brand of a sheet is never changed : cancel it and make a new one.', 'শুধু Draft বদলানো যায়। শিটের ব্র্যান্ড কখনো বদলায় না : বাতিল করে নতুন করুন।'),
                    t('At least one sale must be ticked, and every sale must be inside the period. A sale is on one live sheet only.', 'অন্তত একটি বিক্রিতে টিক থাকতে হবে, এবং প্রতিটি বিক্রি সময়সীমার ভেতরে হতে হবে। একটি বিক্রি একটিই চালু শিটে থাকে।'),
                    t('The Sheet Date cannot be in the future. The Approval Date cannot be before the Sheet Date or in the future.', 'Sheet Date ভবিষ্যতের হতে পারে না। Approval Date শিটের তারিখের আগের বা ভবিষ্যতের হতে পারে না।'),
                    t('Submit checks every sale again : a cancelled invoice or a changed claim stops it. Open the sheet and save it again.', 'Submit প্রতিটি বিক্রি আবার যাচাই করে : বাতিল ইনভয়েস বা বদলে যাওয়া দাবি থাকলে থেমে যায়। শিট খুলে আবার Save করুন।'),
                    t('A sale with a sales return is still claimed : the bank took its charge all the same.', 'সেলস রিটার্ন হওয়া বিক্রিও দাবি করা হয় : ব্যাংক তার চার্জ ঠিকই নিয়েছে।'),
                    t('Approve : the approved amount of a sale is from 0 to its claim. A lower amount needs the reason of the cut.', 'Approve : একটি বিক্রির অনুমোদিত টাকা ০ থেকে তার দাবি পর্যন্ত। কম হলে কাটার কারণ লিখতে হয়।'),
                    t('Cancel frees the sales for another sheet. The reason is at least 5 characters.', 'Cancel করলে বিক্রিগুলো অন্য শিটের জন্য মুক্ত হয়। কারণ কমপক্ষে ৫ অক্ষরের।'),
                    t('Close Balance : the supplier will not pay the rest. It is written off and not taken back. The date cannot be before the approval.', 'Close Balance : সাপ্লায়ার বাকি টাকা দেবে না। তা খরচে লেখা হয় এবং ফেরানো যায় না। তারিখ অনুমোদনের আগের হতে পারে না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Save and Submit : nothing. The claim was posted with the sale.', 'Save ও Submit : কিছু নয়। দাবি বিক্রির সাথেই পোস্ট হয়েছে।'),
                    t('Approve with a cut : a journal (ECA). Debit EMI Charges; Credit the brand\'s EMI Claim Receivable, for the amount cut.', 'কাটাসহ Approve : একটি জার্নাল (ECA)। EMI Charges ডেবিট; ব্র্যান্ডের EMI Claim Receivable ক্রেডিট, কাটা টাকার জন্য।'),
                    t('Close Balance : a journal (ECA). Debit EMI Charges; Credit the brand\'s EMI Claim Receivable, for the unpaid balance.', 'Close Balance : একটি জার্নাল (ECA)। EMI Charges ডেবিট; ব্র্যান্ডের EMI Claim Receivable ক্রেডিট, অপরিশোধিত বকেয়ার জন্য।')
                ]
            },

            //===================================================
            // 7. EMI Claim Collections
            //===================================================
            {
                key:'emi-claim-collections',

                icon:'fas fa-money-check-dollar',

                art:'bank',

                title:t('EMI Claim Collections', 'EMI ক্লেইম সংগ্রহ (EMI Claim Collections)'),

                where:'EMI Management > EMI Claims > EMI Claim Collections',

                summary:t(
                    'What the supplier of one brand gave against the approved claim sheets : money, or an adjustment with the supplier\'s payable. Saved and posted at once.',
                    'অনুমোদিত ক্লেইম শিটের বিপরীতে এক ব্র্যান্ডের সাপ্লায়ার যা দিয়েছে : টাকা, অথবা সাপ্লায়ারের পাওনার সাথে সমন্বয়। Save-এর সাথে সাথেই পোস্ট হয়।'),

                steps:
                [
                    t('Open EMI Claim Collections and press Add Collection.', 'EMI Claim Collections খুলে Add Collection চাপুন।'),
                    t('Pick the tab : Bank / Cash or Adjust with Supplier.', 'ট্যাব বাছুন : Bank / Cash বা Adjust with Supplier।'),
                    t('Give the Collection Date and pick the Approved Claim Sheet.', 'Collection Date দিন এবং Approved Claim Sheet বাছুন।'),
                    t('Give the Settled amount and the Collection Amount. Add more sheets of the same brand if needed.', 'Settled টাকা ও Collection Amount দিন। দরকার হলে একই ব্র্যান্ডের আরও শিট যোগ করুন।'),
                    t('Bank / Cash : add how the money came (Mode, Received In, Amount). Press Save and Post.', 'Bank / Cash : টাকা কীভাবে এল তা যোগ করুন (Mode, Received In, Amount)। Save and Post চাপুন।')
                ],

                controls:
                [
                    t('List : Add Collection, Refresh, Restore, History; tabs All Collections, Bank / Cash, Adjusted with Supplier, Cancelled.', 'তালিকা : Add Collection, Refresh, Restore, History; ট্যাব All Collections, Bank / Cash, Adjusted with Supplier, Cancelled।'),
                    t('Rows : Open, Print, Cancel (on a posted one), Delete (on a cancelled one).', 'সারি : Open, Print, Cancel (পোস্ট হওয়াতে), Delete (বাতিল হওয়াতে)।'),
                    t('Save and Post : on a new collection. Needs Add.', 'Save and Post : নতুন সংগ্রহে। Add অনুমতি লাগে।'),
                    t('Cancel Collection : with a Reason. Needs Delete or Update. Delete needs Delete; Restore needs Restore or Delete.', 'Cancel Collection : Reason-সহ। Delete বা Update অনুমতি লাগে। Delete-এ Delete; Restore-এ Restore বা Delete লাগে।'),
                    t('Claimed, Cut, Balance : worked out per sheet from the Settled amount.', 'Claimed, Cut, Balance : Settled টাকা থেকে প্রতি শিটে হিসাব হয়।')
                ],

                rules:
                [
                    t('Only Approved or Partly Collected sheets of the chosen brand are collected.', 'শুধু বাছাই করা ব্র্যান্ডের Approved বা Partly Collected শিটে সংগ্রহ হয়।'),
                    t('The Collection Amount is above 0 and not above the sheet\'s balance.', 'Collection Amount ০-র বেশি এবং শিটের বকেয়ার বেশি নয়।'),
                    t('Settled is what the supplier agreed to pay : between the Collection Amount and the balance. The rest is the Cut, written off at once.', 'Settled হলো সাপ্লায়ার যা দিতে রাজি : Collection Amount ও বকেয়ার মাঝে। বাকিটা Cut, সাথে সাথে খরচে লেখা হয়।'),
                    t('A sheet goes to Partly Collected, then Collected when nothing is left. A sheet with nothing left after a cut is Closed.', 'শিট Partly Collected হয়, তারপর কিছু বাকি না থাকলে Collected। কাটার পরে কিছু বাকি না থাকলে শিট Closed হয়।'),
                    t('The date cannot be in the future or before the approval of the sheet.', 'তারিখ ভবিষ্যতের বা শিটের অনুমোদনের আগের হতে পারে না।'),
                    t('Bank / Cash modes : Cash, Bank or MFS.', 'Bank / Cash-এর মোড : Cash, Bank বা MFS।'),
                    t('Adjust with Supplier : the brand must have its Motor Bikes Supplier in Brand Management, with a payable ledger.', 'Adjust with Supplier : Brand Management-এ ব্র্যান্ডের Motor Bikes Supplier ও তার পাওনা লেজার থাকতে হবে।'),
                    t('Never edited. Cancel needs a reason of at least 5 characters : the voucher is cancelled and the sheets go back.', 'কখনো সম্পাদনা হয় না। Cancel-এ কমপক্ষে ৫ অক্ষরের কারণ লাগে : ভাউচার বাতিল হয় এবং শিটগুলো আগের অবস্থায় ফেরে।'),
                    t('A collection of a sheet that was closed afterwards by Close Balance is not cancelled.', 'যে শিট পরে Close Balance দিয়ে বন্ধ হয়েছে তার সংগ্রহ বাতিল হয় না।'),
                    t('Only a cancelled collection can be deleted; Restore brings the last one back.', 'শুধু বাতিল সংগ্রহ মোছা যায়; Restore শেষটি ফিরিয়ে আনে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Bank / Cash : a Receipt Voucher. Debit the cash, bank or MFS account; Credit the brand\'s EMI Claim Receivable.', 'Bank / Cash : একটি Receipt Voucher। ক্যাশ, ব্যাংক বা MFS হিসাব ডেবিট; ব্র্যান্ডের EMI Claim Receivable ক্রেডিট।'),
                    t('Adjust with Supplier : a Journal Voucher. Debit the supplier\'s payable; Credit the brand\'s EMI Claim Receivable.', 'Adjust with Supplier : একটি Journal Voucher। সাপ্লায়ারের পাওনা ডেবিট; ব্র্যান্ডের EMI Claim Receivable ক্রেডিট।'),
                    t('The Cut : a journal (ECA). Debit EMI Charges; Credit the brand\'s EMI Claim Receivable.', 'Cut : একটি জার্নাল (ECA)। EMI Charges ডেবিট; ব্র্যান্ডের EMI Claim Receivable ক্রেডিট।')
                ]
            },

            //===================================================
            // 8. Take-back of the bike
            //===================================================
            {
                key:'emi-bike-take-back',

                icon:'fas fa-rotate-left',

                art:'truck',

                title:t('Take-back of an EMI Bike', 'EMI বাইক টেক-ব্যাক (Sales Returns - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Returns - MB',

                inFlow:false,

                summary:t(
                    'When the installments stop, the bike comes back on a sales return. It goes to the Used Bikes stock at its take-back value, and the running agreement is cancelled.',
                    'কিস্তি বন্ধ হলে বাইক সেলস রিটার্নে ফেরত আসে। এটি টেক-ব্যাক মূল্যে Used Bikes মজুদে যায়, এবং চলমান চুক্তি বাতিল হয়।'),

                steps:
                [
                    t('Open Sales Returns - MB, press Add and pick the In-House EMI invoice.', 'Sales Returns - MB খুলে Add চাপুন এবং In-House EMI ইনভয়েসটি বাছুন।'),
                    t('Under Bike goes to keep Used Bikes Stock.', 'Bike goes to-এর নিচে Used Bikes Stock রাখুন।'),
                    t('Give the Take-back Value (Tk) : what the bike is worth to the company now.', 'Take-back Value (Tk) দিন : বাইকটির এখন কোম্পানির কাছে যা মূল্য।'),
                    t('Pick the Resale Branch when more than one branch runs Resale & Exchange.', 'একাধিক শাখা Resale & Exchange চালালে Resale Branch বাছুন।'),
                    t('Save and post the return. Give the checks in hand back to the customer and mark them Returned on the agreement paper.', 'রিটার্ন Save ও পোস্ট করুন। হাতে থাকা চেক গ্রাহককে ফেরত দিন এবং চুক্তিপত্রে সেগুলো Returned করুন।')
                ],

                controls:
                [
                    t('Bike goes to : Used Bikes Stock or Regular Stock. Regular Stock is locked for a bike that cannot go back to the regular stock.', 'Bike goes to : Used Bikes Stock বা Regular Stock। যে বাইক সাধারণ মজুদে ফিরতে পারে না তার জন্য Regular Stock বন্ধ থাকে।'),
                    t('Take-back Value (Tk), Resale Branch : show when the bike goes to the Used Bikes stock.', 'Take-back Value (Tk), Resale Branch : বাইক Used Bikes মজুদে গেলে দেখায়।')
                ],

                rules:
                [
                    t('An In-House EMI sale has no return window : the bike may come back months later.', 'In-House EMI বিক্রিতে ফেরতের সময়সীমা নেই : বাইক কয়েক মাস পরেও ফিরতে পারে।'),
                    t('With a running agreement all the items of the invoice come back together.', 'চলমান চুক্তি থাকলে ইনভয়েসের সব আইটেম একসাথে ফেরত আসে।'),
                    t('The take-back value is above 0, in whole taka, and not above the price the bike was sold at.', 'টেক-ব্যাক মূল্য ০-র বেশি, পূর্ণ টাকায়, এবং বাইকের বিক্রয়মূল্যের বেশি নয়।'),
                    t('Below what the customer owes : the customer still owes the rest. Above it : the rest stays on the ledger in the customer\'s favour, paid back later.', 'গ্রাহকের দেনার চেয়ে কম হলে : বাকিটা গ্রাহকের দেনা থাকে। বেশি হলে : বাকিটা গ্রাহকের পক্ষে লেজারে থাকে, পরে ফেরত দেওয়া হয়।'),
                    t('The interest of the overdue installments and their late penalty are charged to the customer. The interest not yet due is dropped.', 'বকেয়া কিস্তির সুদ ও তাদের বিলম্ব জরিমানা গ্রাহকের ওপর ধরা হয়। যে সুদ এখনো প্রাপ্য হয়নি তা বাদ যায়।'),
                    t('The agreement becomes Cancelled and its unpaid installments are cancelled. What was collected is kept.', 'চুক্তি Cancelled হয় এবং অপরিশোধিত কিস্তি বাতিল হয়। যা সংগ্রহ হয়েছে তা থেকে যায়।'),
                    t('The old sale stays a sale : no sales, VAT or cost reversal, and no registration refund.', 'পুরনো বিক্রি বিক্রিই থাকে : বিক্রি, VAT বা খরচ উল্টায় না, এবং রেজিস্ট্রেশন ফেরত হয় না।'),
                    t('A branch that runs Resale & Exchange must exist, or the bike has no Used Bikes stock to go to.', 'Resale & Exchange চালানো একটি শাখা থাকতে হবে, নইলে বাইক যাওয়ার মতো Used Bikes মজুদ থাকে না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('The bike : Debit Used Bikes Stock; Credit the customer, for the take-back value.', 'বাইক : Used Bikes Stock ডেবিট; গ্রাহক ক্রেডিট, টেক-ব্যাক মূল্যের জন্য।'),
                    t('Resale branch other than the invoice\'s branch : each branch gets its own entry through the Inter-Branch ledger.', 'রিসেল শাখা ইনভয়েসের শাখা থেকে আলাদা হলে : প্রতিটি শাখা Inter-Branch লেজার দিয়ে নিজের এন্ট্রি পায়।'),
                    t('Overdue charges : Debit the customer; Credit EMI Interest Income and EMI Penalty Income.', 'বকেয়া চার্জ : গ্রাহক ডেবিট; EMI Interest Income ও EMI Penalty Income ক্রেডিট।')
                ]
            },

            //===================================================
            // 9. EMI Plans
            //===================================================
            {
                key:'emi-plans',

                icon:'fas fa-calculator',

                art:'catalog',

                title:t('EMI Plans', 'EMI প্ল্যান (EMI Plans)'),

                where:'EMI Management > EMI Setup > EMI Plans',

                inFlow:false,

                summary:t(
                    'The rules of In-House EMI : the interest, the months, the least down payment, the late penalty and the early closing rebate. A plan is picked on the sales invoice.',
                    'In-House EMI-র নিয়ম : সুদ, মাস, ন্যূনতম ডাউন পেমেন্ট, বিলম্ব জরিমানা ও আগাম পরিশোধের রেয়াত। সেলস ইনভয়েসে একটি প্ল্যান বাছা হয়।'),

                steps:
                [
                    t('Open EMI Plans and press Add. Pick the Interest Method.', 'EMI Plans খুলে Add চাপুন। Interest Method বাছুন।'),
                    t('Flat rate or Reducing balance : give the Rate (% a year). Fixed interest : give the Base Amount (Tk), the Interest per Base (Tk a month) and the Interest Basis.', 'Flat rate বা Reducing balance : Rate (% a year) দিন। Fixed interest : Base Amount (Tk), Interest per Base (Tk a month) ও Interest Basis দিন।'),
                    t('Give the Least Months, the Most Months, the Down Payment Type and the least down payment.', 'Least Months, Most Months, Down Payment Type ও ন্যূনতম ডাউন পেমেন্ট দিন।'),
                    t('Pick the Penalty, its value and the Grace Days. Give the Early Closing Rebate (%).', 'Penalty, তার মান ও Grace Days বাছুন। Early Closing Rebate (%) দিন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; one tab per interest method; filter All Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; প্রতি সুদ পদ্ধতির একটি ট্যাব; ফিল্টার All Status; সারি View, Edit, Delete।'),
                    t('Form : Save or Update, Clear; a preview with the Price (Tk) and the Months shows the Monthly Installment and the schedule, with Print.', 'ফর্ম : Save বা Update, Clear; Price (Tk) ও Months দিয়ে প্রিভিউ Monthly Installment ও শিডিউল দেখায়, Print-সহ।'),
                    t('Permissions : Add needs Add; Update needs Update; Delete needs Delete; Restore needs Restore or Delete.', 'অনুমতি : Add-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore বা Delete লাগে।')
                ],

                rules:
                [
                    t('The code is by the interest method : EPF Flat Rate, EPR Reducing Balance, EPX Fixed Interest, EPN No Interest. A code is never used twice.', 'কোড সুদের পদ্ধতি অনুযায়ী : EPF Flat Rate, EPR Reducing Balance, EPX Fixed Interest, EPN No Interest। একটি কোড কখনো দুইবার ব্যবহার হয় না।'),
                    t('The Plan Name is unique. Left empty, it is made by itself, like Plan 1 - Flat Rate.', 'Plan Name আলাদা হতে হবে। ফাঁকা রাখলে নিজে তৈরি হয়, যেমন Plan 1 - Flat Rate।'),
                    t('The interest method is not changed after saving : make a new plan.', 'Save-এর পরে সুদের পদ্ধতি বদলায় না : নতুন প্ল্যান করুন।'),
                    t('Flat rate : interest on the whole financed amount for the whole time. Reducing balance : interest on what is still unpaid.', 'Flat rate : পুরো সময়ের জন্য পুরো কিস্তির টাকার ওপর সুদ। Reducing balance : যা এখনো অপরিশোধিত তার ওপর সুদ।'),
                    t('Fixed interest : a fixed Tk a month for each Base Amount. Proportionate = by the share of a base. Full slab = a part of a base counts as a full base.', 'Fixed interest : প্রতি Base Amount-এ মাসে নির্দিষ্ট টাকা। Proportionate = বেসের অংশ অনুযায়ী। Full slab = বেসের অংশও পুরো বেস ধরা হয়।'),
                    t('The rate is above 0 and up to 100 % a year. Months are from 1 to 120, the least not more than the most.', 'রেট ০-র বেশি ও বছরে সর্বোচ্চ ১০০ %। মাস ১ থেকে ১২০, ন্যূনতম সর্বোচ্চের বেশি নয়।'),
                    t('Down payment : Percent of price (0 to under 100) or Fixed amount (Tk), never both.', 'ডাউন পেমেন্ট : Percent of price (০ থেকে ১০০-র কম) অথবা Fixed amount (Tk), দুটো একসাথে নয়।'),
                    t('Penalty : No penalty, Fixed per late installment, or Percent a month (up to 100). Grace Days are from 0 to 90.', 'Penalty : No penalty, Fixed per late installment, অথবা Percent a month (সর্বোচ্চ ১০০)। Grace Days ০ থেকে ৯০।'),
                    t('Recurring (Fixed penalty only) : Every month late = the Tk is charged for every month an installment stays late. Once only = one time.', 'Recurring (শুধু Fixed জরিমানায়) : Every month late = কিস্তি যত মাস বিলম্বে থাকে প্রতি মাসে টাকা ধরা হয়। Once only = একবার।'),
                    t('Early Closing Rebate is from 0 to 100 %. A No interest plan has nothing to rebate.', 'Early Closing Rebate ০ থেকে ১০০ %। No interest প্ল্যানে রেয়াতের কিছু নেই।'),
                    t('A plan used by an agreement that is not Cancelled is not deleted : make it Inactive. An Inactive plan cannot be picked on a new sale.', 'Cancelled নয় এমন চুক্তিতে ব্যবহৃত প্ল্যান মোছা যায় না : Inactive করুন। Inactive প্ল্যান নতুন বিক্রিতে বাছা যায় না।')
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
            // 10. EMI Reimbursement Schemes
            //===================================================
            {
                key:'emi-reimbursement-schemes',

                icon:'fas fa-percent',

                art:'accounts',

                title:t('EMI Reimbursement Schemes', 'EMI রিইমবার্সমেন্ট স্কিম (EMI Reimbursement Schemes)'),

                where:'EMI Management > EMI Setup > EMI Reimbursement Schemes',

                inFlow:false,

                summary:t(
                    'Per brand : how much of the company\'s share of the Credit Card EMI charges the brand\'s Motor Bikes Supplier pays back. Its code starts with ERS.',
                    'ব্র্যান্ড অনুযায়ী : Credit Card EMI চার্জের কোম্পানির অংশের কতটা ব্র্যান্ডের Motor Bikes Supplier ফেরত দেয়। কোড শুরু হয় ERS দিয়ে।'),

                steps:
                [
                    t('Open EMI Reimbursement Schemes and press Add. Pick the Brand.', 'EMI Reimbursement Schemes খুলে Add চাপুন। Brand বাছুন।'),
                    t('Pick the Tenure and give Valid From and Valid To.', 'Tenure বাছুন এবং Valid From ও Valid To দিন।'),
                    t('Swap charge : pick the Swap Charge Basis, its value and the Swap Cap (Tk per sale).', 'সোয়াপ চার্জ : Swap Charge Basis, তার মান ও Swap Cap (Tk per sale) দিন।'),
                    t('EMI charge : pick the EMI Charge Basis, its value and the EMI Cap (Tk per sale).', 'EMI চার্জ : EMI Charge Basis, তার মান ও EMI Cap (Tk per sale) দিন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore.', 'তালিকা : Add, Refresh, Restore।'),
                    t('Form : Scheme Code and Motor Bikes Supplier are filled by the system; Bank interest % (this tenure); Status; Save or Update, Clear.', 'ফর্ম : Scheme Code ও Motor Bikes Supplier সিস্টেম বসায়; Bank interest % (this tenure); Status; Save বা Update, Clear।')
                ],

                rules:
                [
                    t('The brand must be active and have its Motor Bikes Supplier in Brand Management. The brand is locked after saving.', 'ব্র্যান্ড সক্রিয় হতে হবে এবং Brand Management-এ তার Motor Bikes Supplier থাকতে হবে। Save-এর পরে ব্র্যান্ড বদলায় না।'),
                    t('Valid From is required. Valid To empty = open ended; else it is not before Valid From.', 'Valid From আবশ্যক। Valid To ফাঁকা = মেয়াদহীন; নইলে Valid From-এর আগের হতে পারে না।'),
                    t('Tenure : All, or 3, 6, 9, 12, 18, 24 or 36 months.', 'Tenure : All, অথবা ৩, ৬, ৯, ১২, ১৮, ২৪ বা ৩৬ মাস।'),
                    t('Basis : Percent (0 to 100 % of the company\'s share of that charge) or Fixed (Tk per sale). At least one of the two values must be above 0.', 'Basis : Percent (ওই চার্জের কোম্পানির অংশের ০ থেকে ১০০ %) অথবা Fixed (Tk per sale)। দুটি মানের অন্তত একটি ০-র বেশি হতে হবে।'),
                    t('A cap is optional; when given it is above 0. The total cap per sale is the Swap Cap plus the EMI Cap.', 'সীমা ঐচ্ছিক; দিলে ০-র বেশি। প্রতি বিক্রিতে মোট সীমা হলো Swap Cap ও EMI Cap-এর যোগফল।'),
                    t('Two active schemes of the same brand cannot cover the same date for the same tenure. All overlaps every tenure.', 'একই ব্র্যান্ডের দুটি সক্রিয় স্কিম একই মেয়াদে একই তারিখ ধরতে পারে না। All সব মেয়াদের সাথে মিলে যায়।'),
                    t('A sale with a longer tenure than the scheme : the supplier pays for the scheme\'s tenure only. The interest claim is worked on the scheme\'s Bank interest % at most.', 'স্কিমের চেয়ে বেশি মেয়াদের বিক্রিতে : সাপ্লায়ার শুধু স্কিমের মেয়াদের জন্য দেয়। সুদের দাবি সর্বোচ্চ স্কিমের Bank interest % ধরে হিসাব হয়।'),
                    t('A deleted scheme comes back with Restore, unless its brand was deleted.', 'মোছা স্কিম Restore দিয়ে ফেরে, যদি না তার ব্র্যান্ড মোছা হয়ে থাকে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is setup. The claim is posted with the sale.', 'কিছু নয় : এটি সেটআপ। দাবি বিক্রির সাথে পোস্ট হয়।')
                ]
            },

            //===================================================
            // 11. EMI Configuration
            //===================================================
            {
                key:'emi-configuration',

                icon:'fas fa-sliders',

                art:'workspace',

                title:t('EMI Configuration', 'EMI কনফিগারেশন (EMI Configuration)'),

                where:'EMI Management > EMI Setup > EMI Configuration',

                inFlow:false,

                summary:t(
                    'Two tabs : the switches of this module, and who signs the agreement paper for the company in each sales showroom.',
                    'দুটি ট্যাব : এই মডিউলের সুইচ, এবং প্রতিটি সেলস শোরুমে কোম্পানির পক্ষে চুক্তিপত্রে কে সই করেন।'),

                steps:
                [
                    t('Open EMI Configuration. On System Configuration set each switch ON or OFF and its Value.', 'EMI Configuration খুলুন। System Configuration-এ প্রতিটি সুইচ ON বা OFF করুন এবং তার Value দিন।'),
                    t('Pick the Agreement Paper tab and press the pencil on a showroom.', 'Agreement Paper ট্যাব বেছে একটি শোরুমে পেন্সিল চাপুন।'),
                    t('Give Signed By and Title, pick the Language, then press Save.', 'Signed By ও Title দিন, Language বাছুন, তারপর Save চাপুন।')
                ],

                controls:
                [
                    t('System Configuration tab : search, History.', 'System Configuration ট্যাব : সার্চ, History।'),
                    t('Agreement Paper tab : Save (after a change), Clear; a showroom card is read only until its pencil is pressed.', 'Agreement Paper ট্যাব : Save (পরিবর্তনের পরে), Clear; শোরুমের কার্ড পেন্সিল না চাপা পর্যন্ত শুধু দেখার।'),
                    t('Set or Not set : shows whether a showroom has its signatory.', 'Set বা Not set : শোরুমের সইকারী দেওয়া আছে কি না দেখায়।')
                ],

                rules:
                [
                    t('Only the showrooms that sell motor bikes are listed.', 'শুধু মোটর বাইক বিক্রি করা শোরুমগুলো তালিকায় থাকে।'),
                    t('The name and the title are printed on the agreement paper as the First Party. A change shows on the next print.', 'নাম ও পদবি চুক্তিপত্রে প্রথম পক্ষ হিসেবে ছাপা হয়। পরিবর্তন পরের প্রিন্টে আসে।'),
                    t('Language : Bengali or English, for each showroom.', 'Language : Bengali বা English, প্রতি শোরুমের জন্য।'),
                    t('The switches of this page are explained under EMI Agreement Paper and In-House EMI Sale.', 'এই পাতার সুইচগুলো EMI Agreement Paper ও In-House EMI Sale-এর নিচে ব্যাখ্যা করা আছে।')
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
            // 12. EMI Dashboard
            //===================================================
            {
                key:'emi-dashboard',

                icon:'fas fa-chart-pie',

                art:'financial-years',

                title:t('EMI Dashboard', 'EMI ড্যাশবোর্ড (EMI Dashboard)'),

                where:'EMI Management > EMI Control > EMI Dashboard',

                inFlow:false,

                summary:t(
                    'A read-only picture of In-House EMI and the EMI claims as of today : what is running, what is overdue and what falls due soon.',
                    'আজকের দিন পর্যন্ত In-House EMI ও EMI দাবির শুধু দেখার চিত্র : কী চলছে, কী বকেয়া এবং শিগগির কী প্রাপ্য হবে।'),

                steps:
                [
                    t('Open EMI Dashboard. Press Refresh for the latest figures.', 'EMI Dashboard খুলুন। সর্বশেষ হিসাবের জন্য Refresh চাপুন।'),
                    t('Press a row of Overdue Agreements or Due in the Next 7 Days to open that agreement.', 'Overdue Agreements বা Due in the Next 7 Days-এর সারি চাপলে ওই চুক্তি খোলে।')
                ],

                controls:
                [
                    t('In-House EMI tiles : Running Agreements, Balance to Collect, Overdue, Late Penalty Due, Due This Month, Collected This Month.', 'In-House EMI টাইল : Running Agreements, Balance to Collect, Overdue, Late Penalty Due, Due This Month, Collected This Month।'),
                    t('Credit Card EMI Claims tiles : EMI Claims to Receive, EMI Claims Waiting Approval.', 'Credit Card EMI Claims টাইল : EMI Claims to Receive, EMI Claims Waiting Approval।'),
                    t('Lists : Overdue Agreements (the oldest first) and Due in the Next 7 Days.', 'তালিকা : Overdue Agreements (সবচেয়ে পুরনো আগে) ও Due in the Next 7 Days।')
                ],

                rules:
                [
                    t('Nothing is saved here : it only shows.', 'এখানে কিছু Save হয় না : এটি শুধু দেখায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing.', 'কিছু নয়।')
                ]
            }
        ]
    };
