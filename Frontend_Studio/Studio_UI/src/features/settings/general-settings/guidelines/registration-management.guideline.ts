//===============================================================
// Operation Guideline : Registration Management (MOD-011)
//
// Written from the rules of the Registration button of Sales
// Invoice - MB, Registration Fees, Documents Portal, Document
// Printing, Registration Payments, Registration Profiles, Customer
// Files, Tax Token Renewals, Ownership Transfers and Registration
// Configuration, as they stood on 2026-12-25. When a rule or a
// switch of these pages changes, change its line here too.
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


export const REGISTRATION_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-011',

        title:t('Registration Management', 'রেজিস্ট্রেশন ব্যবস্থাপনা'),

        intro:t(
            'The registration of a sold bike with BRTA : the fee is taken from the customer, the documents are printed, BRTA is paid, the number is entered and the slip is handed over. After the flow come the customer file, tax token renewals, ownership transfers and the setup.',
            'বিক্রি হওয়া বাইকের BRTA রেজিস্ট্রেশন : গ্রাহকের কাছ থেকে ফি নেওয়া হয়, কাগজপত্র প্রিন্ট হয়, BRTA-কে পরিশোধ করা হয়, নম্বর দেওয়া হয় এবং স্লিপ হস্তান্তর হয়। ধারার পরে আছে কাস্টমার ফাইল, ট্যাক্স টোকেন নবায়ন, মালিকানা হস্তান্তর ও সেটআপ।'),

        operations:
        [
            //===================================================
            // 1. Registration on the invoice
            //===================================================
            {
                key:'registration-on-invoice',

                icon:'fas fa-file-signature',

                art:'bike',

                title:t('Registration on the Sale', 'বিক্রিতে রেজিস্ট্রেশন (Sales Invoice - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB > Registration',

                summary:t(
                    'The registration starts on the bike\'s sales invoice. Posting the invoice makes one Registration Profile for each registered bike and a Customer File for every bike.',
                    'রেজিস্ট্রেশন বাইকের সেলস ইনভয়েসে শুরু হয়। ইনভয়েস পোস্ট করলে প্রতিটি রেজিস্টার্ড বাইকের জন্য একটি Registration Profile এবং প্রতিটি বাইকের জন্য একটি Customer File তৈরি হয়।'),

                steps:
                [
                    t('On Sales Invoice - MB add the bike and press Registration.', 'Sales Invoice - MB-তে বাইক যোগ করে Registration চাপুন।'),
                    t('Pick the Registration Type and give the amount for each chassis.', 'Registration Type বাছুন এবং প্রতি চেসিসের টাকা দিন।'),
                    t('Tick Partial Payment if the customer pays part of the fee now.', 'গ্রাহক এখন ফির কিছু অংশ দিলে Partial Payment টিক দিন।'),
                    t('Finish the invoice and post it. The profile is Pending.', 'ইনভয়েস শেষ করে পোস্ট করুন। প্রোফাইল Pending থাকে।')
                ],

                controls:
                [
                    t('Registration : works once a bike is on the invoice and a registration type with its fee exists.', 'Registration : ইনভয়েসে বাইক থাকলে এবং ফি-সহ রেজিস্ট্রেশন টাইপ থাকলে কাজ করে।'),
                    t('Pop-up : Registration Type, the amount per chassis, Partial Payment; on a corporate sale tick the chassis.', 'পপ-আপ : Registration Type, প্রতি চেসিসের টাকা, Partial Payment; কর্পোরেট বিক্রিতে চেসিসে টিক দিন।')
                ],

                rules:
                [
                    t('The amount per chassis must be between the Minimum Collection and Maximum Collection of the type.', 'প্রতি চেসিসের টাকা টাইপের Minimum Collection ও Maximum Collection-এর মধ্যে হতে হবে।'),
                    t('The type must match the bike : Fuel or Electric.', 'টাইপ বাইকের সাথে মিলতে হবে : Fuel বা Electric।'),
                    t('The fee adds to the invoice total with no VAT and no discount.', 'ফি ইনভয়েসের মোটে যোগ হয়, VAT বা ডিসকাউন্ট ছাড়া।'),
                    t('Partial Payment is closed on a Credit sale.', 'Credit বিক্রিতে Partial Payment বন্ধ।'),
                    t('Locked : while the sale has a due, or its cheque is not cleared, the registration papers wait. The bike delivery is not held.', 'Locked : বিক্রির বকেয়া থাকলে বা চেক ক্লিয়ার না হলে রেজিস্ট্রেশনের কাগজ অপেক্ষায় থাকে। বাইক ডেলিভারি আটকায় না।'),
                    t('In-House EMI in the name of the Company : the registration must be on the invoice. In the name of the Customer : it waits until the EMI is fully paid.', 'কোম্পানির নামে In-House EMI : রেজিস্ট্রেশন ইনভয়েসে থাকতে হবে। গ্রাহকের নামে : EMI পুরো পরিশোধ না হওয়া পর্যন্ত অপেক্ষা করে।'),
                    t('The registration of a posted invoice is not reversed on the invoice : cancel it and refund the money on Registration Fees.', 'পোস্ট হওয়া ইনভয়েসের রেজিস্ট্রেশন ইনভয়েসে উল্টানো যায় না : Registration Fees-এ বাতিল করে টাকা ফেরত দিন।'),
                    t('An invoice whose registration fees are already paid to BRTA cannot be cancelled : cancel its Registration Payments first.', 'যে ইনভয়েসের রেজিস্ট্রেশন ফি BRTA-কে দেওয়া হয়ে গেছে তা Cancel হয় না : আগে তার Registration Payments বাতিল করুন।')
                ],

                switches:
                [
                    t('Sales Configuration > Registration Fees on Invoice : ON = the fee can be taken on the invoice. OFF = only on the Registration Fees page.', 'Sales Configuration > Registration Fees on Invoice : ON = ইনভয়েসে ফি নেওয়া যায়। OFF = শুধু Registration Fees পাতায়।'),
                    t('Sales Configuration > Show Registration on Print - MB : ON = the fee shows on the customer copy. OFF = left off the customer copy; the books keep it.', 'Sales Configuration > Show Registration on Print - MB : ON = গ্রাহকের কপিতে ফি দেখায়। OFF = গ্রাহকের কপিতে থাকে না; হিসাবে থাকে।')
                ],

                posts:
                [
                    t('With the invoice : Debit the customer; Credit Registration Fees Collection Account.', 'ইনভয়েসের সাথে : গ্রাহক ডেবিট; Registration Fees Collection Account ক্রেডিট।'),
                    t('Post makes the Registration Profile (Pending) and the Customer File.', 'Post করলে Registration Profile (Pending) ও Customer File তৈরি হয়।')
                ]
            },

            //===================================================
            // 2. Registration Fees
            //===================================================
            {
                key:'registration-fees',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('Registration Fees', 'রেজিস্ট্রেশন ফি (Registration Fees)'),

                where:'Registration Management > Registration Control > Registration Fees',

                summary:t(
                    'Collecting the registration fee or its due, and cancelling a registration with a refund or a forfeit. Its number starts with RGF.',
                    'রেজিস্ট্রেশন ফি বা তার বকেয়া সংগ্রহ, এবং ফেরত বা কর্তনসহ রেজিস্ট্রেশন বাতিল। নম্বর শুরু হয় RGF দিয়ে।'),

                steps:
                [
                    t('Open Registration Fees, stay on the Collection tab and press Add Collection.', 'Registration Fees খুলে Collection ট্যাবে থেকে Add Collection চাপুন।'),
                    t('Pick the bike : one with a due, or a sold bike with no registration yet (then choose the type and the amount).', 'বাইক বাছুন : বকেয়া থাকা, অথবা রেজিস্ট্রেশন না নেওয়া বিক্রি হওয়া বাইক (তখন টাইপ ও টাকা বাছুন)।'),
                    t('Enter the amount and how it is paid, then save. It is posted at once.', 'টাকা ও পরিশোধের ধরন দিয়ে সংরক্ষণ করুন। সাথে সাথে পোস্ট হয়।'),
                    t('To cancel a registration : press Cancel on its Collection row and write the reason.', 'রেজিস্ট্রেশন বাতিল করতে : তার Collection সারিতে Cancel চেপে কারণ লিখুন।'),
                    t('Then on the Cancellation tab press Refund the balance or Forfeit the balance.', 'তারপর Cancellation ট্যাবে Refund the balance বা Forfeit the balance চাপুন।')
                ],

                controls:
                [
                    t('Tabs : Collection, Cancellation, Refund, Forfeiture. Tools : Add (of the tab), Refresh, status filter, branch filter, search.', 'ট্যাব : Collection, Cancellation, Refund, Forfeiture। টুল : Add (ট্যাবের), Refresh, অবস্থার ফিল্টার, শাখার ফিল্টার, সার্চ।'),
                    t('Rows : View the registration, Print the voucher of the entry.', 'সারি : View the registration, Print the voucher of the entry।'),
                    t('Cancel the registration : on a live Collection while the profile is Pending.', 'Cancel the registration : প্রোফাইল Pending থাকাকালে সক্রিয় Collection-এ।'),
                    t('Refund the balance, Forfeit the balance : on a Cancellation row with money held.', 'Refund the balance, Forfeit the balance : টাকা ধরে রাখা Cancellation সারিতে।'),
                    t('Cancel this entry : on a live Refund or Forfeiture; its voucher is reversed and the money goes back to the balance.', 'Cancel this entry : সক্রিয় Refund বা Forfeiture-এ; ভাউচার উল্টে যায় এবং টাকা ব্যালেন্সে ফেরে।')
                ],

                rules:
                [
                    t('An entry is posted on save and is never edited.', 'এন্ট্রি Save করলেই পোস্ট হয় এবং কখনো সম্পাদনা হয় না।'),
                    t('Whole taka only. A collection is never more than the due.', 'শুধু পূর্ণ টাকা। সংগ্রহ কখনো বকেয়ার বেশি নয়।'),
                    t('A locked bike takes no collection : collect the due of the sale first by a Receipt Voucher.', 'Locked বাইকে সংগ্রহ হয় না : আগে Receipt Voucher দিয়ে বিক্রির বকেয়া সংগ্রহ করুন।'),
                    t('A registration is cancelled only before its fees are paid to BRTA, and the cancel is never taken back.', 'BRTA-কে ফি দেওয়ার আগেই শুধু রেজিস্ট্রেশন বাতিল হয়, এবং বাতিল ফেরানো যায় না।'),
                    t('A single collection is not cancelled on its own : cancel the registration of the chassis, then refund or forfeit.', 'একটি সংগ্রহ আলাদাভাবে বাতিল হয় না : চেসিসের রেজিস্ট্রেশন বাতিল করুন, তারপর ফেরত বা কর্তন।'),
                    t('Cancellation and refund reasons need at least 5 characters. A refund goes by Cash, Bank or MFS.', 'বাতিল ও ফেরতের কারণ কমপক্ষে ৫ অক্ষরের। ফেরত Cash, Bank বা MFS-এ যায়।'),
                    t('Cancellation statuses : No money held, Balance held, Partly settled, Settled.', 'Cancellation-এর অবস্থা : No money held, Balance held, Partly settled, Settled।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Collection : a Receipt Voucher. Debit the cash, bank or MFS account; Credit Registration Fees Collection Account.', 'Collection : একটি Receipt Voucher। ক্যাশ, ব্যাংক বা MFS হিসাব ডেবিট; Registration Fees Collection Account ক্রেডিট।'),
                    t('Cancellation : no journal; the money is held as a balance.', 'Cancellation : জার্নাল নেই; টাকা ব্যালেন্স হিসেবে থাকে।'),
                    t('Refund : a Payment Voucher. Debit Registration Fees Collection Account; Credit the cash, bank or MFS account.', 'Refund : একটি Payment Voucher। Registration Fees Collection Account ডেবিট; ক্যাশ, ব্যাংক বা MFS হিসাব ক্রেডিট।'),
                    t('Forfeiture : a Journal Voucher. Debit Registration Fees Collection Account; Credit Registration Fees Forfeited.', 'Forfeiture : একটি Journal Voucher। Registration Fees Collection Account ডেবিট; Registration Fees Forfeited ক্রেডিট।')
                ]
            },

            //===================================================
            // 3. Documents
            //===================================================
            {
                key:'registration-documents',

                icon:'fas fa-print',

                art:'terms',

                title:t('Documents', 'কাগজপত্র (Documents Portal / Document Printing)'),

                where:'Registration Management > Registration Setup > Documents Portal, and Registration Control > Document Printing',

                summary:t(
                    'Keeping the copies BRTA needs (Documents Portal) and printing the set of seven documents of a chassis (Document Printing).',
                    'BRTA-র প্রয়োজনীয় কপি রাখা (Documents Portal) এবং একটি চেসিসের সাতটি কাগজের সেট প্রিন্ট করা (Document Printing)।'),

                steps:
                [
                    t('Documents Portal : upload the brand\'s Specimen Letter, the Supplier Mushak 6.3 of the purchase and the A-Challan copy.', 'Documents Portal : ব্র্যান্ডের Specimen Letter, ক্রয়ের Supplier Mushak 6.3 এবং A-Challan কপি আপলোড করুন।'),
                    t('Check the By Chassis tab : a chassis is complete at 4 / 4.', 'By Chassis ট্যাব দেখুন : ৪ / ৪ হলে চেসিস সম্পূর্ণ।'),
                    t('Open Document Printing. A chassis with all seven documents is on the Ready to print tab.', 'Document Printing খুলুন। সাতটি কাগজই থাকা চেসিস Ready to print ট্যাবে থাকে।'),
                    t('If CKD Docs shows No and the papers are in hand, click the chip and make it Yes.', 'CKD Docs No দেখালে এবং কাগজ হাতে থাকলে চিপে ক্লিক করে Yes করুন।'),
                    t('Print the set.', 'সেট প্রিন্ট করুন।')
                ],

                controls:
                [
                    t('Documents Portal tabs : Specimen Letters, Supplier Mushak 6.3, Our Mushak 6.3, A-Challans, BRTA Form-17, By Chassis. Tools : Add Letter, All brands, Missing only, Refresh, History.', 'Documents Portal ট্যাব : Specimen Letters, Supplier Mushak 6.3, Our Mushak 6.3, A-Challans, BRTA Form-17, By Chassis। টুল : Add Letter, All brands, Missing only, Refresh, History।'),
                    t('Document Printing tabs : Ready to print, Incomplete, Printed, All. Printing needs the Print activity.', 'Document Printing ট্যাব : Ready to print, Incomplete, Printed, All। প্রিন্টে Print অনুমতি লাগে।'),
                    t('Print again : asks the Reason and Remarks.', 'Print again : Reason ও Remarks চায়।')
                ],

                rules:
                [
                    t('The set, in order : Sales Invoice - MB (customer copy), Our Mushak 6.3, Supplier Mushak 6.3, A-Challan copy, Specimen Letter, BRTA Form-17, Owner\'s Particulars sheet.', 'সেট, ক্রমানুসারে : Sales Invoice - MB (গ্রাহকের কপি), Our Mushak 6.3, Supplier Mushak 6.3, A-Challan কপি, Specimen Letter, BRTA Form-17, Owner\'s Particulars sheet।'),
                    t('Ready = all seven present, the chassis not locked, and CKD Docs = Yes.', 'Ready = সাতটিই আছে, চেসিস Locked নয়, এবং CKD Docs = Yes।'),
                    t('A locked chassis does not print : the customer still has a due on the sale.', 'Locked চেসিস প্রিন্ট হয় না : গ্রাহকের বিক্রির বকেয়া এখনো আছে।'),
                    t('Every print is logged. Printing again needs a reason.', 'প্রতিটি প্রিন্ট লগ হয়। আবার প্রিন্টে কারণ লাগে।'),
                    t('Files : PDF up to 2 MB; JPG or PNG up to 10 MB.', 'ফাইল : PDF সর্বোচ্চ ২ MB; JPG বা PNG সর্বোচ্চ ১০ MB।'),
                    t('A new Specimen Letter becomes the Default and closes the old one; old letters are never replaced.', 'নতুন Specimen Letter Default হয় এবং পুরনোটি বন্ধ হয়; পুরনো লেটার কখনো প্রতিস্থাপন হয় না।'),
                    t('Our Mushak 6.3 and Form-17 are made by the system : nothing to upload.', 'Our Mushak 6.3 ও Form-17 সিস্টেম তৈরি করে : আপলোডের কিছু নেই।'),
                    t('Form-17 needs the customer\'s father\'s name, date of birth, address, phone and NID, and the model\'s specification.', 'Form-17-এ গ্রাহকের পিতার নাম, জন্ম তারিখ, ঠিকানা, ফোন ও NID এবং মডেলের স্পেসিফিকেশন লাগে।'),
                    t('After a set is printed, its Mushak 6.3 copy and challan copy are locked.', 'সেট প্রিন্টের পরে তার Mushak 6.3 কপি ও চালান কপি লক হয়।')
                ],

                switches:
                [
                    t('Procurement Configuration > Allow Mushak 6.3 Re-upload After Print : ON = a printed copy can be replaced. OFF = locked.', 'Procurement Configuration > Allow Mushak 6.3 Re-upload After Print : ON = প্রিন্ট হওয়া কপি বদলানো যায়। OFF = লক।'),
                    t('VAT Configuration > Allow VAT Challan Re-upload After Print : the same for the challan copy.', 'VAT Configuration > Allow VAT Challan Re-upload After Print : চালান কপির জন্য একই।'),
                    t('Form-17 : Full Data for Customer Registration : ON = the full form also for a bike the customer registers himself. OFF = only the chassis and engine numbers.', 'Form-17 : Full Data for Customer Registration : ON = গ্রাহক নিজে রেজিস্ট্রেশন করলেও পুরো ফর্ম। OFF = শুধু চেসিস ও ইঞ্জিন নম্বর।'),
                    t('Form-17 : English Version / Bangla Version : one ON prints that language; both ON or both OFF prints the bilingual form.', 'Form-17 : English Version / Bangla Version : একটি ON হলে সেই ভাষায়; দুটিই ON বা দুটিই OFF হলে দ্বিভাষিক ফর্ম।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            },

            //===================================================
            // 4. Registration Payments
            //===================================================
            {
                key:'registration-payments',

                icon:'fas fa-building-columns',

                art:'bank',

                title:t('Registration Payments', 'রেজিস্ট্রেশন পেমেন্ট (Registration Payments)'),

                where:'Registration Management > Registration Control > Registration Payments',

                summary:t(
                    'Paying out for the registration : the BRTA fees, the BRTA tips and the commission. Each payment moves the profile to its next stage. Its number starts with REG.',
                    'রেজিস্ট্রেশনের জন্য পরিশোধ : BRTA ফি, BRTA টিপস ও কমিশন। প্রতিটি পেমেন্ট প্রোফাইলকে পরের ধাপে নেয়। নম্বর শুরু হয় REG দিয়ে।'),

                steps:
                [
                    t('Open Registration Payments and press Add Payment.', 'Registration Payments খুলে Add Payment চাপুন।'),
                    t('Give the Branch, the Payment Date and the Payment Type.', 'Branch, Payment Date ও Payment Type দিন।'),
                    t('Pick the Customer / Invoice and press Add; add as many profiles as are paid together. Press Next.', 'Customer / Invoice বেছে Add চাপুন; একসাথে যত প্রোফাইল পরিশোধ হচ্ছে যোগ করুন। Next চাপুন।'),
                    t('Give the Payment Mode, Paid From and Amount, press Add, then Pay.', 'Payment Mode, Paid From ও Amount দিয়ে Add চাপুন, তারপর Pay।'),
                    t('Do it in order : first Registration Fees, then BRTA Tips; Registration Commission after the registration is completed.', 'ক্রম অনুযায়ী করুন : আগে Registration Fees, তারপর BRTA Tips; রেজিস্ট্রেশন সম্পন্ন হওয়ার পরে Registration Commission।')
                ],

                controls:
                [
                    t('List : tabs All Payments, This Month, Last Month; filters by type and status; Add Payment, Refresh; rows View and Print the Payment Voucher.', 'তালিকা : ট্যাব All Payments, This Month, Last Month; টাইপ ও অবস্থার ফিল্টার; Add Payment, Refresh; সারি View ও Print the Payment Voucher।'),
                    t('Form : Add, Next, Clear; then Add, Pay, Back.', 'ফর্ম : Add, Next, Clear; তারপর Add, Pay, Back।'),
                    t('View : Print, Cancel Payment (needs Update and a reason).', 'View : Print, Cancel Payment (Update অনুমতি ও কারণ লাগে)।')
                ],

                rules:
                [
                    t('Registration Fees : the profile must be Pending and fully collected. It becomes Processing.', 'Registration Fees : প্রোফাইল Pending এবং পুরো সংগ্রহ হওয়া চাই। এটি Processing হয়।'),
                    t('BRTA Tips : the profile must be Processing. It becomes Submitted To BRTA.', 'BRTA Tips : প্রোফাইল Processing হওয়া চাই। এটি Submitted To BRTA হয়।'),
                    t('Registration Commission : the profile must be Registration Completed or Delivered. Its status does not change.', 'Registration Commission : প্রোফাইল Registration Completed বা Delivered হওয়া চাই। অবস্থা বদলায় না।'),
                    t('The commission may be paid later, month by month : a Delivered profile with its commission waiting is normal.', 'কমিশন পরে, মাস ধরে পরিশোধ করা যায় : কমিশন বাকি থাকা Delivered প্রোফাইল স্বাভাবিক।'),
                    t('One payment is of one type and one branch. A profile is paid once for each type.', 'এক পেমেন্ট এক টাইপ ও এক শাখার। প্রতি টাইপে প্রোফাইল একবার পরিশোধ হয়।'),
                    t('The BRTA fee is fixed by the Costs setup; the Submission Charges can be changed. Fees and tips together are never more than what the customer was charged.', 'BRTA ফি Costs সেটআপে নির্ধারিত; Submission Charges বদলানো যায়। ফি ও টিপস মিলে গ্রাহকের কাছ থেকে নেওয়া টাকার বেশি কখনো নয়।'),
                    t('Cancel Payment moves the profile one stage back. Cancel the BRTA Tips payment before the Registration Fees payment.', 'Cancel Payment প্রোফাইলকে এক ধাপ পেছনে নেয়। Registration Fees পেমেন্টের আগে BRTA Tips পেমেন্ট বাতিল করুন।'),
                    t('A BRTA Tips payment is not cancelled once the registration is Completed or Delivered.', 'রেজিস্ট্রেশন Completed বা Delivered হলে BRTA Tips পেমেন্ট বাতিল হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Registration Fees and BRTA Tips : a Payment Voucher. Debit Registration Fees Collection Account; Credit the cash, bank or MFS account.', 'Registration Fees ও BRTA Tips : একটি Payment Voucher। Registration Fees Collection Account ডেবিট; ক্যাশ, ব্যাংক বা MFS হিসাব ক্রেডিট।'),
                    t('Registration Commission : a Payment Voucher. Debit Registration Commission Account; Credit the cash, bank or MFS account.', 'Registration Commission : একটি Payment Voucher। Registration Commission Account ডেবিট; ক্যাশ, ব্যাংক বা MFS হিসাব ক্রেডিট।')
                ]
            },

            //===================================================
            // 5. Registration Profiles
            //===================================================
            {
                key:'registration-profiles',

                icon:'fas fa-id-card',

                art:'card',

                title:t('Registration Profiles', 'রেজিস্ট্রেশন প্রোফাইল (Registration Profiles)'),

                where:'Registration Management > Registration Control > Registration Profiles',

                summary:t(
                    'The register of every registration with its stage. Here the number BRTA gave is entered and the Acknowledgement Slip is handed to the customer.',
                    'প্রতিটি রেজিস্ট্রেশনের ধাপসহ রেজিস্টার। এখানে BRTA-র দেওয়া নম্বর এন্ট্রি হয় এবং গ্রাহককে Acknowledgement Slip হস্তান্তর করা হয়।'),

                steps:
                [
                    t('Open Registration Profiles and pick the Submitted To BRTA tab.', 'Registration Profiles খুলে Submitted To BRTA ট্যাব বাছুন।'),
                    t('Press Registration Completed on the row : type the Registration No and the Registration Date BRTA gave.', 'সারিতে Registration Completed চাপুন : BRTA-র দেওয়া Registration No ও Registration Date লিখুন।'),
                    t('Press Deliver on the row : give the Delivery Date and who received it (Customer or Nominee).', 'সারিতে Deliver চাপুন : Delivery Date ও কে গ্রহণ করেছে (Customer বা Nominee) দিন।'),
                    t('Open the profile and press Print Acknowledgement.', 'প্রোফাইল খুলে Print Acknowledgement চাপুন।')
                ],

                controls:
                [
                    t('List : status tabs with counts, All Branches, search, Refresh. Days with "!" = past the Expected Days.', 'তালিকা : সংখ্যাসহ অবস্থার ট্যাব, All Branches, সার্চ, Refresh। Days-এ "!" = Expected Days পার।'),
                    t('Rows : View; CKD documents Yes / No (not on a Cancelled profile).', 'সারি : View; CKD documents Yes / No (Cancelled প্রোফাইলে নয়)।'),
                    t('Registration Completed : on a profile Submitted To BRTA. Deliver : on a profile Registration Completed.', 'Registration Completed : Submitted To BRTA প্রোফাইলে। Deliver : Registration Completed প্রোফাইলে।'),
                    t('Back to Submitted To BRTA : on Registration Completed; it takes the number off. Take the delivery back : on Delivered.', 'Back to Submitted To BRTA : Registration Completed-এ; নম্বর সরায়। Take the delivery back : Delivered-এ।'),
                    t('View page : Print, Refresh, Print Acknowledgement (once delivered), Transferred.', 'View পাতা : Print, Refresh, Print Acknowledgement (ডেলিভারির পরে), Transferred।')
                ],

                rules:
                [
                    t('Stages : Pending, Processing, Submitted To BRTA, Registration Completed, Delivered. Also Cancelled.', 'ধাপ : Pending, Processing, Submitted To BRTA, Registration Completed, Delivered। এছাড়া Cancelled।'),
                    t('One profile per chassis. There is no Add or Edit : a profile is made by the sale or by the first collection.', 'প্রতি চেসিসে একটি প্রোফাইল। Add বা Edit নেই : প্রোফাইল বিক্রি বা প্রথম সংগ্রহে তৈরি হয়।'),
                    t('A locked or partly collected profile is not listed here : find it on Customer Files or Registration Fees.', 'Locked বা আংশিক সংগ্রহের প্রোফাইল এখানে দেখায় না : Customer Files বা Registration Fees-এ খুঁজুন।'),
                    t('The Registration No must be new, and the Registration Date cannot be before the profile\'s date.', 'Registration No নতুন হতে হবে, এবং Registration Date প্রোফাইলের তারিখের আগের হতে পারে না।'),
                    t('A nominee needs a name and an 11-digit phone starting 01.', 'Nominee-র নাম ও 01 দিয়ে শুরু ১১ সংখ্যার ফোন লাগে।'),
                    t('Going back from Registration Completed is refused while the commission is paid, or the slip is delivered : cancel those first.', 'কমিশন পরিশোধ বা স্লিপ ডেলিভারি হয়ে থাকলে Registration Completed থেকে ফেরা যায় না : আগে সেগুলো বাতিল করুন।'),
                    t('CKD documents from Yes to No needs a reason.', 'CKD documents Yes থেকে No করতে কারণ লাগে।'),
                    t('Transferred : only for a registration in the company\'s name whose EMI is closed; it cannot be taken back.', 'Transferred : শুধু কোম্পানির নামে রেজিস্ট্রেশন যার EMI বন্ধ হয়েছে; এটি ফেরানো যায় না।')
                ],

                switches:
                [
                    t('Registration Configuration > Stage Timings : the Expected Days of each stage decide when a profile shows as overdue.', 'Registration Configuration > Stage Timings : প্রতি ধাপের Expected Days ঠিক করে কখন প্রোফাইল overdue দেখাবে।')
                ],

                posts:
                [
                    t('Registration Completed : a Journal Voucher dated the Registration Date, for what is left of the customer\'s fee after the BRTA fees and tips.', 'Registration Completed : Registration Date-এর তারিখে একটি Journal Voucher, BRTA ফি ও টিপসের পরে গ্রাহকের ফির যা বাকি তার জন্য।'),
                    t('Debit : Registration Fees Collection Account. Credit : Registration Commission Account (the set commission) and Registration Surplus (the rest).', 'ডেবিট : Registration Fees Collection Account। ক্রেডিট : Registration Commission Account (নির্ধারিত কমিশন) ও Registration Surplus (বাকিটা)।'),
                    t('Deliver : no journal.', 'Deliver : জার্নাল নেই।')
                ]
            },

            //===================================================
            // 6. Customer Files
            //===================================================
            {
                key:'customer-files',

                icon:'fas fa-folder-open',

                art:'catalog',

                title:t('Customer Files', 'কাস্টমার ফাইল (Customer Files)'),

                where:'Registration Management > Customer File > Customer Files',

                inFlow:false,

                summary:t(
                    'The paper file of every sold bike : kept, name-transferred if asked, and delivered to the customer.',
                    'প্রতিটি বিক্রি হওয়া বাইকের কাগজের ফাইল : রাখা হয়, চাইলে নাম পরিবর্তন হয় এবং গ্রাহককে দেওয়া হয়।'),

                steps:
                [
                    t('Open Customer Files. Every posted sale has one file for each chassis.', 'Customer Files খুলুন। প্রতিটি পোস্ট হওয়া বিক্রিতে প্রতি চেসিসের একটি ফাইল থাকে।'),
                    t('A name change : press Transfer the name, give the new buyer and tick the documents received.', 'নাম পরিবর্তন : Transfer the name চাপুন, নতুন ক্রেতা দিন এবং প্রাপ্ত কাগজে টিক দিন।'),
                    t('A fee to collect : on the Fees Collection tab press Collect (Payment Desk).', 'ফি সংগ্রহ : Fees Collection ট্যাবে Collect (Payment Desk) চাপুন।'),
                    t('When the file is ready press Ready for delivery, then Delivered to the customer.', 'ফাইল প্রস্তুত হলে Ready for delivery, তারপর Delivered to the customer চাপুন।')
                ],

                controls:
                [
                    t('Tabs : File Register, Name Transfer, Fees Collection.', 'ট্যাব : File Register, Name Transfer, Fees Collection।'),
                    t('Rows : Transfer the name, CKD documents Yes / No, Ready for delivery, Delivered to the customer, Take the last step back.', 'সারি : Transfer the name, CKD documents Yes / No, Ready for delivery, Delivered to the customer, Take the last step back।'),
                    t('Also : Cancel this transfer, Collect (Payment Desk), Cancel this pending fee; for an old bike Cancel the opening file and Reopen the file.', 'এছাড়া : Cancel this transfer, Collect (Payment Desk), Cancel this pending fee; পুরনো বাইকে Cancel the opening file ও Reopen the file।')
                ],

                rules:
                [
                    t('Statuses : Open, Ready for Delivery, Delivered, Cancelled.', 'অবস্থা : Open, Ready for Delivery, Delivered, Cancelled।'),
                    t('Ready for delivery needs CKD documents = Yes, and no hold on the registration (Locked or Partially Collected).', 'Ready for delivery-তে CKD documents = Yes লাগে, এবং রেজিস্ট্রেশনে কোনো হোল্ড (Locked বা Partially Collected) থাকা চলবে না।'),
                    t('Name transfer : only while the file is Open, within the number the policy allows, with the required documents ticked.', 'নাম পরিবর্তন : শুধু ফাইল Open থাকাকালে, পলিসির অনুমোদিত সংখ্যার মধ্যে, প্রয়োজনীয় কাগজে টিক দিয়ে।'),
                    t('After the free days of the File Delivery Policy a custody charge is collected before the delivery.', 'File Delivery Policy-র ফ্রি দিনের পরে ডেলিভারির আগে কাস্টডি চার্জ সংগ্রহ হয়।')
                ],

                switches:
                [
                    t('Customer Files : Allow Without Fee Payment : ON = the transfer or delivery goes ahead and the fee is booked as the customer\'s due. OFF = only after the fee is collected.', 'Customer Files : Allow Without Fee Payment : ON = নাম পরিবর্তন বা ডেলিভারি এগিয়ে যায় এবং ফি গ্রাহকের বকেয়া হিসেবে ধরা হয়। OFF = ফি সংগ্রহের পরেই।')
                ],

                posts:
                [
                    t('Fee collected : a Receipt Voucher. Debit the money account; Credit Customer File Income.', 'ফি সংগ্রহ : একটি Receipt Voucher। টাকার হিসাব ডেবিট; Customer File Income ক্রেডিট।'),
                    t('Fee booked as due : a Journal Voucher. Debit the customer; Credit Customer File Income.', 'ফি বকেয়া হিসেবে : একটি Journal Voucher। গ্রাহক ডেবিট; Customer File Income ক্রেডিট।')
                ]
            },

            //===================================================
            // 7. Tax Token Renewals
            //===================================================
            {
                key:'tax-token-renewals',

                icon:'fas fa-receipt',

                art:'pos',

                title:t('Tax Token Renewals', 'ট্যাক্স টোকেন নবায়ন (Tax Token Renewals)'),

                where:'Registration Management > After-Sales Registration > Tax Token Renewals',

                inFlow:false,

                summary:t(
                    'Renewing the tax token of a registered bike for the customer : collect, pay BRTA, mark renewed and hand over. Its number starts with TTR.',
                    'গ্রাহকের জন্য রেজিস্টার্ড বাইকের ট্যাক্স টোকেন নবায়ন : সংগ্রহ, BRTA-কে পরিশোধ, নবায়ন চিহ্নিত ও হস্তান্তর। নম্বর শুরু হয় TTR দিয়ে।'),

                steps:
                [
                    t('Open Tax Token Renewals. Bikes near expiry are on the Due Soon and Overdue tabs.', 'Tax Token Renewals খুলুন। মেয়াদ শেষের কাছের বাইক Due Soon ও Overdue ট্যাবে থাকে।'),
                    t('Call the customer and press Log a call with the result.', 'গ্রাহককে কল করে ফলাফলসহ Log a call চাপুন।'),
                    t('Press Renew : give the years, the BRTA fee, any late fine and the service charge, and collect the money.', 'Renew চাপুন : বছর, BRTA ফি, বিলম্ব জরিমানা ও সার্ভিস চার্জ দিন এবং টাকা সংগ্রহ করুন।'),
                    t('Press Pay BRTA, then Renewed (the new expiry and token number), then Handed over.', 'Pay BRTA, তারপর Renewed (নতুন মেয়াদ ও টোকেন নম্বর), তারপর Handed over চাপুন।')
                ],

                controls:
                [
                    t('Tabs : Due Soon, Overdue, In Process, Renewals, All Bikes. Tool : Add Outside Bike.', 'ট্যাব : Due Soon, Overdue, In Process, Renewals, All Bikes। টুল : Add Outside Bike।'),
                    t('Rows : Log a call, Renew, open the bike, Print the receipt.', 'সারি : Log a call, Renew, বাইক খোলা, Print the receipt।'),
                    t('On a renewal : Pay BRTA, Renewed, Handed over, Undo last step, Cancel & Refund.', 'নবায়নে : Pay BRTA, Renewed, Handed over, Undo last step, Cancel & Refund।')
                ],

                rules:
                [
                    t('Our bikes come to the list by themselves when the registration is completed; another bike is added with Add Outside Bike.', 'রেজিস্ট্রেশন সম্পন্ন হলে আমাদের বাইক নিজে থেকেই তালিকায় আসে; অন্য বাইক Add Outside Bike দিয়ে যোগ হয়।'),
                    t('One renewal in process per bike. Years 1 to 10. The BRTA fee is required.', 'প্রতি বাইকে একটি চলমান নবায়ন। বছর ১ থেকে ১০। BRTA ফি আবশ্যক।'),
                    t('Cancel & Refund : only before BRTA is paid, with a reason.', 'Cancel & Refund : শুধু BRTA-কে পরিশোধের আগে, কারণসহ।'),
                    t('It works in a showroom branch only.', 'এটি শুধু শোরুম শাখায় কাজ করে।')
                ],

                switches:
                [
                    t('Tax Token : Service Charge : ON = the Value (500) is filled in on the form. OFF = typed each time.', 'Tax Token : Service Charge : ON = Value (৫০০) ফর্মে বসে। OFF = প্রতিবার লিখতে হয়।'),
                    t('Tax Token : Due Soon Days : ON = the Value in days is used. OFF = 30 days.', 'Tax Token : Due Soon Days : ON = Value-র দিন ব্যবহার হয়। OFF = ৩০ দিন।')
                ],

                posts:
                [
                    t('Collect : a Receipt Voucher. Debit the money account; Credit Tax Token Collection Account.', 'Collect : একটি Receipt Voucher। টাকার হিসাব ডেবিট; Tax Token Collection Account ক্রেডিট।'),
                    t('Pay BRTA : a Payment Voucher. Debit Tax Token Collection Account; Credit the money account.', 'Pay BRTA : একটি Payment Voucher। Tax Token Collection Account ডেবিট; টাকার হিসাব ক্রেডিট।'),
                    t('Renewed : a Journal Voucher. Debit Tax Token Collection Account; Credit Tax Token Renewal Income (the service charge).', 'Renewed : একটি Journal Voucher। Tax Token Collection Account ডেবিট; Tax Token Renewal Income ক্রেডিট (সার্ভিস চার্জ)।')
                ]
            },

            //===================================================
            // 8. Ownership Transfers
            //===================================================
            {
                key:'ownership-transfers',

                icon:'fas fa-people-arrows',

                art:'people',

                title:t('Ownership Transfers', 'মালিকানা হস্তান্তর (Ownership Transfers)'),

                where:'Registration Management > After-Sales Registration > Ownership Transfers',

                inFlow:false,

                summary:t(
                    'Transferring a registered bike to a new owner at BRTA for the customer. Its number starts with OTR.',
                    'গ্রাহকের জন্য BRTA-তে রেজিস্টার্ড বাইক নতুন মালিকের নামে হস্তান্তর। নম্বর শুরু হয় OTR দিয়ে।'),

                steps:
                [
                    t('Open Ownership Transfers and press New Transfer. Pick the bike and give the new owner.', 'Ownership Transfers খুলে New Transfer চাপুন। বাইক বাছুন এবং নতুন মালিক দিন।'),
                    t('Collect the money.', 'টাকা সংগ্রহ করুন।'),
                    t('Tick the documents as they come and press Save documents.', 'কাগজ আসার সাথে সাথে টিক দিন এবং Save documents চাপুন।'),
                    t('When all are ticked press Pay BRTA, then Completed, then Handed over.', 'সব টিক হলে Pay BRTA, তারপর Completed, তারপর Handed over চাপুন।')
                ],

                controls:
                [
                    t('Tabs : In Process, Completed, Cancelled, All. Tool : New Transfer.', 'ট্যাব : In Process, Completed, Cancelled, All। টুল : New Transfer।'),
                    t('On a transfer : Save documents, Pay BRTA, Completed, Handed over, Undo last step, Cancel & Refund.', 'হস্তান্তরে : Save documents, Pay BRTA, Completed, Handed over, Undo last step, Cancel & Refund।')
                ],

                rules:
                [
                    t('The bike is picked from the Tax Token list. One transfer in process per bike.', 'বাইক Tax Token তালিকা থেকে বাছা হয়। প্রতি বাইকে একটি চলমান হস্তান্তর।'),
                    t('Pay BRTA only when every document is ticked.', 'প্রতিটি কাগজে টিক থাকলে তবেই Pay BRTA।'),
                    t('The documents : Transfer of Ownership form signed by both, sale agreement, seller\'s NID, buyer\'s NID, registration certificate, valid tax token, valid insurance, buyer\'s photos.', 'কাগজপত্র : উভয়ের স্বাক্ষরিত Transfer of Ownership ফর্ম, বিক্রয় চুক্তি, বিক্রেতার NID, ক্রেতার NID, রেজিস্ট্রেশন সার্টিফিকেট, বৈধ ট্যাক্স টোকেন, বৈধ বীমা, ক্রেতার ছবি।'),
                    t('Completed writes the new owner on the tax token bike and the Customer File.', 'Completed করলে নতুন মালিক ট্যাক্স টোকেনের বাইকে ও Customer File-এ লেখা হয়।'),
                    t('Cancel & Refund : only before BRTA is paid, with a reason.', 'Cancel & Refund : শুধু BRTA-কে পরিশোধের আগে, কারণসহ।')
                ],

                switches:
                [
                    t('Ownership Transfer : Service Charge : ON = the Value (1000) is filled in on the form.', 'Ownership Transfer : Service Charge : ON = Value (১০০০) ফর্মে বসে।')
                ],

                posts:
                [
                    t('Collect : a Receipt Voucher. Debit the money account; Credit Ownership Transfer Collection Account.', 'Collect : একটি Receipt Voucher। টাকার হিসাব ডেবিট; Ownership Transfer Collection Account ক্রেডিট।'),
                    t('Pay BRTA : a Payment Voucher. Debit Ownership Transfer Collection Account; Credit the money account.', 'Pay BRTA : একটি Payment Voucher। Ownership Transfer Collection Account ডেবিট; টাকার হিসাব ক্রেডিট।'),
                    t('Completed : a Journal Voucher. Debit Ownership Transfer Collection Account; Credit Ownership Transfer Income.', 'Completed : একটি Journal Voucher। Ownership Transfer Collection Account ডেবিট; Ownership Transfer Income ক্রেডিট।')
                ]
            },

            //===================================================
            // 9. Registration Configuration
            //===================================================
            {
                key:'registration-configuration',

                icon:'fas fa-sliders',

                art:'workspace',

                title:t('Registration Setup', 'রেজিস্ট্রেশন সেটআপ (Registration Configuration)'),

                where:'Registration Management > Registration Setup > Registration Configuration / Customer File Configuration',

                inFlow:false,

                summary:t(
                    'The types, the fee taken from the customer, the costs paid out, the stage timings and the customer file policies. Fees and costs must be set before any registration is taken.',
                    'টাইপ, গ্রাহকের কাছ থেকে নেওয়া ফি, পরিশোধিত খরচ, ধাপের সময় এবং কাস্টমার ফাইলের পলিসি। কোনো রেজিস্ট্রেশন নেওয়ার আগে ফি ও খরচ সেট করতে হবে।'),

                steps:
                [
                    t('Types tab : check the registration types and which one is the Default.', 'Types ট্যাব : রেজিস্ট্রেশন টাইপ এবং কোনটি Default তা দেখুন।'),
                    t('Fees tab : for each type give the Effective From, Minimum Collection and Maximum Collection.', 'Fees ট্যাব : প্রতি টাইপের Effective From, Minimum Collection ও Maximum Collection দিন।'),
                    t('Costs tab : give the Registration Fees (BRTA), Submission Charges, BRTA Tips and Registration Commission.', 'Costs ট্যাব : Registration Fees (BRTA), Submission Charges, BRTA Tips ও Registration Commission দিন।'),
                    t('Stage Timings tab : give the Expected Days of each stage.', 'Stage Timings ট্যাব : প্রতি ধাপের Expected Days দিন।'),
                    t('Customer File Configuration : set the Name Transfer Policies, File Delivery Policies and Name Transfer Documents.', 'Customer File Configuration : Name Transfer Policies, File Delivery Policies ও Name Transfer Documents সেট করুন।')
                ],

                controls:
                [
                    t('Tabs : Types, Fees, Costs, Stage Timings, System Configuration. Tools : Add, Refresh, Restore, search, History.', 'ট্যাব : Types, Fees, Costs, Stage Timings, System Configuration। টুল : Add, Refresh, Restore, সার্চ, History।'),
                    t('Customer File Configuration : Add, Refresh, Restore; New Rate changes a policy from a date.', 'Customer File Configuration : Add, Refresh, Restore; New Rate একটি তারিখ থেকে পলিসি বদলায়।')
                ],

                rules:
                [
                    t('A rate is dated : a change is a new row with its own Effective From. One active row per type and date.', 'দর তারিখ-ভিত্তিক : পরিবর্তন মানে নিজস্ব Effective From সহ নতুন সারি। প্রতি টাইপ ও তারিখে একটি সক্রিয় সারি।'),
                    t('The Minimum Collection cannot be below the Total Cost of the type.', 'Minimum Collection টাইপের Total Cost-এর নিচে হতে পারে না।'),
                    t('The plan, mode and vehicle power of a type cannot be changed after saving : add a new type.', 'Save-এর পরে টাইপের প্ল্যান, মোড ও ভেহিকল পাওয়ার বদলানো যায় না : নতুন টাইপ যোগ করুন।'),
                    t('The four first types cannot be deleted. A type with fee or cost rows is not deleted until they are.', 'প্রথম চারটি টাইপ মুছে ফেলা যায় না। ফি বা খরচের সারি থাকা টাইপ সেগুলো না মোছা পর্যন্ত মোছা যায় না।'),
                    t('Stage Timings : the stages are fixed; an empty Expected Days means no overdue check.', 'Stage Timings : ধাপ নির্ধারিত; Expected Days খালি মানে overdue পরীক্ষা নেই।')
                ],

                switches:
                [
                    t('The module\'s switches are on the System Configuration tab of Registration Configuration.', 'মডিউলের সুইচগুলো Registration Configuration-এর System Configuration ট্যাবে আছে।'),
                    t('Posting Setup : Registration Surplus, Registration Fees Forfeited, and the Tax Token and Ownership Transfer accounts must each have a ledger chosen.', 'Posting Setup : Registration Surplus, Registration Fees Forfeited এবং Tax Token ও Ownership Transfer-এর হিসাবগুলোর প্রতিটিতে লেজার বাছতে হবে।')
                ],

                posts:
                [
                    t('Nothing : it is setup.', 'কিছু নয় : এটি সেটআপ।')
                ]
            }
        ]
    };
