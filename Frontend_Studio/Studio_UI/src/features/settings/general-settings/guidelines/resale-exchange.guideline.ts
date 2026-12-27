//===============================================================
// Operation Guideline : Resale & Exchange (used motor bikes)
//
// The module's routes pass its name, 'RESALE & EXCHANGE', as the
// module code (resale-exchange-shop.routes.ts), so the loader in
// operation-guidelines.ts is keyed by that name.
//
// Written from the rules of Purchase - Used Bikes, Pricing &
// Costing - Used Bikes, Sales - Used Bikes, the Exchange button of
// Sales Invoice - MB and the take-back on Sales Return - MB, as
// they stood on 2026-12-25. When a rule or a switch of these pages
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


export const RESALE_EXCHANGE_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'RESALE & EXCHANGE',

        title:t('Resale & Exchange', 'রিসেল ও এক্সচেঞ্জ'),

        intro:t(
            'Used motor bikes : buy the bike, add its make-ready cost and set its resale price, then sell it. After the flow come the exchange of an old bike against a new one, the take-back of an In-House EMI bike, and the stock list. These pages work in a branch that runs the Resale & Exchange business.',
            'পুরনো মোটর বাইক : বাইক কিনুন, মেক-রেডি খরচ যোগ করে রিসেল দাম দিন, তারপর বিক্রি করুন। ধারার পরে আছে নতুন বাইকের বিপরীতে পুরনো বাইকের এক্সচেঞ্জ, In-House EMI বাইকের টেক-ব্যাক এবং মজুদের তালিকা। এই পাতাগুলো Resale & Exchange ব্যবসা চালানো শাখায় কাজ করে।'),

        operations:
        [
            //===================================================
            // 1. Purchase - Used Bikes
            //===================================================
            {
                key:'used-bike-purchase',

                icon:'fas fa-cart-arrow-down',

                art:'truck',

                title:t('Purchase - Used Bikes', 'পুরনো বাইক ক্রয় (Purchase - Used Bikes)'),

                where:'Resale & Exchange > Sales & Purchase Operation > Purchase - Used Bikes',

                summary:t(
                    'Buying a used bike from a customer. The price goes on the customer\'s ledger and the bike comes into the Used Bikes stock. Its number starts with RSPI.',
                    'গ্রাহকের কাছ থেকে পুরনো বাইক কেনা। দাম গ্রাহকের লেজারে যায় এবং বাইক Used Bikes মজুদে আসে। নম্বর শুরু হয় RSPI দিয়ে।'),

                steps:
                [
                    t('Open Purchase - Used Bikes and press Add.', 'Purchase - Used Bikes খুলে Add চাপুন।'),
                    t('Give the Purchase Date and the Customer (Seller). A new seller : the + button.', 'Purchase Date ও Customer (Seller) দিন। নতুন বিক্রেতা হলে : + বাটন।'),
                    t('In Add Bike give the Brand, Model, Color, Chassis No, Engine / Motor No and Purchase Price.', 'Add Bike-এ Brand, Model, Color, Chassis No, Engine / Motor No ও Purchase Price দিন।'),
                    t('Tick the papers received with the bike, then press Add. The bike goes onto the Purchase Summary.', 'বাইকের সাথে পাওয়া কাগজপত্রে টিক দিন, তারপর Add চাপুন। বাইক Purchase Summary-তে যায়।'),
                    t('Save : the purchase is a Draft.', 'Save করুন : ক্রয়টি Draft থাকে।'),
                    t('Open the draft and press Post. Print the Purchase Invoice.', 'Draft খুলে Post চাপুন। Purchase Invoice প্রিন্ট করুন।'),
                    t('Pay the seller later by a Payment Voucher, or use the value as exchange on a new bike invoice.', 'বিক্রেতাকে পরে Payment Voucher দিয়ে পরিশোধ করুন, অথবা নতুন বাইকের ইনভয়েসে এক্সচেঞ্জ হিসেবে ব্যবহার করুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, search, date range, status filter. Drafts always show.', 'তালিকা : Add, Refresh, সার্চ, তারিখের সীমা, অবস্থার ফিল্টার। Draft সবসময় দেখায়।'),
                    t('Rows : View the purchase and History (always), Edit the draft and Delete the draft (Draft), Print Purchase Invoice (Posted).', 'সারি : View the purchase ও History (সবসময়), Edit the draft ও Delete the draft (Draft), Print Purchase Invoice (Posted)।'),
                    t('Form : Save or Update, Clear. Draft being viewed : Edit, Post. Posted : Cancel, Print.', 'ফর্ম : Save বা Update, Clear। Draft দেখার সময় : Edit, Post। Posted : Cancel, Print।'),
                    t('Post and Cancel are their own activities on Activity Assignment.', 'Post ও Cancel হলো Activity Assignment-এ আলাদা অনুমতি।')
                ],

                rules:
                [
                    t('Statuses : Draft, Posted, Cancelled. There is no Approve step.', 'অবস্থা : Draft, Posted, Cancelled। Approve ধাপ নেই।'),
                    t('The date cannot be after today.', 'তারিখ আজকের পরের হতে পারে না।'),
                    t('The seller must have his own customer profile : a walk-in customer is refused.', 'বিক্রেতার নিজস্ব Customer Profile থাকতে হবে : Walk-in গ্রাহক নেওয়া হয় না।'),
                    t('A chassis already in the Used Bikes stock, or on another draft purchase, is refused.', 'যে চেসিস আগে থেকেই Used Bikes মজুদে বা অন্য Draft ক্রয়ে আছে তা নেওয়া হয় না।'),
                    t('A bike typed but not added stops the save : press Add, or clear the Add Bike box.', 'লেখা কিন্তু যোগ না করা বাইক Save আটকায় : Add চাপুন, অথবা Add Bike ঘর খালি করুন।'),
                    t('Up to 50 bikes on one purchase. Double-click a line to change it.', 'এক ক্রয়ে সর্বোচ্চ ৫০টি বাইক। লাইন বদলাতে ডাবল-ক্লিক করুন।'),
                    t('No payment and no VAT on this page.', 'এই পাতায় পেমেন্ট বা VAT নেই।'),
                    t('Only a Draft is edited or deleted. A posted purchase is final : it can only be cancelled.', 'শুধু Draft সম্পাদনা বা মুছে ফেলা যায়। পোস্ট হওয়া ক্রয় চূড়ান্ত : শুধু Cancel করা যায়।'),
                    t('Cancel needs a reason and is refused when the value is used as exchange, the bike is sold, it has make-ready cost, or it is on a draft sale.', 'Cancel করতে কারণ লাগে এবং মূল্য এক্সচেঞ্জে ব্যবহৃত হলে, বাইক বিক্রি হলে, মেক-রেডি খরচ থাকলে বা Draft বিক্রিতে থাকলে হয় না।'),
                    t('If the seller was already paid before the cancel, he owes that money back.', 'Cancel-এর আগে বিক্রেতাকে পরিশোধ করা হয়ে থাকলে সে টাকা তার কাছে পাওনা হয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Post : Debit Used Bikes Stock, one line per bike; Credit the customer\'s own ledger.', 'Post : Used Bikes Stock ডেবিট, প্রতি বাইকে একটি লাইন; গ্রাহকের নিজ লেজার ক্রেডিট।'),
                    t('Stock : each bike becomes In Stock in the branch at its purchase price, with no resale price yet.', 'মজুদ : প্রতিটি বাইক শাখায় ক্রয়মূল্যে In Stock হয়, রিসেল দাম তখনো নেই।'),
                    t('Cancel : the journal is reversed and the bikes leave the stock.', 'Cancel : জার্নাল উল্টে যায় এবং বাইক মজুদ থেকে বের হয়।')
                ]
            },

            //===================================================
            // 2. Pricing & Costing
            //===================================================
            {
                key:'used-bike-pricing',

                icon:'fas fa-tags',

                art:'accounts',

                title:t('Pricing & Costing', 'দাম ও খরচ (Pricing & Costing - Used Bikes)'),

                where:'Resale & Exchange > Inventory & Pricing > Pricing & Costing - Used Bikes',

                summary:t(
                    'Adding what is spent to make the bike ready, and setting its resale price. A bike without a resale price cannot be sold.',
                    'বাইক প্রস্তুত করতে যা খরচ হয় তা যোগ করা এবং রিসেল দাম দেওয়া। রিসেল দাম ছাড়া বাইক বিক্রি হয় না।'),

                steps:
                [
                    t('Open Pricing & Costing - Used Bikes. New bikes are on the No Price Yet tab.', 'Pricing & Costing - Used Bikes খুলুন। নতুন বাইক No Price Yet ট্যাবে থাকে।'),
                    t('Press Add cost on the row : give the Amount, Spent On and a Short Note, press Add Cost, then Save.', 'সারিতে Add cost চাপুন : Amount, Spent On ও Short Note দিন, Add Cost চাপুন, তারপর Save।'),
                    t('Press Pricing on the row : see the Total cost, type the Resale Price and press Save Price.', 'সারিতে Pricing চাপুন : Total cost দেখুন, Resale Price লিখে Save Price চাপুন।')
                ],

                controls:
                [
                    t('Tabs : All, Priced, No Price Yet, Sold. Columns : Value In, Make-ready, Total Cost, Resale Price.', 'ট্যাব : All, Priced, No Price Yet, Sold। কলাম : Value In, Make-ready, Total Cost, Resale Price।'),
                    t('Rows : Add cost and Pricing while the bike is not sold (need Update); History always.', 'সারি : বাইক বিক্রি না হওয়া পর্যন্ত Add cost ও Pricing (Update অনুমতি লাগে); History সবসময়।'),
                    t('Resale Bike Cost Center : Add Cost, Save; the pencil changes a cost line and the bin removes it.', 'Resale Bike Cost Center : Add Cost, Save; পেন্সিল খরচের লাইন বদলায় এবং বিন তা সরায়।')
                ],

                rules:
                [
                    t('Total Cost = the value the bike came in at + its make-ready costs.', 'Total Cost = যে মূল্যে বাইক এসেছে + মেক-রেডি খরচ।'),
                    t('Spent On needs at least 3 characters. A cost line is dated today.', 'Spent On কমপক্ষে ৩ অক্ষরের হতে হবে। খরচের লাইনের তারিখ আজ।'),
                    t('A cost line can be changed or removed until the bike is sold; its journal is reversed.', 'বাইক বিক্রি না হওয়া পর্যন্ত খরচের লাইন বদলানো বা সরানো যায়; এর জার্নাল উল্টে যায়।'),
                    t('The Resale Price is in whole taka and can be changed until the bike is sold. A price below the cost is allowed; the page shows the loss.', 'Resale Price পূর্ণ টাকায় এবং বাইক বিক্রি না হওয়া পর্যন্ত বদলানো যায়। খরচের নিচে দাম দেওয়া যায়; পাতায় লোকসান দেখায়।'),
                    t('A bike of another branch is changed from that branch.', 'অন্য শাখার বাইক সেই শাখা থেকে বদলাতে হয়।'),
                    t('The make-ready cost is paid later by a Payment Voucher.', 'মেক-রেডি খরচ পরে Payment Voucher দিয়ে পরিশোধ করা হয়।')
                ],

                switches:
                [
                    t('Posting Setup : "Used Bike Make-Ready Payable" must have a ledger before the first cost is saved.', 'Posting Setup : প্রথম খরচ Save করার আগে "Used Bike Make-Ready Payable"-এর লেজার থাকতে হবে।')
                ],

                posts:
                [
                    t('Make-ready cost (number UBC) : Debit Used Bikes Stock; Credit Used Bike Make-Ready Payable.', 'মেক-রেডি খরচ (নম্বর UBC) : Used Bikes Stock ডেবিট; Used Bike Make-Ready Payable ক্রেডিট।'),
                    t('Resale Price : no journal.', 'Resale Price : জার্নাল নেই।')
                ]
            },

            //===================================================
            // 3. Sales - Used Bikes
            //===================================================
            {
                key:'used-bike-sale',

                icon:'fas fa-motorcycle',

                art:'bike',

                title:t('Sales - Used Bikes', 'পুরনো বাইক বিক্রি (Sales - Used Bikes)'),

                where:'Resale & Exchange > Sales & Purchase Operation > Sales - Used Bikes',

                summary:t(
                    'Selling one used bike at its resale price, in Cash, on Credit or on Credit Card EMI. Its number starts with RSMB.',
                    'একটি পুরনো বাইক তার রিসেল দামে বিক্রি, Cash, Credit বা Credit Card EMI-তে। নম্বর শুরু হয় RSMB দিয়ে।'),

                steps:
                [
                    t('Open Sales - Used Bikes and press Add.', 'Sales - Used Bikes খুলে Add চাপুন।'),
                    t('Give the date and pick the customer. The bike box opens after the customer.', 'তারিখ দিন এবং গ্রাহক বাছুন। গ্রাহকের পরে বাইকের ঘর খোলে।'),
                    t('Pick the Used Bike : an In Stock bike of your branch that has a resale price.', 'Used Bike বাছুন : আপনার শাখার In Stock বাইক যার রিসেল দাম আছে।'),
                    t('Choose Cash, Credit or Credit Card EMI. Give the discount if allowed, and the Narration.', 'Cash, Credit বা Credit Card EMI বাছুন। অনুমতি থাকলে ডিসকাউন্ট এবং Narration দিন।'),
                    t('Press Checkout : enter the payment on the Payment Desk, Verify each row and press Okay.', 'Checkout চাপুন : Payment Desk-এ পেমেন্ট দিন, প্রতি সারি Verify করে Okay চাপুন।'),
                    t('Save : the sale is a Draft. Open it and press Post.', 'Save করুন : বিক্রিটি Draft থাকে। খুলে Post চাপুন।'),
                    t('Print the Sales Invoice and the Delivery Challan.', 'Sales Invoice ও Delivery Challan প্রিন্ট করুন।'),
                    t('When the ownership is transferred to the buyer, press the transfer button on the row and confirm Transfer Done.', 'মালিকানা ক্রেতার নামে হস্তান্তর হলে সারিতে ট্রান্সফার বাটন চেপে Transfer Done নিশ্চিত করুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, search, date range, status filter, Transfer Pending filter. Columns : Price, Received, Due, Status, Transfer.', 'তালিকা : Add, Refresh, সার্চ, তারিখের সীমা, অবস্থার ফিল্টার, Transfer Pending ফিল্টার। কলাম : Price, Received, Due, Status, Transfer।'),
                    t('Rows : View and History (always), Edit and Delete (Draft), Print Sales Invoice (Posted), "Ownership transfer to the buyer is done" (Posted, still pending).', 'সারি : View ও History (সবসময়), Edit ও Delete (Draft), Print Sales Invoice (Posted), "Ownership transfer to the buyer is done" (Posted, এখনো বাকি)।'),
                    t('Form : Save or Update, Checkout, Clear. Draft being viewed : Edit, Checkout, Post. Posted : Cancel, Checkout, Print.', 'ফর্ম : Save বা Update, Checkout, Clear। Draft দেখার সময় : Edit, Checkout, Post। Posted : Cancel, Checkout, Print।'),
                    t('Credit tab : the Credit Sale pop-up with the limit, Already used, Available and Apply Credit.', 'Credit ট্যাব : Credit Sale পপ-আপ, লিমিট, Already used, Available ও Apply Credit সহ।')
                ],

                rules:
                [
                    t('Statuses : Draft, Posted, Cancelled. Ownership transfer : Pending or Done. One bike per sale.', 'অবস্থা : Draft, Posted, Cancelled। মালিকানা হস্তান্তর : Pending বা Done। এক বিক্রিতে একটি বাইক।'),
                    t('Price = the Resale Price of the bike, less the discount. No VAT on a used bike sale.', 'দাম = বাইকের Resale Price, বাদ ডিসকাউন্ট। পুরনো বাইক বিক্রিতে VAT নেই।'),
                    t('The sale date cannot be before the bike came into the stock.', 'বিক্রির তারিখ বাইক মজুদে আসার আগের হতে পারে না।'),
                    t('Cash : paid in full. Credit : a due must be left. No change is given.', 'Cash : পুরো পরিশোধ। Credit : বকেয়া থাকতে হবে। খুচরা ফেরত নেই।'),
                    t('A walk-in customer buys in cash only.', 'Walk-in গ্রাহক শুধু Cash-এ কেনে।'),
                    t('Credit Card EMI : the customer has a profile; add the EMI row first, then any down payment; paid in full. There is no In-House EMI.', 'Credit Card EMI : গ্রাহকের প্রোফাইল আছে; আগে EMI সারি, তারপর ডাউন পেমেন্ট; পুরো পরিশোধ। In-House EMI নেই।'),
                    t('A bike of another branch is sold from that branch.', 'অন্য শাখার বাইক সেই শাখা থেকে বিক্রি হয়।'),
                    t('The due is collected later by a Receipt Voucher; there is no receive button on this page.', 'বকেয়া পরে Receipt Voucher দিয়ে সংগ্রহ হয়; এই পাতায় গ্রহণের বাটন নেই।'),
                    t('There is no return for a used bike : Cancel is the only way back. It needs a reason.', 'পুরনো বাইকের ফেরত নেই : Cancel-ই একমাত্র পথ। এতে কারণ লাগে।'),
                    t('Cancel : the bike is In Stock again at the same value; money received stays in the customer\'s favour and Accounts refunds it by a Payment Voucher.', 'Cancel : বাইক একই মূল্যে আবার In Stock হয়; গৃহীত টাকা গ্রাহকের পক্ষে থাকে এবং Accounts Payment Voucher দিয়ে ফেরত দেয়।'),
                    t('Cancel of a Card EMI sale : the bank\'s charge stays the company\'s expense.', 'Card EMI বিক্রি Cancel : ব্যাংকের চার্জ কোম্পানির খরচ হিসেবে থাকে।'),
                    t('Only a Draft is edited or deleted. A draft does not print.', 'শুধু Draft সম্পাদনা বা মুছে ফেলা যায়। Draft প্রিন্ট হয় না।')
                ],

                switches:
                [
                    t('Discount on a Used Bike Sale (Resale & Exchange Configuration) : ON = a discount up to the Value % (10%) of the resale price. OFF = sold at the resale price.', 'Discount on a Used Bike Sale (Resale & Exchange Configuration) : ON = রিসেল দামের Value % (১০%) পর্যন্ত ডিসকাউন্ট। OFF = রিসেল দামে বিক্রি।'),
                    t('Print Terms & Conditions - Sales Invoice : ON = the default terms print on the invoice.', 'Print Terms & Conditions - Sales Invoice : ON = ডিফল্ট শর্তাবলী ইনভয়েসে প্রিন্ট হয়।'),
                    t('Sales Configuration > Allow Credit Sale (Sales Invoices - MB) : ON = a due is allowed. OFF = paid in full.', 'Sales Configuration > Allow Credit Sale (Sales Invoices - MB) : ON = বকেয়া রাখা যায়। OFF = পুরো পরিশোধ।'),
                    t('Sales Configuration > Enforce Credit Limit : ON = a sale above the customer\'s limit is refused.', 'Sales Configuration > Enforce Credit Limit : ON = গ্রাহকের লিমিটের উপরে বিক্রি হয় না।'),
                    t('Sales Configuration > Edit Credit Limit on Sales Invoice : ON = the limit can be changed in the Credit Sale pop-up, up to the Value.', 'Sales Configuration > Edit Credit Limit on Sales Invoice : ON = Credit Sale পপ-আপে Value পর্যন্ত লিমিট বদলানো যায়।'),
                    t('Accounts Configuration > Receipt Voucher Multi Mode : ON = several payment modes on one sale. OFF = one mode.', 'Accounts Configuration > Receipt Voucher Multi Mode : ON = এক বিক্রিতে কয়েকটি পেমেন্ট মোড। OFF = একটি মোড।')
                ],

                posts:
                [
                    t('Debit : the customer, with the price after discount. Credit : Used Bike Sales.', 'ডেবিট : গ্রাহক, ডিসকাউন্টের পরের দামে। ক্রেডিট : Used Bike Sales।'),
                    t('Cost : Debit Cost of Used Bikes Sold; Credit Used Bikes Stock (value in + make-ready).', 'খরচ : Cost of Used Bikes Sold ডেবিট; Used Bikes Stock ক্রেডিট (আগমন মূল্য + মেক-রেডি)।'),
                    t('Money : one posted Receipt Voucher. Debit the cash, bank or other money account; Credit the customer.', 'টাকা : একটি পোস্ট হওয়া Receipt Voucher। ক্যাশ, ব্যাংক বা অন্য টাকার হিসাব ডেবিট; গ্রাহক ক্রেডিট।'),
                    t('Card EMI : Debit EMI Charges; Credit the EMI account. The money then shows on EMI Reconciliation.', 'Card EMI : EMI Charges ডেবিট; EMI হিসাব ক্রেডিট। টাকা এরপর EMI Reconciliation-এ দেখায়।'),
                    t('Stock : the bike becomes Sold.', 'মজুদ : বাইক Sold হয়।')
                ]
            },

            //===================================================
            // 4. Exchange on a new bike
            //===================================================
            {
                key:'exchange-on-invoice',

                icon:'fas fa-right-left',

                art:'card',

                title:t('Exchange', 'এক্সচেঞ্জ (Exchange on Sales Invoice - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB > Exchange',

                inFlow:false,

                summary:t(
                    'A customer gives his old bike against a new one. The old bike is bought on Purchase - Used Bikes, and its value is taken as paid on the new bike\'s invoice.',
                    'গ্রাহক নতুন বাইকের বিপরীতে তার পুরনো বাইক দেয়। পুরনো বাইক Purchase - Used Bikes-এ কেনা হয় এবং তার মূল্য নতুন বাইকের ইনভয়েসে পরিশোধ হিসেবে ধরা হয়।'),

                steps:
                [
                    t('On Sales Invoice - MB pick the customer and press Exchange.', 'Sales Invoice - MB-তে গ্রাহক বাছুন এবং Exchange চাপুন।'),
                    t('The pop-up lists the posted purchases from this customer that still have value left.', 'পপ-আপে এই গ্রাহকের কাছ থেকে পোস্ট হওয়া যে ক্রয়ে এখনো মূল্য বাকি আছে তা দেখায়।'),
                    t('If there is none, press "Buy the old bike" : Purchase - Used Bikes opens in a new tab. Save it, Post it, come back and press Refresh.', 'না থাকলে "Buy the old bike" চাপুন : নতুন ট্যাবে Purchase - Used Bikes খোলে। Save করুন, Post করুন, ফিরে এসে Refresh চাপুন।'),
                    t('Pick the purchase and press OK. The Summary shows the Exchange Value.', 'ক্রয়টি বেছে OK চাপুন। Summary-তে Exchange Value দেখায়।'),
                    t('Checkout collects only the balance.', 'Checkout-এ শুধু বাকি টাকা সংগ্রহ হয়।')
                ],

                controls:
                [
                    t('Exchange : shows on an editable Sales Invoice - MB once a customer with a profile is picked, while the Resale & Exchange module is ON.', 'Exchange : প্রোফাইলসহ গ্রাহক বাছার পরে সম্পাদনাযোগ্য Sales Invoice - MB-তে আসে, Resale & Exchange মডিউল ON থাকলে।'),
                    t('Pop-up : Buy the old bike, Refresh, OK. On the Summary : Remove takes the exchange off.', 'পপ-আপ : Buy the old bike, Refresh, OK। Summary-তে : Remove এক্সচেঞ্জ সরায়।')
                ],

                rules:
                [
                    t('Only a posted purchase from the same customer can be taken.', 'শুধু একই গ্রাহকের কাছ থেকে পোস্ট হওয়া ক্রয় নেওয়া যায়।'),
                    t('The invoice date cannot be before the purchase date.', 'ইনভয়েসের তারিখ ক্রয়ের তারিখের আগের হতে পারে না।'),
                    t('Value used = the smallest of : what is left on the purchase, what the company owes the customer now, and the invoice total less the booking advance.', 'ব্যবহৃত মূল্য = সবচেয়ে ছোটটি : ক্রয়ে যা বাকি, কোম্পানি এখন গ্রাহকের কাছে যা দেনা, এবং বুকিং অগ্রিম বাদে ইনভয়েসের মোট।'),
                    t('It counts as paid on every sale type, and as the down payment of an In-House EMI sale.', 'এটি সব ধরনের বিক্রিতে পরিশোধ হিসেবে, এবং In-House EMI বিক্রির ডাউন পেমেন্ট হিসেবে ধরা হয়।'),
                    t('One purchase per invoice. Any value left stays for his next invoice, or is refunded by a Payment Voucher.', 'এক ইনভয়েসে একটি ক্রয়। বাকি মূল্য তার পরের ইনভয়েসের জন্য থাকে, অথবা Payment Voucher দিয়ে ফেরত দেওয়া হয়।'),
                    t('If the value was already refunded to the customer, the exchange is refused : take it off the invoice.', 'মূল্য আগেই গ্রাহককে ফেরত দেওয়া হয়ে থাকলে এক্সচেঞ্জ হয় না : ইনভয়েস থেকে সরান।'),
                    t('Cancelling the invoice frees the value; a Sales Return frees the returned share.', 'ইনভয়েস Cancel করলে মূল্য মুক্ত হয়; Sales Return ফেরত অংশ মুক্ত করে।')
                ],

                switches:
                [
                    t('The Resale & Exchange module itself : OFF for the company hides the Exchange button.', 'Resale & Exchange মডিউল নিজে : কোম্পানির জন্য OFF হলে Exchange বাটন থাকে না।')
                ],

                posts:
                [
                    t('The old bike : posted by its purchase (Debit Used Bikes Stock; Credit the customer).', 'পুরনো বাইক : তার ক্রয়ে পোস্ট হয় (Used Bikes Stock ডেবিট; গ্রাহক ক্রেডিট)।'),
                    t('Same branch : no receipt and no extra journal; the two amounts meet on the customer\'s ledger.', 'একই শাখা : রিসিট বা বাড়তি জার্নাল নেই; দুই অঙ্ক গ্রাহকের লেজারে মিলে যায়।'),
                    t('Different branches : Inter-Branch lines are posted.', 'ভিন্ন শাখা : Inter-Branch লাইন পোস্ট হয়।')
                ]
            },

            //===================================================
            // 5. Take-back
            //===================================================
            {
                key:'emi-take-back',

                icon:'fas fa-arrow-rotate-left',

                art:'ledger',

                title:t('Take-back', 'টেক-ব্যাক (Sales Return - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Returns - MB',

                inFlow:false,

                summary:t(
                    'An In-House EMI bike taken back from the customer comes into the Used Bikes stock at its take-back value, and is then priced and sold from this module.',
                    'গ্রাহকের কাছ থেকে ফেরত নেওয়া In-House EMI বাইক টেক-ব্যাক মূল্যে Used Bikes মজুদে আসে, তারপর এই মডিউল থেকে দাম দিয়ে বিক্রি হয়।'),

                steps:
                [
                    t('On Sales Return - MB find the invoice of the bike.', 'Sales Return - MB-তে বাইকের ইনভয়েস খুঁজুন।'),
                    t('In "Bike goes to" keep Used Bikes Stock.', '"Bike goes to"-তে Used Bikes Stock রাখুন।'),
                    t('Check the Take-back Value : it starts at what the customer still owes and can be changed.', 'Take-back Value দেখুন : এটি গ্রাহকের বাকি দেনা থেকে শুরু হয় এবং বদলানো যায়।'),
                    t('Pick the Resale Branch if more than one runs the business. Write the reason and post the return.', 'একাধিক শাখা ব্যবসা চালালে Resale Branch বাছুন। কারণ লিখে ফেরত পোস্ট করুন।'),
                    t('Then set the bike\'s resale price on Pricing & Costing - Used Bikes.', 'তারপর Pricing & Costing - Used Bikes-এ বাইকের রিসেল দাম দিন।')
                ],

                controls:
                [
                    t('Bike goes to : Used Bikes Stock or Regular Stock. Company Pays Back : the confirm when the value is above what is owed.', 'Bike goes to : Used Bikes Stock বা Regular Stock। Company Pays Back : মূল্য দেনার বেশি হলে নিশ্চিতকরণ।')
                ],

                rules:
                [
                    t('A bike registered in the name of the company can only go to the Used Bikes stock.', 'কোম্পানির নামে রেজিস্ট্রেশন হওয়া বাইক শুধু Used Bikes মজুদে যেতে পারে।'),
                    t('The take-back value cannot be more than the price of the bike.', 'টেক-ব্যাক মূল্য বাইকের দামের বেশি হতে পারে না।'),
                    t('A value above what is owed stays in the customer\'s favour.', 'দেনার বেশি মূল্য গ্রাহকের পক্ষে থাকে।'),
                    t('A branch that runs Resale & Exchange must exist, or the bike has no stock to go to.', 'Resale & Exchange চালানো শাখা থাকতে হবে, নইলে বাইকের যাওয়ার মজুদ নেই।'),
                    t('The old sale, its VAT and its cost are not reversed. The EMI agreement is cancelled; the membership and the service vehicle are stopped.', 'পুরনো বিক্রি, তার VAT ও খরচ উল্টায় না। EMI চুক্তি বাতিল হয়; মেম্বারশিপ ও সার্ভিস ভেহিকল বন্ধ হয়।'),
                    t('A posted return is final.', 'পোস্ট হওয়া ফেরত চূড়ান্ত।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Debit : Used Bikes Stock. Credit : the customer, at the take-back value.', 'ডেবিট : Used Bikes Stock। ক্রেডিট : গ্রাহক, টেক-ব্যাক মূল্যে।'),
                    t('Overdue interest and penalty : Debit the customer; Credit EMI interest and penalty income.', 'বকেয়া সুদ ও জরিমানা : গ্রাহক ডেবিট; EMI সুদ ও জরিমানা আয় ক্রেডিট।'),
                    t('The bike appears in Inventory - Used Bikes with no resale price.', 'বাইক রিসেল দাম ছাড়া Inventory - Used Bikes-এ আসে।')
                ]
            },

            //===================================================
            // 6. Inventory - Used Bikes
            //===================================================
            {
                key:'used-bike-inventory',

                icon:'fas fa-warehouse',

                art:'warehouses',

                title:t('Inventory - Used Bikes', 'পুরনো বাইকের মজুদ (Inventory - Used Bikes)'),

                where:'Resale & Exchange > Inventory & Pricing > Inventory - Used Bikes',

                inFlow:false,

                summary:t(
                    'The read-only list of the used bikes of the branch : where each came from and whether it is in stock or sold. No money is shown here.',
                    'শাখার পুরনো বাইকের শুধু-পড়ার তালিকা : প্রতিটি কোথা থেকে এসেছে এবং মজুদে আছে না বিক্রি হয়েছে। এখানে টাকা দেখায় না।'),

                steps:
                [
                    t('Open Inventory - Used Bikes and pick the tab : All, In Stock or Sold.', 'Inventory - Used Bikes খুলে ট্যাব বাছুন : All, In Stock বা Sold।'),
                    t('Press History on a row to see what happened to the bike.', 'বাইকের সাথে কী কী হয়েছে দেখতে সারিতে History চাপুন।')
                ],

                controls:
                [
                    t('Tabs : All, In Stock, Sold. Columns : Chassis No, Model, Came From, Date, Branch, Status. Row : History.', 'ট্যাব : All, In Stock, Sold। কলাম : Chassis No, Model, Came From, Date, Branch, Status। সারি : History।')
                ],

                rules:
                [
                    t('A bike comes in three ways : a purchase, an exchange (also a purchase), or a take-back.', 'বাইক তিনভাবে আসে : ক্রয়, এক্সচেঞ্জ (এটিও ক্রয়), অথবা টেক-ব্যাক।'),
                    t('The list shows only the working branch.', 'তালিকায় শুধু কাজের শাখা দেখায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is a view.', 'কিছু নয় : এটি শুধু দেখার পাতা।')
                ]
            }
        ]
    };
