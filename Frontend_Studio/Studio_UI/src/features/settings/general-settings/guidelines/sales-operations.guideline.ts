//===============================================================
// Operation Guideline : Sales Operations (MOD-008)
//
// Written from the rules of the motor bike sales engines (Sales
// Quotation, Booking, Sales Invoice - MB, Receive Payment, Daily
// Cash Remittance, Bike and Accessories Delivery, Sales Return,
// Promotional Offers) as they stood on 2026-12-24. When a rule or
// a switch of these pages changes, change its line here too.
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


export const SALES_OPERATIONS_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-008',

        title:t('Sales Operations', 'বিক্রয় কার্যক্রম'),

        intro:t(
            'Selling motor bikes from the showroom : quotation, booking, sales invoice, collecting the money, delivering the bike and its accessories, and the return. Spare parts and accessories sales use the same invoice, under Service Operations and Accessories Operations.',
            'শোরুম থেকে মোটর বাইক বিক্রি : কোটেশন, বুকিং, সেলস ইনভয়েস, টাকা সংগ্রহ, বাইক ও এক্সেসরিজ ডেলিভারি এবং ফেরত। স্পেয়ার পার্টস ও এক্সেসরিজ বিক্রিতে একই ইনভয়েস ব্যবহার হয়, Service Operations ও Accessories Operations-এর অধীনে।'),

        operations:
        [
            //===================================================
            // 1. Sales Quotation
            //===================================================
            {
                key:'sales-quotation',

                icon:'fas fa-file-lines',

                art:'terms',

                title:t('Sales Quotation', 'বিক্রয় কোটেশন (Sales Quotation)'),

                where:'Sales Operations > Motor Bike Sales > Sales Quotations - MB',

                flowNote:t('Price offer', 'দামের প্রস্তাব'),

                summary:t(
                    'A price offer to a customer or a prospect. It holds no stock, takes no money and posts nothing. Its number starts with SQMB.',
                    'গ্রাহক বা সম্ভাব্য গ্রাহককে দামের প্রস্তাব। এতে মজুদ ধরে রাখা হয় না, টাকা নেওয়া হয় না এবং কিছুই পোস্ট হয় না। নম্বর শুরু হয় SQMB দিয়ে।'),

                steps:
                [
                    t('Open Sales Quotations - MB and press Add.', 'Sales Quotations - MB খুলে Add চাপুন।'),
                    t('Pick the customer, or type the name and phone of a prospect.', 'গ্রাহক বাছুন, অথবা সম্ভাব্য গ্রাহকের নাম ও ফোন লিখুন।'),
                    t('Add the models and the quantity. "Specific unit" names one chassis if the customer wants it.', 'মডেল ও পরিমাণ যোগ করুন। গ্রাহক চাইলে "Specific unit"-এ নির্দিষ্ট চেসিস দিন।'),
                    t('Check the prices and discounts the system shows, then Save.', 'সিস্টেমের দেখানো দাম ও ডিসকাউন্ট দেখে নিন, তারপর Save করুন।'),
                    t('Print it for the customer.', 'গ্রাহকের জন্য প্রিন্ট করুন।'),
                    t('When the customer agrees, press "Convert to Sales Invoice".', 'গ্রাহক রাজি হলে "Convert to Sales Invoice" চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh. Rows : Print and History always.', 'তালিকা : Add, Refresh। সারি : Print ও History সবসময়।'),
                    t('Rows of an Open quotation : Edit, Convert to Sales Invoice, Cancel, Delete.', 'Open কোটেশনের সারি : Edit, Convert to Sales Invoice, Cancel, Delete।'),
                    t('Form : Save or Update, Clear. View : Print, Convert, Edit.', 'ফর্ম : Save বা Update, Clear। View : Print, Convert, Edit।'),
                    t('Convert and Edit are hidden while the quotation is on a draft invoice.', 'কোটেশন কোনো Draft ইনভয়েসে থাকলে Convert ও Edit দেখা যায় না।')
                ],

                rules:
                [
                    t('Statuses : Open, Converted (when its invoice is posted), Cancelled. Cancelling the invoice opens the quotation again.', 'অবস্থা : Open, Converted (এর ইনভয়েস পোস্ট হলে), Cancelled। ইনভয়েস Cancel করলে কোটেশন আবার Open হয়।'),
                    t('Needed : at least one item, and a customer or a prospect with name and phone.', 'লাগবে : কমপক্ষে একটি মাল এবং একজন গ্রাহক অথবা নাম ও ফোনসহ সম্ভাব্য গ্রাহক।'),
                    t('A quotation reserves nothing : the bike can be sold to someone else.', 'কোটেশন কিছুই রিজার্ভ করে না : বাইকটি অন্য কাউকে বিক্রি করা যায়।'),
                    t('The prices are worked out by the same rules as the invoice.', 'দাম ইনভয়েসের একই নিয়মে হিসাব হয়।'),
                    t('"Expired" is only a mark : an expired quotation can still be converted.', '"Expired" শুধু একটি চিহ্ন : মেয়াদ শেষ কোটেশনও Convert করা যায়।'),
                    t('A quotation that is on a draft invoice cannot be edited, cancelled or deleted.', 'যে কোটেশন কোনো Draft ইনভয়েসে আছে তা Edit, Cancel বা Delete করা যায় না।'),
                    t('Cancel needs a reason.', 'Cancel করতে কারণ লিখতে হয়।')
                ],

                switches:
                [
                    t('Quotation Validity (days) : how many days the offer stands before it shows as Expired.', 'Quotation Validity (দিন) : কত দিন পরে প্রস্তাবটি Expired দেখাবে।')
                ],

                posts:
                [
                    t('Nothing : no journal, no stock, no payment.', 'কিছু নয় : জার্নাল নেই, মজুদ নেই, টাকা নেই।')
                ]
            },

            //===================================================
            // 2. Booking
            //===================================================
            {
                key:'booking',

                icon:'fas fa-bookmark',

                art:'card',

                title:t('Booking', 'বুকিং (Booking)'),

                where:'Sales Operations > Booking Management > Bookings - MB',

                flowNote:t('Advance taken', 'অগ্রিম গ্রহণ'),

                summary:t(
                    'An advance taken from a customer for a bike. The money is received at once; no bike is held. Its number starts with BKMB.',
                    'বাইকের জন্য গ্রাহকের কাছ থেকে নেওয়া অগ্রিম। টাকা সাথে সাথে গ্রহণ হয়; কোনো বাইক ধরে রাখা হয় না। নম্বর শুরু হয় BKMB দিয়ে।'),

                steps:
                [
                    t('Open Bookings - MB and press Add.', 'Bookings - MB খুলে Add চাপুন।'),
                    t('Pick the customer. The model is optional.', 'গ্রাহক বাছুন। মডেল ঐচ্ছিক।'),
                    t('Give the amount and how it is paid (cash, bank, MFS ...).', 'টাকার পরিমাণ এবং কীভাবে দেওয়া হলো (ক্যাশ, ব্যাংক, MFS ...) দিন।'),
                    t('Save and print the booking slip.', 'Save করে বুকিং স্লিপ প্রিন্ট করুন।'),
                    t('On the Sales Invoice, press Booking to use the advance.', 'Sales Invoice-এ Booking চেপে অগ্রিম ব্যবহার করুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, Print (the bookings of a period).', 'তালিকা : Add, Refresh, Restore, Print (একটি সময়ের বুকিং)।'),
                    t('Rows of an Open booking : Book more, Cancel (not while it is on an invoice), Print slip.', 'Open বুকিংয়ের সারি : Book more, Cancel (ইনভয়েসে থাকলে নয়), Print slip।'),
                    t('Form : Save or Update, Clear.', 'ফর্ম : Save বা Update, Clear।')
                ],

                rules:
                [
                    t('Statuses : Open, Converted (when the invoice is posted), Cancelled. Cancelling the invoice opens the booking again.', 'অবস্থা : Open, Converted (ইনভয়েস পোস্ট হলে), Cancelled। ইনভয়েস Cancel করলে বুকিং আবার Open হয়।'),
                    t('The customer must be a named customer with a complete profile.', 'গ্রাহক অবশ্যই নামসহ এবং পূর্ণ প্রোফাইলের হতে হবে।'),
                    t('One booking takes one payment. More money from the same customer is "Book more".', 'একটি বুকিংয়ে একটি পেমেন্ট। একই গ্রাহকের আরও টাকা হলে "Book more"।'),
                    t('A booking holds no stock and never expires. The model does not limit which bike is sold.', 'বুকিং মজুদ ধরে রাখে না এবং কখনো মেয়াদ শেষ হয় না। মডেল দিয়ে কোন বাইক বিক্রি হবে তা সীমিত হয় না।'),
                    t('Cancel needs a reason. The part that is forfeited goes to income; the rest stays on the customer ledger and is refunded by a Payment Voucher.', 'Cancel করতে কারণ লাগে। বাজেয়াপ্ত অংশ আয়ে যায়; বাকিটা গ্রাহকের লেজারে থাকে এবং Payment Voucher দিয়ে ফেরত দেওয়া হয়।'),
                    t('Delete (Open only) cancels its receipt. Restore receives the money again with a new voucher dated today.', 'Delete (শুধু Open) এর রিসিট বাতিল করে। Restore আজকের তারিখে নতুন ভাউচারে টাকা আবার গ্রহণ করে।')
                ],

                switches:
                [
                    t('Minimum Booking Amount : ON refuses a booking below the amount set.', 'Minimum Booking Amount : ON হলে নির্ধারিত টাকার কম বুকিং নেয় না।'),
                    t('Refund on Cancel : ON keeps the money for refund. OFF forfeits everything.', 'Refund on Cancel : ON হলে টাকা ফেরতের জন্য থাকে। OFF হলে সব বাজেয়াপ্ত।'),
                    t('Forfeit on Cancel % : ON forfeits that percent of the booking on cancel.', 'Forfeit on Cancel % : ON হলে Cancel-এ বুকিংয়ের ওই শতাংশ বাজেয়াপ্ত হয়।')
                ],

                posts:
                [
                    t('A Receipt Voucher at once : Debit the cash, bank or MFS account; Credit the customer.', 'সাথে সাথে একটি Receipt Voucher : ক্যাশ, ব্যাংক বা MFS হিসাব ডেবিট; গ্রাহক ক্রেডিট।'),
                    t('Cancel with forfeit : Debit the customer; Credit Booking Forfeit income.', 'বাজেয়াপ্তসহ Cancel : গ্রাহক ডেবিট; Booking Forfeit আয় ক্রেডিট।'),
                    t('No stock.', 'মজুদে কিছু নয়।')
                ]
            },

            //===================================================
            // 3. Sales Invoice - MB
            //===================================================
            {
                key:'sales-invoice',

                icon:'fas fa-file-invoice-dollar',

                art:'bike',

                title:t('Sales Invoice', 'বিক্রয় ইনভয়েস (Sales Invoice)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB',

                flowNote:t('The sale', 'বিক্রি'),

                summary:t(
                    'The sale of a motor bike. Posting it takes the bike out of stock, books the sale and the money, and starts the customer file, registration, service schedule and membership. Its number starts with SIMB.',
                    'মোটর বাইক বিক্রি। পোস্ট করলে বাইক মজুদ থেকে বের হয়, বিক্রি ও টাকা হিসাবে ওঠে এবং কাস্টমার ফাইল, রেজিস্ট্রেশন, সার্ভিস শিডিউল ও মেম্বারশিপ শুরু হয়। নম্বর শুরু হয় SIMB দিয়ে।'),

                steps:
                [
                    t('Open Sales Invoices - MB and press Add.', 'Sales Invoices - MB খুলে Add চাপুন।'),
                    t('Pick the sale type tab : Cash, Credit, Credit Card EMI or In-House EMI.', 'বিক্রির ধরনের ট্যাব বাছুন : Cash, Credit, Credit Card EMI বা In-House EMI।'),
                    t('Pick the bike : open the Shelf and choose the chassis, or use Add.', 'বাইক বাছুন : Shelf খুলে চেসিস নিন, অথবা Add ব্যবহার করুন।'),
                    t('Pick the customer. The profile must be complete.', 'গ্রাহক বাছুন। প্রোফাইল পূর্ণ থাকতে হবে।'),
                    t('If needed : Booking (use the advance), Exchange (the old bike), Registration (fees), the Membership card, and the gift accessories.', 'দরকার হলে : Booking (অগ্রিম ব্যবহার), Exchange (পুরনো বাইক), Registration (ফি), Membership কার্ড এবং গিফট এক্সেসরিজ।'),
                    t('Press Checkout and enter the payment on the payment desk.', 'Checkout চেপে পেমেন্ট ডেস্কে টাকা দিন।'),
                    t('Save. If Post on Approval is ON it is a Draft : open it and press Approve.', 'Save করুন। Post on Approval ON থাকলে এটি Draft : খুলে Approve চাপুন।'),
                    t('Print the invoice and the money receipt. Then deliver the bike on Bike and Accessories Delivery.', 'ইনভয়েস ও মানি রিসিট প্রিন্ট করুন। তারপর Bike and Accessories Delivery-তে বাইক ডেলিভারি দিন।')
                ],

                controls:
                [
                    t('List : Add (closed while cash is Blocked), Refresh, History, Restore, Status, date range, Search.', 'তালিকা : Add (ক্যাশ Blocked থাকলে বন্ধ), Refresh, History, Restore, Status, তারিখের পরিসর, Search।'),
                    t('List : the "Cash Tk ..." button opens Daily Cash Remittance; it is red when sales are blocked.', 'তালিকা : "Cash Tk ..." বাটন Daily Cash Remittance খোলে; বিক্রি বন্ধ থাকলে এটি লাল।'),
                    t('List rows : View, Edit and Delete (Draft only), Print (not on a Draft), and the Receive Payment icon on a Posted invoice with a due.', 'তালিকার সারি : View, Edit ও Delete (শুধু Draft), Print (Draft-এ নয়) এবং বকেয়া থাকা Posted ইনভয়েসে Receive Payment আইকন।'),
                    t('New or edited : Save or Update, Checkout, Clear.', 'নতুন বা সম্পাদনা : Save বা Update, Checkout, Clear।'),
                    t('Draft being viewed : Approve, Edit, and Print when Allow Draft Print is ON.', 'Draft দেখার সময় : Approve, Edit এবং Allow Draft Print ON থাকলে Print।'),
                    t('Approved : Post, Return (back to Draft), Cancel.', 'Approved : Post, Return (আবার Draft), Cancel।'),
                    t('Posted : Print, Receipt, and Cancel when Allow Cancel of Posted Invoice is ON and within its days.', 'Posted : Print, Receipt এবং Allow Cancel of Posted Invoice ON থাকলে ও দিনের মধ্যে হলে Cancel।'),
                    t('Shelf and Add : open as soon as the page loads, before the customer is picked.', 'Shelf ও Add : পাতা খোলার সাথে সাথেই খোলা, গ্রাহক বাছার আগেই।'),
                    t('Checkout : opens only after the customer and a bike are picked.', 'Checkout : গ্রাহক ও বাইক বাছার পরেই খোলে।'),
                    t('Booking and Exchange : after a named customer is picked. Registration : when Registration Fees on Invoice is ON.', 'Booking ও Exchange : নামসহ গ্রাহক বাছার পরে। Registration : Registration Fees on Invoice ON থাকলে।'),
                    t('Also on the form : Credit Terms, EMI Terms, the Membership card pick per bike, and Terms & Conditions.', 'ফর্মে আরও : Credit Terms, EMI Terms, প্রতি বাইকে Membership কার্ড বাছাই এবং Terms & Conditions।'),
                    t('A button is hidden when your role does not have that activity.', 'আপনার রোলে ওই কাজের অনুমতি না থাকলে বাটনটি দেখা যায় না।')
                ],

                rules:
                [
                    t('Statuses : Draft, Approved, Posted, Cancelled. Only a Draft can be edited or deleted.', 'অবস্থা : Draft, Approved, Posted, Cancelled। শুধু Draft সম্পাদনা বা মুছে ফেলা যায়।'),
                    t('Needed : date, customer, and at least one chassis that is In Stock.', 'লাগবে : তারিখ, গ্রাহক এবং In Stock থাকা কমপক্ষে একটি চেসিস।'),
                    t('A regular sale is one chassis per invoice.', 'সাধারণ বিক্রিতে এক ইনভয়েসে একটি চেসিস।'),
                    t('The customer must be an Inbound customer with a complete profile (NID, date of birth, parents, addresses). An Outside customer is converted first.', 'গ্রাহক অবশ্যই পূর্ণ প্রোফাইলের (NID, জন্ম তারিখ, বাবা-মা, ঠিকানা) Inbound গ্রাহক হতে হবে। Outside গ্রাহককে আগে Convert করতে হয়।'),
                    t('The sale type tab locks once a bike is added. Press Clear to change it.', 'বাইক যোগ করার পরে বিক্রির ধরনের ট্যাব লক হয়ে যায়। বদলাতে Clear চাপুন।'),
                    t('Price : the MRP of the stock batch. A bike without MRP cannot be sold.', 'দাম : মজুদের ব্যাচের MRP। MRP ছাড়া বাইক বিক্রি করা যায় না।'),
                    t('Discount by the system : the campaign or the membership, whichever is better for the customer.', 'সিস্টেমের ডিসকাউন্ট : ক্যাম্পেইন বা মেম্বারশিপ, গ্রাহকের জন্য যেটি বেশি ভালো।'),
                    t('Discount by hand : one method per invoice. Typed amounts are whole taka.', 'হাতে দেওয়া ডিসকাউন্ট : এক ইনভয়েসে একটি পদ্ধতি। লেখা টাকা পূর্ণ টাকায়।'),
                    t('VAT is always inside the price of a motor bike.', 'মোটর বাইকের দামের ভেতরেই VAT সবসময় থাকে।'),
                    t('Registration fees and a paid Membership Card fee are added to the total, with no VAT and no discount.', 'রেজিস্ট্রেশন ফি ও পেইড Membership Card ফি মোটের সাথে যোগ হয়, VAT ও ডিসকাউন্ট ছাড়া।'),
                    t('Cash : the full total is collected on Checkout. No change is given.', 'Cash : Checkout-এ পুরো টাকা সংগ্রহ হয়। খুচরা ফেরত নেই।'),
                    t('Credit : the unpaid balance goes to the customer. On a credit sale the registration fees are taken in full.', 'Credit : অপরিশোধিত অংশ গ্রাহকের নামে যায়। Credit বিক্রিতে রেজিস্ট্রেশন ফি পুরোটা নেওয়া হয়।'),
                    t('Credit Card EMI : down payment plus the EMI amount make the full total.', 'Credit Card EMI : ডাউন পেমেন্ট ও EMI টাকা মিলে পুরো মোট।'),
                    t('In-House EMI : pick the plan and months; the minimum down payment counts the booking advance and the exchange value. It always waits as a Draft for approval.', 'In-House EMI : প্ল্যান ও মাস বাছুন; ন্যূনতম ডাউন পেমেন্টে বুকিং অগ্রিম ও এক্সচেঞ্জ মূল্য ধরা হয়। এটি সবসময় অনুমোদনের জন্য Draft থাকে।'),
                    t('A customer who owes anything, at any branch, gets no new credit or In-House EMI. A cash sale is still allowed.', 'যে গ্রাহকের যে কোনো শাখায় বকেয়া আছে সে নতুন Credit বা In-House EMI পায় না। Cash বিক্রি তবু চলে।'),
                    t('"Stop Sale Until Due Cleared" ticked on the Customer Profile : no sale at all to that customer.', 'Customer Profile-এ "Stop Sale Until Due Cleared" টিক থাকলে : ওই গ্রাহকের কাছে কোনো বিক্রিই নয়।'),
                    t('A walk-in customer buys in cash only.', 'Walk-in গ্রাহক শুধু Cash-এ কেনে।'),
                    t('A cheque counts as paid only after it is cleared.', 'চেক ক্লিয়ার হওয়ার পরেই পরিশোধ ধরা হয়।'),
                    t('Exchange : the value of the old bike comes from its posted Purchase - Used Bikes and counts as paid.', 'Exchange : পুরনো বাইকের মূল্য তার পোস্ট হওয়া Purchase - Used Bikes থেকে আসে এবং পরিশোধ হিসেবে ধরা হয়।'),
                    t('Gift accessories come from the Bike Accessory Schemes. A gift not in stock stays Pending and is given later.', 'গিফট এক্সেসরিজ Bike Accessory Schemes থেকে আসে। মজুদে না থাকা গিফট Pending থাকে এবং পরে দেওয়া হয়।'),
                    t('Cancel needs a reason. The receipt is kept : the money stays received, the customer is left in credit, and Accounts refunds it by a Payment Voucher.', 'Cancel করতে কারণ লাগে। রিসিট থেকে যায় : টাকা গৃহীতই থাকে, গ্রাহকের ক্রেডিট থাকে এবং Accounts তা Payment Voucher দিয়ে ফেরত দেয়।'),
                    t('Cancel is refused when : goods are returned, EMI instalments are collected, the customer file has moved on, or registration fees are already paid out.', 'Cancel হয় না যখন : মাল ফেরত হয়েছে, EMI কিস্তি সংগ্রহ হয়েছে, কাস্টমার ফাইল এগিয়ে গেছে, অথবা রেজিস্ট্রেশন ফি পরিশোধ হয়ে গেছে।'),
                    t('Registration alone is not reversed on a posted invoice : cancel and refund it on Registration Management > Registration Fees.', 'পোস্ট হওয়া ইনভয়েসে শুধু রেজিস্ট্রেশন উল্টানো যায় না : Registration Management > Registration Fees-এ Cancel ও ফেরত করুন।')
                ],

                switches:
                [
                    t('Post on Approval : ON makes Save a Draft and Approve posts it. OFF : Save posts at once.', 'Post on Approval : ON হলে Save করলে Draft হয় এবং Approve করলে পোস্ট হয়। OFF : Save করলেই পোস্ট।'),
                    t('Allow Credit Sale : ON offers the Credit tab. Enforce Credit Limit : ON refuses a sale above the limit; OFF only warns.', 'Allow Credit Sale : ON হলে Credit ট্যাব আসে। Enforce Credit Limit : ON হলে সীমার বেশি বিক্রি নেয় না; OFF হলে শুধু সতর্ক করে।'),
                    t('Edit Credit Limit on Sales Invoice : ON lets the limit be changed on the Credit pop-up, up to the value set.', 'Edit Credit Limit on Sales Invoice : ON হলে Credit পপ-আপে নির্ধারিত মান পর্যন্ত সীমা বদলানো যায়।'),
                    t('Allow In-House EMI / Allow Credit Card EMI : ON offers that tab.', 'Allow In-House EMI / Allow Credit Card EMI : ON হলে ওই ট্যাব আসে।'),
                    t('Edit Price - MB : ON lets the price be raised above the MRP, up to the % set. It can never go below the MRP.', 'Edit Price - MB : ON হলে নির্ধারিত % পর্যন্ত MRP-র উপরে দাম বাড়ানো যায়। MRP-র নিচে কখনো নয়।'),
                    t('Special Discount - MB : ON allows a special discount up to the Tk set, for a role with "Give Special Discount".', 'Special Discount - MB : ON হলে "Give Special Discount" অনুমতি থাকা রোলের জন্য নির্ধারিত টাকা পর্যন্ত বিশেষ ডিসকাউন্ট দেওয়া যায়।'),
                    t('Fractional Discount - MB : ON allows a small round-off in Tk on the Summary, up to the value set.', 'Fractional Discount - MB : ON হলে Summary-তে নির্ধারিত মান পর্যন্ত ছোট রাউন্ড-অফ টাকা দেওয়া যায়।'),
                    t('Block Sale Below Cost : ON refuses a sale below cost. OFF only warns.', 'Block Sale Below Cost : ON হলে খরচের নিচে বিক্রি নেয় না। OFF হলে শুধু সতর্ক করে।'),
                    t('Sell at Batch MRP : ON sells each batch at its own MRP. OFF : at the lowest MRP.', 'Sell at Batch MRP : ON হলে প্রতি ব্যাচ তার নিজের MRP-তে বিক্রি হয়। OFF : সর্বনিম্ন MRP-তে।'),
                    t('Back Dated Sales - MB : ON allows an earlier date. OFF : today only.', 'Back Dated Sales - MB : ON হলে আগের তারিখ দেওয়া যায়। OFF : শুধু আজ।'),
                    t('Allow Cancel of Posted Invoice : ON allows Cancel within the days set. OFF : use Sales Returns.', 'Allow Cancel of Posted Invoice : ON হলে নির্ধারিত দিনের মধ্যে Cancel করা যায়। OFF : Sales Returns ব্যবহার করুন।'),
                    t('Allow Corporate Sale : ON allows several chassis on one invoice for a Corporate / Institution customer.', 'Allow Corporate Sale : ON হলে Corporate / Institution গ্রাহকের এক ইনভয়েসে একাধিক চেসিস দেওয়া যায়।'),
                    t('Registration Fees on Invoice : ON shows the Registration button.', 'Registration Fees on Invoice : ON হলে Registration বাটন আসে।'),
                    t('Membership Card On Bike Sale : ON lets the salesman pick the card for each bike.', 'Membership Card On Bike Sale : ON হলে বিক্রয়কর্মী প্রতি বাইকের জন্য কার্ড বাছতে পারেন।'),
                    t('Stop Sale While Customer Owes - MB : ON means no sale at all to any customer with a due. OFF : cash sale allowed.', 'Stop Sale While Customer Owes - MB : ON হলে বকেয়া থাকা কোনো গ্রাহকের কাছে কোনো বিক্রিই নয়। OFF : Cash বিক্রি চলে।'),
                    t('Daily Cash Remittance Required - MB : ON blocks new sales while unremitted cash of earlier days is above the float.', 'Daily Cash Remittance Required - MB : ON হলে আগের দিনের জমা না দেওয়া ক্যাশ ফ্লোটের বেশি থাকলে নতুন বিক্রি বন্ধ।'),
                    t('VAT On Net Price - Motor Bikes : ON works the VAT on the price after discount. OFF : on the full MRP.', 'VAT On Net Price - Motor Bikes : ON হলে ডিসকাউন্টের পরের দামে VAT হিসাব হয়। OFF : পুরো MRP-তে।'),
                    t('Delivery on Sale : ON records the delivery with the posting (only when Delivery without PDI is ON).', 'Delivery on Sale : ON হলে পোস্টের সাথেই ডেলিভারি রেকর্ড হয় (শুধু Delivery without PDI ON থাকলে)।'),
                    t('Print switches : Print After Posting, Allow Draft Print - MB, Print Invoice only after PDI, Print Payment Details on Customer Copy, Show Discount on Print - MB, Show Registration on Print - MB, Print Workflow Dates - MB.', 'প্রিন্টের সুইচ : Print After Posting, Allow Draft Print - MB, Print Invoice only after PDI, Print Payment Details on Customer Copy, Show Discount on Print - MB, Show Registration on Print - MB, Print Workflow Dates - MB।'),
                    t('Enquiry Management > Enquiry Driven Customer Setup : ON starts the invoice from a Sales Enquiry.', 'Enquiry Management > Enquiry Driven Customer Setup : ON হলে ইনভয়েস Sales Enquiry থেকে শুরু হয়।')
                ],

                posts:
                [
                    t('Debit : the customer, with the invoice total.', 'ডেবিট : গ্রাহক, ইনভয়েসের মোট টাকায়।'),
                    t('Credit : the sales ledger of the product; VAT Current Account (the VAT paid at source); VAT Payable - MB (the VAT on the value added).', 'ক্রেডিট : পণ্যের সেলস লেজার; VAT Current Account (উৎসে দেওয়া VAT); VAT Payable - MB (মূল্য সংযোজনের VAT)।'),
                    t('Discounts : Debit Campaign Discount (or the brand\'s Offer Adjustment), the membership card\'s ledger, Special or Fractional Discount.', 'ডিসকাউন্ট : Campaign Discount (বা ব্র্যান্ডের Offer Adjustment), মেম্বারশিপ কার্ডের লেজার, Special বা Fractional Discount ডেবিট।'),
                    t('Registration : Credit the Registration Fees Collection account. Membership fee : Credit the card\'s Membership Fees ledger.', 'রেজিস্ট্রেশন : Registration Fees Collection হিসাব ক্রেডিট। মেম্বারশিপ ফি : কার্ডের Membership Fees লেজার ক্রেডিট।'),
                    t('Cost : Debit Cost of Goods Sold; Credit Inventory, at the exact cost of the batch.', 'খরচ : Cost of Goods Sold ডেবিট; Inventory ক্রেডিট, ব্যাচের সঠিক খরচে।'),
                    t('Gift accessories : Debit Promotional Expenses; Credit the accessory stock.', 'গিফট এক্সেসরিজ : Promotional Expenses ডেবিট; এক্সেসরিজ মজুদ ক্রেডিট।'),
                    t('Credit Card EMI : the bank\'s charge goes to EMI Charges, then to the brand\'s EMI Claim Receivable.', 'Credit Card EMI : ব্যাংকের চার্জ EMI Charges-এ যায়, তারপর ব্র্যান্ডের EMI Claim Receivable-এ।'),
                    t('Money : a separate posted Receipt Voucher. Debit the cash, bank, MFS or POS account; Credit the customer.', 'টাকা : আলাদা পোস্ট হওয়া Receipt Voucher। ক্যাশ, ব্যাংক, MFS বা POS হিসাব ডেবিট; গ্রাহক ক্রেডিট।'),
                    t('Stock : the chassis goes from In Stock to Sold; its delivery is Pending.', 'মজুদ : চেসিস In Stock থেকে Sold হয়; এর ডেলিভারি Pending।'),
                    t('Also made : the VAT register row, the Service Vehicle with its service schedule, the Customer File, the Registration Profile, the membership (Pending until delivery) and the EMI agreement.', 'আরও তৈরি হয় : VAT রেজিস্টারের সারি, সার্ভিস শিডিউলসহ Service Vehicle, Customer File, Registration Profile, মেম্বারশিপ (ডেলিভারি পর্যন্ত Pending) এবং EMI চুক্তি।'),
                    t('Cancel : the journal, stock, gifts and VAT are reversed and the chassis is In Stock again. The Receipt Voucher stays.', 'Cancel : জার্নাল, মজুদ, গিফট ও VAT উল্টে যায় এবং চেসিস আবার In Stock হয়। Receipt Voucher থেকে যায়।')
                ]
            },

            //===================================================
            // 4. Receive Payment
            //===================================================
            {
                key:'receive-payment',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('Receive Payment', 'বকেয়া গ্রহণ (Receive Payment)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB > the Receive Payment icon on a row',

                flowNote:t('Collect the due', 'বকেয়া সংগ্রহ'),

                summary:t(
                    'Collecting the due of a posted invoice, from the sales list. It makes a posted Receipt Voucher at once.',
                    'বিক্রয় তালিকা থেকে পোস্ট হওয়া ইনভয়েসের বকেয়া সংগ্রহ। এতে সাথে সাথে একটি পোস্ট হওয়া Receipt Voucher তৈরি হয়।'),

                steps:
                [
                    t('On the Sales Invoices list, find the invoice with a due and press the Receive Payment icon.', 'Sales Invoices তালিকায় বকেয়া থাকা ইনভয়েস খুঁজে Receive Payment আইকন চাপুন।'),
                    t('Give the Receipt Date, the Mode, where it is received and the Amount, then Add.', 'Receipt Date, Mode, কোথায় গ্রহণ হলো এবং Amount দিয়ে Add চাপুন।'),
                    t('Press Receive.', 'Receive চাপুন।')
                ],

                controls:
                [
                    t('The icon shows only on a Posted invoice with a due that is not an EMI sale.', 'আইকনটি শুধু বকেয়া থাকা Posted ইনভয়েসে আসে, যা EMI বিক্রি নয়।'),
                    t('Pop-up : Add (a payment row), Open the Payment Desk, Receive.', 'পপ-আপ : Add (পেমেন্টের সারি), Open the Payment Desk, Receive।'),
                    t('It needs the Add activity on the Receipt Voucher page.', 'এতে Receipt Voucher পাতার Add অনুমতি লাগে।')
                ],

                rules:
                [
                    t('The receipt is posted at once, with no approval, in the invoice\'s own branch.', 'রিসিট সাথে সাথে পোস্ট হয়, অনুমোদন ছাড়া, ইনভয়েসের নিজ শাখায়।'),
                    t('Whole taka. A part payment is allowed, never more than the due.', 'পূর্ণ টাকা। আংশিক পরিশোধ চলে, বকেয়ার বেশি কখনো নয়।'),
                    t('The date cannot be in the future or before the invoice date.', 'তারিখ ভবিষ্যতের বা ইনভয়েসের তারিখের আগের হতে পারে না।'),
                    t('An EMI sale is not collected here : its instalments go through EMI Collections.', 'EMI বিক্রি এখানে সংগ্রহ হয় না : এর কিস্তি EMI Collections দিয়ে যায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('A Receipt Voucher : Debit the cash, bank, MFS or POS account; Credit the customer.', 'একটি Receipt Voucher : ক্যাশ, ব্যাংক, MFS বা POS হিসাব ডেবিট; গ্রাহক ক্রেডিট।')
                ]
            },

            //===================================================
            // 5. Daily Cash Remittance
            //===================================================
            {
                key:'cash-remittance',

                icon:'fas fa-building-columns',

                art:'bank',

                title:t('Daily Cash Remittance', 'দৈনিক ক্যাশ জমা (Daily Cash Remittance)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB > the "Cash Tk ..." button',

                flowNote:t('Cash to Central', 'ক্যাশ কেন্দ্রে'),

                summary:t(
                    'Sending the branch\'s sales cash to Central Cash every day. It makes a posted Fund Transfer at once.',
                    'শাখার বিক্রির ক্যাশ প্রতিদিন Central Cash-এ পাঠানো। এতে সাথে সাথে একটি পোস্ট হওয়া Fund Transfer তৈরি হয়।'),

                steps:
                [
                    t('On the Sales Invoices list press the "Cash Tk ..." button.', 'Sales Invoices তালিকায় "Cash Tk ..." বাটন চাপুন।'),
                    t('See the cash in hand, collected today, remitted today and the earlier days pending.', 'হাতে থাকা ক্যাশ, আজকের সংগ্রহ, আজকের জমা এবং আগের দিনের বাকি দেখুন।'),
                    t('Fill the amount : Full Cash, Earlier Days or Today\'s Collection. Write a Note.', 'টাকা বসান : Full Cash, Earlier Days বা Today\'s Collection। একটি Note লিখুন।'),
                    t('Press Transfer Now and confirm.', 'Transfer Now চেপে নিশ্চিত করুন।')
                ],

                controls:
                [
                    t('"Cash Tk ..." : shows when the branch has a cash position; red when sales are Blocked.', '"Cash Tk ..." : শাখার ক্যাশ অবস্থান থাকলে আসে; বিক্রি Blocked থাকলে লাল।'),
                    t('Pop-up : Full Cash, Earlier Days, Today\'s Collection, Note, Transfer Now.', 'পপ-আপ : Full Cash, Earlier Days, Today\'s Collection, Note, Transfer Now।'),
                    t('Transfer Now needs the Add activity on the Fund Transfer page.', 'Transfer Now-এ Fund Transfer পাতার Add অনুমতি লাগে।')
                ],

                rules:
                [
                    t('The transfer is from the branch cash to Central Cash, approved and posted at once.', 'ট্রান্সফার শাখার ক্যাশ থেকে Central Cash-এ, সাথে সাথে অনুমোদিত ও পোস্ট হয়।'),
                    t('While blocked, no new invoice can be saved or approved. Receive Payment and returns keep working.', 'বন্ধ থাকাকালে নতুন ইনভয়েস Save বা Approve করা যায় না। Receive Payment ও ফেরত চলতে থাকে।')
                ],

                switches:
                [
                    t('Daily Cash Remittance Required - MB : ON blocks new sales when the unremitted cash of earlier days is above the float (the value of the switch). OFF never blocks.', 'Daily Cash Remittance Required - MB : ON হলে আগের দিনের জমা না দেওয়া ক্যাশ ফ্লোটের (সুইচের মান) বেশি থাকলে নতুন বিক্রি বন্ধ। OFF হলে কখনো বন্ধ নয়।')
                ],

                posts:
                [
                    t('A Fund Transfer : Debit Central Cash; Credit the branch cash.', 'একটি Fund Transfer : Central Cash ডেবিট; শাখার ক্যাশ ক্রেডিট।')
                ]
            },

            //===================================================
            // 6. Bike and Accessories Delivery
            //===================================================
            {
                key:'bike-delivery',

                icon:'fas fa-key',

                art:'helmet',

                title:t('Bike and Accessories Delivery', 'বাইক ও এক্সেসরিজ ডেলিভারি (Bike and Accessories Delivery)'),

                where:'Sales Operations > Motor Bike Sales > Bike Deliveries',

                flowNote:t('Hand over', 'হস্তান্তর'),

                summary:t(
                    'Handing the sold bike and its gift accessories to the customer after the PDI. It starts the warranty and the membership. Delivery number BDL; accessories challan ADL.',
                    'PDI-এর পরে বিক্রি হওয়া বাইক ও এর গিফট এক্সেসরিজ গ্রাহককে হস্তান্তর। এতে ওয়ারেন্টি ও মেম্বারশিপ শুরু হয়। ডেলিভারি নম্বর BDL; এক্সেসরিজ চালান ADL।'),

                steps:
                [
                    t('Open Bike Deliveries. A posted sale shows as Pending.', 'Bike Deliveries খুলুন। পোস্ট হওয়া বিক্রি Pending হিসেবে দেখায়।'),
                    t('Press Deliver on the row.', 'সারিতে Deliver চাপুন।'),
                    t('Give the delivery date and who takes the bike : the Customer or a Nominee (name and phone).', 'ডেলিভারির তারিখ এবং কে বাইক নিচ্ছেন দিন : Customer বা Nominee (নাম ও ফোন)।'),
                    t('Fill the PDI sheet : every check, the technician\'s name, and a remark for each "Not OK".', 'PDI শিট পূরণ করুন : প্রতিটি চেক, টেকনিশিয়ানের নাম এবং প্রতিটি "Not OK"-এর জন্য মন্তব্য।'),
                    t('Press Deliver. Print the PDI Sheet and the Challan.', 'Deliver চাপুন। PDI Sheet ও Challan প্রিন্ট করুন।'),
                    t('Gift accessories that were not in stock : later press Accessories Delivery on the row, tick the ones now in stock and press Deliver.', 'যে গিফট এক্সেসরিজ মজুদে ছিল না : পরে সারিতে Accessories Delivery চেপে এখন মজুদে থাকা গুলোতে টিক দিয়ে Deliver চাপুন।')
                ],

                controls:
                [
                    t('List rows : Deliver (Pending), View and Challan (after delivery), PDI sheet (delivered with a PDI), Accessories Delivery (delivered, accessories still pending).', 'তালিকার সারি : Deliver (Pending), View ও Challan (ডেলিভারির পরে), PDI sheet (PDI সহ ডেলিভারি হলে), Accessories Delivery (ডেলিভারি হয়েছে, এক্সেসরিজ বাকি)।'),
                    t('Form : Deliver. View : PDI Sheet, Challan, and Undo for a role with "Undo Delivery" (a reason is needed).', 'ফর্ম : Deliver। View : PDI Sheet, Challan এবং "Undo Delivery" অনুমতি থাকা রোলের জন্য Undo (কারণ লাগে)।'),
                    t('Accessories Delivery pop-up : tick the rows (or All), date, Customer / Nominee, remarks, Deliver. It prints an ADL challan.', 'Accessories Delivery পপ-আপ : সারিতে টিক (বা All), তারিখ, Customer / Nominee, মন্তব্য, Deliver। এতে ADL চালান প্রিন্ট হয়।')
                ],

                rules:
                [
                    t('Statuses : Pending, Delivered, Undone. Saving the delivery is final : there is no draft.', 'অবস্থা : Pending, Delivered, Undone। ডেলিভারি Save করলেই চূড়ান্ত : কোনো Draft নেই।'),
                    t('Only a posted invoice of this branch is delivered.', 'শুধু এই শাখার পোস্ট হওয়া ইনভয়েসের ডেলিভারি হয়।'),
                    t('The delivery date cannot be before the invoice date or in the future.', 'ডেলিভারির তারিখ ইনভয়েসের তারিখের আগের বা ভবিষ্যতের হতে পারে না।'),
                    t('A due, a credit sale or an uncleared cheque never holds the delivery of the bike.', 'বকেয়া, Credit বিক্রি বা ক্লিয়ার না হওয়া চেক কখনো বাইকের ডেলিভারি আটকায় না।'),
                    t('The papers are held instead : the customer file is Locked (no name transfer, no document printing) until the sale due is cleared.', 'বদলে কাগজপত্র আটকে থাকে : বিক্রির বকেয়া শোধ না হওয়া পর্যন্ত কাস্টমার ফাইল Locked (নাম ট্রান্সফার নয়, ডকুমেন্ট প্রিন্ট নয়)।'),
                    t('On delivery the warranty starts and the membership starts (Active once its fee is settled).', 'ডেলিভারিতে ওয়ারেন্টি শুরু হয় এবং মেম্বারশিপ শুরু হয় (ফি শোধ হলে Active)।')
                ],

                switches:
                [
                    t('Delivery without PDI : ON makes the PDI optional. OFF : the full PDI sheet is a must.', 'Delivery without PDI : ON হলে PDI ঐচ্ছিক। OFF : পুরো PDI শিট বাধ্যতামূলক।'),
                    t('Delivery on Sale : ON records the delivery when the invoice is posted (needs Delivery without PDI ON).', 'Delivery on Sale : ON হলে ইনভয়েস পোস্টের সময়ই ডেলিভারি রেকর্ড হয় (Delivery without PDI ON লাগে)।'),
                    t('Print Invoice only after PDI : ON makes the invoice print wait for the delivery; the Money Receipt still prints.', 'Print Invoice only after PDI : ON হলে ইনভয়েস প্রিন্ট ডেলিভারি পর্যন্ত অপেক্ষা করে; Money Receipt তবু প্রিন্ট হয়।')
                ],

                posts:
                [
                    t('No journal for the bike : the sale has already posted it.', 'বাইকের জন্য জার্নাল নেই : বিক্রিতেই তা পোস্ট হয়েছে।'),
                    t('A Pending gift accessory handed over now goes out of stock with its own voucher : Debit Promotional Expenses; Credit the accessory stock.', 'এখন হস্তান্তর করা Pending গিফট এক্সেসরিজ নিজের ভাউচারে মজুদ থেকে বের হয় : Promotional Expenses ডেবিট; এক্সেসরিজ মজুদ ক্রেডিট।'),
                    t('The sales warranty and the membership start from the delivery date.', 'সেলস ওয়ারেন্টি ও মেম্বারশিপ ডেলিভারির তারিখ থেকে শুরু হয়।')
                ]
            },

            //===================================================
            // 7. Sales Return
            //===================================================
            {
                key:'sales-return',

                icon:'fas fa-rotate-left',

                art:'truck',

                title:t('Sales Return', 'বিক্রয় ফেরত (Sales Return)'),

                where:'Sales Operations > Motor Bike Sales > Sales Returns - MB',

                flowNote:t('Bike comes back', 'বাইক ফেরত আসে'),

                summary:t(
                    'Taking a sold bike back from the customer. The customer ledger is credited; no cash is refunded here. Its number starts with SRMB.',
                    'গ্রাহকের কাছ থেকে বিক্রি হওয়া বাইক ফেরত নেওয়া। গ্রাহকের লেজারে ক্রেডিট হয়; এখানে ক্যাশ ফেরত দেওয়া হয় না। নম্বর শুরু হয় SRMB দিয়ে।'),

                steps:
                [
                    t('Open Sales Returns - MB and press Add.', 'Sales Returns - MB খুলে Add চাপুন।'),
                    t('Search and pick the posted invoice.', 'পোস্ট হওয়া ইনভয়েস খুঁজে বাছুন।'),
                    t('Pick the bike and where it goes : back to regular stock, or to Used Bikes stock at a take-back value.', 'বাইক এবং কোথায় যাবে বাছুন : সাধারণ মজুদে ফেরত, অথবা টেক-ব্যাক মূল্যে Used Bikes মজুদে।'),
                    t('Tick the gift accessories that come back with the bike.', 'বাইকের সাথে যে গিফট এক্সেসরিজ ফেরত আসছে তাতে টিক দিন।'),
                    t('Write the reason, then Save Draft or Post Return.', 'কারণ লিখুন, তারপর Save Draft বা Post Return।'),
                    t('A draft : open it, Approve, then Post.', 'Draft হলে : খুলে Approve, তারপর Post।')
                ],

                controls:
                [
                    t('List : Add, Refresh. Rows : Edit (Draft), Print credit note, Cancel (Draft or Approved), Delete (Draft), History.', 'তালিকা : Add, Refresh। সারি : Edit (Draft), Print credit note, Cancel (Draft বা Approved), Delete (Draft), History।'),
                    t('Form : Save Draft or Post Return, Clear, Back.', 'ফর্ম : Save Draft বা Post Return, Clear, Back।'),
                    t('View : Approve or Post, Edit or To Draft, Print, Back.', 'View : Approve বা Post, Edit বা To Draft, Print, Back।')
                ],

                rules:
                [
                    t('Statuses : Draft, Approved, Posted, Cancelled. Approve does not post here : Post is its own step.', 'অবস্থা : Draft, Approved, Posted, Cancelled। এখানে Approve করলে পোস্ট হয় না : Post আলাদা ধাপ।'),
                    t('One return is for one posted invoice. A bike is returned whole.', 'একটি ফেরত একটি পোস্ট হওয়া ইনভয়েসের জন্য। বাইক পুরোটাই ফেরত হয়।'),
                    t('Regular stock is refused when the bike is registered in the company\'s name, its registration fees are paid, or its customer file has moved on. Such a bike goes to Used Bikes stock.', 'বাইক কোম্পানির নামে রেজিস্টার্ড হলে, রেজিস্ট্রেশন ফি পরিশোধ হলে বা কাস্টমার ফাইল এগিয়ে গেলে সাধারণ মজুদে নেওয়া হয় না। এমন বাইক Used Bikes মজুদে যায়।'),
                    t('Used Bikes stock : the bike goes to a Resale & Exchange branch at the take-back value typed. The value cannot be above the sale price. The sale stays a sale.', 'Used Bikes মজুদ : বাইক লেখা টেক-ব্যাক মূল্যে Resale & Exchange শাখায় যায়। মূল্য বিক্রয় মূল্যের বেশি হতে পারে না। বিক্রি বিক্রিই থাকে।'),
                    t('In-House EMI take-back : overdue interest and penalty are charged.', 'In-House EMI টেক-ব্যাক : বকেয়া সুদ ও জরিমানা ধরা হয়।'),
                    t('No cash is refunded with the return : the customer ledger is credited and Accounts refunds it by a Payment Voucher.', 'ফেরতের সাথে ক্যাশ দেওয়া হয় না : গ্রাহকের লেজারে ক্রেডিট হয় এবং Accounts তা Payment Voucher দিয়ে ফেরত দেয়।'),
                    t('A deduction with a reason can be taken from the credit.', 'ক্রেডিট থেকে কারণসহ একটি কর্তন নেওয়া যায়।'),
                    t('Ticked gift accessories go back to showroom stock; unticked ones stay with the customer.', 'টিক দেওয়া গিফট এক্সেসরিজ শোরুমের মজুদে ফেরে; টিক ছাড়া গুলো গ্রাহকের কাছে থাকে।'),
                    t('A posted return is final.', 'পোস্ট হওয়া ফেরত চূড়ান্ত।')
                ],

                switches:
                [
                    t('Post on Approval (Sales Returns - MB) : ON makes Save a Draft. OFF : "Post Return" posts at once.', 'Post on Approval (Sales Returns - MB) : ON হলে Save করলে Draft হয়। OFF : "Post Return" সাথে সাথে পোস্ট করে।'),
                    t('Return Window (days) : a return to regular stock only within the days set. In-House EMI sales have no window.', 'Return Window (দিন) : নির্ধারিত দিনের মধ্যেই সাধারণ মজুদে ফেরত। In-House EMI বিক্রিতে কোনো সীমা নেই।')
                ],

                posts:
                [
                    t('Regular stock : the reverse of the sale. Debit Sales, VAT and the registration refund; Credit the customer. Debit Inventory; Credit Cost of Goods Sold.', 'সাধারণ মজুদ : বিক্রির উল্টো। Sales, VAT ও রেজিস্ট্রেশন ফেরত ডেবিট; গ্রাহক ক্রেডিট। Inventory ডেবিট; Cost of Goods Sold ক্রেডিট।'),
                    t('Used Bikes stock : Debit the used bike stock at the take-back value; Credit the customer.', 'Used Bikes মজুদ : টেক-ব্যাক মূল্যে ইউজড বাইক মজুদ ডেবিট; গ্রাহক ক্রেডিট।'),
                    t('Stock : the chassis is In Stock again in the same batch, or enters Used Bikes stock.', 'মজুদ : চেসিস একই ব্যাচে আবার In Stock হয়, অথবা Used Bikes মজুদে ঢোকে।')
                ]
            },

            //===================================================
            // 8. Promotional Offers
            //===================================================
            {
                key:'promotional-offers',

                icon:'fas fa-tags',

                art:'palette',

                title:t('Promotional Offers', 'প্রমোশনাল অফার (Promotional Offers)'),

                where:'Sales Operations > Business Promotions > Promotional Offers - Sales Center',

                inFlow:false,

                summary:t(
                    'A campaign discount on chosen bikes for a period. The invoice applies a running offer by itself. Its number starts with POSC.',
                    'নির্দিষ্ট সময়ের জন্য বাছাই করা বাইকে ক্যাম্পেইন ডিসকাউন্ট। চলমান অফার ইনভয়েস নিজে থেকেই প্রয়োগ করে। নম্বর শুরু হয় POSC দিয়ে।'),

                steps:
                [
                    t('Open Promotional Offers - Sales Center and press Add.', 'Promotional Offers - Sales Center খুলে Add চাপুন।'),
                    t('Give the name, the period, the branches, the bikes and the discount. Say who funds it : the Company or the Distributor.', 'নাম, সময়, শাখা, বাইক ও ডিসকাউন্ট দিন। কে খরচ বহন করবে বলুন : Company বা Distributor।'),
                    t('Save. The offer is a Draft.', 'Save করুন। অফারটি Draft থাকে।'),
                    t('Press Activate to start it. Press Close when it ends.', 'শুরু করতে Activate চাপুন। শেষ হলে Close চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore. Rows : Activate (Draft), Close (Active), Cancel (Draft or Active, with a reason).', 'তালিকা : Add, Refresh, Restore। সারি : Activate (Draft), Close (Active), Cancel (Draft বা Active, কারণসহ)।')
                ],

                rules:
                [
                    t('Statuses : Draft, Active, Closed, Cancelled. Only a Draft is deleted.', 'অবস্থা : Draft, Active, Closed, Cancelled। শুধু Draft মুছে ফেলা যায়।'),
                    t('On an Active offer only the name, the end date, the branches and the terms can change.', 'Active অফারে শুধু নাম, শেষ তারিখ, শাখা ও শর্ত বদলানো যায়।'),
                    t('A bike can be on only one running offer at a time.', 'একটি বাইক একই সময়ে শুধু একটি চলমান অফারে থাকতে পারে।'),
                    t('Only a Fixed Discount offer is applied by the invoice. Scratch Card and SMS Offer are not applied by themselves.', 'শুধু Fixed Discount অফার ইনভয়েসে প্রয়োগ হয়। Scratch Card ও SMS Offer নিজে থেকে প্রয়োগ হয় না।'),
                    t('The customer gets the offer or the membership discount, whichever is better, never both.', 'গ্রাহক অফার বা মেম্বারশিপ ডিসকাউন্টের মধ্যে যেটি ভালো সেটি পায়, দুটি একসাথে নয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing by itself. On the invoice : Company funded goes to Campaign Discount; Distributor funded goes to the brand\'s Offer Adjustment.', 'নিজে থেকে কিছু নয়। ইনভয়েসে : Company-র খরচ Campaign Discount-এ যায়; Distributor-এর খরচ ব্র্যান্ডের Offer Adjustment-এ যায়।')
                ]
            }
        ]
    };
