//===============================================================
// Operation Guideline : VAT Management (MOD-013)
//
// Written from the rules of VAT Payment (Motor Bikes, Spare Parts
// & Lubricants, Accessories, Service Cafe), the VAT Challan pop-up,
// Sales VAT, Purchase VAT, VAT Configuration and the VAT part of
// Sales Invoices - MB / SP / AC, the Service Invoice, the Service
// Estimate, the Cafe Sale and Purchase - Cafe, as they stood on
// 2026-12-25. When a rule or a switch of these pages changes,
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


export const VAT_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-013',

        title:t('VAT Management', 'VAT ব্যবস্থাপনা'),

        intro:t(
            'The VAT the company owes on its sales is paid here : by chassis for motor bikes, by branch balance for spare parts, accessories and the service cafe. Then the treasury challan is entered. After the flow come the VAT rates, the VAT switches and how the VAT of each sale is worked out.',
            'বিক্রির ওপর কোম্পানির প্রদেয় VAT এখানে পরিশোধ হয় : মোটর বাইকে চেসিস ধরে, স্পেয়ার পার্টস, অ্যাক্সেসরিজ ও সার্ভিস ক্যাফেতে শাখার ব্যালেন্স ধরে। তারপর ট্রেজারি চালান এন্ট্রি হয়। ধারার পরে আছে VAT রেট, VAT সুইচ এবং প্রতিটি বিক্রির VAT কীভাবে হিসাব হয়।'),

        operations:
        [
            //===================================================
            // 1. Pay VAT - Motor Bikes
            //===================================================
            {
                key:'vat-payment-motor-bikes',

                icon:'fas fa-building-columns',

                art:'bike',

                title:t('Pay VAT - Motor Bikes', 'VAT পরিশোধ - মোটর বাইক (VAT Payment)'),

                where:'VAT Management > VAT Books & Returns > VAT Payment > Motor Bikes',

                summary:t(
                    'The VAT payable of sold bikes is paid chassis by chassis. One payment clears all the ticked chassis in full. Its number starts with PVAT.',
                    'বিক্রি হওয়া বাইকের প্রদেয় VAT চেসিস ধরে পরিশোধ হয়। একটি পেমেন্ট টিক দেওয়া সব চেসিস পুরোপুরি পরিশোধ করে। নম্বর শুরু হয় PVAT দিয়ে।'),

                steps:
                [
                    t('Open VAT Payment. The Motor Bikes tab shows the chassis still to pay on the Pending tab.', 'VAT Payment খুলুন। Motor Bikes ট্যাবের Pending ট্যাবে বকেয়া চেসিস দেখায়।'),
                    t('Pick a Month or a date range if needed, then tick the chassis (or the tick of the heading for all shown).', 'প্রয়োজনে Month বা তারিখের পরিসর বাছুন, তারপর চেসিসে টিক দিন (অথবা শিরোনামের টিক দিয়ে দেখানো সব)।'),
                    t('Press Pay VAT. The Pay VAT page opens with the ticked chassis.', 'Pay VAT চাপুন। টিক দেওয়া চেসিসসহ Pay VAT পেজ খোলে।'),
                    t('Give the Payment Date. The Challan No and the Challan Copy can wait.', 'Payment Date দিন। Challan No ও Challan Copy পরে দেওয়া যায়।'),
                    t('Adjust from VAT Reimbursement - MB if there is an open balance : type the Adjustment or press Use max.', 'খোলা ব্যালেন্স থাকলে VAT Reimbursement - MB থেকে সমন্বয় করুন : Adjustment লিখুন অথবা Use max চাপুন।'),
                    t('On the Payment Desk pick the Mode and the Account, give the Amount and press Add, until nothing is left to pay.', 'Payment Desk-এ Mode ও Account বেছে Amount দিন এবং Add চাপুন, যতক্ষণ না পরিশোধের কিছু বাকি থাকে।'),
                    t('Check the Vouchers box and press Pay VAT. The chassis become Paid.', 'Vouchers বক্স দেখে Pay VAT চাপুন। চেসিসগুলো Paid হয়।')
                ],

                controls:
                [
                    t('Type tabs : Motor Bikes, Spare Parts & Lubricants, Accessories, Service Cafe.', 'টাইপ ট্যাব : Motor Bikes, Spare Parts & Lubricants, Accessories, Service Cafe।'),
                    t('Tabs : Pending (chassis to pay), Challans (every payment), All (every chassis, Pending and Paid).', 'ট্যাব : Pending (বকেয়া চেসিস), Challans (প্রতিটি পেমেন্ট), All (সব চেসিস, Pending ও Paid)।'),
                    t('Month and date range : they filter the same dates, the one changed last wins. A search does not follow the date range.', 'Month ও তারিখের পরিসর : দুটি একই তারিখ ফিল্টার করে, শেষে যেটি বদলানো হয় সেটি কার্যকর। সার্চ তারিখের পরিসর মানে না।'),
                    t('Pay VAT : needs the Add permission, and at least one ticked chassis. Refresh. History (the whole page).', 'Pay VAT : Add অনুমতি এবং কমপক্ষে একটি টিক দেওয়া চেসিস লাগে। Refresh। History (পুরো পেজ)।'),
                    t('Pending row : Tick only this sale\'s chassis.', 'Pending সারি : Tick only this sale\'s chassis (শুধু এই বিক্রির চেসিসে টিক)।'),
                    t('Pay VAT page : VAT Payment No (made by the system), Payment Date, Challan No, Challan Copy, the ticked chassis with a cross to leave one out.', 'Pay VAT পেজ : VAT Payment No (সিস্টেম তৈরি করে), Payment Date, Challan No, Challan Copy, টিক দেওয়া চেসিস ও একটি বাদ দেওয়ার ক্রস।'),
                    t('Adjust box : Adjustment, Use max, No adjustment. Payment Desk : Mode, Account, Amount, Bank Reference, Add.', 'Adjust বক্স : Adjustment, Use max, No adjustment। Payment Desk : Mode, Account, Amount, Bank Reference, Add।'),
                    t('Foot : Back, Clear, Pay VAT. Back asks Discard or Keep Editing when something was entered.', 'নিচে : Back, Clear, Pay VAT। কিছু লেখা থাকলে Back চাপলে Discard বা Keep Editing জিজ্ঞেস করে।')
                ],

                rules:
                [
                    t('Pending : a chassis of a Posted Sales Invoice - MB with VAT payable, not returned and not on a live payment.', 'Pending : Posted Sales Invoice - MB-এর চেসিস যার VAT প্রদেয় আছে, ফেরত হয়নি এবং কোনো চালু পেমেন্টে নেই।'),
                    t('When the company has a Head Office branch, VAT is paid only from it : switch to that branch on the top bar.', 'কোম্পানির Head Office শাখা থাকলে VAT শুধু সেখান থেকে পরিশোধ হয় : উপরের বারে ওই শাখায় যান।'),
                    t('Payment Date is required and cannot be in the future. The VAT Payment No goes by the branch, year and month of this date.', 'Payment Date আবশ্যক এবং ভবিষ্যতের হতে পারে না। VAT Payment No এই তারিখের শাখা, বছর ও মাস অনুযায়ী হয়।'),
                    t('Adjustment : whole taka, at most the open VAT Reimbursement - MB balance and at most the VAT payable. 0 is allowed.', 'Adjustment : পূর্ণ টাকা, সর্বোচ্চ খোলা VAT Reimbursement - MB ব্যালেন্স এবং সর্বোচ্চ প্রদেয় VAT। ০ চলবে।'),
                    t('The rest is paid by Cash (deposited at the bank) or Bank (online challan) only : never cheque, MFS, POS or EMI. One mode per payment.', 'বাকিটা শুধু Cash (ব্যাংকে জমা) বা Bank (অনলাইন চালান) দিয়ে পরিশোধ হয় : চেক, MFS, POS বা EMI কখনো নয়। প্রতি পেমেন্টে একটি মোড।'),
                    t('Cash accounts : the paying branch\'s own. Bank accounts : those not kept for another branch.', 'Cash হিসাব : পরিশোধকারী শাখার নিজের। Bank হিসাব : যেগুলো অন্য শাখার জন্য নির্দিষ্ট নয়।'),
                    t('The Payment Desk total must equal the amount to pay (VAT payable less adjustment). A fully adjusted payment needs no Cash or Bank.', 'Payment Desk-এর মোট অবশ্যই পরিশোধযোগ্য অঙ্কের সমান হবে (প্রদেয় VAT বাদ সমন্বয়)। পুরো সমন্বয় হলে Cash বা Bank লাগে না।'),
                    t('At most 500 chassis in one payment. A Challan No can be on one live payment only.', 'এক পেমেন্টে সর্বোচ্চ ৫০০ চেসিস। একটি Challan No শুধু একটি চালু পেমেন্টে থাকতে পারে।'),
                    t('If a ticked chassis was paid, returned or its sale cancelled meanwhile, the payment is refused : refresh and tick again.', 'টিক দেওয়া চেসিস এর মধ্যে পরিশোধ, ফেরত বা বিক্রি বাতিল হলে পেমেন্ট হয় না : Refresh করে আবার টিক দিন।'),
                    t('Posting Setup : VAT Payable - Motor Bikes must have its ledger before paying. Without the VAT Reimbursement - Motor Bikes ledger no adjustment is possible.', 'Posting Setup : পরিশোধের আগে VAT Payable - Motor Bikes-এর লেজার থাকতে হবে। VAT Reimbursement - Motor Bikes-এর লেজার না থাকলে সমন্বয় হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Paid part : a Payment Voucher. Debit VAT Payable - Motor Bikes; Credit the cash or bank account.', 'পরিশোধিত অংশ : একটি Payment Voucher। VAT Payable - Motor Bikes ডেবিট; ক্যাশ বা ব্যাংক হিসাব ক্রেডিট।'),
                    t('Adjusted part : a Journal Voucher. Debit VAT Payable - Motor Bikes; Credit VAT Reimbursement - Motor Bikes.', 'সমন্বিত অংশ : একটি Journal Voucher। VAT Payable - Motor Bikes ডেবিট; VAT Reimbursement - Motor Bikes ক্রেডিট।'),
                    t('Both vouchers are dated the Payment Date and carry the VAT Payment No as reference.', 'দুটি ভাউচারের তারিখ Payment Date এবং রেফারেন্সে VAT Payment No থাকে।')
                ]
            },

            //===================================================
            // 2. Pay VAT - Spare Parts, Accessories, Service Cafe
            //===================================================
            {
                key:'vat-payment-by-branch',

                icon:'fas fa-code-branch',

                art:'branches',

                title:t('Pay VAT - Spare Parts, Accessories and Service Cafe', 'VAT পরিশোধ - স্পেয়ার পার্টস, অ্যাক্সেসরিজ ও সার্ভিস ক্যাফে (VAT Payment)'),

                where:'VAT Management > VAT Books & Returns > VAT Payment > Spare Parts & Lubricants / Accessories / Service Cafe',

                summary:t(
                    'There is no chassis here : the VAT is paid by the VAT Payable balance of each branch. A part payment is allowed. The number is from the same PVAT series.',
                    'এখানে চেসিস নেই : প্রতিটি শাখার VAT Payable ব্যালেন্স ধরে VAT পরিশোধ হয়। আংশিক পরিশোধ করা যায়। নম্বর একই PVAT সিরিজের।'),

                steps:
                [
                    t('Open VAT Payment and pick the type tab : Spare Parts & Lubricants, Accessories or Service Cafe.', 'VAT Payment খুলে টাইপ ট্যাব বাছুন : Spare Parts & Lubricants, Accessories বা Service Cafe।'),
                    t('The Payable by Branch tab shows VAT Payable, VAT Reimbursement and Net to Pay of each branch. Press the branch name to see its postings.', 'Payable by Branch ট্যাবে প্রতিটি শাখার VAT Payable, VAT Reimbursement ও Net to Pay দেখায়। পোস্টিং দেখতে শাখার নামে চাপুন।'),
                    t('Press Pay VAT. Give the Payment Date.', 'Pay VAT চাপুন। Payment Date দিন।'),
                    t('Against each branch type Adjust and Pay, or press Fill (Fill all for every branch).', 'প্রতিটি শাখার বিপরীতে Adjust ও Pay লিখুন, অথবা Fill চাপুন (সব শাখার জন্য Fill all)।'),
                    t('On the Payment Desk pick the Mode and the Account, give the Amount and press Add.', 'Payment Desk-এ Mode ও Account বেছে Amount দিন এবং Add চাপুন।'),
                    t('Press Pay VAT. The payment shows on the Challans tab.', 'Pay VAT চাপুন। পেমেন্টটি Challans ট্যাবে দেখায়।')
                ],

                controls:
                [
                    t('Tabs : Payable by Branch, Challans. Month and date range as on the Motor Bikes tab.', 'ট্যাব : Payable by Branch, Challans। Month ও তারিখের পরিসর Motor Bikes ট্যাবের মতো।'),
                    t('Pay VAT : needs the Add permission; it works when a branch you may pay for has VAT payable.', 'Pay VAT : Add অনুমতি লাগে; আপনি যে শাখার জন্য পরিশোধ করতে পারেন তার VAT প্রদেয় থাকলে কাজ করে।'),
                    t('Paid From column : This branch, Head Office, or Nothing payable.', 'Paid From কলাম : এই শাখা, Head Office, অথবা Nothing payable।'),
                    t('Pay VAT page : VAT Payment No, Challan No, Payment Date; grid VAT Payable, Reimbursement, Adjust, Pay, Left, Fill, Fill all.', 'Pay VAT পেজ : VAT Payment No, Challan No, Payment Date; গ্রিড VAT Payable, Reimbursement, Adjust, Pay, Left, Fill, Fill all।'),
                    t('Adjust box : Adjustment (the total, read only), Use max, No adjustment. Payment Desk : Mode, Account, Amount, Bank Reference, Add.', 'Adjust বক্স : Adjustment (মোট, শুধু দেখার), Use max, No adjustment। Payment Desk : Mode, Account, Amount, Bank Reference, Add।'),
                    t('Foot : Back, Clear, Pay VAT.', 'নিচে : Back, Clear, Pay VAT।')
                ],

                rules:
                [
                    t('With a Head Office branch, only it pays, for every branch of the company. Without one, a branch pays its own VAT only.', 'Head Office শাখা থাকলে শুধু সেটিই পরিশোধ করে, কোম্পানির সব শাখার জন্য। না থাকলে একটি শাখা শুধু নিজের VAT পরিশোধ করে।'),
                    t('Pay and Adjust are whole taka, 0 or more. The paisa of a balance stays for the last payment.', 'Pay ও Adjust পূর্ণ টাকা, ০ বা বেশি। ব্যালেন্সের পয়সা শেষ পেমেন্টের জন্য থাকে।'),
                    t('For each branch : Pay + Adjust cannot be more than its VAT payable, and Adjust cannot be more than its VAT Reimbursement balance.', 'প্রতিটি শাখায় : Pay + Adjust তার প্রদেয় VAT-এর বেশি হতে পারে না, এবং Adjust তার VAT Reimbursement ব্যালেন্সের বেশি হতে পারে না।'),
                    t('At least one branch must have an amount to pay or to adjust.', 'কমপক্ষে একটি শাখায় পরিশোধ বা সমন্বয়ের অঙ্ক থাকতে হবে।'),
                    t('With a Month or a date range, VAT Payable shows the VAT of that period, never more than the open balance of the branch.', 'Month বা তারিখের পরিসর দিলে VAT Payable ওই সময়ের VAT দেখায়, শাখার খোলা ব্যালেন্সের বেশি কখনো নয়।'),
                    t('Cash or Bank only, one mode per payment. The Payment Desk total must equal the total of Pay.', 'শুধু Cash বা Bank, প্রতি পেমেন্টে একটি মোড। Payment Desk-এর মোট অবশ্যই Pay-এর মোটের সমান হবে।'),
                    t('Payment Date cannot be in the future. The Challan No is optional and is entered later from the Challans tab.', 'Payment Date ভবিষ্যতের হতে পারে না। Challan No ঐচ্ছিক এবং পরে Challans ট্যাব থেকে দেওয়া হয়।'),
                    t('Posting Setup : the VAT Payable ledger of the type must be chosen before paying; the VAT Reimbursement ledger before adjusting.', 'Posting Setup : পরিশোধের আগে ওই টাইপের VAT Payable লেজার বাছা থাকতে হবে; সমন্বয়ের আগে VAT Reimbursement লেজার।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Paid part : one Payment Voucher. Debit VAT Payable of the type, in the books of each branch paid for; Credit the cash or bank account of the paying branch.', 'পরিশোধিত অংশ : একটি Payment Voucher। ওই টাইপের VAT Payable ডেবিট, যে শাখার জন্য পরিশোধ তার হিসাবে; পরিশোধকারী শাখার ক্যাশ বা ব্যাংক হিসাব ক্রেডিট।'),
                    t('Adjusted part : one Journal Voucher per branch, in the books of that branch. Debit VAT Payable; Credit VAT Reimbursement of the type.', 'সমন্বিত অংশ : প্রতি শাখায় একটি Journal Voucher, ওই শাখার হিসাবে। VAT Payable ডেবিট; ওই টাইপের VAT Reimbursement ক্রেডিট।')
                ]
            },

            //===================================================
            // 3. VAT Challan (number, date, copy)
            //===================================================
            {
                key:'vat-challan',

                icon:'fas fa-receipt',

                art:'terms',

                title:t('VAT Challan : Number, Date and Copy', 'VAT চালান : নম্বর, তারিখ ও কপি (VAT Challan)'),

                where:'VAT Management > VAT Books & Returns > VAT Payment > Challans',

                summary:t(
                    'The treasury challan comes after the money is paid. Its number, its date and its scanned copy are entered on the payment from the Challans tab.',
                    'ট্রেজারি চালান টাকা পরিশোধের পরে আসে। তার নম্বর, তারিখ ও স্ক্যান কপি Challans ট্যাব থেকে পেমেন্টে দেওয়া হয়।'),

                steps:
                [
                    t('Open the Challans tab. A payment without a number shows Challan Pending.', 'Challans ট্যাব খুলুন। নম্বর ছাড়া পেমেন্টে Challan Pending দেখায়।'),
                    t('Press the VAT Challan icon on the row.', 'সারিতে VAT Challan আইকন চাপুন।'),
                    t('Give the Challan No and the Challan Date.', 'Challan No ও Challan Date দিন।'),
                    t('Motor Bikes : press Upload Copy and pick the scanned challan or its photo.', 'Motor Bikes : Upload Copy চেপে স্ক্যান করা চালান বা তার ছবি বাছুন।'),
                    t('Press Save. The copy is saved together with the number.', 'Save চাপুন। কপি নম্বরের সাথে একসাথে Save হয়।')
                ],

                controls:
                [
                    t('VAT Challan icon : on a Paid payment. On Motor Bikes also on a Cancelled payment that has a copy, to view only.', 'VAT Challan আইকন : Paid পেমেন্টে। Motor Bikes-এ কপি থাকা Cancelled পেমেন্টেও, শুধু দেখার জন্য।'),
                    t('Pop-up : Challan No, Challan Date, Upload Copy, Remove, Close, Save. Save needs the Add permission.', 'পপ-আপ : Challan No, Challan Date, Upload Copy, Remove, Close, Save। Save-এ Add অনুমতি লাগে।'),
                    t('Copy : only on the Motor Bikes tab. The other tabs take the number and the date only.', 'কপি : শুধু Motor Bikes ট্যাবে। অন্য ট্যাবে শুধু নম্বর ও তারিখ।'),
                    t('List : Copy attached or Copy missing shows under the challan number (Motor Bikes).', 'তালিকা : চালান নম্বরের নিচে Copy attached বা Copy missing দেখায় (Motor Bikes)।'),
                    t('The challan and its copy can also be given on the Pay VAT page of Motor Bikes at the time of paying.', 'Motor Bikes-এর Pay VAT পেজে পরিশোধের সময়ও চালান ও কপি দেওয়া যায়।')
                ],

                rules:
                [
                    t('Only a Paid payment takes a challan. A Cancelled payment is view only.', 'শুধু Paid পেমেন্টে চালান দেওয়া যায়। Cancelled পেমেন্ট শুধু দেখার।'),
                    t('Challan No : at most 60 characters, and not on another live VAT payment.', 'Challan No : সর্বোচ্চ ৬০ অক্ষর, এবং অন্য কোনো চালু VAT পেমেন্টে থাকা চলবে না।'),
                    t('Challan Date cannot be in the future.', 'Challan Date ভবিষ্যতের হতে পারে না।'),
                    t('Motor Bikes : Save needs the Challan No or a copy. Other tabs : the Challan No.', 'Motor Bikes : Save-এ Challan No অথবা কপি লাগে। অন্য ট্যাবে : Challan No।'),
                    t('Copy : PDF, JPG or PNG. A PDF at most 2 MB; a picture is made smaller by itself; at most 10 MB.', 'কপি : PDF, JPG বা PNG। PDF সর্বোচ্চ ২ MB; ছবি নিজে থেকে ছোট হয়; সর্বোচ্চ ১০ MB।'),
                    t('A new upload replaces the old copy. Remove takes the saved copy off when Save is pressed.', 'নতুন আপলোড পুরোনো কপি বদলে দেয়। Remove করলে Save চাপার সময় সংরক্ষিত কপি সরে যায়।'),
                    t('Print lock : once a document set with this challan copy is printed for any of its chassis, the copy shows Printed · locked and cannot be replaced or removed. The number and the date can still be saved.', 'প্রিন্ট লক : এই চালান কপিসহ কোনো ডকুমেন্ট সেট তার যেকোনো চেসিসের জন্য প্রিন্ট হলে কপিতে Printed · locked দেখায় এবং বদলানো বা সরানো যায় না। নম্বর ও তারিখ তখনও Save করা যায়।'),
                    t('The number can be corrected later the same way; the change is kept in the History.', 'নম্বর পরে একইভাবে সংশোধন করা যায়; পরিবর্তন History-তে থাকে।')
                ],

                switches:
                [
                    t('Registration Management > Documents Portal > Allow VAT Challan Re-upload After Print : ON = a printed copy can be replaced or removed again. OFF = a printed copy is locked. Turn it ON only to correct a wrong copy, then OFF again.', 'Registration Management > Documents Portal > Allow VAT Challan Re-upload After Print : ON = প্রিন্ট হওয়া কপি আবার বদলানো বা সরানো যায়। OFF = প্রিন্ট হওয়া কপি লক থাকে। শুধু ভুল কপি সংশোধনের জন্য ON করুন, তারপর আবার OFF।')
                ],

                posts:
                [
                    t('Nothing : the vouchers were posted when the VAT was paid.', 'কিছু নয় : VAT পরিশোধের সময়ই ভাউচার পোস্ট হয়েছে।')
                ]
            },

            //===================================================
            // 4. View and cancel a VAT payment
            //===================================================
            {
                key:'vat-payment-cancel',

                icon:'fas fa-ban',

                art:'accounts',

                title:t('View and Cancel a VAT Payment', 'VAT পেমেন্ট দেখা ও বাতিল (Cancel Payment)'),

                where:'VAT Management > VAT Books & Returns > VAT Payment > Challans',

                summary:t(
                    'A saved payment is never edited. It is viewed read only, and a payment entered by mistake is cancelled with a reason.',
                    'সংরক্ষিত পেমেন্ট কখনো এডিট হয় না। এটি শুধু দেখা যায়, এবং ভুলে এন্ট্রি হওয়া পেমেন্ট কারণসহ বাতিল করা হয়।'),

                steps:
                [
                    t('Open the Challans tab of the type.', 'ওই টাইপের Challans ট্যাব খুলুন।'),
                    t('Press View to see the payment on the Pay VAT page, read only.', 'পেমেন্টটি Pay VAT পেজে শুধু দেখার জন্য View চাপুন।'),
                    t('To cancel, press Cancel on the row, write the Reason and press Cancel Payment.', 'বাতিল করতে সারিতে Cancel চাপুন, Reason লিখুন এবং Cancel Payment চাপুন।'),
                    t('Pay the VAT again with the right figures.', 'সঠিক অঙ্ক দিয়ে VAT আবার পরিশোধ করুন।')
                ],

                controls:
                [
                    t('View : on every payment. Nothing can be typed or saved there.', 'View : প্রতিটি পেমেন্টে। সেখানে কিছু লেখা বা Save করা যায় না।'),
                    t('Cancel : on a Paid payment. It needs the Delete permission.', 'Cancel : Paid পেমেন্টে। Delete অনুমতি লাগে।'),
                    t('Motor Bikes : press the Chassis count to see the chassis; Copy Chassis copies their numbers.', 'Motor Bikes : চেসিস দেখতে Chassis সংখ্যায় চাপুন; Copy Chassis তাদের নম্বর কপি করে।'),
                    t('History (header) : every payment, challan entry, copy and cancel of the page.', 'History (হেডার) : পেজের প্রতিটি পেমেন্ট, চালান এন্ট্রি, কপি ও বাতিল।')
                ],

                rules:
                [
                    t('Statuses : a payment is Paid or Cancelled. A chassis is Pending or Paid.', 'অবস্থা : পেমেন্ট Paid বা Cancelled। চেসিস Pending বা Paid।'),
                    t('Cancel needs a reason of at least 5 characters.', 'Cancel-এ কমপক্ষে ৫ অক্ষরের কারণ লাগে।'),
                    t('Only a Paid payment is cancelled; a Cancelled one stays as it is.', 'শুধু Paid পেমেন্ট বাতিল হয়; Cancelled পেমেন্ট যেমন আছে তেমন থাকে।'),
                    t('Motor Bikes : the chassis of the payment go back to Pending. Other types : the VAT of its branches is payable again.', 'Motor Bikes : পেমেন্টের চেসিস Pending-এ ফেরে। অন্য টাইপ : তার শাখাগুলোর VAT আবার প্রদেয় হয়।'),
                    t('The challan copy stays on the cancelled record.', 'চালান কপি বাতিল রেকর্ডে থেকে যায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('The Payment Voucher and every Journal Voucher of the payment are cancelled by reversing entries.', 'পেমেন্টের Payment Voucher ও প্রতিটি Journal Voucher উল্টো এন্ট্রি দিয়ে বাতিল হয়।')
                ]
            },

            //===================================================
            // 5. Sales VAT
            //===================================================
            {
                key:'sales-vat',

                icon:'fas fa-percent',

                art:'ledger',

                title:t('Sales VAT Rates', 'বিক্রির VAT রেট (Sales VAT)'),

                where:'VAT Management > VAT Setup > Sales VAT',

                inFlow:false,

                summary:t(
                    'The VAT rate on sales, by VAT type and date. One rule holds one rate for a period. Its code starts with SVT.',
                    'VAT টাইপ ও তারিখ অনুযায়ী বিক্রির VAT রেট। একটি রুলে একটি সময়ের জন্য একটি রেট থাকে। কোড শুরু হয় SVT দিয়ে।'),

                steps:
                [
                    t('Open Sales VAT and press Add.', 'Sales VAT খুলে Add চাপুন।'),
                    t('Pick the VAT Type and give the VAT Rate (%).', 'VAT Type বাছুন এবং VAT Rate (%) দিন।'),
                    t('Give Effective From and Valid To. Valid To comes as the 30 June that ends the financial year.', 'Effective From ও Valid To দিন। Valid To অর্থবছর শেষের ৩০ জুন হিসেবে আসে।'),
                    t('Press Save.', 'Save চাপুন।'),
                    t('Next year with the same rate : open the rule and press Extend. A new rate : add a new rule.', 'পরের বছর একই রেট হলে : রুল খুলে Extend চাপুন। নতুন রেট হলে : নতুন রুল যোগ করুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; tabs All Rules and one per VAT type; filter All States; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ট্যাব All Rules ও প্রতি VAT টাইপে একটি; ফিল্টার All States; সারি View, Edit, Delete।'),
                    t('Form : steps VAT Information & Rate and Ledger & Status; Save or Update, Clear, Extend, back arrow.', 'ফর্ম : ধাপ VAT Information & Rate ও Ledger & Status; Save বা Update, Clear, Extend, ফেরার তীর।'),
                    t('Extend : on a saved, Active rule. It moves Valid To to the next 30 June. Save or clear your changes first.', 'Extend : Save হওয়া Active রুলে। এটি Valid To পরের ৩০ জুনে নিয়ে যায়। আগে আপনার পরিবর্তন Save বা Clear করুন।'),
                    t('VAT Current Account (Posting Setup) : shown only, it cannot be picked here.', 'VAT Current Account (Posting Setup) : শুধু দেখায়, এখানে বাছা যায় না।'),
                    t('A warning on top of the list names the rules that are Expiring or Expired.', 'তালিকার উপরে একটি সতর্কবার্তা Expiring বা Expired রুলগুলোর নাম দেখায়।')
                ],

                rules:
                [
                    t('VAT Types : Motor Bikes, Spare Parts, Lubricants, Accessories, Service Charges, Service Cafe. The type is fixed once the rule is saved.', 'VAT টাইপ : Motor Bikes, Spare Parts, Lubricants, Accessories, Service Charges, Service Cafe। রুল Save হলে টাইপ আর বদলায় না।'),
                    t('VAT Rate : from 0 to 100 %, at most 2 decimals.', 'VAT Rate : ০ থেকে ১০০ %, সর্বোচ্চ ২ দশমিক।'),
                    t('Effective From and Valid To are required; Valid To cannot be before Effective From.', 'Effective From ও Valid To আবশ্যক; Valid To কখনো Effective From-এর আগে হতে পারে না।'),
                    t('Active rules of one type never share a day.', 'একই টাইপের Active রুল কখনো একই দিনে পড়ে না।'),
                    t('A new rule must change the rate of the rule before it and after it. The same rate is refused : extend that rule.', 'নতুন রুলকে আগের ও পরের রুলের রেট বদলাতে হবে। একই রেট গ্রহণ হয় না : ওই রুল Extend করুন।'),
                    t('The ledger comes from Posting Setup for the VAT type. Without it, or with an inactive ledger, the rule is not saved.', 'লেজার ওই VAT টাইপের Posting Setup থেকে আসে। এটি না থাকলে বা লেজার নিষ্ক্রিয় হলে রুল Save হয় না।'),
                    t('Rate State : Current, Expiring (30 days or less left and no next rule), Expired, Upcoming, Old (a later rule took over), Inactive.', 'Rate State : Current, Expiring (৩০ দিন বা কম বাকি এবং পরের রুল নেই), Expired, Upcoming, Old (পরের রুল দায়িত্ব নিয়েছে), Inactive।'),
                    t('An Inactive rule is not extended. A deleted rule that would overlap an active one is not restored.', 'Inactive রুল Extend হয় না। মোছা রুল কোনো Active রুলের সাথে মিলে গেলে Restore হয় না।'),
                    t('The code is never used again, also after a delete. Remarks : at most 1000 characters.', 'কোড আর কখনো ব্যবহার হয় না, মোছার পরেও। Remarks : সর্বোচ্চ ১০০০ অক্ষর।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is setup. The sales pages read the rate in force on the document date.', 'কিছু নয় : এটি সেটআপ। বিক্রির পেজগুলো ডকুমেন্টের তারিখে কার্যকর রেট নেয়।')
                ]
            },

            //===================================================
            // 6. Purchase VAT
            //===================================================
            {
                key:'purchase-vat',

                icon:'fas fa-file-invoice-dollar',

                art:'truck',

                title:t('Purchase VAT Rates', 'ক্রয়ের VAT রেট (Purchase VAT)'),

                where:'VAT Management > VAT Setup > Purchase VAT',

                inFlow:false,

                summary:t(
                    'The VAT rate on purchases, by VAT type and date, and whether that VAT can be claimed. Its code starts with PVT.',
                    'VAT টাইপ ও তারিখ অনুযায়ী ক্রয়ের VAT রেট, এবং ওই VAT দাবি করা যায় কিনা। কোড শুরু হয় PVT দিয়ে।'),

                steps:
                [
                    t('Open Purchase VAT and press Add.', 'Purchase VAT খুলে Add চাপুন।'),
                    t('Pick the VAT Type and give the VAT Rate (%).', 'VAT Type বাছুন এবং VAT Rate (%) দিন।'),
                    t('Give Effective From and Valid To.', 'Effective From ও Valid To দিন।'),
                    t('Set Input Credit Allowed to Yes or No, then press Save.', 'Input Credit Allowed Yes বা No করুন, তারপর Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; tabs All Rules and one per VAT type; filter All States; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ট্যাব All Rules ও প্রতি VAT টাইপে একটি; ফিল্টার All States; সারি View, Edit, Delete।'),
                    t('Form : steps VAT Information & Rate and Ledger & Status; Input Credit Allowed, Status; Save or Update, Clear, Extend.', 'ফর্ম : ধাপ VAT Information & Rate ও Ledger & Status; Input Credit Allowed, Status; Save বা Update, Clear, Extend।')
                ],

                rules:
                [
                    t('VAT Types : Motor Bikes, Spare Parts, Lubricants, Accessories, Service Cafe. The type is fixed once the rule is saved.', 'VAT টাইপ : Motor Bikes, Spare Parts, Lubricants, Accessories, Service Cafe। রুল Save হলে টাইপ আর বদলায় না।'),
                    t('Rate, period, overlap, same rate, Extend and Rate State work as on Sales VAT.', 'রেট, সময়কাল, ওভারল্যাপ, একই রেট, Extend ও Rate State Sales VAT-এর মতোই কাজ করে।'),
                    t('A purchase that carries VAT is refused when the type has no Purchase VAT rule on its date : extend or add the rule first.', 'VAT-সহ ক্রয় গ্রহণ হয় না যদি তার তারিখে ওই টাইপের Purchase VAT রুল না থাকে : আগে রুল Extend বা যোগ করুন।'),
                    t('The VAT of a purchase is claimed only when Input Credit Allowed is Yes and Sales VAT is applicable for the type on that date.', 'ক্রয়ের VAT শুধু তখনই দাবি হয় যখন Input Credit Allowed Yes এবং ওই তারিখে টাইপটির Sales VAT প্রযোজ্য।'),
                    t('Service Cafe : a Purchase - Cafe with the VAT Bill tick takes its input VAT only with a Service Cafe rule that has Input Credit Allowed.', 'Service Cafe : VAT Bill টিকসহ Purchase - Cafe শুধু Input Credit Allowed থাকা Service Cafe রুল থাকলে ইনপুট VAT নেয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing here. On the purchase : Debit the stock (cost, with the VAT that cannot be claimed); Debit VAT Current Account of the type (the VAT that can be claimed); Credit the supplier.', 'এখানে কিছু নয়। ক্রয়ে : স্টক ডেবিট (খরচ, দাবি করা যায় না এমন VAT-সহ); ওই টাইপের VAT Current Account ডেবিট (দাবিযোগ্য VAT); সরবরাহকারী ক্রেডিট।')
                ]
            },

            //===================================================
            // 7. VAT Configuration
            //===================================================
            {
                key:'vat-configuration',

                icon:'fas fa-sliders',

                art:'workspace',

                title:t('VAT Configuration', 'VAT কনফিগারেশন (VAT Configuration)'),

                where:'VAT Management > VAT Setup > VAT Configuration',

                inFlow:false,

                summary:t(
                    'The switches that say whether a type carries VAT and whether the VAT is inside the price or on top. Each switch has an Effective From date.',
                    'যে সুইচগুলো ঠিক করে কোনো টাইপে VAT আছে কিনা এবং VAT দামের ভেতরে নাকি ওপরে। প্রতিটি সুইচের একটি Effective From তারিখ আছে।'),

                steps:
                [
                    t('Open VAT Configuration.', 'VAT Configuration খুলুন।'),
                    t('Turn the switch ON or OFF and give its Effective From.', 'সুইচ ON বা OFF করুন এবং তার Effective From দিন।'),
                    t('Apply. A Critical switch needs a reason and changes only after an administrator approves it.', 'Apply করুন। Critical সুইচে কারণ লাগে এবং অ্যাডমিনিস্ট্রেটর অনুমোদন করলেই বদলায়।')
                ],

                controls:
                [
                    t('Each switch : ON / OFF, its Effective From, Reset.', 'প্রতিটি সুইচ : ON / OFF, তার Effective From, Reset।'),
                    t('Critical tag : the change goes for approval and is kept in the history.', 'Critical ট্যাগ : পরিবর্তন অনুমোদনে যায় এবং History-তে থাকে।')
                ],

                rules:
                [
                    t('A document follows the state in force on its own date. Before the first change a type carries VAT.', 'ডকুমেন্ট তার নিজের তারিখে কার্যকর অবস্থা মানে। প্রথম পরিবর্তনের আগে টাইপে VAT থাকে।'),
                    t('Posted documents keep their figures.', 'পোস্ট হওয়া ডকুমেন্টের অঙ্ক বদলায় না।'),
                    t('Motor bikes have no such switch : a bike sale always carries VAT, inside the MRP.', 'মোটর বাইকের এমন সুইচ নেই : বাইক বিক্রিতে সবসময় VAT থাকে, MRP-র ভেতরে।'),
                    t('VAT Included in MRP works only while Sales VAT Applicable of the type is ON and Sales VAT holds its rate.', 'VAT Included in MRP শুধু তখন কাজ করে যখন ওই টাইপের Sales VAT Applicable ON এবং Sales VAT-এ তার রেট আছে।')
                ],

                switches:
                [
                    t('Purchase VAT Applicable : Spare Parts & Lubricants / Accessories : ON = the purchase carries VAT at the Purchase VAT rate. OFF = the purchase carries no VAT.', 'Purchase VAT Applicable : Spare Parts & Lubricants / Accessories : ON = ক্রয়ে Purchase VAT রেটে VAT থাকে। OFF = ক্রয়ে VAT নেই।'),
                    t('Sales VAT Applicable : Spare Parts & Lubricants / Accessories : ON = the sale carries VAT. OFF = the sale carries no VAT, and purchase VAT is not claimed.', 'Sales VAT Applicable : Spare Parts & Lubricants / Accessories : ON = বিক্রিতে VAT থাকে। OFF = বিক্রিতে VAT নেই, এবং ক্রয়ের VAT দাবি হয় না।'),
                    t('Sales VAT Applicable : Service Charges : ON = service charges carry VAT on estimates and service invoices. OFF = billed without VAT.', 'Sales VAT Applicable : Service Charges : ON = এস্টিমেট ও সার্ভিস ইনভয়েসে সার্ভিস চার্জে VAT থাকে। OFF = VAT ছাড়া বিল হয়।'),
                    t('Sales VAT Applicable : Service Cafe : ON = a cafe sale carries VAT at the Service Cafe rate. OFF = no VAT.', 'Sales VAT Applicable : Service Cafe : ON = ক্যাফে বিক্রিতে Service Cafe রেটে VAT থাকে। OFF = VAT নেই।'),
                    t('Purchase VAT Applicable : Service Cafe : ON = a VAT Bill purchase of the cafe takes input VAT. OFF = it takes none.', 'Purchase VAT Applicable : Service Cafe : ON = ক্যাফের VAT Bill ক্রয়ে ইনপুট VAT ধরা হয়। OFF = ধরা হয় না।'),
                    t('VAT Included in MRP : Service Charges / Spare Parts & Lubricants / Accessories / Service Cafe : ON = the VAT is inside the price. OFF = the VAT is added on top (100 at 10 % is 110 from the customer).', 'VAT Included in MRP : Service Charges / Spare Parts & Lubricants / Accessories / Service Cafe : ON = VAT দামের ভেতরে। OFF = VAT ওপরে যোগ হয় (১০ %-এ ১০০ হলে গ্রাহক দেন ১১০)।')
                ],

                posts:
                [
                    t('Nothing : it is setup.', 'কিছু নয় : এটি সেটআপ।')
                ]
            },

            //===================================================
            // 8. How VAT is worked out : motor bike sale
            //===================================================
            {
                key:'vat-on-bike-sale',

                icon:'fas fa-motorcycle',

                art:'bike',

                title:t('How VAT Is Worked Out : Motor Bike Sale', 'VAT কীভাবে হিসাব হয় : মোটর বাইক বিক্রি'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB',

                inFlow:false,

                summary:t(
                    'The VAT of a bike is inside its MRP. The part on the company\'s value addition is kept per chassis as VAT payable and is paid later on VAT Payment.',
                    'বাইকের VAT তার MRP-র ভেতরে থাকে। কোম্পানির মূল্য সংযোজনের অংশটি চেসিস ধরে প্রদেয় VAT হিসেবে থাকে এবং পরে VAT Payment-এ পরিশোধ হয়।'),

                steps:
                [
                    t('Make and post the Sales Invoice - MB as usual : nothing is typed for VAT.', 'Sales Invoice - MB স্বাভাবিকভাবে তৈরি ও পোস্ট করুন : VAT-এর জন্য কিছু লিখতে হয় না।'),
                    t('The VAT inside the price is worked out with the Motor Bikes rate, in whole taka.', 'দামের ভেতরের VAT Motor Bikes রেট দিয়ে পূর্ণ টাকায় হিসাব হয়।'),
                    t('VAT payable of the chassis = VAT inside the price, less the VAT inside the DP of the price card.', 'চেসিসের প্রদেয় VAT = দামের ভেতরের VAT, বাদ প্রাইস কার্ডের DP-র ভেতরের VAT।'),
                    t('After posting, the chassis shows on VAT Payment > Motor Bikes > Pending.', 'পোস্টের পরে চেসিস VAT Payment > Motor Bikes > Pending-এ দেখায়।')
                ],

                controls:
                [
                    t('No VAT box on the invoice : the figures come from the price card, the rate and the switch below.', 'ইনভয়েসে VAT-এর বক্স নেই : অঙ্ক আসে প্রাইস কার্ড, রেট ও নিচের সুইচ থেকে।')
                ],

                rules:
                [
                    t('The bike must have a DP on its price card for the invoice date; without it the VAT payable cannot be worked out and the invoice is refused.', 'ইনভয়েসের তারিখে বাইকের প্রাইস কার্ডে DP থাকতে হবে; না থাকলে প্রদেয় VAT হিসাব হয় না এবং ইনভয়েস গ্রহণ হয় না।'),
                    t('Posting Setup : VAT Payable - Motor Bikes must have its ledger, or the sale does not post.', 'Posting Setup : VAT Payable - Motor Bikes-এর লেজার থাকতে হবে, নইলে বিক্রি পোস্ট হয় না।'),
                    t('A returned chassis leaves the Pending list of VAT Payment.', 'ফেরত হওয়া চেসিস VAT Payment-এর Pending তালিকা থেকে সরে যায়।')
                ],

                switches:
                [
                    t('Sales Invoices - MB > VAT On Net Price - Motor Bikes : ON = the VAT is worked on what the customer pays, after campaign, membership and special discount. OFF = on the full MRP; a discount does not reduce it.', 'Sales Invoices - MB > VAT On Net Price - Motor Bikes : ON = গ্রাহক যা দেন তার ওপর VAT হিসাব হয়, ক্যাম্পেইন, মেম্বারশিপ ও স্পেশাল ডিসকাউন্টের পরে। OFF = পুরো MRP-র ওপর; ডিসকাউন্টে VAT কমে না।')
                ],

                posts:
                [
                    t('With the invoice : Credit VAT Current Account (the VAT paid at source on the bike); Credit VAT Payable - Motor Bikes (the VAT payable of the chassis).', 'ইনভয়েসের সাথে : VAT Current Account ক্রেডিট (বাইকে উৎসে দেওয়া VAT); VAT Payable - Motor Bikes ক্রেডিট (চেসিসের প্রদেয় VAT)।'),
                    t('The difference left goes to VAT Reimbursement - Motor Bikes : Debit when the VAT paid at source is the higher one, Credit when it is lower.', 'বাকি পার্থক্য VAT Reimbursement - Motor Bikes-এ যায় : উৎসে দেওয়া VAT বেশি হলে ডেবিট, কম হলে ক্রেডিট।')
                ]
            },

            //===================================================
            // 9. How VAT is worked out : spare parts and accessories
            //===================================================
            {
                key:'vat-on-counter-sale',

                icon:'fas fa-gears',

                art:'parts',

                title:t('How VAT Is Worked Out : Spare Parts and Accessories Sale', 'VAT কীভাবে হিসাব হয় : স্পেয়ার পার্টস ও অ্যাক্সেসরিজ বিক্রি'),

                where:'Sales Invoices - SP and Sales Invoices - AC',

                inFlow:false,

                summary:t(
                    'VAT is charged on the net the customer pays. Only the VAT above the VAT paid at source is owed : it goes to VAT Payable and is paid by branch on VAT Payment.',
                    'গ্রাহক যে নিট অঙ্ক দেন তার ওপর VAT ধরা হয়। শুধু উৎসে দেওয়া VAT-এর ওপরের অংশই প্রদেয় : এটি VAT Payable-এ যায় এবং VAT Payment-এ শাখা ধরে পরিশোধ হয়।'),

                steps:
                [
                    t('Make the invoice as usual. The page checks Sales VAT Applicable of the type on the invoice date.', 'ইনভয়েস স্বাভাবিকভাবে করুন। পেজ ইনভয়েসের তারিখে ওই টাইপের Sales VAT Applicable দেখে।'),
                    t('The VAT of each line is worked on its price after the discounts, in whole taka.', 'প্রতি লাইনের VAT ডিসকাউন্টের পরের দামের ওপর পূর্ণ টাকায় হিসাব হয়।'),
                    t('VAT inside : the customer pays the price and the VAT is taken out of it. VAT on top : the VAT is added to the price.', 'VAT ভেতরে : গ্রাহক দাম দেন এবং VAT তা থেকে বের করা হয়। VAT ওপরে : VAT দামের সাথে যোগ হয়।'),
                    t('Post the invoice. The VAT above the VAT paid at source shows on VAT Payment under the branch.', 'ইনভয়েস পোস্ট করুন। উৎসে দেওয়া VAT-এর ওপরের VAT VAT Payment-এ শাখার নিচে দেখায়।')
                ],

                controls:
                [
                    t('No VAT box to type : the rate comes from Sales VAT (Spare Parts, Lubricants or Accessories) and the stock batch.', 'VAT লেখার বক্স নেই : রেট আসে Sales VAT (Spare Parts, Lubricants বা Accessories) ও স্টক ব্যাচ থেকে।'),
                    t('Customer print : it shows the VAT only while the Show VAT switch of the page is ON. The office copy always shows it.', 'গ্রাহকের প্রিন্ট : পেজের Show VAT সুইচ ON থাকলেই VAT দেখায়। অফিস কপিতে সবসময় দেখায়।')
                ],

                rules:
                [
                    t('Sales VAT Applicable OFF on the date : the sale carries no VAT.', 'তারিখে Sales VAT Applicable OFF হলে : বিক্রিতে VAT নেই।'),
                    t('A discount always takes its share of the VAT with it.', 'ডিসকাউন্ট সবসময় তার অংশের VAT সাথে নিয়ে যায়।'),
                    t('VAT paid at source = the VAT the purchase of the units sold put on VAT Current Account.', 'উৎসে দেওয়া VAT = বিক্রি হওয়া ইউনিটের ক্রয়ে VAT Current Account-এ যে VAT ধরা হয়েছিল।'),
                    t('When the VAT paid at source is the higher one, the excess is not an expense : it waits on VAT Reimbursement and is adjusted when the VAT is paid.', 'উৎসে দেওয়া VAT বেশি হলে বাড়তি অংশ খরচ নয় : এটি VAT Reimbursement-এ থাকে এবং VAT পরিশোধের সময় সমন্বয় হয়।'),
                    t('Posting Setup : the VAT Payable and VAT Reimbursement ledgers of the type must be chosen, or a sale with such a difference does not post.', 'Posting Setup : ওই টাইপের VAT Payable ও VAT Reimbursement লেজার বাছা থাকতে হবে, নইলে এমন পার্থক্যসহ বিক্রি পোস্ট হয় না।'),
                    t('The spare parts and accessories of a workshop bill post their VAT the same way.', 'ওয়ার্কশপ বিলের স্পেয়ার পার্টস ও অ্যাক্সেসরিজের VAT একইভাবে পোস্ট হয়।')
                ],

                switches:
                [
                    t('VAT Configuration > Sales VAT Applicable : Spare Parts & Lubricants / Accessories : ON = the sale carries VAT. OFF = no VAT.', 'VAT Configuration > Sales VAT Applicable : Spare Parts & Lubricants / Accessories : ON = বিক্রিতে VAT থাকে। OFF = VAT নেই।'),
                    t('VAT Configuration > VAT Included in MRP : Spare Parts & Lubricants / Accessories : ON = the VAT is inside the price. OFF = the VAT is added on top at the Sales VAT rate.', 'VAT Configuration > VAT Included in MRP : Spare Parts & Lubricants / Accessories : ON = VAT দামের ভেতরে। OFF = Sales VAT রেটে VAT ওপরে যোগ হয়।'),
                    t('Workshop Configuration > Show VAT on Prints (Estimate, Service Invoice, Counter Sale) : ON = the spare parts counter sale print shows the VAT. OFF = it is left out. Print only.', 'Workshop Configuration > Show VAT on Prints (Estimate, Service Invoice, Counter Sale) : ON = স্পেয়ার পার্টস কাউন্টার বিক্রির প্রিন্টে VAT দেখায়। OFF = বাদ থাকে। শুধু প্রিন্টে।'),
                    t('Sales Invoices - AC > Show VAT on Print - AC : ON = the customer copy of the accessories invoice shows the VAT. OFF = the customer copy says nothing of VAT. Print only.', 'Sales Invoices - AC > Show VAT on Print - AC : ON = অ্যাক্সেসরিজ ইনভয়েসের গ্রাহক কপিতে VAT দেখায়। OFF = গ্রাহক কপিতে VAT-এর কিছু থাকে না। শুধু প্রিন্টে।')
                ],

                posts:
                [
                    t('With the invoice : Credit VAT Current Account of the type (the VAT paid at source); Credit VAT Payable - Spare Parts & Lubricants or VAT Payable - Accessories (the VAT above it).', 'ইনভয়েসের সাথে : ওই টাইপের VAT Current Account ক্রেডিট (উৎসে দেওয়া VAT); VAT Payable - Spare Parts & Lubricants বা VAT Payable - Accessories ক্রেডিট (তার ওপরের VAT)।'),
                    t('When the VAT paid at source is higher : Debit VAT Reimbursement - Spare Parts & Lubricants or VAT Reimbursement - Accessories for the excess.', 'উৎসে দেওয়া VAT বেশি হলে : বাড়তি অংশে VAT Reimbursement - Spare Parts & Lubricants বা VAT Reimbursement - Accessories ডেবিট।')
                ]
            },

            //===================================================
            // 10. How VAT is worked out : service bill and cafe
            //===================================================
            {
                key:'vat-on-service-and-cafe',

                icon:'fas fa-mug-hot',

                art:'pos',

                title:t('How VAT Is Worked Out : Service Bill and Service Cafe', 'VAT কীভাবে হিসাব হয় : সার্ভিস বিল ও সার্ভিস ক্যাফে'),

                where:'Service Operations > Service Invoices, Service Estimates, Cafe Sale and Purchase - Cafe',

                inFlow:false,

                summary:t(
                    'A service charge has no VAT paid at source, so its whole VAT is payable. The cafe pays VAT on its value addition, like spare parts.',
                    'সার্ভিস চার্জে উৎসে দেওয়া VAT নেই, তাই তার পুরো VAT প্রদেয়। ক্যাফে স্পেয়ার পার্টসের মতো মূল্য সংযোজনের ওপর VAT দেয়।'),

                steps:
                [
                    t('Service Invoice and Service Estimate : service lines take the Service Charges rate; parts, lubricants and accessories take their own rate.', 'Service Invoice ও Service Estimate : সার্ভিস লাইনে Service Charges রেট; পার্টস, লুব্রিকেন্ট ও অ্যাক্সেসরিজে নিজ নিজ রেট।'),
                    t('Each line is inside the price or on top by the VAT Included in MRP switch of its type.', 'প্রতি লাইনে VAT ভেতরে না ওপরে তা তার টাইপের VAT Included in MRP সুইচ ঠিক করে।'),
                    t('Cafe Sale : the VAT is worked on the slip after the discount, in whole taka.', 'Cafe Sale : ডিসকাউন্টের পরে স্লিপের ওপর পূর্ণ টাকায় VAT হিসাব হয়।'),
                    t('Purchase - Cafe : tick VAT Bill when the supplier bill holds VAT; the VAT is taken out of the stock cost.', 'Purchase - Cafe : সরবরাহকারীর বিলে VAT থাকলে VAT Bill টিক দিন; VAT স্টকের খরচ থেকে আলাদা হয়।'),
                    t('The VAT payable of the cafe is paid on VAT Payment > Service Cafe.', 'ক্যাফের প্রদেয় VAT VAT Payment > Service Cafe-তে পরিশোধ হয়।')
                ],

                controls:
                [
                    t('VAT Bill tick on Purchase - Cafe : without it the purchase holds no input VAT.', 'Purchase - Cafe-তে VAT Bill টিক : এটি ছাড়া ক্রয়ে ইনপুট VAT ধরা হয় না।'),
                    t('Prints of the estimate and the service invoice show the VAT only while Show VAT on Prints is ON.', 'এস্টিমেট ও সার্ভিস ইনভয়েসের প্রিন্টে শুধু Show VAT on Prints ON থাকলে VAT দেখায়।')
                ],

                rules:
                [
                    t('A cafe sale carries VAT only when Sales VAT Applicable : Service Cafe is ON and Sales VAT holds an active Service Cafe rate on its date.', 'ক্যাফে বিক্রিতে VAT শুধু তখনই থাকে যখন Sales VAT Applicable : Service Cafe ON এবং তার তারিখে Sales VAT-এ সক্রিয় Service Cafe রেট আছে।'),
                    t('Cafe, VAT inside : the slip total does not change. VAT on top : the customer pays the price and the VAT.', 'ক্যাফে, VAT ভেতরে : স্লিপের মোট বদলায় না। VAT ওপরে : গ্রাহক দাম ও VAT দুটোই দেন।'),
                    t('A cafe sale with VAT does not post until VAT Payable - Service Cafe has its ledger on Posting Setup.', 'Posting Setup-এ VAT Payable - Service Cafe-এর লেজার না থাকা পর্যন্ত VAT-সহ ক্যাফে বিক্রি পোস্ট হয় না।'),
                    t('Cafe input VAT above the VAT of the sale is not an expense : it waits on VAT Reimbursement - Service Cafe.', 'বিক্রির VAT-এর চেয়ে বেশি ক্যাফে ইনপুট VAT খরচ নয় : এটি VAT Reimbursement - Service Cafe-তে থাকে।'),
                    t('Posted bills and sales keep their figures when a switch or a rate changes later.', 'পরে সুইচ বা রেট বদলালেও পোস্ট হওয়া বিল ও বিক্রির অঙ্ক বদলায় না।')
                ],

                switches:
                [
                    t('VAT Configuration > Sales VAT Applicable : Service Charges : ON = service charges carry VAT. OFF = billed without VAT.', 'VAT Configuration > Sales VAT Applicable : Service Charges : ON = সার্ভিস চার্জে VAT থাকে। OFF = VAT ছাড়া বিল হয়।'),
                    t('VAT Configuration > VAT Included in MRP : Service Charges : ON = the VAT is inside the charge. OFF = it is added on top.', 'VAT Configuration > VAT Included in MRP : Service Charges : ON = VAT চার্জের ভেতরে। OFF = ওপরে যোগ হয়।'),
                    t('VAT Configuration > VAT Included in MRP : Service Cafe : ON = the VAT is inside the sale price. OFF = it is added on top.', 'VAT Configuration > VAT Included in MRP : Service Cafe : ON = VAT বিক্রয় মূল্যের ভেতরে। OFF = ওপরে যোগ হয়।'),
                    t('Workshop Configuration > Show VAT on Prints (Estimate, Service Invoice, Counter Sale) : ON = the prints show the VAT. OFF = it is left out. Print only.', 'Workshop Configuration > Show VAT on Prints (Estimate, Service Invoice, Counter Sale) : ON = প্রিন্টে VAT দেখায়। OFF = বাদ থাকে। শুধু প্রিন্টে।')
                ],

                posts:
                [
                    t('Service charge : Credit the ledger of VAT - Service Charges on Posting Setup (VAT Payable - Service Charges) with the whole VAT.', 'সার্ভিস চার্জ : Posting Setup-এর VAT - Service Charges-এর লেজারে (VAT Payable - Service Charges) পুরো VAT ক্রেডিট।'),
                    t('Purchase - Cafe with VAT Bill : Debit the stock (cost without VAT); Debit VAT - Service Cafe (input VAT); Credit the supplier.', 'VAT Bill-সহ Purchase - Cafe : স্টক ডেবিট (VAT ছাড়া খরচ); VAT - Service Cafe ডেবিট (ইনপুট VAT); সরবরাহকারী ক্রেডিট।'),
                    t('Cafe Sale : Credit VAT Payable - Service Cafe with the VAT of the sale.', 'Cafe Sale : বিক্রির VAT দিয়ে VAT Payable - Service Cafe ক্রেডিট।'),
                    t('Cafe Sale, input VAT of the stock sold : Debit VAT Payable - Service Cafe (up to the VAT of the sale); Debit VAT Reimbursement - Service Cafe (the part above it); Credit VAT - Service Cafe.', 'Cafe Sale, বিক্রি হওয়া স্টকের ইনপুট VAT : VAT Payable - Service Cafe ডেবিট (বিক্রির VAT পর্যন্ত); VAT Reimbursement - Service Cafe ডেবিট (তার ওপরের অংশ); VAT - Service Cafe ক্রেডিট।')
                ]
            }
        ]
    };
