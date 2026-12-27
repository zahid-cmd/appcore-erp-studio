//===============================================================
// Operation Guideline : Accessories Operations (MOD-018)
//
// Written from the rules of the shared sales engine as the
// accessory shop uses it (Sales Quotations - AC, Bookings - AC,
// Sales Invoices - AC, Sales Returns - AC), Promotional Offers -
// Accessories, the Accessories master and the Accessories
// Delivery pop-up, as they stood on 2026-12-25. When a rule or a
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


export const ACCESSORIES_OPERATIONS_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-018',

        title:t('Accessories Operations', 'এক্সেসরিজ কার্যক্রম'),

        intro:t(
            'The accessory shop : quotation, booking, sales invoice, collection and return. After the flow come the promotional offers, the accessories list itself and the free accessories given with a bike. These pages work in a branch that runs the Accessories business.',
            'এক্সেসরিজ শপ : কোটেশন, বুকিং, সেলস ইনভয়েস, টাকা সংগ্রহ ও ফেরত। ধারার পরে আছে প্রমোশনাল অফার, এক্সেসরিজের তালিকা এবং বাইকের সাথে দেওয়া ফ্রি এক্সেসরিজ। এই পাতাগুলো Accessories ব্যবসা চালানো শাখায় কাজ করে।'),

        operations:
        [
            //===================================================
            // 1. Sales Quotation
            //===================================================
            {
                key:'sales-quotation-ac',

                icon:'fas fa-file-lines',

                art:'terms',

                title:t('Sales Quotation', 'সেলস কোটেশন (Sales Quotations - AC)'),

                where:'Accessories Operations > Accessories Sales > Sales Quotations - Accessories',

                summary:t(
                    'A price offer to a customer or a prospect. No stock, no payment and no posting. Its number starts with SQAC.',
                    'গ্রাহক বা সম্ভাব্য গ্রাহককে দেওয়া দামের প্রস্তাব। মজুদ, পেমেন্ট বা পোস্টিং কিছুই নেই। নম্বর শুরু হয় SQAC দিয়ে।'),

                steps:
                [
                    t('Open Sales Quotations - Accessories and press Add.', 'Sales Quotations - Accessories খুলে Add চাপুন।'),
                    t('Add the items from the Shelf or with Add.', 'Shelf থেকে বা Add দিয়ে মাল যোগ করুন।'),
                    t('Pick the customer, or type the prospect\'s name and phone.', 'গ্রাহক বাছুন, অথবা সম্ভাব্য গ্রাহকের নাম ও ফোন লিখুন।'),
                    t('Save and Print.', 'Save করে Print করুন।'),
                    t('When the customer agrees, press Convert : the Sales Invoice opens with the items.', 'গ্রাহক রাজি হলে Convert চাপুন : মালসহ Sales Invoice খোলে।')
                ],

                controls:
                [
                    t('List : Add, Refresh. Rows : Edit, Convert to Sales Invoice, Cancel and Delete (only while Open), Print and History (always).', 'তালিকা : Add, Refresh। সারি : Edit, Convert to Sales Invoice, Cancel ও Delete (শুধু Open থাকলে), Print ও History (সবসময়)।'),
                    t('Form : Save, Clear. An Open quotation being viewed : Print, Convert, Edit.', 'ফর্ম : Save, Clear। Open কোটেশন দেখার সময় : Print, Convert, Edit।')
                ],

                rules:
                [
                    t('Statuses : Open, Expired, Converted, Cancelled.', 'অবস্থা : Open, Expired, Converted, Cancelled।'),
                    t('Short stock or no stock does not stop a quotation.', 'মজুদ কম বা না থাকলেও কোটেশন আটকায় না।'),
                    t('A Gift Only accessory cannot be quoted while its switch is OFF.', 'সুইচ OFF থাকলে Gift Only এক্সেসরিজ কোটেশনে দেওয়া যায় না।'),
                    t('An expired quotation still converts, at today\'s prices.', 'মেয়াদ পার হওয়া কোটেশনও Convert হয়, আজকের দামে।'),
                    t('A quotation held by a draft invoice cannot be changed, cancelled or deleted.', 'Draft ইনভয়েসে ধরা কোটেশন বদলানো, বাতিল বা মুছে ফেলা যায় না।')
                ],

                switches:
                [
                    t('Quotation Validity - AC : ON = the quotation expires after the days in Value (7). OFF = it never expires.', 'Quotation Validity - AC : ON = Value-র দিন (৭) পরে কোটেশনের মেয়াদ শেষ। OFF = মেয়াদ শেষ হয় না।')
                ],

                posts:
                [
                    t('Nothing in accounts and nothing in stock.', 'হিসাবে কিছু নয়, মজুদেও কিছু নয়।')
                ]
            },

            //===================================================
            // 2. Booking
            //===================================================
            {
                key:'booking-ac',

                icon:'fas fa-bookmark',

                art:'card',

                title:t('Booking', 'বুকিং (Bookings - AC)'),

                where:'Accessories Operations > Booking Management > Bookings - AC',

                summary:t(
                    'Taking an advance from a named customer for accessories to be sold later. Its number starts with BKAC.',
                    'পরে বিক্রি হবে এমন এক্সেসরিজের জন্য নামধারী গ্রাহকের কাছ থেকে অগ্রিম নেওয়া। নম্বর শুরু হয় BKAC দিয়ে।'),

                steps:
                [
                    t('Open Bookings - AC and press Add.', 'Bookings - AC খুলে Add চাপুন।'),
                    t('Pick the customer and add the items with their quantity.', 'গ্রাহক বাছুন এবং পরিমাণসহ মাল যোগ করুন।'),
                    t('Enter the advance and how it is paid, then Save. Print the booking slip.', 'অগ্রিম ও পরিশোধের ধরন দিয়ে Save করুন। বুকিং স্লিপ প্রিন্ট করুন।'),
                    t('At the sale press Booking on the Sales Invoice : the advance counts as paid.', 'বিক্রির সময় Sales Invoice-এ Booking চাপুন : অগ্রিম পরিশোধ হিসেবে ধরা হয়।')
                ],

                controls:
                [
                    t('Tabs : Bookings, Collections, Cancellations & Refunds. List : Add, Refresh.', 'ট্যাব : Bookings, Collections, Cancellations & Refunds। তালিকা : Add, Refresh।'),
                    t('Rows : Book more (Open), Cancel (Open and not on an invoice), Print the booking slip, View, Edit, Delete.', 'সারি : Book more (Open), Cancel (Open এবং ইনভয়েসে নেই), Print the booking slip, View, Edit, Delete।'),
                    t('Form : Save or Update, Clear.', 'ফর্ম : Save বা Update, Clear।')
                ],

                rules:
                [
                    t('Statuses : Open, Converted (sold), Cancelled. A booking never expires.', 'অবস্থা : Open, Converted (বিক্রি হয়েছে), Cancelled। বুকিংয়ের মেয়াদ শেষ হয় না।'),
                    t('Needed : the customer, at least one item with its quantity, and the payment.', 'লাগবে : গ্রাহক, পরিমাণসহ কমপক্ষে একটি মাল এবং পেমেন্ট।'),
                    t('A walk-in customer cannot book : complete the Customer Profile first.', 'Walk-in গ্রাহক বুকিং দিতে পারে না : আগে Customer Profile পূর্ণ করুন।'),
                    t('One booking takes one payment. More advance = Book more (a new booking of the same customer).', 'এক বুকিংয়ে একটি পেমেন্ট। আরও অগ্রিম = Book more (একই গ্রাহকের নতুন বুকিং)।'),
                    t('Cancel needs a reason. The forfeit goes to income; the rest stays on the customer\'s ledger.', 'Cancel করতে কারণ লাগে। কর্তন আয়ে যায়; বাকিটা গ্রাহকের লেজারে থাকে।'),
                    t('A booking that is on a Sales Invoice cannot be cancelled : remove it from the invoice first.', 'Sales Invoice-এ থাকা বুকিং বাতিল হয় না : আগে ইনভয়েস থেকে সরান।')
                ],

                switches:
                [
                    t('Minimum Booking Amount - AC : ON = the advance cannot be below the Value (Tk 500).', 'Minimum Booking Amount - AC : ON = অগ্রিম Value-র (৫০০ টাকা) নিচে হতে পারে না।'),
                    t('Refund on Cancel - AC : ON = the advance less the forfeit stays on the customer\'s ledger. OFF = the whole advance is forfeited.', 'Refund on Cancel - AC : ON = কর্তন বাদে অগ্রিম গ্রাহকের লেজারে থাকে। OFF = পুরো অগ্রিম কর্তন।'),
                    t('Forfeit on Cancel - AC : ON = the Value % is suggested as the forfeit; it can be changed.', 'Forfeit on Cancel - AC : ON = Value % কর্তন হিসেবে প্রস্তাব হয়; বদলানো যায়।')
                ],

                posts:
                [
                    t('Save : a Receipt Voucher. Debit the cash, bank or MFS account; Credit the customer. No stock moves.', 'Save : একটি Receipt Voucher। ক্যাশ, ব্যাংক বা MFS হিসাব ডেবিট; গ্রাহক ক্রেডিট। মজুদ নড়ে না।'),
                    t('Cancel with forfeit : a Journal Voucher. Debit the customer; Credit Booking Forfeit - Accessories.', 'কর্তনসহ Cancel : একটি Journal Voucher। গ্রাহক ডেবিট; Booking Forfeit - Accessories ক্রেডিট।')
                ]
            },

            //===================================================
            // 3. Sales Invoice
            //===================================================
            {
                key:'sales-invoice-ac',

                icon:'fas fa-file-invoice-dollar',

                art:'helmet',

                title:t('Sales Invoice', 'সেলস ইনভয়েস (Sales Invoices - AC)'),

                where:'Accessories Operations > Accessories Sales > Sales Invoices - Accessories',

                summary:t(
                    'Selling accessories from the shop. The stock goes out and the sale is posted. Its number starts with SIAC.',
                    'শপ থেকে এক্সেসরিজ বিক্রি। মজুদ বের হয় এবং বিক্রি পোস্ট হয়। নম্বর শুরু হয় SIAC দিয়ে।'),

                steps:
                [
                    t('Open Sales Invoices - Accessories and press Add.', 'Sales Invoices - Accessories খুলে Add চাপুন।'),
                    t('Add the items : open the Shelf and pick several, scan the barcode, or use Add.', 'মাল যোগ করুন : Shelf খুলে কয়েকটি বাছুন, বারকোড স্ক্যান করুন, অথবা Add ব্যবহার করুন।'),
                    t('Pick the customer by phone or name. A new walk-in : Add Customer (name and phone).', 'ফোন বা নাম দিয়ে গ্রাহক বাছুন। নতুন Walk-in হলে : Add Customer (নাম ও ফোন)।'),
                    t('If the customer has a booking, press Booking and pick it.', 'গ্রাহকের বুকিং থাকলে Booking চেপে সেটি বাছুন।'),
                    t('Check the discounts and the VAT on the Summary. Write the Narration.', 'Summary-তে ডিসকাউন্ট ও VAT দেখুন। Narration লিখুন।'),
                    t('Press Checkout, enter the payment (Cash, Credit or EMI) and Save.', 'Checkout চেপে পেমেন্ট (Cash, Credit বা EMI) দিন এবং Save করুন।'),
                    t('Print the invoice or the 80 mm Receipt.', 'ইনভয়েস বা ৮০ মিমি Receipt প্রিন্ট করুন।')
                ],

                controls:
                [
                    t('List : Add (closed while sales are blocked), Refresh, Restore, History, "Cash Tk ..." (Daily Cash Remittance).', 'তালিকা : Add (বিক্রি বন্ধ থাকলে বন্ধ), Refresh, Restore, History, "Cash Tk ..." (Daily Cash Remittance)।'),
                    t('Rows : View, Edit and Delete (Draft only), Print Sales Invoice (not on a Draft), Receive Payment (Posted with a due).', 'সারি : View, Edit ও Delete (শুধু Draft), Print Sales Invoice (Draft-এ নয়), Receive Payment (বকেয়া থাকা Posted)।'),
                    t('New or edited : Save or Update, Checkout, Clear. Shelf and Add are open before the customer is picked; Checkout opens after.', 'নতুন বা সম্পাদনা : Save বা Update, Checkout, Clear। গ্রাহক বাছার আগেই Shelf ও Add খোলা; Checkout পরে খোলে।'),
                    t('Draft being viewed : Approve, Edit, Print (Allow Draft Print ON).', 'Draft দেখার সময় : Approve, Edit, Print (Allow Draft Print ON)।'),
                    t('Approved : Post, Return (back to draft), Cancel. Posted : Print, Receipt, Cancel (when allowed).', 'Approved : Post, Return (আবার Draft), Cancel। Posted : Print, Receipt, Cancel (অনুমতি থাকলে)।'),
                    t('On the page : Add Customer, Booking, Credit details (Edit limit, Apply Credit), Payments.', 'পাতায় : Add Customer, Booking, Credit details (Edit limit, Apply Credit), Payments।')
                ],

                rules:
                [
                    t('Statuses : Draft, Approved, Posted, Cancelled.', 'অবস্থা : Draft, Approved, Posted, Cancelled।'),
                    t('Needed : Invoice Date, Warehouse, Customer, at least one item and the Narration. One line per item.', 'লাগবে : Invoice Date, Warehouse, Customer, কমপক্ষে একটি মাল এবং Narration। প্রতি মালে একটি লাইন।'),
                    t('Gift Only : an accessory whose sub category is Additional or Promotional Accessories is given with bikes and cannot be sold. It shows on the Shelf with a red "Gift Only" mark.', 'Gift Only : যে এক্সেসরিজের সাব ক্যাটাগরি Additional বা Promotional Accessories তা বাইকের সাথে দেওয়া হয়, বিক্রি হয় না। Shelf-এ লাল "Gift Only" চিহ্নসহ দেখায়।'),
                    t('Price : the MRP of the stock batches, oldest first. An item "Not Priced" cannot be sold : price it on Product Pricing first.', 'দাম : মজুদের ব্যাচের MRP, পুরনো আগে। "Not Priced" মাল বিক্রি হয় না : আগে Product Pricing-এ দাম দিন।'),
                    t('Discount by line : the running offer or the membership card\'s Accessories %, the larger wins. If equal, the offer wins.', 'লাইন অনুযায়ী ডিসকাউন্ট : চলমান অফার বা মেম্বারশিপ কার্ডের Accessories %, যেটি বড়। সমান হলে অফার জেতে।'),
                    t('By hand : Edit Price (raise only), Special Discount or Fractional Discount : one method per invoice.', 'হাতে : Edit Price (শুধু বাড়ানো), Special Discount বা Fractional Discount : এক ইনভয়েসে একটি পদ্ধতি।'),
                    t('VAT is worked on the price after discount.', 'ডিসকাউন্টের পরের দামে VAT হিসাব হয়।'),
                    t('A cash sale is paid in full; no change is given. A walk-in customer buys in cash only.', 'Cash বিক্রিতে পুরো টাকা দিতে হয়; খুচরা ফেরত নেই। Walk-in গ্রাহক শুধু Cash-এ কেনে।'),
                    t('A customer who owes anything, at any branch, gets no new credit.', 'যে গ্রাহকের যে কোনো শাখায় বকেয়া আছে সে নতুন বাকি পায় না।'),
                    t('EMI here is Credit Card EMI only; In-House EMI is for motor bikes.', 'এখানে EMI শুধু Credit Card EMI; In-House EMI শুধু মোটর বাইকের জন্য।'),
                    t('Cancel of a posted invoice : a reason is needed; the receipt is kept and the customer is left in credit; Accounts refunds by a Payment Voucher.', 'পোস্ট হওয়া ইনভয়েস Cancel : কারণ লাগে; রিসিট থেকে যায় এবং গ্রাহকের ক্রেডিট থাকে; Accounts Payment Voucher দিয়ে ফেরত দেয়।'),
                    t('Only a Draft is deleted; an approved or posted invoice is cancelled from its page.', 'শুধু Draft মুছে ফেলা যায়; Approved বা Posted ইনভয়েস তার পাতা থেকে Cancel হয়।')
                ],

                switches:
                [
                    t('Allow Sale of Gift Accessories : ON = a gift accessory may be sold once priced. OFF = Gift Only.', 'Allow Sale of Gift Accessories : ON = দাম দেওয়া থাকলে গিফট এক্সেসরিজ বিক্রি করা যায়। OFF = Gift Only।'),
                    t('VAT Configuration > VAT Included in MRP : Accessories : ON = VAT inside the MRP. OFF = added on top at the Sales VAT rate (100 at 10% = 110).', 'VAT Configuration > VAT Included in MRP : Accessories : ON = MRP-র ভেতরে VAT। OFF = Sales VAT রেটে উপরে যোগ হয় (১০০-তে ১০% = ১১০)।'),
                    t('VAT Configuration > Sales VAT Applicable : Accessories : OFF = no VAT on the sale.', 'VAT Configuration > Sales VAT Applicable : Accessories : OFF = বিক্রিতে VAT নেই।'),
                    t('Post on Approval : ON = Save makes a Draft and Approve posts it. OFF = Save posts at once.', 'Post on Approval : ON = Save করলে Draft হয় এবং Approve করলে পোস্ট হয়। OFF = Save করলেই পোস্ট।'),
                    t('Allow Credit Sale : ON = the unpaid part goes to the customer\'s ledger. OFF = paid in full.', 'Allow Credit Sale : ON = অপরিশোধিত অংশ গ্রাহকের লেজারে যায়। OFF = পুরো পরিশোধ।'),
                    t('Enforce Credit Limit : ON = refused above the limit. OFF = a warning only.', 'Enforce Credit Limit : ON = লিমিটের উপরে হয় না। OFF = শুধু সতর্কবার্তা।'),
                    t('Edit Credit Limit on Sales Invoice - AC : ON = the limit can be set in the credit pop-up, up to the Value.', 'Edit Credit Limit on Sales Invoice - AC : ON = ক্রেডিট পপ-আপে Value পর্যন্ত লিমিট দেওয়া যায়।'),
                    t('Allow Credit Card EMI - AC : ON = the EMI tab is offered.', 'Allow Credit Card EMI - AC : ON = EMI ট্যাব আসে।'),
                    t('Edit Price - AC : ON = the price may be raised above the MRP, up to the Value %.', 'Edit Price - AC : ON = দাম MRP-র উপরে Value % পর্যন্ত বাড়ানো যায়।'),
                    t('Special Discount - AC : ON = a discount by line or by invoice, up to the Value %.', 'Special Discount - AC : ON = লাইন বা ইনভয়েস অনুযায়ী ডিসকাউন্ট, Value % পর্যন্ত।'),
                    t('Fractional Discount - AC : ON = a whole taka discount, up to the Value (Tk 99).', 'Fractional Discount - AC : ON = পূর্ণ টাকার ডিসকাউন্ট, Value (৯৯ টাকা) পর্যন্ত।'),
                    t('Sell at Batch MRP : ON = each batch at its own MRP. OFF = the lowest MRP for the whole line.', 'Sell at Batch MRP : ON = প্রতি ব্যাচ নিজের MRP-তে। OFF = পুরো লাইনে সর্বনিম্ন MRP।'),
                    t('Block Sale Below Cost : ON = the line is refused. OFF = a warning.', 'Block Sale Below Cost : ON = লাইন নেওয়া হয় না। OFF = সতর্কবার্তা।'),
                    t('Allow Sale Without Stock : ON = an item that is short can be sold. OFF = refused.', 'Allow Sale Without Stock : ON = মজুদ কম থাকা মাল বিক্রি হয়। OFF = হয় না।'),
                    t('Back Dated Sales - AC : ON = an earlier date is allowed. OFF = always today.', 'Back Dated Sales - AC : ON = আগের তারিখ দেওয়া যায়। OFF = সবসময় আজ।'),
                    t('Allow Cancel of Posted Invoice : ON = Cancel within the days in Value. OFF = use Sales Returns.', 'Allow Cancel of Posted Invoice : ON = Value-র দিনের মধ্যে Cancel। OFF = Sales Returns ব্যবহার করুন।'),
                    t('Allow Walk-in Customers : ON = the quick Add Customer. OFF = Customer Profiles only.', 'Allow Walk-in Customers : ON = দ্রুত Add Customer। OFF = শুধু Customer Profiles।'),
                    t('Stop Sale While Customer Owes - AC : ON = a customer who owes cannot buy at all. OFF = cash is still allowed.', 'Stop Sale While Customer Owes - AC : ON = বকেয়া থাকা গ্রাহক একেবারেই কিনতে পারে না। OFF = Cash-এ কেনা যায়।'),
                    t('Print : Print After Posting, Allow Draft Print - AC, Print Payment Details on Customer Copy, Show Discount on Print - AC, Print Workflow Dates - AC, Show VAT on Print - AC.', 'প্রিন্ট : Print After Posting, Allow Draft Print - AC, Print Payment Details on Customer Copy, Show Discount on Print - AC, Print Workflow Dates - AC, Show VAT on Print - AC।')
                ],

                posts:
                [
                    t('Debit : the customer, with the invoice total.', 'ডেবিট : গ্রাহক, ইনভয়েসের মোট টাকায়।'),
                    t('Credit : the Sales ledger of each accessory; VAT Current Account - Accessories (the VAT paid at source); VAT Payable - Accessories (the VAT above it).', 'ক্রেডিট : প্রতিটি এক্সেসরিজের Sales লেজার; VAT Current Account - Accessories (উৎসে দেওয়া VAT); VAT Payable - Accessories (এর উপরের VAT)।'),
                    t('Discounts : Debit the offer\'s ledger, the card\'s Discount ledger, Special Discount or Fractional Discount - Accessories.', 'ডিসকাউন্ট : অফারের লেজার, কার্ডের Discount লেজার, Special Discount বা Fractional Discount - Accessories ডেবিট।'),
                    t('Cost : Debit Cost of Goods Sold; Credit Inventory, at the cost of the batch. The stock goes out.', 'খরচ : Cost of Goods Sold ডেবিট; Inventory ক্রেডিট, ব্যাচের খরচে। মজুদ বের হয়।'),
                    t('Money : a separate posted Receipt Voucher. Debit the money account; Credit the customer.', 'টাকা : আলাদা পোস্ট হওয়া Receipt Voucher। টাকার হিসাব ডেবিট; গ্রাহক ক্রেডিট।'),
                    t('A booking or quotation used becomes Converted.', 'ব্যবহৃত বুকিং বা কোটেশন Converted হয়।')
                ]
            },

            //===================================================
            // 4. Receive Payment and Cash Remittance
            //===================================================
            {
                key:'receive-payment-ac',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('Receive Payment', 'টাকা গ্রহণ (Receive Payment)'),

                where:'Accessories Operations > Accessories Sales > Sales Invoices - Accessories (list)',

                summary:t(
                    'Collecting the due of a credit invoice from its row, and sending the shop\'s cash to Central Cash.',
                    'বাকির ইনভয়েসের বকেয়া তার সারি থেকে সংগ্রহ করা, এবং শপের ক্যাশ Central Cash-এ পাঠানো।'),

                steps:
                [
                    t('On the Sales Invoices list press Receive Payment on the row.', 'Sales Invoices তালিকায় সারিতে Receive Payment চাপুন।'),
                    t('Enter the amount, the date and how it is paid, then save.', 'টাকা, তারিখ ও পরিশোধের ধরন দিয়ে সংরক্ষণ করুন।'),
                    t('At the end of the day press "Cash Tk ..." and Transfer Now to send the cash to Central Cash.', 'দিন শেষে "Cash Tk ..." চেপে Transfer Now দিয়ে ক্যাশ Central Cash-এ পাঠান।')
                ],

                controls:
                [
                    t('Receive Payment : on a Posted invoice with a due that is not an EMI sale. It needs Add on the Receipt Voucher page.', 'Receive Payment : EMI বিক্রি নয় এমন বকেয়া থাকা Posted ইনভয়েসে। Receipt Voucher পাতার Add অনুমতি লাগে।'),
                    t('Transfer Now : needs Add on the Fund Transfer page.', 'Transfer Now : Fund Transfer পাতার Add অনুমতি লাগে।')
                ],

                rules:
                [
                    t('Never more than the due. The date cannot be in the future or before the invoice.', 'বকেয়ার বেশি কখনো নয়। তারিখ ভবিষ্যতের বা ইনভয়েসের আগের হতে পারে না।'),
                    t('The receipt is posted at once, in the invoice\'s own branch.', 'রিসিট সাথে সাথে পোস্ট হয়, ইনভয়েসের নিজ শাখায়।'),
                    t('The remittance block works only after one Cash Account is ticked Central Cash.', 'একটি Cash Account-এ Central Cash টিক দেওয়ার পরেই রেমিট্যান্স ব্লক কাজ করে।')
                ],

                switches:
                [
                    t('Daily Cash Remittance Required - AC : ON = a new sale is refused while cash of an earlier day, above the Value, is not sent. OFF = never stopped.', 'Daily Cash Remittance Required - AC : ON = আগের দিনের ক্যাশ (Value-র বেশি) না পাঠানো পর্যন্ত নতুন বিক্রি হয় না। OFF = কখনো আটকায় না।')
                ],

                posts:
                [
                    t('Receive Payment : a Receipt Voucher. Debit the cash, bank or MFS account; Credit the customer.', 'Receive Payment : একটি Receipt Voucher। ক্যাশ, ব্যাংক বা MFS হিসাব ডেবিট; গ্রাহক ক্রেডিট।'),
                    t('Transfer Now : a Fund Transfer. Debit Central Cash; Credit the branch cash.', 'Transfer Now : একটি Fund Transfer। Central Cash ডেবিট; শাখার ক্যাশ ক্রেডিট।')
                ]
            },

            //===================================================
            // 5. Sales Return
            //===================================================
            {
                key:'sales-return-ac',

                icon:'fas fa-rotate-left',

                art:'truck',

                title:t('Sales Return', 'সেলস রিটার্ন (Sales Returns - AC)'),

                where:'Accessories Operations > Accessories Sales > Sales Returns - Accessories',

                summary:t(
                    'Taking sold accessories back against their invoice. The customer\'s ledger is credited; no cash is paid here. Its number starts with SRAC.',
                    'বিক্রি হওয়া এক্সেসরিজ ইনভয়েসের বিপরীতে ফেরত নেওয়া। গ্রাহকের লেজারে ক্রেডিট হয়; এখানে ক্যাশ দেওয়া হয় না। নম্বর শুরু হয় SRAC দিয়ে।'),

                steps:
                [
                    t('Open Sales Returns - Accessories and press Add.', 'Sales Returns - Accessories খুলে Add চাপুন।'),
                    t('Find the posted invoice of your branch.', 'আপনার শাখার পোস্ট হওয়া ইনভয়েস খুঁজুন।'),
                    t('Give the return quantity of each item (or All) and the reason.', 'প্রতি মালের ফেরত পরিমাণ (বা All) ও কারণ দিন।'),
                    t('Press Post Return (or Save Draft). Print the credit note.', 'Post Return (বা Save Draft) চাপুন। ক্রেডিট নোট প্রিন্ট করুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh. Rows : Edit and Delete (Draft), Cancel (Draft or Approved), Print the credit note, History.', 'তালিকা : Add, Refresh। সারি : Edit ও Delete (Draft), Cancel (Draft বা Approved), Print the credit note, History।'),
                    t('View : Approve or Post, Edit (Draft) or To Draft (Approved), Print, Back.', 'View : Approve বা Post, Edit (Draft) বা To Draft (Approved), Print, Back।')
                ],

                rules:
                [
                    t('Statuses : Draft, Approved, Posted, Cancelled. A posted return is final.', 'অবস্থা : Draft, Approved, Posted, Cancelled। পোস্ট হওয়া ফেরত চূড়ান্ত।'),
                    t('The most that can come back = sold, less returned, less waiting on other open returns.', 'সর্বোচ্চ ফেরত = বিক্রি, বাদ আগের ফেরত, বাদ অন্য খোলা ফেরতে অপেক্ষমাণ।'),
                    t('The reason needs at least 5 characters.', 'কারণ কমপক্ষে ৫ অক্ষরের হতে হবে।'),
                    t('No cash refund on this page : Accounts refunds by a Payment Voucher, or the credit is used on the next sale.', 'এই পাতায় ক্যাশ ফেরত নেই : Accounts Payment Voucher দিয়ে ফেরত দেয়, অথবা ক্রেডিট পরের বিক্রিতে ব্যবহার হয়।'),
                    t('The goods go back to the same batch at its cost.', 'মাল একই ব্যাচে তার খরচে ফেরে।')
                ],

                switches:
                [
                    t('Post on Approval (Returns) : ON = Draft, then Approve, then Post. OFF = it posts on save.', 'Post on Approval (Returns) : ON = Draft, তারপর Approve, তারপর Post। OFF = Save করলেই পোস্ট।'),
                    t('Return Window : ON = only within the days in Value (7) of the invoice. OFF = any time.', 'Return Window : ON = ইনভয়েসের Value দিনের (৭) মধ্যে। OFF = যে কোনো সময়।')
                ],

                posts:
                [
                    t('Debit : Sales and the VAT accounts. Credit : the customer.', 'ডেবিট : Sales ও VAT হিসাব। ক্রেডিট : গ্রাহক।'),
                    t('The discounts are credited back to their ledgers.', 'ডিসকাউন্টগুলো তাদের লেজারে ফেরত ক্রেডিট হয়।'),
                    t('Debit : Inventory. Credit : Cost of Goods Sold. The stock comes back.', 'ডেবিট : Inventory। ক্রেডিট : Cost of Goods Sold। মজুদ ফেরে।')
                ]
            },

            //===================================================
            // 6. Promotional Offers
            //===================================================
            {
                key:'promotional-offers-ac',

                icon:'fas fa-bullhorn',

                art:'palette',

                title:t('Promotional Offers', 'প্রমোশনাল অফার (Promotional Offers - Accessories)'),

                where:'Accessories Operations > Business Promotions > Promotional Offers - Accessory Shop',

                inFlow:false,

                summary:t(
                    'A discount offer for a period on categories, sub categories or single accessories. The invoice applies a running Direct Discount by itself.',
                    'একটি সময়ের জন্য ক্যাটাগরি, সাব ক্যাটাগরি বা নির্দিষ্ট এক্সেসরিজে ডিসকাউন্ট অফার। চলমান Direct Discount ইনভয়েস নিজে থেকেই প্রয়োগ করে।'),

                steps:
                [
                    t('Open Promotional Offers and press Add.', 'Promotional Offers খুলে Add চাপুন।'),
                    t('Give the Offer Name, Offer Type, Brand, Funded By, Branches, Start Date and End Date.', 'Offer Name, Offer Type, Brand, Funded By, Branches, Start Date ও End Date দিন।'),
                    t('Add the coverage rows : what the offer covers, each with its discount (Percent or Amount).', 'কভারেজ সারি যোগ করুন : অফার কী কী কভার করে, প্রতিটির ডিসকাউন্টসহ (Percent বা Amount)।'),
                    t('Save : the offer is a Draft. Open it and press Activate.', 'Save করুন : অফার Draft থাকে। খুলে Activate চাপুন।'),
                    t('Press Close when the offer ends early.', 'অফার আগে শেষ হলে Close চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History. Tabs : All Offers, Draft, Active, Closed, Cancelled.', 'তালিকা : Add, Refresh, Restore, History। ট্যাব : All Offers, Draft, Active, Closed, Cancelled।'),
                    t('Activate : on a Draft. Close : on an Active offer; today becomes its last day.', 'Activate : Draft-এ। Close : Active অফারে; আজ এর শেষ দিন হয়।'),
                    t('Cancel : on a Draft or Active offer, with a reason.', 'Cancel : Draft বা Active অফারে, কারণসহ।'),
                    t('Edit : everything on a Draft; on an Active offer only the name, end date, branches and terms. Delete : a Draft only.', 'Edit : Draft-এ সবকিছু; Active অফারে শুধু নাম, শেষ তারিখ, শাখা ও শর্ত। Delete : শুধু Draft।')
                ],

                rules:
                [
                    t('At least one coverage row is needed. A distributor-funded offer needs its brand.', 'কমপক্ষে একটি কভারেজ সারি লাগবে। Distributor-funded অফারে ব্র্যান্ড লাগে।'),
                    t('Several offers may run together : the largest discount wins on a line.', 'একসাথে কয়েকটি অফার চলতে পারে : লাইনে সবচেয়ে বড় ডিসকাউন্ট জেতে।'),
                    t('The most exact coverage row is used : the accessory, then its sub category, then its category, then all.', 'সবচেয়ে নির্দিষ্ট কভারেজ সারি ব্যবহার হয় : এক্সেসরিজ, তারপর সাব ক্যাটাগরি, তারপর ক্যাটাগরি, তারপর সব।'),
                    t('An offer with a brand covers only accessories of that brand.', 'ব্র্যান্ডসহ অফার শুধু সেই ব্র্যান্ডের এক্সেসরিজ কভার করে।'),
                    t('Invoices already made keep their discount after Close or Cancel.', 'Close বা Cancel-এর পরেও আগে তৈরি ইনভয়েসের ডিসকাউন্ট থাকে।'),
                    t('The end date cannot be moved into the past : Close the offer instead.', 'শেষ তারিখ অতীতে নেওয়া যায় না : তার বদলে অফার Close করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing by itself. Saving makes the offer\'s own ledger.', 'নিজে থেকে কিছু নয়। Save করলে অফারের নিজস্ব লেজার তৈরি হয়।'),
                    t('On the invoice the discount is debited to that ledger : Campaign Discount - Accessories (Company) or Offer Adjustment (Distributor).', 'ইনভয়েসে ডিসকাউন্ট সেই লেজারে ডেবিট হয় : Campaign Discount - Accessories (Company) বা Offer Adjustment (Distributor)।')
                ]
            },

            //===================================================
            // 7. Accessories and Onboarding
            //===================================================
            {
                key:'accessories-master',

                icon:'fas fa-boxes-stacked',

                art:'catalog',

                title:t('Accessories List', 'এক্সেসরিজ তালিকা (Accessories)'),

                where:'Accessories Operations > Product Setup > Accessories / Accessories Onboarding',

                inFlow:false,

                summary:t(
                    'The accessories the shop deals in. One at a time on Accessories, or many together from Excel on Accessories Onboarding.',
                    'শপ যে এক্সেসরিজ নিয়ে কাজ করে। Accessories-এ একটি একটি করে, অথবা Accessories Onboarding-এ Excel থেকে একসাথে অনেক।'),

                steps:
                [
                    t('Accessories : press Add; give the Product Category, Product Sub Category, Accessory Name, Unit and Movement Class; Save.', 'Accessories : Add চাপুন; Product Category, Product Sub Category, Accessory Name, Unit ও Movement Class দিন; Save করুন।'),
                    t('Onboarding : pick the category and sub category, press Template, fill it and bring the rows in.', 'Onboarding : ক্যাটাগরি ও সাব ক্যাটাগরি বাছুন, Template চাপুন, পূরণ করে সারিগুলো আনুন।'),
                    t('Press Analyze, correct the rows marked wrong, then press Onboard.', 'Analyze চাপুন, ভুল চিহ্নিত সারি ঠিক করুন, তারপর Onboard চাপুন।')
                ],

                controls:
                [
                    t('Accessories : Add, Refresh, Restore; rows View, Edit, Delete; form Save or Update, Clear.', 'Accessories : Add, Refresh, Restore; সারি View, Edit, Delete; ফর্ম Save বা Update, Clear।'),
                    t('Accessories Onboarding : Template, Analyze, Onboard, Clear.', 'Accessories Onboarding : Template, Analyze, Onboard, Clear।')
                ],

                rules:
                [
                    t('The Product Code is made by the system. The category and sub category are fixed once saved.', 'Product Code সিস্টেম তৈরি করে। ক্যাটাগরি ও সাব ক্যাটাগরি একবার Save হলে স্থির।'),
                    t('Use : For Sale, Additional Accessories or Promotional Accessories. It comes from the Product Sub Category, not from the accessory.', 'ব্যবহার : For Sale, Additional Accessories বা Promotional Accessories। এটি Product Sub Category থেকে আসে, এক্সেসরিজ থেকে নয়।'),
                    t('The price (MRP) is not set here : Inventory Management > Product Pricing.', 'দাম (MRP) এখানে দেওয়া হয় না : Inventory Management > Product Pricing।'),
                    t('Max Stock Level must be above the Re-order Level; the Red Level below it.', 'Max Stock Level অবশ্যই Re-order Level-এর উপরে; Red Level তার নিচে।'),
                    t('An accessory with postings cannot be deleted.', 'পোস্টিং থাকা এক্সেসরিজ মুছে ফেলা যায় না।'),
                    t('Onboarding saves all rows or none, at most 1,000 rows at a time.', 'Onboarding সব সারি সংরক্ষণ করে অথবা একটিও নয়, একবারে সর্বোচ্চ ১,০০০ সারি।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing is posted. Saving makes the accessory\'s own Inventory, Cost of Goods Sold and Sales ledgers.', 'কিছু পোস্ট হয় না। Save করলে এক্সেসরিজের নিজস্ব Inventory, Cost of Goods Sold ও Sales লেজার তৈরি হয়।')
                ]
            },

            //===================================================
            // 8. Accessories Delivery (with a bike)
            //===================================================
            {
                key:'accessories-delivery',

                icon:'fas fa-gift',

                art:'bike',

                title:t('Free Accessories Delivery', 'ফ্রি এক্সেসরিজ ডেলিভারি (Accessories Delivery)'),

                where:'Sales Operations > Motor Bike Sales > Bike and Accessories Delivery',

                inFlow:false,

                summary:t(
                    'Handing over the free accessories of a sold bike that were not in stock on its delivery day. It is done in Sales Operations, on a challan starting with ADL.',
                    'বিক্রি হওয়া বাইকের যে ফ্রি এক্সেসরিজ ডেলিভারির দিন মজুদে ছিল না তা পরে দেওয়া। এটি Sales Operations-এ হয়, ADL দিয়ে শুরু চালানে।'),

                steps:
                [
                    t('Open Bike and Accessories Delivery. A delivered bike with accessories still to give stays on the Pending tab.', 'Bike and Accessories Delivery খুলুন। এক্সেসরিজ দেওয়া বাকি থাকা ডেলিভারি হওয়া বাইক Pending ট্যাবে থাকে।'),
                    t('Press Accessories Delivery on the row.', 'সারিতে Accessories Delivery চাপুন।'),
                    t('Tick the items being given, or press All.', 'যে মাল দেওয়া হচ্ছে তাতে টিক দিন, অথবা All চাপুন।'),
                    t('Give the Delivery Date and Received by (Customer, or Nominee with name and phone).', 'Delivery Date ও Received by দিন (Customer, অথবা নাম ও ফোনসহ Nominee)।'),
                    t('Press Deliver. The challan opens for printing.', 'Deliver চাপুন। চালান প্রিন্টের জন্য খোলে।')
                ],

                controls:
                [
                    t('Accessories Delivery (row) : on a Delivered bike with free accessories pending. It needs Add on Bike Deliveries.', 'Accessories Delivery (সারি) : ফ্রি এক্সেসরিজ বাকি থাকা Delivered বাইকে। Bike Deliveries-এর Add অনুমতি লাগে।'),
                    t('Pop-up : All, Deliver.', 'পপ-আপ : All, Deliver।')
                ],

                rules:
                [
                    t('An item without stock in the branch cannot be ticked : receive or transfer the stock first.', 'শাখায় মজুদ না থাকা মালে টিক দেওয়া যায় না : আগে মজুদ গ্রহণ বা ট্রান্সফার করুন।'),
                    t('An item is given in its full quantity. Items not ticked stay pending.', 'মাল পুরো পরিমাণে দেওয়া হয়। টিক না দেওয়া মাল বাকি থাকে।'),
                    t('The date cannot be after today or before the bike\'s delivery.', 'তারিখ আজকের পরের বা বাইক ডেলিভারির আগের হতে পারে না।'),
                    t('There is no cancel for a delivery made here : tick with care.', 'এখানে করা ডেলিভারির Cancel নেই : সাবধানে টিক দিন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Debit : Promotional Expenses. Credit : the accessory\'s Inventory, at the cost of the batch. The stock goes out.', 'ডেবিট : Promotional Expenses। ক্রেডিট : এক্সেসরিজের Inventory, ব্যাচের খরচে। মজুদ বের হয়।'),
                    t('A free supplier-scheme item (zero cost) moves the stock with no journal.', 'ফ্রি সাপ্লায়ার-স্কিমের মাল (শূন্য খরচ) জার্নাল ছাড়াই মজুদ নড়ায়।')
                ]
            }
        ]
    };
