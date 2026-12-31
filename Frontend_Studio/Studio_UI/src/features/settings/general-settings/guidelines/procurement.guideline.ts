//===============================================================
// Operation Guideline : Procurement (MOD-007)
//
// Written from the rules of the purchase engines (Purchase Order,
// Purchase, Purchase Return, Product Receiving, Lifting) as they
// stood on 2026-12-24. When a rule or a switch of these pages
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


export const PROCUREMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-007',

        title:t('Procurement', 'ক্রয়'),

        intro:t(
            'Buying motor bikes, spare parts and lubricants, and accessories from suppliers. The work is the same for all three: order, supplier bill, receive the goods, and return when needed. Where motor bikes differ, it is said on the line.',
            'সরবরাহকারীর কাছ থেকে মোটর বাইক, স্পেয়ার পার্টস ও লুব্রিকেন্ট এবং এক্সেসরিজ কেনা। তিনটির কাজ একই রকম : অর্ডার, সরবরাহকারীর বিল, মাল গ্রহণ এবং দরকার হলে ফেরত। মোটর বাইকে যেখানে আলাদা, সেখানে লাইনে বলা আছে।'),

        operations:
        [
            //===================================================
            // 1. Purchase Order
            //===================================================
            {
                key:'purchase-order',

                icon:'fas fa-file-signature',

                art:'terms',

                title:t('Purchase Order', 'ক্রয় আদেশ (Purchase Order)'),

                where:'Procurement > Motor Bike Purchase / Spare Parts & Lubricant Purchase / Accessories Purchase > Purchase Orders',

                flowNote:t('Ask the supplier', 'সরবরাহকারীকে অর্ডার'),

                summary:t(
                    'The order sent to the supplier : which items, how many and at what price. It posts nothing to accounts or stock. Its number starts with POMB, POSP or POAC.',
                    'সরবরাহকারীকে পাঠানো অর্ডার : কোন মাল, কতটি এবং কত দামে। এতে হিসাব বা মজুদে কিছুই পোস্ট হয় না। নম্বর শুরু হয় POMB, POSP বা POAC দিয়ে।'),

                steps:
                [
                    t('Open Purchase Orders and press Add.', 'Purchase Orders খুলে Add চাপুন।'),
                    t('Give the PO Date and pick the Supplier.', 'PO Date দিন এবং Supplier বাছুন।'),
                    t('Check the Pricing Terms (prices with VAT or without, DP invoice or MRP invoice). Press Change only if the terms are open to edit.', 'Pricing Terms দেখে নিন (দাম VAT সহ না ছাড়া, DP invoice না MRP invoice)। শর্ত বদলানোর অনুমতি থাকলে তবেই Change চাপুন।'),
                    t('Add the items : from the Shelf, or one by one with Add. Give the quantity and the price.', 'মাল যোগ করুন : Shelf থেকে, অথবা Add দিয়ে একটি একটি করে। পরিমাণ ও দাম দিন।'),
                    t('Write the Detail Narration and Save. The order is a Draft.', 'Detail Narration লিখে Save করুন। অর্ডারটি Draft অবস্থায় থাকে।'),
                    t('Open the draft and press Approve.', 'Draft খুলে Approve চাপুন।'),
                    t('Press Place when the order is sent to the supplier. Now a purchase can be made against it.', 'অর্ডার সরবরাহকারীকে পাঠানো হলে Place চাপুন। এখন এর বিপরীতে Purchase করা যায়।')
                ],

                controls:
                [
                    t('List : Add, Refresh, History, Search, and the Status, Supplier and Date filters. Open drafts and approved orders always show, whatever the date range.', 'তালিকা : Add, Refresh, History, Search এবং Status, Supplier ও Date ফিল্টার। খোলা Draft ও Approved অর্ডার তারিখ যাই হোক সবসময় দেখায়।'),
                    t('List rows : View (any status), Edit (Draft only), Delete (Draft only). Restore brings back the last deleted draft.', 'তালিকার সারি : View (যে কোনো অবস্থায়), Edit (শুধু Draft), Delete (শুধু Draft)। Restore সর্বশেষ মুছে ফেলা Draft ফিরিয়ে আনে।'),
                    t('New order : Save, Shelf, Clear.', 'নতুন অর্ডার : Save, Shelf, Clear।'),
                    t('Draft being edited : Update, Shelf, Approve. Update first if you changed anything, then Approve.', 'Draft সম্পাদনার সময় : Update, Shelf, Approve। কিছু বদলালে আগে Update, তারপর Approve।'),
                    t('Draft being viewed : Approve, Edit.', 'Draft দেখার সময় : Approve, Edit।'),
                    t('Approved : Place, Return (sends it back to Draft), and Print if the switch allows.', 'Approved : Place, Return (আবার Draft-এ ফেরত পাঠায়) এবং সুইচ অনুমতি দিলে Print।'),
                    t('Placed : Close (closes the balance short, a reason is needed), Cancel (only while nothing is billed, a reason is needed), Print.', 'Placed : Close (বাকি অংশ বন্ধ করে, কারণ লিখতে হয়), Cancel (কোনো বিল না হলে তবেই, কারণ লিখতে হয়), Print।'),
                    t('Completed, Closed Short, Cancelled : Print only.', 'Completed, Closed Short, Cancelled : শুধু Print।'),
                    t('On the lines : Add, Cancel edit, Remove, Stock by branch, and Up / Down when the Reorder Lines switch is ON. Spare parts and accessories also have Additional Discount and "Apply Margin % to all lines" (MRP invoice).', 'লাইনে : Add, Cancel edit, Remove, Stock by branch এবং Reorder Lines সুইচ ON থাকলে Up / Down। স্পেয়ার পার্টস ও এক্সেসরিজে Additional Discount এবং "Apply Margin % to all lines" (MRP invoice) আছে।'),
                    t('A button is hidden when your role does not have that activity. A draft never prints.', 'আপনার রোলে ওই কাজের অনুমতি না থাকলে বাটনটি দেখা যায় না। Draft কখনো প্রিন্ট হয় না।')
                ],

                rules:
                [
                    t('Statuses : Draft, Approved, Placed, Completed. Completed comes by itself when every line is billed on a purchase.', 'অবস্থা : Draft, Approved, Placed, Completed। সব লাইনের বিল Purchase-এ হয়ে গেলে নিজে থেকেই Completed হয়।'),
                    t('Only a Draft can be edited or deleted.', 'শুধু Draft সম্পাদনা বা মুছে ফেলা যায়।'),
                    t('Needed : PO Date, Supplier, at least one line, and the Detail Narration.', 'লাগবে : PO Date, Supplier, কমপক্ষে একটি লাইন এবং Detail Narration।'),
                    t('The supplier must be active and of this product type. A supplier of one brand supplies only that brand.', 'সরবরাহকারী সক্রিয় এবং এই পণ্যের ধরনের হতে হবে। এক ব্র্যান্ডের সরবরাহকারী শুধু সেই ব্র্যান্ডের মাল দেন।'),
                    t('One item comes on one line only.', 'একটি মাল একটি লাইনেই আসে।'),
                    t('MRP, a typed line total and a Tk discount are in whole taka, no paisa.', 'MRP, লেখা লাইন টোটাল এবং টাকার ডিসকাউন্ট পূর্ণ টাকায়, পয়সা নয়।'),
                    t('MRP invoice : always VAT inclusive, MRP is needed on each line, and DP = MRP less the Margin %.', 'MRP invoice : সবসময় VAT সহ, প্রতি লাইনে MRP লাগে এবং DP = MRP থেকে Margin % বাদ।'),
                    t('Motor bikes : whole numbers only, unit price only; no MRP, margin or discount on the order.', 'মোটর বাইক : শুধু পূর্ণ সংখ্যা, শুধু ইউনিট দাম; অর্ডারে MRP, মার্জিন বা ডিসকাউন্ট নেই।'),
                    t('Additional Discount (spare parts, accessories) : % below 100 or whole Tk, and less than the total. It is shared over the lines by value.', 'Additional Discount (স্পেয়ার পার্টস, এক্সেসরিজ) : % হলে ১০০-এর কম, টাকা হলে পূর্ণ টাকা এবং মোটের চেয়ে কম। লাইনগুলোর মূল্য অনুযায়ী ভাগ হয়।'),
                    t('The VAT % on an order is only an estimate; the supplier\'s Mushak 6.3 decides it on the purchase.', 'অর্ডারের VAT % শুধু আনুমানিক; Purchase-এ সরবরাহকারীর Mushak 6.3 অনুযায়ী ঠিক হয়।'),
                    t('An order that is billed on a purchase cannot be cancelled; close it short.', 'যে অর্ডারের বিল Purchase-এ হয়েছে তা Cancel করা যায় না; Close দিয়ে বন্ধ করুন।')
                ],

                switches:
                [
                    t('Back Dated / Post Dated (days) : ON allows a past / future PO Date up to the days set. OFF : today only.', 'Back Dated / Post Dated (দিন) : ON হলে নির্ধারিত দিন পর্যন্ত পেছনের / সামনের PO Date দেওয়া যায়। OFF : শুধু আজ।'),
                    t('Max Lines : ON limits the lines of one order.', 'Max Lines : ON হলে এক অর্ডারের লাইন সংখ্যা সীমিত।'),
                    t('Expected Delivery Required : ON makes the expected delivery date a must (never before the PO Date).', 'Expected Delivery Required : ON হলে প্রত্যাশিত ডেলিভারির তারিখ বাধ্যতামূলক (PO Date-এর আগে নয়)।'),
                    t('Place Order On Approval : ON makes Approve also place the order.', 'Place Order On Approval : ON হলে Approve করলেই অর্ডার Place হয়ে যায়।'),
                    t('Print On Approval : ON lets an Approved order print. OFF : only after it is Placed.', 'Print On Approval : ON হলে Approved অর্ডার প্রিন্ট হয়। OFF : Place হওয়ার পরে।'),
                    t('Edit Supplier Terms : ON opens the Pricing Terms to edit. OFF : the terms of the Supplier Profile are fixed.', 'Edit Supplier Terms : ON হলে Pricing Terms বদলানো যায়। OFF : Supplier Profile-এর শর্তই স্থির।'),
                    t('Free Goods Allowed (spare parts, accessories) : ON allows a Free Qty on a line; it lowers the cost per piece.', 'Free Goods Allowed (স্পেয়ার পার্টস, এক্সেসরিজ) : ON হলে লাইনে Free Qty দেওয়া যায়; এতে প্রতি পিসের খরচ কমে।'),
                    t('Round Payable to whole Taka : ON makes the payable whole taka. Whole-Taka Line Totals : ON makes each line whole taka (needs Round Payable ON).', 'Round Payable to whole Taka : ON হলে প্রদেয় পূর্ণ টাকায়। Whole-Taka Line Totals : ON হলে প্রতি লাইন পূর্ণ টাকায় (Round Payable ON থাকতে হবে)।'),
                    t('Net Cost In Fraction (spare parts, accessories) : ON keeps two decimals in the Net Cost per piece. OFF : whole taka.', 'Net Cost In Fraction (স্পেয়ার পার্টস, এক্সেসরিজ) : ON হলে প্রতি পিসের Net Cost-এ দুই দশমিক থাকে। OFF : পূর্ণ টাকা।'),
                    t('Allow Order Above Max Stock Level : ON only warns. OFF refuses a quantity that takes the item above its Max Stock Level.', 'Allow Order Above Max Stock Level : ON হলে শুধু সতর্ক করে। OFF হলে Max Stock Level ছাড়ানো পরিমাণ নেয় না।'),
                    t('Show Items on Hover : ON shows the items of an order on the list. Reorder Lines : ON gives Up / Down on the lines.', 'Show Items on Hover : ON হলে তালিকায় অর্ডারের মাল দেখায়। Reorder Lines : ON হলে লাইনে Up / Down আসে।')
                ],

                posts:
                [
                    t('Nothing in accounts and nothing in stock.', 'হিসাবে কিছু নয়, মজুদেও কিছু নয়।'),
                    t('The quantity of an Approved or Placed order shows as "On order" for the item.', 'Approved বা Placed অর্ডারের পরিমাণ মালের "On order" হিসেবে দেখায়।')
                ]
            },

            //===================================================
            // 2. Purchase
            //===================================================
            {
                key:'purchase',

                icon:'fas fa-file-invoice',

                art:'ledger',

                title:t('Purchase', 'ক্রয় বিল (Purchase)'),

                where:'Procurement > Motor Bike Purchase / Spare Parts & Lubricant Purchase / Accessories Purchase > Purchases',

                flowNote:t('Supplier bill', 'সরবরাহকারীর বিল'),

                summary:t(
                    'The supplier\'s bill. Posting it books the stock, the input VAT and what is owed to the supplier. Its number starts with PIMB, PISP or PIAC.',
                    'সরবরাহকারীর বিল। পোস্ট করলে মজুদ, ইনপুট VAT এবং সরবরাহকারীর পাওনা হিসাবে ওঠে। নম্বর শুরু হয় PIMB, PISP বা PIAC দিয়ে।'),

                steps:
                [
                    t('Open Purchases and press Add.', 'Purchases খুলে Add চাপুন।'),
                    t('Give the Purchase Date, pick the Supplier, then the Purchase Order (when PO Required is ON). Its lines and prices come in.', 'Purchase Date দিন, Supplier বাছুন, তারপর Purchase Order (PO Required ON থাকলে)। তার লাইন ও দাম চলে আসে।'),
                    t('Type the Supplier Invoice No and Invoice Date, and the Mushak 6.3 No and date.', 'Supplier Invoice No ও Invoice Date এবং Mushak 6.3 No ও তারিখ লিখুন।'),
                    t('Check each line with the bill : quantity, DP, line total and the VAT %. Bill only what the supplier sent.', 'প্রতি লাইন বিলের সাথে মিলিয়ে নিন : পরিমাণ, DP, লাইন টোটাল ও VAT %। সরবরাহকারী যা পাঠিয়েছে শুধু তারই বিল করুন।'),
                    t('Write the Narration and Save. The purchase is a Draft.', 'Narration লিখে Save করুন। Purchase টি Draft থাকে।'),
                    t('Open the draft and press Approve, then Post.', 'Draft খুলে Approve, তারপর Post চাপুন।'),
                    t('Receive the goods on Product Receiving (see the next operation), unless stock comes in on the purchase itself.', 'Product Receiving-এ মাল গ্রহণ করুন (পরের কাজ দেখুন), যদি না Purchase-এই মজুদে ঢোকে।')
                ],

                controls:
                [
                    t('List : Add, Refresh, History, Search, and the Status, Supplier and Date filters. Rows : View, Edit (Draft), Delete (Draft). Restore brings back the last deleted draft.', 'তালিকা : Add, Refresh, History, Search এবং Status, Supplier ও Date ফিল্টার। সারি : View, Edit (Draft), Delete (Draft)। Restore সর্বশেষ মুছে ফেলা Draft ফিরিয়ে আনে।'),
                    t('New purchase : Save, Shelf, Clear. There is no Shelf when PO Required is ON, because the lines come from the order.', 'নতুন Purchase : Save, Shelf, Clear। PO Required ON থাকলে Shelf থাকে না, কারণ লাইন অর্ডার থেকে আসে।'),
                    t('Draft being edited : Update, Approve. Draft being viewed : Approve, Edit.', 'Draft সম্পাদনার সময় : Update, Approve। Draft দেখার সময় : Approve, Edit।'),
                    t('Approved : Post, Return (back to Draft; the order gets its quantity back), and Print if the switch allows.', 'Approved : Post, Return (আবার Draft; অর্ডার তার পরিমাণ ফিরে পায়) এবং সুইচ অনুমতি দিলে Print।'),
                    t('Posted : Cancel (a reason is needed), Print. Cancelled : Print only.', 'Posted : Cancel (কারণ লিখতে হয়), Print। Cancelled : শুধু Print।'),
                    t('Pricing Terms : Change / Done, only when Edit Supplier Terms is ON.', 'Pricing Terms : Change / Done, শুধু Edit Supplier Terms ON থাকলে।'),
                    t('Motor bikes : Campaign on / off with "Campaign Disc. / Unit"; Bikes (Unit Desk) for chassis and engine numbers and Accessories Due, when the bikes are received on the purchase; "Upload Mushak 6.3 copy" on the list.', 'মোটর বাইক : Campaign on / off ও "Campaign Disc. / Unit"; Purchase-এ বাইক গ্রহণ হলে চেসিস ও ইঞ্জিন নম্বরের জন্য Bikes (Unit Desk) এবং Accessories Due; তালিকায় "Upload Mushak 6.3 copy"।'),
                    t('After Save, Approve, Post or Cancel the page goes back to the list.', 'Save, Approve, Post বা Cancel-এর পরে পাতা তালিকায় ফিরে যায়।')
                ],

                rules:
                [
                    t('Statuses : Draft, Approved, Posted, Cancelled. Only a Draft can be edited or deleted.', 'অবস্থা : Draft, Approved, Posted, Cancelled। শুধু Draft সম্পাদনা বা মুছে ফেলা যায়।'),
                    t('The Purchase Order must be Approved or Placed, of the same supplier and branch. The Purchase Date cannot be before the PO date.', 'Purchase Order অবশ্যই Approved বা Placed, একই সরবরাহকারী ও শাখার হতে হবে। Purchase Date PO-র তারিখের আগে হতে পারে না।'),
                    t('A line takes at most what is left on the order. The rest can be billed on another purchase.', 'একটি লাইন অর্ডারে যা বাকি আছে তার বেশি নিতে পারে না। বাকিটা আরেক Purchase-এ বিল করা যায়।'),
                    t('At least one is needed : Supplier Invoice No with date, or Mushak 6.3 No with date.', 'কমপক্ষে একটি লাগবে : তারিখসহ Supplier Invoice No, অথবা তারিখসহ Mushak 6.3 No।'),
                    t('A Supplier Invoice No is used once per supplier. A Mushak 6.3 No is used once per supplier in a financial year.', 'একটি Supplier Invoice No এক সরবরাহকারীর জন্য একবারই। একটি Mushak 6.3 No এক অর্থবছরে এক সরবরাহকারীর জন্য একবারই।'),
                    t('A Purchase VAT rate must exist for the date, or the purchase is not saved.', 'ওই তারিখের জন্য Purchase VAT রেট থাকতে হবে, নইলে Purchase সেভ হয় না।'),
                    t('VAT inside the price : amount x rate / (100 + rate). VAT on top : amount x rate / 100. VAT is whole taka.', 'দামের ভেতরে VAT : পরিমাণ x রেট / (১০০ + রেট)। উপরে VAT : পরিমাণ x রেট / ১০০। VAT পূর্ণ টাকায়।'),
                    t('Net Cost per piece = (line amount less the VAT that can be claimed) divided by quantity plus free quantity.', 'প্রতি পিসের Net Cost = (লাইনের টাকা থেকে দাবিযোগ্য VAT বাদ) ভাগ পরিমাণ ও ফ্রি পরিমাণের যোগফল।'),
                    t('DP and a typed line total are whole taka.', 'DP ও লেখা লাইন টোটাল পূর্ণ টাকায়।'),
                    t('Motor bikes : each bike needs a price card of the supplier on the purchase date. Chassis and engine (or motor) numbers are a must and never repeat.', 'মোটর বাইক : প্রতিটি বাইকের জন্য ক্রয়ের তারিখে সরবরাহকারীর প্রাইস কার্ড লাগে। চেসিস ও ইঞ্জিন (বা মোটর) নম্বর বাধ্যতামূলক এবং একই নম্বর দুবার নয়।'),
                    t('A posted purchase is cancelled only when : it has no return, its stock is not moved or sold, its Product Receiving is cancelled first, and the supplier\'s balance still covers the bill.', 'পোস্ট হওয়া Purchase তখনই Cancel হয় যখন : কোনো ফেরত নেই, মজুদ সরানো বা বিক্রি হয়নি, আগে Product Receiving Cancel করা হয়েছে এবং সরবরাহকারীর ব্যালেন্স বিলের সমান বা বেশি আছে।')
                ],

                switches:
                [
                    t('PO Required : ON makes every purchase pick a Purchase Order. OFF : the lines are typed directly.', 'PO Required : ON হলে প্রতি Purchase-এ Purchase Order বাছতে হয়। OFF : লাইন সরাসরি লেখা হয়।'),
                    t('Carry Balance : ON keeps the unbilled balance of the order open. OFF closes the order short.', 'Carry Balance : ON হলে অর্ডারের বিল না হওয়া অংশ খোলা থাকে। OFF হলে অর্ডার বন্ধ হয়ে যায়।'),
                    t('Back Dated Purchase Entry (days) / Post Dated Purchase Entry : ON allows a past / future Purchase Date.', 'Back Dated Purchase Entry (দিন) / Post Dated Purchase Entry : ON হলে পেছনের / সামনের Purchase Date দেওয়া যায়।'),
                    t('Max Lines per Purchase : ON limits the lines.', 'Max Lines per Purchase : ON হলে লাইন সংখ্যা সীমিত।'),
                    t('Supplier Invoice No Required, Mushak 6.3 Required, DO Reference Required, Gate Pass No Required : ON makes that box a must.', 'Supplier Invoice No Required, Mushak 6.3 Required, DO Reference Required, Gate Pass No Required : ON হলে ওই ঘর বাধ্যতামূলক।'),
                    t('VAT as per 6.3 : ON lets you type the VAT % of each line as on the Mushak 6.3. OFF : the Purchase VAT rate only.', 'VAT as per 6.3 : ON হলে Mushak 6.3 অনুযায়ী প্রতি লাইনের VAT % লেখা যায়। OFF : শুধু Purchase VAT রেট।'),
                    t('Price Above PO (%) : ON allows a price up to that % above the order. OFF : never above the order price.', 'Price Above PO (%) : ON হলে অর্ডারের চেয়ে ওই % পর্যন্ত বেশি দাম দেওয়া যায়। OFF : অর্ডারের দামের বেশি কখনো নয়।'),
                    t('Products Received on Purchase : ON puts the stock on hand when the purchase is posted (a warehouse is needed). OFF : the stock is In Transit until Product Receiving.', 'Products Received on Purchase : ON হলে Purchase পোস্ট হলেই মাল হাতে আসে (ওয়্যারহাউস লাগে)। OFF : Product Receiving না হওয়া পর্যন্ত মাল In Transit।'),
                    t('Post On Approval : ON makes Approve also post. OFF : Post is a separate step.', 'Post On Approval : ON হলে Approve করলেই পোস্ট হয়। OFF : Post আলাদা ধাপ।'),
                    t('Print On Approval : ON lets an Approved purchase print. OFF : only after it is Posted.', 'Print On Approval : ON হলে Approved Purchase প্রিন্ট হয়। OFF : পোস্ট হওয়ার পরে।'),
                    t('Motor bikes : Key & Battery Required, Unique Key No, Unique Battery No.', 'মোটর বাইক : Key & Battery Required, Unique Key No, Unique Battery No।'),
                    t('Also : Edit Supplier Terms, Free Goods Allowed, Round Payable to whole Taka, Whole-Taka Line Totals, Net Cost In Fraction, Allow Order Above Max Stock Level, Show Items on Hover, Reorder Lines (as on the Purchase Order).', 'আরও : Edit Supplier Terms, Free Goods Allowed, Round Payable to whole Taka, Whole-Taka Line Totals, Net Cost In Fraction, Allow Order Above Max Stock Level, Show Items on Hover, Reorder Lines (Purchase Order-এর মতোই)।'),
                    t('Allow Mushak 6.3 Re-upload After Print : ON lets the 6.3 copy be uploaded again after it is printed.', 'Allow Mushak 6.3 Re-upload After Print : ON হলে প্রিন্টের পরেও 6.3 কপি আবার আপলোড করা যায়।'),
                    t('VAT Configuration > Purchase VAT Applicable : OFF means no purchase VAT for that product type.', 'VAT Configuration > Purchase VAT Applicable : OFF হলে ওই পণ্যের ধরনে ক্রয়ে VAT নেই।')
                ],

                posts:
                [
                    t('Debit : the Inventory of each item, at cost (with any VAT that cannot be claimed).', 'ডেবিট : প্রতিটি মালের Inventory, খরচ মূল্যে (দাবি করা যায় না এমন VAT সহ)।'),
                    t('Debit : the VAT Current Account of the product type, for the VAT that can be claimed.', 'ডেবিট : ওই পণ্যের ধরনের VAT Current Account, দাবিযোগ্য VAT-এর জন্য।'),
                    t('Credit : the supplier, with the full bill.', 'ক্রেডিট : সরবরাহকারী, পুরো বিলের টাকায়।'),
                    t('Motor bikes : the allowance is debited to the supplier and credited to Inventory; a campaign discount is debited to the supplier.', 'মোটর বাইক : অ্যালাউন্স সরবরাহকারীতে ডেবিট ও Inventory-তে ক্রেডিট হয়; ক্যাম্পেইন ডিসকাউন্ট সরবরাহকারীতে ডেবিট হয়।'),
                    t('Stock : one batch per line, In Transit (or on hand when Products Received on Purchase is ON).', 'মজুদ : প্রতি লাইনে একটি ব্যাচ, In Transit (Products Received on Purchase ON থাকলে হাতে)।'),
                    t('The VAT register gets one row per line with VAT.', 'VAT রেজিস্টারে VAT থাকা প্রতি লাইনের জন্য একটি সারি যায়।'),
                    t('Cancel : the journal and the VAT rows are reversed, dated today, and the order gets its quantity back.', 'Cancel : জার্নাল ও VAT সারি আজকের তারিখে উল্টে যায় এবং অর্ডার তার পরিমাণ ফিরে পায়।')
                ]
            },

            //===================================================
            // 3. Product Receiving
            //===================================================
            {
                key:'product-receiving',

                icon:'fas fa-dolly',

                art:'warehouses',

                title:t('Product Receiving', 'মাল গ্রহণ (Product Receiving)'),

                where:'Inventory Management > Product Receiving',

                flowNote:t('Stock comes in', 'মজুদে ঢোকে'),

                summary:t(
                    'Taking the goods of a posted purchase into the warehouse. It moves the stock from In Transit to on hand. Its number starts with RCMB, RCSP or RCAC.',
                    'পোস্ট হওয়া Purchase-এর মাল ওয়্যারহাউসে গ্রহণ। এতে মজুদ In Transit থেকে হাতে আসে। নম্বর শুরু হয় RCMB, RCSP বা RCAC দিয়ে।'),

                steps:
                [
                    t('Open the receiving page of the product type and press Add.', 'পণ্যের ধরনের Receiving পাতা খুলে Add চাপুন।'),
                    t('Pick the posted purchase of your branch.', 'আপনার শাখার পোস্ট হওয়া Purchase বাছুন।'),
                    t('Give the quantity received on each line, and the warehouse and shelf.', 'প্রতি লাইনে গ্রহণ করা পরিমাণ এবং ওয়্যারহাউস ও শেলফ দিন।'),
                    t('Motor bikes : type the chassis and engine number of each bike.', 'মোটর বাইক : প্রতিটি বাইকের চেসিস ও ইঞ্জিন নম্বর লিখুন।'),
                    t('Save. The receiving is posted on save.', 'Save করুন। সেভ করলেই গ্রহণ পোস্ট হয়।')
                ],

                controls:
                [
                    t('List : Add, Refresh, View. A receiving is cancelled from its own page.', 'তালিকা : Add, Refresh, View। গ্রহণ নিজের পাতা থেকেই Cancel করা হয়।')
                ],

                rules:
                [
                    t('Only a Posted purchase of the same branch can be received.', 'শুধু একই শাখার পোস্ট হওয়া Purchase গ্রহণ করা যায়।'),
                    t('A part of the purchase can be received now and the rest later.', 'Purchase-এর একটি অংশ এখন এবং বাকিটা পরে গ্রহণ করা যায়।'),
                    t('When Products Received on Purchase is ON, the receiving is made by the purchase itself and is read only here.', 'Products Received on Purchase ON থাকলে গ্রহণ Purchase থেকেই তৈরি হয় এবং এখানে শুধু দেখা যায়।'),
                    t('Stock that is received must be priced on Product Pricing before it can be sold.', 'গ্রহণ করা মাল বিক্রির আগে Product Pricing-এ দাম দিতে হবে।')
                ],

                switches:
                [
                    t('Inventory Configuration : Back Dated Receiving, and Shelf Required (spare parts, accessories).', 'Inventory Configuration : Back Dated Receiving এবং Shelf Required (স্পেয়ার পার্টস, এক্সেসরিজ)।')
                ],

                posts:
                [
                    t('Stock : In Transit becomes on hand in the warehouse.', 'মজুদ : In Transit থেকে ওয়্যারহাউসে হাতে আসে।'),
                    t('No accounting entry : the purchase has already posted it.', 'হিসাবে কোনো এন্ট্রি নেই : Purchase আগেই তা পোস্ট করেছে।')
                ]
            },

            //===================================================
            // 4. Purchase Return
            //===================================================
            {
                key:'purchase-return',

                icon:'fas fa-rotate-left',

                art:'truck',

                title:t('Purchase Return', 'ক্রয় ফেরত (Purchase Return)'),

                where:'Procurement > Motor Bike Purchase / Spare Parts & Lubricant Purchase / Accessories Purchase > Purchase Returns',

                flowNote:t('Send back', 'ফেরত পাঠানো'),

                summary:t(
                    'Sending goods of a posted purchase back to the supplier. It takes the stock out and lowers what is owed to the supplier. Its number starts with PRMB, PRSP or PRAC.',
                    'পোস্ট হওয়া Purchase-এর মাল সরবরাহকারীকে ফেরত পাঠানো। এতে মজুদ কমে এবং সরবরাহকারীর পাওনা কমে। নম্বর শুরু হয় PRMB, PRSP বা PRAC দিয়ে।'),

                steps:
                [
                    t('Open Purchase Returns and press Add.', 'Purchase Returns খুলে Add চাপুন।'),
                    t('Find the posted purchase.', 'পোস্ট হওয়া Purchase খুঁজে নিন।'),
                    t('Give the quantity to return on each line with - / +, or press "return all". Motor bikes : tick the chassis.', 'প্রতি লাইনে - / + দিয়ে ফেরতের পরিমাণ দিন, অথবা "return all" চাপুন। মোটর বাইক : চেসিসে টিক দিন।'),
                    t('Give the Return Date and the Reason. Credit Note No and date are optional.', 'Return Date ও Reason দিন। Credit Note No ও তারিখ ঐচ্ছিক।'),
                    t('Save, then Approve, then Post.', 'Save, তারপর Approve, তারপর Post।')
                ],

                controls:
                [
                    t('List : Add, Refresh, View, History. Edit and Delete on a Draft. Cancel on a Draft or an Approved return, with a reason.', 'তালিকা : Add, Refresh, View, History। Draft-এ Edit ও Delete। Draft বা Approved ফেরতে কারণসহ Cancel।'),
                    t('New or edited : Save, Back.', 'নতুন বা সম্পাদনা : Save, Back।'),
                    t('Draft being viewed : Approve, Edit, Cancel, Back.', 'Draft দেখার সময় : Approve, Edit, Cancel, Back।'),
                    t('Approved : Post, To Draft, Cancel, Back.', 'Approved : Post, To Draft, Cancel, Back।'),
                    t('Posted or Cancelled : Back only.', 'Posted বা Cancelled : শুধু Back।')
                ],

                rules:
                [
                    t('Only a Posted purchase of the same branch can be returned.', 'শুধু একই শাখার পোস্ট হওয়া Purchase ফেরত দেওয়া যায়।'),
                    t('You can return at most : bought, less already returned, and never more than is on hand in the branch. Stock still In Transit cannot be returned.', 'সর্বোচ্চ ফেরত : কেনা থেকে আগে ফেরত দেওয়া বাদ, এবং শাখায় হাতে থাকা মালের বেশি কখনো নয়। In Transit থাকা মাল ফেরত দেওয়া যায় না।'),
                    t('The Return Date cannot be before the purchase date.', 'Return Date ক্রয়ের তারিখের আগে হতে পারে না।'),
                    t('A posted return is final : it cannot be cancelled. Buy the goods again on a new purchase.', 'পোস্ট হওয়া ফেরত চূড়ান্ত : Cancel করা যায় না। মাল আবার নতুন Purchase-এ কিনুন।'),
                    t('A purchase that has a return cannot be cancelled.', 'যে Purchase-এর ফেরত আছে তা Cancel করা যায় না।'),
                    t('Money given back by the supplier is taken on a Receipt Voucher, not here.', 'সরবরাহকারী টাকা ফেরত দিলে তা Receipt Voucher-এ নেওয়া হয়, এখানে নয়।')
                ],

                switches:
                [
                    t('The return follows the Purchase page switches : Back Dated Purchase Entry, Post Dated Purchase Entry and Post On Approval.', 'ফেরত Purchase পাতার সুইচ মেনে চলে : Back Dated Purchase Entry, Post Dated Purchase Entry এবং Post On Approval।')
                ],

                posts:
                [
                    t('Debit : the supplier.', 'ডেবিট : সরবরাহকারী।'),
                    t('Credit : the Inventory of the items, at cost.', 'ক্রেডিট : মালের Inventory, খরচ মূল্যে।'),
                    t('Credit : the VAT Current Account, for the VAT that was claimed.', 'ক্রেডিট : VAT Current Account, দাবি করা VAT-এর জন্য।'),
                    t('Stock goes out of the branch. Motor bikes become "Returned".', 'শাখার মজুদ থেকে মাল বের হয়। মোটর বাইক "Returned" হয়।')
                ]
            },

            //===================================================
            // 5. Purchase Analysis
            //===================================================
            {
                key:'purchase-analysis',

                icon:'fas fa-chart-column',

                art:'accounts',

                title:t('Purchase Analysis', 'ক্রয় বিশ্লেষণ (Purchase Analysis)'),

                where:'Procurement > Purchase Analysis > Lifting - Motor Bikes / Spare Parts / Accessories',

                inFlow:false,

                summary:t(
                    'The twelve month purchase target (lifting) of a brand and supplier, against what was actually bought.',
                    'একটি ব্র্যান্ড ও সরবরাহকারীর বারো মাসের ক্রয় লক্ষ্য (lifting), প্রকৃত ক্রয়ের সাথে তুলনা।'),

                steps:
                [
                    t('Open the Lifting page of the product type and press Add.', 'পণ্যের ধরনের Lifting পাতা খুলে Add চাপুন।'),
                    t('Pick the brand and the supplier, and type the target of each month.', 'ব্র্যান্ড ও সরবরাহকারী বাছুন এবং প্রতি মাসের লক্ষ্য লিখুন।'),
                    t('Motor Bikes : the target is in units; the Model Split step can divide it by bike model (optional).', 'Motor Bikes : লক্ষ্য ইউনিটে; Model Split ধাপে বাইকের মডেল অনুযায়ী ভাগ করা যায় (ঐচ্ছিক)।'),
                    t('Spare Parts : in Target For pick Brand - Supplier, or Service Centre to set the target of one service centre, with spare parts and lubricant apart.', 'Spare Parts : Target For-এ Brand - Supplier বাছুন, অথবা একটি সার্ভিস সেন্টারের লক্ষ্য দিতে Service Centre বাছুন; স্পেয়ার পার্টস ও লুব্রিকেন্ট আলাদা।'),
                    t('Save. Open the Analysis tab to see target against actual, month by month and year to date.', 'Save করুন। Analysis ট্যাবে মাস অনুযায়ী ও বছরের শুরু থেকে লক্ষ্য বনাম প্রকৃত দেখুন।'),
                    t('A lifting deleted by mistake : press Restore, the most recently deleted one comes back.', 'ভুলে মুছে ফেলা lifting : Restore চাপুন, সর্বশেষ মুছে ফেলাটি ফিরে আসবে।')
                ],

                controls:
                [
                    t('Tabs : Liftings, Analysis. Buttons : Add, Refresh, Restore, Print, History, Save, Update, Clear, View, Edit, Delete.', 'ট্যাব : Liftings, Analysis। বাটন : Add, Refresh, Restore, Print, History, Save, Update, Clear, View, Edit, Delete।'),
                    t('History shows who added, changed, deleted or restored each lifting, and when.', 'History দেখায় কে কখন প্রতিটি lifting যোগ, পরিবর্তন, মুছে ফেলা বা ফিরিয়ে আনা করেছে।'),
                    t('The Analysis tab opens on the current month; when no lifting runs in it, on the nearest month that has one.', 'Analysis ট্যাব চলতি মাসে খোলে; সেই মাসে কোনো lifting না থাকলে নিকটতম যে মাসে আছে সেখানে খোলে।')
                ],

                rules:
                [
                    t('Actual = posted purchases less posted returns.', 'প্রকৃত = পোস্ট হওয়া ক্রয় থেকে পোস্ট হওয়া ফেরত বাদ।'),
                    t('Two liftings of the same brand and supplier cannot share a month.', 'একই ব্র্যান্ড ও সরবরাহকারীর দুটি lifting একই মাসে হতে পারে না।'),
                    t('Only purchases from the chosen supplier count. The value is with VAT; a return takes back its share of the purchase.', 'শুধু বাছাই করা সরবরাহকারীর ক্রয় গণনা হয়। মূল্য VAT সহ; ফেরত হলে ক্রয়ের সেই অংশ বাদ যায়।'),
                    t('A service centre target counts only the purchases entered under that service centre.', 'সার্ভিস সেন্টারের লক্ষ্যে শুধু সেই সার্ভিস সেন্টারের নামে করা ক্রয় গণনা হয়।'),
                    t('A Closed target year (its twelve months are over) is locked : it cannot be edited or deleted.', 'Closed লক্ষ্য বছর (বারো মাস শেষ) লক করা : এটি সম্পাদনা বা মুছে ফেলা যায় না।'),
                    t('Restore is refused when another lifting already covers the same months.', 'অন্য কোনো lifting একই মাসগুলো নিয়ে থাকলে Restore করা যায় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is a report.', 'কিছু নয় : এটি একটি রিপোর্ট।')
                ]
            }
        ]
    };
