//===============================================================
// Operation Guideline : Inventory Management (MOD-012)
//
// Written from the rules of Rack Management, Opening Stock,
// Product Receiving (Motor Bike / Spare Parts & Lubricants /
// Accessories), Product Pricing (price cards of the motor bikes,
// price changes of spare parts and accessories), Barcode & Label,
// Product Transfer, Mass Storing, Price & Stock Adjustment,
// Inventory Status (stock pages, Technical Records, CKD Documents
// Status, Used Bikes On Hand) and Product Ledgers, as they stood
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


export const INVENTORY_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-012',

        title:t('Inventory Management', 'ইনভেন্টরি ব্যবস্থাপনা'),

        intro:t(
            'The store of the company : racks are set up, the opening stock is entered once, purchased goods are received into the warehouse, priced, labelled and moved between warehouses. After the flow come shelf placement, the price circular, the stock pages, the bike records and the product ledgers.',
            'কোম্পানির স্টোর : র‍্যাক সেটআপ হয়, ওপেনিং স্টক একবার এন্ট্রি হয়, কেনা মাল ওয়্যারহাউসে রিসিভ হয়, দাম বসে, লেবেল হয় এবং ওয়্যারহাউসের মধ্যে স্থানান্তর হয়। ধারার পরে আছে শেলফে সাজানো, প্রাইস সার্কুলার, স্টক পেজ, বাইকের রেকর্ড ও প্রোডাক্ট লেজার।'),

        operations:
        [
            //===================================================
            // 1. Rack Management
            //===================================================
            {
                key:'rack-management',

                icon:'fas fa-table-cells',

                art:'locations',

                title:t('Rack Management', 'র‍্যাক ব্যবস্থাপনা (Rack Management)'),

                where:'Inventory Management > Store Setup > Rack Management',

                summary:t(
                    'The places of a warehouse : zones, racks, shelves and bins. They hold spare parts, lubricants and accessories, never bikes. One item per bin.',
                    'ওয়্যারহাউসের জায়গা : জোন, র‍্যাক, শেলফ ও বিন। এখানে স্পেয়ার পার্টস, লুব্রিকেন্ট ও অ্যাক্সেসরিজ থাকে, বাইক কখনো নয়। প্রতি বিনে একটি আইটেম।'),

                steps:
                [
                    t('Open Rack Management. On the Zones tab press Add to make a zone (optional) : Warehouse, Priority and Zone Name.', 'Rack Management খুলুন। Zones ট্যাবে Add চেপে জোন তৈরি করুন (ঐচ্ছিক) : Warehouse, Priority ও Zone Name।'),
                    t('On the Racks tab press Add and pick the Warehouse (and the Zone, when the warehouse has zones).', 'Racks ট্যাবে Add চেপে Warehouse বাছুন (ওয়্যারহাউসে জোন থাকলে Zone-ও)।'),
                    t('Give the Number of Shelves and the Bins on every shelf, then press Fill. Change the bins of one shelf with - and +.', 'Number of Shelves ও Bins on every shelf দিয়ে Fill চাপুন। কোনো এক শেলফের বিন - ও + দিয়ে বদলান।'),
                    t('Assignment (optional) : pick a Category, its Sub Categories and the Prime Shelves.', 'Assignment (ঐচ্ছিক) : Category, তার Sub Categories ও Prime Shelves বাছুন।'),
                    t('Pick the Rack Type and the Status, then press Save.', 'Rack Type ও Status বেছে Save চাপুন।')
                ],

                controls:
                [
                    t('Tabs : Racks, Zones.', 'ট্যাব : Racks, Zones।'),
                    t('List : Add, Refresh, Restore, History; search; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; সার্চ; সারি View, Edit, Delete।'),
                    t('Form : Rack Information, Shelves & Bins, Assignment, Location Details & Status; Save or Update, Clear, back arrow.', 'ফর্ম : Rack Information, Shelves & Bins, Assignment, Location Details & Status; Save বা Update, Clear, ফেরার তীর।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('The codes are made by the system : rack R-001 and Rack A, B, C ... per warehouse; shelf SLF-A-01; bin A-03-05; zone Z-01.', 'কোড সিস্টেম তৈরি করে : প্রতি ওয়্যারহাউসে র‍্যাক R-001 ও Rack A, B, C ...; শেলফ SLF-A-01; বিন A-03-05; জোন Z-01।'),
                    t('Shelves are 1 to 50 per rack. Bins are 1 to 60 per shelf.', 'প্রতি র‍্যাকে শেলফ ১ থেকে ৫০। প্রতি শেলফে বিন ১ থেকে ৬০।'),
                    t('The Warehouse is fixed once the rack or the zone is saved.', 'র‍্যাক বা জোন Save হলে Warehouse আর বদলায় না।'),
                    t('A Zone is required only when the warehouse has an active zone. Priority 1 is the zone nearest the counter.', 'ওয়্যারহাউসে সক্রিয় জোন থাকলেই Zone আবশ্যক। Priority 1 হলো কাউন্টারের সবচেয়ে কাছের জোন।'),
                    t('A rack can be assigned only to a Spare Parts, Lubricants or Accessories category. The assignment is a plan : it never blocks placing an item by hand.', 'র‍্যাক শুধু Spare Parts, Lubricants বা Accessories ক্যাটাগরিতে অ্যাসাইন হয়। অ্যাসাইনমেন্ট একটি পরিকল্পনা : হাতে আইটেম বসাতে বাধা দেয় না।'),
                    t('Shelves or bins that hold an item cannot be removed : move the item first.', 'আইটেম থাকা শেলফ বা বিন কমানো যায় না : আগে আইটেম সরান।'),
                    t('A rack with items on it is not deleted. A zone used by a rack is not deleted.', 'আইটেম থাকা র‍্যাক মোছা যায় না। র‍্যাকে ব্যবহৃত জোন মোছা যায় না।'),
                    t('Restore brings back the most recently deleted rack or zone.', 'Restore সর্বশেষ মোছা র‍্যাক বা জোন ফিরিয়ে আনে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is setup. No stock moves.', 'কিছু নয় : এটি সেটআপ। স্টক নড়ে না।')
                ]
            },

            //===================================================
            // 2. Opening Stock
            //===================================================
            {
                key:'opening-stock',

                icon:'fas fa-boxes-stacked',

                art:'warehouses',

                title:t('Opening Stock', 'ওপেনিং স্টক (Opening Stock)'),

                where:'Inventory Management > Store Setup > Opening Stock',

                summary:t(
                    'The stock already in a warehouse when the system starts, at its cost. One document is one branch, one warehouse and one product type. Its number starts with OS.',
                    'সিস্টেম চালুর সময় ওয়্যারহাউসে থাকা স্টক, তার কস্টে। একটি ডকুমেন্ট = একটি শাখা, একটি ওয়্যারহাউস ও একটি প্রোডাক্ট টাইপ। নম্বর শুরু হয় OS দিয়ে।'),

                steps:
                [
                    t('Open Opening Stock and press Add. Pick the Branch, the Opening Date, the Product Type and the Warehouse.', 'Opening Stock খুলে Add চাপুন। Branch, Opening Date, Product Type ও Warehouse বাছুন।'),
                    t('Spare parts and accessories : pick the Cost Basis (Unit Cost (typed) or MRP less Margin %). Motor bikes : pick the Supplier (price card).', 'স্পেয়ার পার্টস ও অ্যাক্সেসরিজ : Cost Basis বাছুন (Unit Cost (typed) বা MRP less Margin %)। মোটর বাইক : Supplier (price card) বাছুন।'),
                    t('Add each product with its Quantity, Unit Cost and MRP; for parts and accessories also the Rack, Shelf and Bin (optional).', 'প্রতিটি প্রোডাক্ট Quantity, Unit Cost ও MRP-সহ যোগ করুন; পার্টস ও অ্যাক্সেসরিজে Rack, Shelf ও Bin-ও (ঐচ্ছিক)।'),
                    t('Motor bikes : press the bikes button on the line and enter every bike in the Unit Desk (Chassis No, Engine No, Key No, Battery No).', 'মোটর বাইক : লাইনের বাইক বোতাম চেপে Unit Desk-এ প্রতিটি বাইক দিন (Chassis No, Engine No, Key No, Battery No)।'),
                    t('Press Save to keep a draft, or Post when the count is final.', 'ড্রাফট রাখতে Save চাপুন, অথবা গণনা চূড়ান্ত হলে Post চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; type buttons All Types, Motor Bikes, Spare Parts & Lubricants, Accessories; status filter; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; তারিখের পরিসর; টাইপ বোতাম All Types, Motor Bikes, Spare Parts & Lubricants, Accessories; অবস্থার ফিল্টার; সারি View, Edit, Delete।'),
                    t('Save, Update : a draft. Need Add and Update.', 'Save, Update : ড্রাফট। Add ও Update অনুমতি লাগে।'),
                    t('Post : on a new document or a Draft. Needs Post.', 'Post : নতুন ডকুমেন্ট বা Draft-এ। Post অনুমতি লাগে।'),
                    t('Delete : on a Draft only. Needs Delete. Restore brings back the most recently deleted draft.', 'Delete : শুধু Draft-এ। Delete অনুমতি লাগে। Restore সর্বশেষ মোছা ড্রাফট ফেরায়।'),
                    t('Cancel : on a Posted document, with a reason. Needs Cancel.', 'Cancel : Posted ডকুমেন্টে, কারণসহ। Cancel অনুমতি লাগে।'),
                    t('Print : Opening Stock Note, on the view page in any status. Needs Print.', 'Print : Opening Stock Note, ভিউ পেজে যেকোনো অবস্থায়। Print অনুমতি লাগে।'),
                    t('Excel Import : Template and Import. Check first; only the good rows are loaded.', 'Excel Import : Template ও Import। আগে Check করুন; শুধু ঠিক সারিগুলো লোড হয়।')
                ],

                rules:
                [
                    t('Statuses : Draft, Posted, Cancelled. Only a Draft is edited or deleted. A Cancelled one is never posted again.', 'অবস্থা : Draft, Posted, Cancelled। শুধু Draft এডিট বা মোছা যায়। Cancelled আর কখনো পোস্ট হয় না।'),
                    t('The number is given on the first save (e.g. OS-01-01-01-MB-0001). Branch and Product Type do not change after that.', 'নম্বর প্রথম Save-এ বসে (যেমন OS-01-01-01-MB-0001)। এরপর Branch ও Product Type বদলায় না।'),
                    t('The Opening Date cannot be after today. The Warehouse must be of the Branch.', 'Opening Date আজকের পরে হতে পারে না। Warehouse অবশ্যই Branch-এর হতে হবে।'),
                    t('One line per product. At most 1,000 lines. Bikes are whole numbers; other quantities take up to 2 decimals.', 'প্রতি প্রোডাক্টে একটি লাইন। সর্বোচ্চ ১,০০০ লাইন। বাইক পূর্ণ সংখ্যায়; অন্য পরিমাণে সর্বোচ্চ ২ দশমিক।'),
                    t('MRP is whole taka and is required to post : it is the sale price. For parts and accessories the MRP cannot be below the cost.', 'MRP পূর্ণ টাকায় এবং পোস্টে আবশ্যক : এটিই বিক্রয়মূল্য। পার্টস ও অ্যাক্সেসরিজে MRP কস্টের নিচে হতে পারে না।'),
                    t('Motor bikes : the MRP comes from the supplier\'s posted price card. The cost cannot be below the card DP. No price card on the date : post it first on Product Pricing - Motor Bikes.', 'মোটর বাইক : MRP সাপ্লায়ারের পোস্ট করা প্রাইস কার্ড থেকে আসে। কস্ট কার্ডের DP-র নিচে হতে পারে না। ওই তারিখে প্রাইস কার্ড না থাকলে : আগে Product Pricing - Motor Bikes-এ পোস্ট করুন।'),
                    t('To post, every bike needs its Chassis No and Engine No. No number can be on two bikes.', 'পোস্টের জন্য প্রতিটি বাইকের Chassis No ও Engine No লাগে। একই নম্বর দুই বাইকে হতে পারে না।'),
                    t('To post, each product needs its Inventory ledger. A draft can be saved without it.', 'পোস্টের জন্য প্রতিটি প্রোডাক্টের Inventory লেজার লাগে। এটি ছাড়া ড্রাফট Save করা যায়।'),
                    t('Post : the stock is on hand at once, each line as one batch (batch no = the voucher no and the line no). Bikes become In Stock.', 'Post : স্টক সাথে সাথে হাতে আসে, প্রতি লাইন একটি ব্যাচ (ব্যাচ নং = ভাউচার নং ও লাইন নং)। বাইক In Stock হয়।'),
                    t('Cancel : allowed only while all of the stock is still in that warehouse (nothing sold, moved or returned). It cannot be undone.', 'Cancel : পুরো স্টক ওই ওয়্যারহাউসে থাকলেই হয় (কিছু বিক্রি, স্থানান্তর বা ফেরত হয়নি)। এটি ফেরানো যায় না।')
                ],

                switches:
                [
                    t('Inventory Configuration > Lock Opening Stock Ledger : ON = the Credit Ledger is always the one of Posting Setup and cannot be changed. OFF = the ledger can be picked on each document.', 'Inventory Configuration > Lock Opening Stock Ledger : ON = Credit Ledger সবসময় Posting Setup-এরটি, বদলানো যায় না। OFF = প্রতি ডকুমেন্টে লেজার বাছা যায়।'),
                    t('Inventory Configuration > Includes Unclaimed VAT (one each for Motor Bikes, Spare Parts & Lubricants, Accessories) : ON = the cost is typed including VAT; the VAT part goes to the VAT Current Account and the stock takes the net cost. OFF = the cost is typed excluding VAT; no VAT entry.', 'Inventory Configuration > Includes Unclaimed VAT (Motor Bikes, Spare Parts & Lubricants, Accessories-এর জন্য আলাদা) : ON = কস্ট VAT-সহ লেখা হয়; VAT অংশ VAT Current Account-এ যায় এবং স্টক নিট কস্ট নেয়। OFF = কস্ট VAT ছাড়া লেখা হয়; VAT এন্ট্রি নেই।'),
                    t('Inventory Configuration > Profit % On Sale Price : ON = the profit % is shown on the net sale price. OFF = on the cost. It only changes what is shown.', 'Inventory Configuration > Profit % On Sale Price : ON = প্রফিট % নিট বিক্রয়মূল্যের ওপর দেখায়। OFF = কস্টের ওপর। এটি শুধু দেখানো বদলায়।'),
                    t('Procurement Configuration > Key & Battery Required : ON = every bike also needs its Key No and Battery No to post. OFF = they are not asked.', 'Procurement Configuration > Key & Battery Required : ON = পোস্টের জন্য প্রতিটি বাইকের Key No ও Battery No-ও লাগে। OFF = এগুলো চাওয়া হয় না।')
                ],

                posts:
                [
                    t('Save : nothing in accounts.', 'Save : হিসাবে কিছু নয়।'),
                    t('Post : a journal on the Opening Date. Debit the Inventory ledger of each product; Debit the VAT Current Account (only when the VAT switch is ON); Credit the Opening Stock ledger of the product type.', 'Post : Opening Date-এ একটি জার্নাল। প্রতিটি প্রোডাক্টের Inventory লেজার ডেবিট; VAT Current Account ডেবিট (শুধু VAT সুইচ ON হলে); প্রোডাক্ট টাইপের Opening Stock লেজার ক্রেডিট।'),
                    t('Motor bikes with a cost above the card DP : Debit the Opening Stock ledger; Credit the Inventory ledger, for the difference.', 'কার্ডের DP-র বেশি কস্টের মোটর বাইক : পার্থক্যের জন্য Opening Stock লেজার ডেবিট; Inventory লেজার ক্রেডিট।'),
                    t('Cancel : the journal is reversed, dated today.', 'Cancel : জার্নাল উল্টে যায়, আজকের তারিখে।')
                ]
            },

            //===================================================
            // 3. Product Receiving
            //===================================================
            {
                key:'product-receiving',

                icon:'fas fa-truck-ramp-box',

                art:'truck',

                title:t('Product Receiving', 'প্রোডাক্ট রিসিভিং (Product Receiving)'),

                where:'Inventory Management > Product Receiving > Motor Bike Receiving / Spare Parts & Lubricants Receiving / Accessories Receiving',

                summary:t(
                    'Goods of a posted purchase invoice are received from In Transit into the warehouse. Numbers start with RCMB, RCSP and RCAC. The print is the Goods Received Note.',
                    'পোস্ট করা পারচেজ ইনভয়েসের মাল In Transit থেকে ওয়্যারহাউসে রিসিভ হয়। নম্বর শুরু হয় RCMB, RCSP ও RCAC দিয়ে। প্রিন্ট হলো Goods Received Note।'),

                steps:
                [
                    t('Open the receiving page of the product type and press Receive (or Waiting to Receive).', 'প্রোডাক্ট টাইপের রিসিভিং পেজ খুলে Receive (বা Waiting to Receive) চাপুন।'),
                    t('Pick the Receiving Date, the Warehouse and the Purchase Invoice.', 'Receiving Date, Warehouse ও Purchase Invoice বাছুন।'),
                    t('Pick each line and give Receive Now (empty = all that is in transit), then press Add. Motor bikes : Add All takes every line.', 'প্রতিটি লাইন বেছে Receive Now দিন (খালি = In Transit-এর পুরোটা), তারপর Add চাপুন। মোটর বাইক : Add All সব লাইন নেয়।'),
                    t('Parts and accessories : pick the Rack, Shelf and Bin of each line. Tick Save this location to keep it as the product\'s place.', 'পার্টস ও অ্যাক্সেসরিজ : প্রতি লাইনের Rack, Shelf ও Bin বাছুন। প্রোডাক্টের জায়গা হিসেবে রাখতে Save this location টিক দিন।'),
                    t('Motor bikes : press the bike button on the line and fill the Unit Desk (Chassis No, Engine No, Key No, Battery No, Year, CKD Docs).', 'মোটর বাইক : লাইনের বাইক বোতাম চেপে Unit Desk পূরণ করুন (Chassis No, Engine No, Key No, Battery No, Year, CKD Docs)।'),
                    t('Press Post. The stock is on hand and the number is given.', 'Post চাপুন। স্টক হাতে আসে এবং নম্বর বসে।')
                ],

                controls:
                [
                    t('List : Receive (needs Add), Refresh, Waiting to Receive (how many purchases wait); date range; status filter All Statuses, Posted, Cancelled; row View.', 'তালিকা : Receive (Add অনুমতি লাগে), Refresh, Waiting to Receive (কতটি পারচেজ অপেক্ষায়); তারিখের পরিসর; অবস্থার ফিল্টার All Statuses, Posted, Cancelled; সারি View।'),
                    t('Form : Post (needs Add), Clear, back arrow. There is no draft, no edit and no delete.', 'ফর্ম : Post (Add অনুমতি লাগে), Clear, ফেরার তীর। ড্রাফট, এডিট বা ডিলিট নেই।'),
                    t('View page : Print (needs Print) and Cancel (needs Cancel, on a Posted receiving made on this page).', 'ভিউ পেজ : Print (Print অনুমতি লাগে) ও Cancel (Cancel অনুমতি লাগে, এই পেজে করা Posted রিসিভিংয়ে)।'),
                    t('Shelf (parts and accessories) : the Product Shelf pop-up to place the lines.', 'Shelf (পার্টস ও অ্যাক্সেসরিজ) : লাইনগুলো বসানোর Product Shelf পপ-আপ।'),
                    t('Accessories Due (Motor Bike Receiving) : receive the supplier\'s free accessories of the purchase; Close Due writes off the rest with a reason.', 'Accessories Due (Motor Bike Receiving) : পারচেজের সাপ্লায়ারের ফ্রি অ্যাক্সেসরিজ রিসিভ; Close Due কারণসহ বাকিটা বন্ধ করে।')
                ],

                rules:
                [
                    t('Only a Posted purchase of your own branch with stock still in transit is offered. The warehouse must be of that branch.', 'শুধু নিজের শাখার, In Transit স্টক থাকা Posted পারচেজ দেখায়। ওয়্যারহাউস অবশ্যই ওই শাখার হতে হবে।'),
                    t('Part receiving is allowed : the rest stays in transit for a later receiving. More than what is in transit is never received.', 'আংশিক রিসিভ করা যায় : বাকিটা পরের রিসিভিংয়ের জন্য In Transit-এ থাকে। In Transit-এর বেশি কখনো রিসিভ হয় না।'),
                    t('The Receiving Date cannot be after today or before the purchase date.', 'Receiving Date আজকের পরে বা পারচেজের তারিখের আগে হতে পারে না।'),
                    t('Bikes are received in whole units, one row per bike. Chassis No and Engine No are always required and cannot be on another bike.', 'বাইক পূর্ণ সংখ্যায় রিসিভ হয়, প্রতি বাইকে একটি সারি। Chassis No ও Engine No সবসময় আবশ্যক এবং অন্য বাইকে থাকতে পারে না।'),
                    t('One item per bin : a bin that holds another item is refused.', 'প্রতি বিনে একটি আইটেম : অন্য আইটেম থাকা বিন নেওয়া হয় না।'),
                    t('There is no short or damage box : write it in Short Notes or Remarks.', 'শর্ট বা ড্যামেজের বক্স নেই : Short Notes বা Remarks-এ লিখুন।'),
                    t('Free accessories are received at zero cost, in whole pieces, never above what is due. Close Due cannot be undone.', 'ফ্রি অ্যাক্সেসরিজ শূন্য কস্টে, পূর্ণ সংখ্যায় রিসিভ হয়, প্রাপ্যের বেশি নয়। Close Due ফেরানো যায় না।'),
                    t('Cancel needs a reason and is allowed only while all of the received stock is still in that warehouse. The stock goes back in transit; the bikes must be entered again.', 'Cancel-এ কারণ লাগে এবং রিসিভ করা পুরো স্টক ওই ওয়্যারহাউসে থাকলেই হয়। স্টক In Transit-এ ফেরে; বাইক আবার এন্ট্রি করতে হয়।'),
                    t('A receiving marked On purchase was made by the purchase itself : it is read only here and is cancelled with its purchase.', 'On purchase চিহ্নিত রিসিভিং পারচেজ নিজেই তৈরি করেছে : এখানে শুধু দেখার, এবং পারচেজের সাথে বাতিল হয়।'),
                    t('A received purchase is not cancelled before its receiving is cancelled. A Purchase Return takes only received stock.', 'রিসিভ হওয়া পারচেজ তার রিসিভিং বাতিলের আগে বাতিল হয় না। Purchase Return শুধু রিসিভ হওয়া স্টক নেয়।')
                ],

                switches:
                [
                    t('Inventory Configuration > Back Dated Receiving (one per receiving page) : ON = the date may be earlier than today, up to the days in Value (empty = any day). OFF = the date must be today.', 'Inventory Configuration > Back Dated Receiving (প্রতি রিসিভিং পেজে আলাদা) : ON = তারিখ আজকের আগে হতে পারে, Value-র দিন পর্যন্ত (খালি = যেকোনো দিন)। OFF = তারিখ আজই হতে হবে।'),
                    t('Inventory Configuration > Shelf Required at Receiving (Spare Parts & Lubricants, Accessories) : ON = every line needs its rack, shelf and bin. OFF = the place is optional.', 'Inventory Configuration > Shelf Required at Receiving (Spare Parts & Lubricants, Accessories) : ON = প্রতি লাইনে র‍্যাক, শেলফ ও বিন লাগে। OFF = জায়গা ঐচ্ছিক।'),
                    t('Procurement Configuration > Key & Battery Required : ON = Key No and Battery No are required for every bike. OFF = they are not shown.', 'Procurement Configuration > Key & Battery Required : ON = প্রতিটি বাইকের Key No ও Battery No আবশ্যক। OFF = এগুলো দেখায় না।'),
                    t('Procurement Configuration > Unique Key No / Unique Battery No : ON = the same number is refused on two bikes. OFF = it may repeat.', 'Procurement Configuration > Unique Key No / Unique Battery No : ON = একই নম্বর দুই বাইকে নেওয়া হয় না। OFF = পুনরাবৃত্তি হতে পারে।'),
                    t('Procurement Configuration > Products Received on Purchase : ON = posting the purchase puts the stock on hand and makes the receiving by itself. OFF = the goods stay in transit until Product Receiving.', 'Procurement Configuration > Products Received on Purchase : ON = পারচেজ পোস্ট করলেই স্টক হাতে আসে এবং রিসিভিং নিজে তৈরি হয়। OFF = Product Receiving পর্যন্ত মাল In Transit-এ থাকে।')
                ],

                posts:
                [
                    t('Nothing in accounts. The purchase invoice already posted the stock value.', 'হিসাবে কিছু নয়। পারচেজ ইনভয়েস আগেই স্টকের মূল্য পোস্ট করেছে।')
                ]
            },

            //===================================================
            // 4. Product Pricing - Motor Bikes
            //===================================================
            {
                key:'product-pricing-motor-bikes',

                icon:'fas fa-motorcycle',

                art:'bike',

                title:t('Price Card of the Motor Bikes', 'মোটর বাইকের প্রাইস কার্ড (Product Pricing - Motor Bikes)'),

                where:'Inventory Management > Product Pricing > Product Pricing - Motor Bikes',

                summary:t(
                    'The supplier\'s price card : the DP and the MRP of each model from a date. One current card per supplier. Its number starts with PC-MB.',
                    'সাপ্লায়ারের প্রাইস কার্ড : একটি তারিখ থেকে প্রতি মডেলের DP ও MRP। প্রতি সাপ্লায়ারে একটি চলতি কার্ড। নম্বর শুরু হয় PC-MB দিয়ে।'),

                steps:
                [
                    t('Open Product Pricing - Motor Bikes and press Add.', 'Product Pricing - Motor Bikes খুলে Add চাপুন।'),
                    t('Pick the Supplier and the Effective From date. The supplier\'s current card is loaded to start from.', 'Supplier ও Effective From তারিখ বাছুন। শুরু করার জন্য সাপ্লায়ারের চলতি কার্ড লোড হয়।'),
                    t('Add the models (Add a model, Load Current Card or Add All Models).', 'মডেল যোগ করুন (Add a model, Load Current Card বা Add All Models)।'),
                    t('Type the DP and the MRP of each model. A colour can have its own price.', 'প্রতি মডেলের DP ও MRP লিখুন। কোনো রঙের আলাদা দাম থাকতে পারে।'),
                    t('Press Save for a draft, then Post. The card replaces the earlier card of the supplier as a whole.', 'ড্রাফটের জন্য Save, তারপর Post চাপুন। কার্ডটি সাপ্লায়ারের আগের কার্ডকে পুরোপুরি প্রতিস্থাপন করে।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; status filter All Statuses, In Force, Draft, Posted, Superseded, Cancelled; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; তারিখের পরিসর; অবস্থার ফিল্টার All Statuses, In Force, Draft, Posted, Superseded, Cancelled; সারি View, Edit, Delete।'),
                    t('Save, Update, Delete : a Draft only. Need Add, Update, Delete.', 'Save, Update, Delete : শুধু Draft। Add, Update, Delete অনুমতি লাগে।'),
                    t('Post : on a Draft. Needs Post.', 'Post : Draft-এ। Post অনুমতি লাগে।'),
                    t('Cancel : on a Posted card, with a reason of at least 5 characters. Needs Cancel.', 'Cancel : Posted কার্ডে, কমপক্ষে ৫ অক্ষরের কারণসহ। Cancel অনুমতি লাগে।'),
                    t('Print : Price Card, on the view page.', 'Print : Price Card, ভিউ পেজে।')
                ],

                rules:
                [
                    t('DP and MRP are whole taka, above 0. Only these two are typed; the rest is worked out.', 'DP ও MRP পূর্ণ টাকায়, ০-র বেশি। শুধু এই দুটি লেখা হয়; বাকি হিসাব হয়।'),
                    t('One price per model for all colours, unless a colour has its own. The card is for the whole company, not per branch.', 'সব রঙে প্রতি মডেলের এক দাম, যদি না কোনো রঙের আলাদা থাকে। কার্ড পুরো কোম্পানির, শাখাভিত্তিক নয়।'),
                    t('A card holds at most 500 lines. A model is on the card once.', 'এক কার্ডে সর্বোচ্চ ৫০০ লাইন। এক মডেল কার্ডে একবার।'),
                    t('A new card must have its Effective From after the Effective From of the supplier\'s current card.', 'নতুন কার্ডের Effective From সাপ্লায়ারের চলতি কার্ডের Effective From-এর পরে হতে হবে।'),
                    t('A model left off the new card has no DP from that supplier from that date.', 'নতুন কার্ডে বাদ পড়া মডেলের ওই তারিখ থেকে ওই সাপ্লায়ারের DP থাকে না।'),
                    t('A Posted card is never edited : add a new card for new prices.', 'Posted কার্ড কখনো এডিট হয় না : নতুন দামের জন্য নতুন কার্ড যোগ করুন।'),
                    t('Cancel is refused when a newer card replaced it, or when a purchase invoice or an opening stock is priced by it.', 'নতুন কার্ড এটিকে প্রতিস্থাপন করলে, বা কোনো পারচেজ ইনভয়েস বা ওপেনিং স্টক এর দামে হলে Cancel হয় না।'),
                    t('The card gives the MRP on Sales Invoice - MB and the DP on the purchase of bikes and on Opening Stock. A bike without a card cannot be purchased.', 'কার্ড Sales Invoice - MB-তে MRP এবং বাইক পারচেজ ও Opening Stock-এ DP দেয়। কার্ড ছাড়া বাইক কেনা যায় না।'),
                    t('Warnings such as MRP below the last cost are shown but do not stop the save.', 'MRP শেষ কস্টের নিচে-জাতীয় সতর্কতা দেখায়, তবে Save আটকায় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts. No stock moves.', 'হিসাবে কিছু নয়। স্টক নড়ে না।')
                ]
            },

            //===================================================
            // 5. Product Pricing - Spare Parts / Accessories
            //===================================================
            {
                key:'product-pricing-parts-accessories',

                icon:'fas fa-tags',

                art:'parts',

                title:t('Pricing of Spare Parts and Accessories', 'স্পেয়ার পার্টস ও অ্যাক্সেসরিজের দাম (Product Pricing)'),

                where:'Inventory Management > Product Pricing > Product Pricing - Spare Parts / Product Pricing - Accessories',

                summary:t(
                    'A Price Change puts the MRP (the sale price, VAT inclusive) on the stock batches. A batch with no MRP cannot be sold. Numbers start with PC-SP and PC-AC.',
                    'Price Change স্টক ব্যাচে MRP (বিক্রয়মূল্য, VAT-সহ) বসায়। MRP ছাড়া ব্যাচ বিক্রি করা যায় না। নম্বর শুরু হয় PC-SP ও PC-AC দিয়ে।'),

                steps:
                [
                    t('Open the page and press Add. Pick the Effective Date and the Receiving Type.', 'পেজ খুলে Add চাপুন। Effective Date ও Receiving Type বাছুন।'),
                    t('New Pricing (purchase invoice) : pick the Purchase Invoice. Set the Pricing Basis (Profit on Cost or Margin on MRP) and its %, tick the lines and check each New MRP.', 'New Pricing (purchase invoice) : Purchase Invoice বাছুন। Pricing Basis (Profit on Cost বা Margin on MRP) ও তার % দিন, লাইনে টিক দিন এবং প্রতিটি New MRP দেখে নিন।'),
                    t('Repricing (by product) : pick the product, type the New MRP and press Add. Or use Add All or Excel Import.', 'Repricing (by product) : প্রোডাক্ট বেছে New MRP লিখে Add চাপুন। অথবা Add All বা Excel Import ব্যবহার করুন।'),
                    t('Press Save for a draft, then Post. The batches sell at the new MRP at once.', 'ড্রাফটের জন্য Save, তারপর Post চাপুন। ব্যাচগুলো সাথে সাথে নতুন MRP-তে বিক্রি হয়।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; status filter All Statuses, Draft, Posted, Cancelled; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; তারিখের পরিসর; অবস্থার ফিল্টার All Statuses, Draft, Posted, Cancelled; সারি View, Edit, Delete।'),
                    t('Save, Update, Delete : a Draft only. Need Add, Update, Delete.', 'Save, Update, Delete : শুধু Draft। Add, Update, Delete অনুমতি লাগে।'),
                    t('Post : on a Draft. Needs Post. Cancel : on a Posted one, with a reason. Needs Cancel.', 'Post : Draft-এ। Post অনুমতি লাগে। Cancel : Posted-এ, কারণসহ। Cancel অনুমতি লাগে।'),
                    t('Apply to all lines, Apply Last MRP : fill the New MRP of every line.', 'Apply to all lines, Apply Last MRP : সব লাইনের New MRP বসায়।'),
                    t('Exclude Zero Stock, Exclude Never Priced : narrow Add All on Repricing.', 'Exclude Zero Stock, Exclude Never Priced : Repricing-এ Add All সীমিত করে।'),
                    t('Print : Price Change Note, on the view page. Needs Print.', 'Print : Price Change Note, ভিউ পেজে। Print অনুমতি লাগে।')
                ],

                rules:
                [
                    t('The Receiving Type is fixed after the first save.', 'প্রথম Save-এর পরে Receiving Type বদলায় না।'),
                    t('New Pricing lists only the received, still unpriced lines of one Posted purchase. A line not received yet is priced after its receiving.', 'New Pricing শুধু একটি Posted পারচেজের রিসিভ হওয়া, দাম না বসা লাইন দেখায়। রিসিভ না হওয়া লাইনের দাম রিসিভিংয়ের পরে বসে।'),
                    t('The calculated MRP is rounded up to whole taka. Profit % is 0 to below 1,000; margin % is 0 to below 100.', 'হিসাব করা MRP ওপরের পূর্ণ টাকায় যায়। Profit % ০ থেকে ১,০০০-এর নিচে; Margin % ০ থেকে ১০০-এর নিচে।'),
                    t('The MRP cannot be below the cost of the batch. One product takes one new MRP in a document.', 'MRP ব্যাচের কস্টের নিচে হতে পারে না। এক ডকুমেন্টে এক প্রোডাক্টের একটিই নতুন MRP।'),
                    t('A free (zero cost) batch has no calculated MRP : type its New MRP.', 'ফ্রি (শূন্য কস্ট) ব্যাচের হিসাব করা MRP নেই : New MRP লিখে দিন।'),
                    t('Repricing : a batch takes the new MRP only when its cost is not above it. When no batch takes it, only the declared price of the product changes.', 'Repricing : ব্যাচের কস্ট নতুন MRP-র বেশি না হলেই ব্যাচ তা নেয়। কোনো ব্যাচ না নিলে শুধু প্রোডাক্টের ঘোষিত দাম বদলায়।'),
                    t('At most 2,000 batches on one price change.', 'এক Price Change-এ সর্বোচ্চ ২,০০০ ব্যাচ।'),
                    t('Cancel : every batch gets back the MRP it had. Refused when a later price change changed one of these batches : cancel that one first.', 'Cancel : প্রতিটি ব্যাচ আগের MRP ফিরে পায়। পরের কোনো Price Change এই ব্যাচ বদলালে হয় না : আগে সেটি Cancel করুন।')
                ],

                switches:
                [
                    t('Inventory Configuration > Pricing Grid MRP Editable : ON = the New MRP on the grid can be typed over. OFF = the New MRP is the calculated one.', 'Inventory Configuration > Pricing Grid MRP Editable : ON = গ্রিডে New MRP বদলে লেখা যায়। OFF = New MRP হিসাব করা মানই থাকে।'),
                    t('Inventory Configuration > Raise Old Stock to a Higher New MRP : ON = on posting a New Pricing, older batches of the same products with a lower MRP are raised too. OFF = only the batches on the document.', 'Inventory Configuration > Raise Old Stock to a Higher New MRP : ON = New Pricing পোস্টে একই প্রোডাক্টের কম MRP-র পুরোনো ব্যাচও বাড়ে। OFF = শুধু ডকুমেন্টের ব্যাচ।'),
                    t('Inventory Configuration > Price Reduction Applies to All Stock : ON = the stock takes the price up or down. OFF = on a reduction the stock keeps its MRP.', 'Inventory Configuration > Price Reduction Applies to All Stock : ON = স্টক দাম বাড়া বা কমা দুটোই নেয়। OFF = দাম কমলে স্টক তার MRP রাখে।'),
                    t('Inventory Configuration > Profit % On Sale Price : ON = the % is a margin on the net sale price. OFF = a profit on the cost.', 'Inventory Configuration > Profit % On Sale Price : ON = % হলো নিট বিক্রয়মূল্যের ওপর মার্জিন। OFF = কস্টের ওপর প্রফিট।')
                ],

                posts:
                [
                    t('Nothing in accounts. The stock stays at its cost; only the MRP of the batches changes.', 'হিসাবে কিছু নয়। স্টক তার কস্টেই থাকে; শুধু ব্যাচের MRP বদলায়।')
                ]
            },

            //===================================================
            // 6. Barcode & Label
            //===================================================
            {
                key:'barcode-label',

                icon:'fas fa-barcode',

                art:'pos',

                title:t('Barcode & Label', 'বারকোড ও লেবেল (Barcode & Label)'),

                where:'Inventory Management > Barcode & Label > Barcode & Label - Motor Bikes / Spare Parts / Accessories',

                summary:t(
                    'Barcode stickers of the stock batches of parts and accessories, and one hang-tag per motor bike. Nothing is saved as a document.',
                    'পার্টস ও অ্যাক্সেসরিজের স্টক ব্যাচের বারকোড স্টিকার, এবং প্রতি মোটর বাইকে একটি হ্যাং-ট্যাগ। ডকুমেন্ট হিসেবে কিছু Save হয় না।'),

                steps:
                [
                    t('Open the page of the product type.', 'প্রোডাক্ট টাইপের পেজ খুলুন।'),
                    t('Load the rows from a Price Change, a Purchase / Receiving, Products or Stock.', 'Price Change, Purchase / Receiving, Products বা Stock থেকে সারি লোড করুন।'),
                    t('Tick the rows and give the number of Labels (Copies for bikes).', 'সারিতে টিক দিন এবং Labels-এর সংখ্যা দিন (বাইকে Copies)।'),
                    t('Pick the Paper and what the label shows, then press Preview.', 'Paper ও লেবেলে কী দেখাবে তা বেছে Preview চাপুন।'),
                    t('Press Print.', 'Print চাপুন।')
                ],

                controls:
                [
                    t('Preview, Print (needs Print), Clear.', 'Preview, Print (Print অনুমতি লাগে), Clear।'),
                    t('Label bar : MRP, Name, Part no, Brand, Batch no, Date, Cut lines; for bikes Key no, Battery no and the design Classic or Premium. Defaults goes back to the configuration.', 'লেবেল বার : MRP, Name, Part no, Brand, Batch no, Date, Cut lines; বাইকে Key no, Battery no ও ডিজাইন Classic বা Premium। Defaults কনফিগারেশনে ফেরায়।'),
                    t('Label Preview : Paper, Start at (a part-used sheet), Shift X and Shift Y, Codes (Barcode or QR code).', 'Label Preview : Paper, Start at (আংশিক ব্যবহৃত শিট), Shift X ও Shift Y, Codes (Barcode বা QR code)।')
                ],

                rules:
                [
                    t('Price first : a batch with no MRP, or a bike with no price card today, shows Unpriced and is left out of the print.', 'আগে দাম : MRP ছাড়া ব্যাচ, বা আজ প্রাইস কার্ড ছাড়া বাইক Unpriced দেখায় এবং প্রিন্টে বাদ পড়ে।'),
                    t('Only a Posted price change or a Posted purchase loads labels.', 'শুধু Posted Price Change বা Posted পারচেজ থেকে লেবেল লোড হয়।'),
                    t('All pieces of one batch carry the same barcode. It is made by the system and cannot be typed.', 'এক ব্যাচের সব পিসে একই বারকোড। এটি সিস্টেম তৈরি করে, লেখা যায় না।'),
                    t('At most 1,000 labels per row and 5,000 labels in one print.', 'প্রতি সারিতে সর্বোচ্চ ১,০০০ এবং এক প্রিন্টে সর্বোচ্চ ৫,০০০ লেবেল।'),
                    t('Papers for stickers : A4 3 x 8, A4 4 x 10, A4 5 x 13, thermal roll 38 x 25 mm and 50 x 25 mm. Bikes : hang-tag, 4 per A4.', 'স্টিকারের কাগজ : A4 3 x 8, A4 4 x 10, A4 5 x 13, থার্মাল রোল 38 x 25 mm ও 50 x 25 mm। বাইক : হ্যাং-ট্যাগ, প্রতি A4-এ ৪টি।'),
                    t('Sold and returned bikes get no hang-tag.', 'বিক্রি হওয়া ও ফেরত বাইকের হ্যাং-ট্যাগ হয় না।'),
                    t('The print opens in a new browser tab : pop-ups must be allowed. The same labels can be printed again.', 'প্রিন্ট ব্রাউজারের নতুন ট্যাবে খোলে : পপ-আপ চালু থাকতে হবে। একই লেবেল আবার প্রিন্ট করা যায়।')
                ],

                switches:
                [
                    t('Inventory Configuration > Print MRP on Labels : ON = the MRP is printed (it can be left out for one print). OFF = the MRP is never printed.', 'Inventory Configuration > Print MRP on Labels : ON = MRP প্রিন্ট হয় (এক প্রিন্টে বাদ দেওয়া যায়)। OFF = MRP কখনো প্রিন্ট হয় না।'),
                    t('Inventory Configuration > MRP Text Format on Labels : the text printed with the MRP.', 'Inventory Configuration > MRP Text Format on Labels : MRP-র সাথে প্রিন্ট হওয়া লেখা।'),
                    t('Inventory Configuration > Show Product Name on Labels, Show Part Number on Labels, Show Brand on Labels, Show Batch No on Labels, Show Date on Labels : ON = it is ticked when the page opens. OFF = not ticked.', 'Inventory Configuration > Show Product Name on Labels, Show Part Number on Labels, Show Brand on Labels, Show Batch No on Labels, Show Date on Labels : ON = পেজ খুললে টিক থাকে। OFF = টিক থাকে না।'),
                    t('Inventory Configuration > Brand on Labels As : Name or Logo.', 'Inventory Configuration > Brand on Labels As : Name বা Logo।'),
                    t('Inventory Configuration > Code-128 Barcode on Labels, QR Code on Labels : the code the page starts with. Stickers print one code : QR only when QR is ON and Barcode is OFF.', 'Inventory Configuration > Code-128 Barcode on Labels, QR Code on Labels : পেজ যে কোড দিয়ে শুরু হয়। স্টিকারে একটি কোড প্রিন্ট হয় : QR শুধু QR ON ও Barcode OFF হলে।'),
                    t('Inventory Configuration > Default Label Paper : the paper the page starts with.', 'Inventory Configuration > Default Label Paper : পেজ যে কাগজ দিয়ে শুরু হয়।'),
                    t('Inventory Configuration > Keep Barcode Print History : ON = every Print is recorded. OFF = it is not recorded.', 'Inventory Configuration > Keep Barcode Print History : ON = প্রতিটি Print রেকর্ড হয়। OFF = রেকর্ড হয় না।')
                ],

                posts:
                [
                    t('Nothing in accounts. No stock moves.', 'হিসাবে কিছু নয়। স্টক নড়ে না।')
                ]
            },

            //===================================================
            // 7. Product Transfer
            //===================================================
            {
                key:'product-transfer',

                icon:'fas fa-right-left',

                art:'branches',

                title:t('Product Transfer', 'প্রোডাক্ট ট্রান্সফার (Product Transfer)'),

                where:'Inventory Management > Product Transfer > Product Transfer - Motor Bikes / Spare Parts / Accessories',

                summary:t(
                    'Stock moves from one warehouse to another at its batch cost. Inside one branch it moves at once; to another branch it is sent and then received. Numbers start with TRF-MB, TRF-SP and TRF-AC.',
                    'স্টক এক ওয়্যারহাউস থেকে অন্যটিতে ব্যাচ কস্টে যায়। একই শাখায় সাথে সাথে যায়; অন্য শাখায় পাঠানো ও পরে রিসিভ হয়। নম্বর শুরু হয় TRF-MB, TRF-SP ও TRF-AC দিয়ে।'),

                steps:
                [
                    t('Open the page of the product type and press Add. Pick the Transfer Date, the From Warehouse and the To Warehouse.', 'প্রোডাক্ট টাইপের পেজ খুলে Add চাপুন। Transfer Date, From Warehouse ও To Warehouse বাছুন।'),
                    t('Parts and accessories : pick the product, give the Quantity and, if wanted, the Rack, Shelf and Bin in the To warehouse. Press Add.', 'পার্টস ও অ্যাক্সেসরিজ : প্রোডাক্ট বেছে Quantity দিন এবং চাইলে To ওয়্যারহাউসের Rack, Shelf ও Bin। Add চাপুন।'),
                    t('Motor bikes : pick the model and the bike by its chassis, or All bikes of the model. Press Add.', 'মোটর বাইক : মডেল ও চেসিস দিয়ে বাইক বাছুন, অথবা All bikes of the model। Add চাপুন।'),
                    t('Press Save for a draft. Same branch : press Post, the transfer is Completed.', 'ড্রাফটের জন্য Save চাপুন। একই শাখা : Post চাপুন, ট্রান্সফার Completed হয়।'),
                    t('Other branch : press Send, the transfer is In Transit.', 'অন্য শাখা : Send চাপুন, ট্রান্সফার In Transit হয়।'),
                    t('The To branch opens the transfer, gives the Receive Date and presses Receive. The transfer is Received.', 'To শাখা ট্রান্সফার খুলে Receive Date দিয়ে Receive চাপে। ট্রান্সফার Received হয়।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; status filter All Statuses, Draft, In Transit, Completed, Received, Cancelled, Deleted; rows View, Edit, Delete, Restore, Print, History.', 'তালিকা : Add, Refresh, Restore, History; তারিখের পরিসর; অবস্থার ফিল্টার All Statuses, Draft, In Transit, Completed, Received, Cancelled, Deleted; সারি View, Edit, Delete, Restore, Print, History।'),
                    t('Save, Update, Delete : a Draft only. Need Add, Update, Delete.', 'Save, Update, Delete : শুধু Draft। Add, Update, Delete অনুমতি লাগে।'),
                    t('Post or Send : on a new transfer or a Draft. Needs Post.', 'Post বা Send : নতুন ট্রান্সফার বা Draft-এ। Post অনুমতি লাগে।'),
                    t('Receive : on a transfer In Transit, only for a user signed in to the To branch. Needs Receive.', 'Receive : In Transit ট্রান্সফারে, শুধু To শাখায় সাইন-ইন করা ইউজারের জন্য। Receive অনুমতি লাগে।'),
                    t('Cancel : on In Transit, Completed or Received, with a reason of at least 5 characters. Needs Cancel.', 'Cancel : In Transit, Completed বা Received-এ, কমপক্ষে ৫ অক্ষরের কারণসহ। Cancel অনুমতি লাগে।'),
                    t('Journal : shows the journal of a transfer to another branch. Print : Product Transfer Note.', 'Journal : অন্য শাখার ট্রান্সফারের জার্নাল দেখায়। Print : Product Transfer Note।')
                ],

                rules:
                [
                    t('From and To must be different, active warehouses. The From Warehouse is locked once a line is added.', 'From ও To আলাদা, সক্রিয় ওয়্যারহাউস হতে হবে। লাইন যোগ হলে From Warehouse লক হয়।'),
                    t('The branch of the To warehouse must run the business of that product type (Business Configuration).', 'To ওয়্যারহাউসের শাখাকে ওই প্রোডাক্ট টাইপের ব্যবসা চালাতে হবে (Business Configuration)।'),
                    t('Only stock on hand in the From warehouse on the transfer date can go. Parts and accessories go oldest batch first; the batch is not picked.', 'ট্রান্সফারের তারিখে From ওয়্যারহাউসে হাতে থাকা স্টকই যায়। পার্টস ও অ্যাক্সেসরিজে পুরোনো ব্যাচ আগে যায়; ব্যাচ বাছা যায় না।'),
                    t('Bikes are picked by chassis, only those In Stock in the From warehouse. Bikes take no rack.', 'বাইক চেসিস দিয়ে বাছা হয়, শুধু From ওয়্যারহাউসে In Stock থাকা। বাইকের র‍্যাক নেই।'),
                    t('One line per product. At most 500 products on a transfer.', 'প্রতি প্রোডাক্টে একটি লাইন। এক ট্রান্সফারে সর্বোচ্চ ৫০০ প্রোডাক্ট।'),
                    t('A transfer cannot be posted before its Transfer Date.', 'Transfer Date-এর আগে ট্রান্সফার পোস্ট হয় না।'),
                    t('The whole transfer is received at once : no part receive. The Receive Date is not before the Transfer Date and not in the future.', 'পুরো ট্রান্সফার একবারে রিসিভ হয় : আংশিক রিসিভ নেই। Receive Date Transfer Date-এর আগে বা ভবিষ্যতে নয়।'),
                    t('Cancel In Transit : the stock goes back on hand in the From warehouse.', 'In Transit Cancel : স্টক From ওয়্যারহাউসে হাতে ফেরে।'),
                    t('Cancel Completed or Received : only while every quantity and every bike is still in the To warehouse. A cancelled transfer is not restored.', 'Completed বা Received Cancel : প্রতিটি পরিমাণ ও বাইক To ওয়্যারহাউসে থাকলেই হয়। বাতিল ট্রান্সফার ফেরানো যায় না।')
                ],

                switches:
                [
                    t('Inventory Configuration > Gift Stock at Showrooms : ON = accessories may also go to showrooms to give with bikes (a branch with a Gifts Only Accessories grant takes any accessory; a branch running Motor Bikes takes free accessories only). OFF = accessories go only between branches running the Accessories line.', 'Inventory Configuration > Gift Stock at Showrooms : ON = বাইকের সাথে দেওয়ার জন্য অ্যাক্সেসরিজ শোরুমেও যেতে পারে (Gifts Only Accessories গ্র্যান্ট থাকা শাখা যেকোনো অ্যাক্সেসরি নেয়; Motor Bikes চালানো শাখা শুধু ফ্রি অ্যাক্সেসরিজ)। OFF = অ্যাক্সেসরিজ শুধু Accessories লাইন চালানো শাখার মধ্যে যায়।')
                ],

                posts:
                [
                    t('Same branch (Post) : nothing in accounts.', 'একই শাখা (Post) : হিসাবে কিছু নয়।'),
                    t('Send to another branch, in the To branch : Debit the Inventory ledger; Credit the Inter-Branch Current Account.', 'অন্য শাখায় Send, To শাখায় : Inventory লেজার ডেবিট; Inter-Branch Current Account ক্রেডিট।'),
                    t('Send to another branch, in the From branch : Debit the Inter-Branch Current Account; Credit the Inventory ledger.', 'অন্য শাখায় Send, From শাখায় : Inter-Branch Current Account ডেবিট; Inventory লেজার ক্রেডিট।'),
                    t('Receive : nothing in accounts. Cancel : the journal is reversed, dated today.', 'Receive : হিসাবে কিছু নয়। Cancel : জার্নাল উল্টে যায়, আজকের তারিখে।')
                ]
            },

            //===================================================
            // 8. Mass Storing
            //===================================================
            {
                key:'mass-storing',

                icon:'fas fa-dolly',

                art:'workspace',

                title:t('Mass Storing', 'ম্যাস স্টোরিং (Mass Storing)'),

                where:'Inventory Management > Mass Storing > Mass Storing - Spare Parts / Mass Storing - Accessories',

                inFlow:false,

                summary:t(
                    'Many products are placed on rack, shelf and bin of one warehouse in one document. Location only : no quantity changes. Numbers start with MST-SP and MST-AC.',
                    'এক ডকুমেন্টে এক ওয়্যারহাউসের র‍্যাক, শেলফ ও বিনে অনেক প্রোডাক্ট বসানো হয়। শুধু জায়গা : পরিমাণ বদলায় না। নম্বর শুরু হয় MST-SP ও MST-AC দিয়ে।'),

                steps:
                [
                    t('Open the page and press Add. Pick the Date and the Warehouse.', 'পেজ খুলে Add চাপুন। Date ও Warehouse বাছুন।'),
                    t('Add Products : pick the Category and the Sub Categories and press Add.', 'Add Products : Category ও Sub Categories বেছে Add চাপুন।'),
                    t('Allocate : pick Allocate by Zone, Rack or Bin and press Allocate. Or pick the New Rack, New Shelf and New Bin of a row by hand.', 'Allocate : Allocate by Zone, Rack বা Bin বেছে Allocate চাপুন। অথবা সারির New Rack, New Shelf ও New Bin হাতে বাছুন।'),
                    t('Check the result on Rack Overview.', 'Rack Overview-এ ফল দেখে নিন।'),
                    t('Press Save for a draft, then Post. Every location is applied in the warehouse.', 'ড্রাফটের জন্য Save, তারপর Post চাপুন। প্রতিটি জায়গা ওয়্যারহাউসে কার্যকর হয়।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; status filter All Statuses, Draft, Posted, Cancelled, Deleted; rows View, Edit, Delete, Restore, Print, History.', 'তালিকা : Add, Refresh, Restore, History; তারিখের পরিসর; অবস্থার ফিল্টার All Statuses, Draft, Posted, Cancelled, Deleted; সারি View, Edit, Delete, Restore, Print, History।'),
                    t('Save, Update, Delete : a Draft only. Post needs Post. Cancel : on a Posted one, with a reason of at least 5 characters; needs Cancel.', 'Save, Update, Delete : শুধু Draft। Post-এ Post অনুমতি লাগে। Cancel : Posted-এ, কমপক্ষে ৫ অক্ষরের কারণসহ; Cancel অনুমতি লাগে।'),
                    t('Include without stock, Unplaced only : narrow what Add brings.', 'Include without stock, Unplaced only : Add যা আনে তা সীমিত করে।'),
                    t('Follow rack plan : On = a product goes only to a rack whose assignment fits its category. Off = the racks are filled in order.', 'Follow rack plan : On = প্রোডাক্ট শুধু তার ক্যাটাগরির সাথে মেলা র‍্যাকে যায়। Off = র‍্যাক ক্রমানুসারে ভরে।'),
                    t('Reset allocation, Rack Overview (with its own Print of the shelf map), Print : Mass Storing Note.', 'Reset allocation, Rack Overview (শেলফ ম্যাপের নিজস্ব Print-সহ), Print : Mass Storing Note।')
                ],

                rules:
                [
                    t('One item per bin. A bin is free when it is empty or when its item moves away in the same document.', 'প্রতি বিনে একটি আইটেম। বিন খালি হলে বা তার আইটেম একই ডকুমেন্টে সরে গেলে বিন ফ্রি।'),
                    t('The Warehouse is locked once a change is on the grid. Only changed rows are saved; at least one location must change.', 'গ্রিডে পরিবর্তন এলে Warehouse লক হয়। শুধু বদলানো সারি Save হয়; কমপক্ষে একটি জায়গা বদলাতে হবে।'),
                    t('Fast moving products are placed first, on the prime shelves of the nearest zone.', 'দ্রুত চলা প্রোডাক্ট আগে বসে, কাছের জোনের প্রাইম শেলফে।'),
                    t('Unplaced (clear the location) takes a product off its bin.', 'Unplaced (clear the location) প্রোডাক্টকে তার বিন থেকে সরায়।'),
                    t('At most 2,000 products on one document. Motor bikes are not shelved.', 'এক ডকুমেন্টে সর্বোচ্চ ২,০০০ প্রোডাক্ট। মোটর বাইক শেলফে রাখা হয় না।'),
                    t('A Draft changes no location. Post applies all of them at once.', 'Draft কোনো জায়গা বদলায় না। Post সবগুলো একসাথে কার্যকর করে।'),
                    t('Cancel puts every product back to its previous place, all or nothing. Refused when a place changed since, or an old bin now holds another item.', 'Cancel প্রতিটি প্রোডাক্টকে আগের জায়গায় ফেরায়, সব অথবা কিছুই নয়। এরপর জায়গা বদলালে বা পুরোনো বিনে অন্য আইটেম থাকলে হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts. No quantity changes.', 'হিসাবে কিছু নয়। পরিমাণ বদলায় না।')
                ]
            },

            //===================================================
            // 9. Price & Stock Adjustment
            //===================================================
            {
                key:'price-stock-adjustment',

                icon:'fas fa-scale-balanced',

                art:'accounts',

                title:t('Price & Stock Adjustment', 'প্রাইস ও স্টক অ্যাডজাস্টমেন্ট (Price & Stock Adjustment)'),

                where:'Inventory Management > Price & Stock Adjustment > Price & Stock Adjustment - Motor Bikes / Spare Parts / Accessories',

                inFlow:false,

                summary:t(
                    'A price circular of the supplier : the new MRP is set and the value of the stock on hand on the cut-off date is revalued. No quantity changes. Numbers start with PA-MB, PA-SP and PA-AC.',
                    'সাপ্লায়ারের প্রাইস সার্কুলার : নতুন MRP বসে এবং কাট-অফ তারিখে হাতে থাকা স্টকের মূল্য পুনর্মূল্যায়ন হয়। পরিমাণ বদলায় না। নম্বর শুরু হয় PA-MB, PA-SP ও PA-AC দিয়ে।'),

                steps:
                [
                    t('Open the page and press Add. Give the Circular Ref, the Circular Date and the Cut-off Date.', 'পেজ খুলে Add চাপুন। Circular Ref, Circular Date ও Cut-off Date দিন।'),
                    t('Add the products (or Add All of a brand) and type each New MRP. Motor bikes take the MRP of the price card.', 'প্রোডাক্ট যোগ করুন (বা ব্র্যান্ডের Add All) এবং প্রতিটির New MRP লিখুন। মোটর বাইক প্রাইস কার্ডের MRP নেয়।'),
                    t('Press Evaluate. Check the Increase, the Reduction and the Net.', 'Evaluate চাপুন। Increase, Reduction ও Net দেখে নিন।'),
                    t('For each supplier pick where the increase goes (Supplier, Reserve or Income) and where the reduction goes (Supplier or Expense).', 'প্রতি সাপ্লায়ারে বাছুন বৃদ্ধি কোথায় যাবে (Supplier, Reserve বা Income) এবং হ্রাস কোথায় যাবে (Supplier বা Expense)।'),
                    t('Press Save for a draft, then Post on or after the cut-off date.', 'ড্রাফটের জন্য Save, তারপর কাট-অফ তারিখে বা পরে Post চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; date range; status filter All Statuses, Draft, Posted, Cancelled, Deleted; rows View, Edit, Delete, Restore, Print, History.', 'তালিকা : Add, Refresh, Restore, History; তারিখের পরিসর; অবস্থার ফিল্টার All Statuses, Draft, Posted, Cancelled, Deleted; সারি View, Edit, Delete, Restore, Print, History।'),
                    t('Evaluate, Re-evaluate : work out the stock on the cut-off date. Journal : a preview.', 'Evaluate, Re-evaluate : কাট-অফ তারিখের স্টক হিসাব করে। Journal : প্রিভিউ।'),
                    t('Save, Update, Delete : a Draft only. Post needs Post. Cancel : on a Posted one, with a reason of at least 5 characters; needs Cancel.', 'Save, Update, Delete : শুধু Draft। Post-এ Post অনুমতি লাগে। Cancel : Posted-এ, কমপক্ষে ৫ অক্ষরের কারণসহ; Cancel অনুমতি লাগে।'),
                    t('Print : Price Adjustment Note.', 'Print : Price Adjustment Note।')
                ],

                rules:
                [
                    t('The new MRP is whole taka and must differ from the last MRP. A product is on the list once; at most 2,000 products.', 'নতুন MRP পূর্ণ টাকায় এবং শেষ MRP থেকে আলাদা হতে হবে। এক প্রোডাক্ট তালিকায় একবার; সর্বোচ্চ ২,০০০ প্রোডাক্ট।'),
                    t('Evaluate before saving. After a change of products, MRP or Cut-off Date, press Evaluate again.', 'Save-এর আগে Evaluate করুন। প্রোডাক্ট, MRP বা Cut-off Date বদলালে আবার Evaluate চাপুন।'),
                    t('Parts and accessories : only batches already priced are revalued. A product with no such stock is Price only.', 'পার্টস ও অ্যাক্সেসরিজ : শুধু দাম বসা ব্যাচ পুনর্মূল্যায়ন হয়। এমন স্টক না থাকলে প্রোডাক্ট Price only।'),
                    t('Motor bikes : a posted price card must exist on the cut-off date.', 'মোটর বাইক : কাট-অফ তারিখে পোস্ট করা প্রাইস কার্ড থাকতে হবে।'),
                    t('Stock with no supplier (opening stock) : the increase is kept as Reserve or Income, the reduction as Expense.', 'সাপ্লায়ার ছাড়া স্টক (ওপেনিং স্টক) : বৃদ্ধি Reserve বা Income, হ্রাস Expense হিসেবে যায়।'),
                    t('It cannot be posted before the cut-off date. On Post the batches still in stock take the new MRP at once.', 'কাট-অফ তারিখের আগে পোস্ট হয় না। Post-এ স্টকে থাকা ব্যাচ সাথে সাথে নতুন MRP নেয়।'),
                    t('The document belongs to your login branch; its journal goes to that branch.', 'ডকুমেন্ট আপনার লগইন শাখার; জার্নাল ওই শাখায় যায়।'),
                    t('Cancel : the journal is reversed and every batch gets its earlier MRP. Refused once a sale has used part of it, or a later price change touched a batch.', 'Cancel : জার্নাল উল্টে যায় এবং প্রতিটি ব্যাচ আগের MRP পায়। কোনো বিক্রি এর অংশ ব্যবহার করলে, বা পরের Price Change কোনো ব্যাচ ছুঁলে হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Increase : Debit Stock Price Adjustment; Credit the supplier, or Price Increase Reserve, or Price Increase Income.', 'বৃদ্ধি : Stock Price Adjustment ডেবিট; সাপ্লায়ার, বা Price Increase Reserve, বা Price Increase Income ক্রেডিট।'),
                    t('Reduction : Debit the supplier or Price Reduction Expense; Credit Stock Price Adjustment.', 'হ্রাস : সাপ্লায়ার বা Price Reduction Expense ডেবিট; Stock Price Adjustment ক্রেডিট।'),
                    t('Units sold after the cut-off date, increase : Debit Price Adjustment on Cost of Sales; Credit Stock Price Adjustment. Reduction : the other way.', 'কাট-অফ তারিখের পরে বিক্রি হওয়া ইউনিট, বৃদ্ধি : Price Adjustment on Cost of Sales ডেবিট; Stock Price Adjustment ক্রেডিট। হ্রাস : উল্টো।'),
                    t('The ledgers of these purposes are chosen first on Settings > Account Settings > Posting Setup. Without them the post is refused.', 'এই পারপাসগুলোর লেজার আগে Settings > Account Settings > Posting Setup-এ বাছতে হয়। না থাকলে পোস্ট হয় না।'),
                    t('Only prices change (no stock) : no journal.', 'শুধু দাম বদলালে (স্টক নেই) : জার্নাল নেই।')
                ]
            },

            //===================================================
            // 10. Inventory Status : stock pages
            //===================================================
            {
                key:'inventory-status-stock',

                icon:'fas fa-warehouse',

                art:'catalog',

                title:t('Stock Pages', 'স্টক পেজ (Inventory Status)'),

                where:'Inventory Management > Inventory Status > Motor Bike Stock / Spare Parts & Lubricants Stock / Accessories Stock / Used Bikes On Hand',

                inFlow:false,

                summary:t(
                    'The stock of every product, in transit and on hand, by branch and warehouse. View only.',
                    'প্রতিটি প্রোডাক্টের স্টক, In Transit ও হাতে, শাখা ও ওয়্যারহাউস অনুযায়ী। শুধু দেখার।'),

                steps:
                [
                    t('Open the stock page of the product type.', 'প্রোডাক্ট টাইপের স্টক পেজ খুলুন।'),
                    t('Pick the two dates, the category, the branch and the warehouse.', 'দুটি তারিখ, ক্যাটাগরি, শাখা ও ওয়্যারহাউস বাছুন।'),
                    t('Press a cell of the summary strip (On Hand, In Transit, Low Stock, Out of Stock) to filter the list.', 'তালিকা ফিল্টার করতে সামারি স্ট্রিপের ঘরে চাপুন (On Hand, In Transit, Low Stock, Out of Stock)।'),
                    t('Press On Hand or Total of a row to see where the stock is.', 'স্টক কোথায় আছে দেখতে সারির On Hand বা Total চাপুন।'),
                    t('Press Card for the Stock Card, and Full Ledger there for the product ledger.', 'Stock Card-এর জন্য Card চাপুন, এবং সেখানে প্রোডাক্ট লেজারের জন্য Full Ledger।')
                ],

                controls:
                [
                    t('Tabs : Motor Bike Stock has Motor Bikes, Accessories, Technical Records; Spare Parts & Lubricants Stock has Spare Parts, Lubricants, Accessories.', 'ট্যাব : Motor Bike Stock-এ Motor Bikes, Accessories, Technical Records; Spare Parts & Lubricants Stock-এ Spare Parts, Lubricants, Accessories।'),
                    t('Columns : Opening, In, Out, In Transit, On Hand, Total, Re-order, Status. Opening + In - Out = On Hand.', 'কলাম : Opening, In, Out, In Transit, On Hand, Total, Re-order, Status। Opening + In - Out = On Hand।'),
                    t('Refresh; Print (Stock Position, needs Print).', 'Refresh; Print (Stock Position, Print অনুমতি লাগে)।'),
                    t('Stock Card : tabs Batches, Stock Ledger, Location and, for bikes, Bikes.', 'Stock Card : ট্যাব Batches, Stock Ledger, Location এবং বাইকে Bikes।'),
                    t('Avg. Cost and Stock Value : shown only to a user with the View Cost action on the page.', 'Avg. Cost ও Stock Value : শুধু পেজে View Cost অ্যাকশন থাকা ইউজারকে দেখায়।')
                ],

                rules:
                [
                    t('In Transit = purchased, not received yet. On Hand = in a warehouse. Total = In Transit + On Hand.', 'In Transit = কেনা, এখনো রিসিভ হয়নি। On Hand = ওয়্যারহাউসে আছে। Total = In Transit + On Hand।'),
                    t('The warehouse filter applies to On Hand only : In Transit stock stays with its branch.', 'ওয়্যারহাউস ফিল্টার শুধু On Hand-এ খাটে : In Transit স্টক তার শাখার সাথে থাকে।'),
                    t('Status : Out of Stock (nothing), In Transit (nothing on hand yet), Critical (at or below the Red Level), Low Stock (at or below the Re-order Level), In Stock.', 'Status : Out of Stock (কিছু নেই), In Transit (হাতে এখনো নেই), Critical (Red Level-এ বা নিচে), Low Stock (Re-order Level-এ বা নিচে), In Stock।'),
                    t('The oldest batch goes out first. A batch marked Not Priced has no MRP and cannot be sold.', 'পুরোনো ব্যাচ আগে বের হয়। Not Priced চিহ্নিত ব্যাচের MRP নেই, বিক্রি করা যায় না।'),
                    t('The cost shown here includes the VAT claimed at purchase.', 'এখানে দেখানো কস্টে পারচেজে দাবি করা VAT থাকে।'),
                    t('Used Bikes On Hand : the used bikes in stock with their take-back value, kept apart from the regular stock. View only; it shows while the Resale & Exchange module is off.', 'Used Bikes On Hand : স্টকে থাকা ব্যবহৃত বাইক ও তাদের টেক-ব্যাক মূল্য, নিয়মিত স্টক থেকে আলাদা। শুধু দেখার; Resale & Exchange মডিউল বন্ধ থাকলে দেখায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            },

            //===================================================
            // 11. Technical Records and CKD Documents Status
            //===================================================
            {
                key:'bike-records-ckd',

                icon:'fas fa-file-shield',

                art:'terms',

                title:t('Bike Records and CKD Documents', 'বাইকের রেকর্ড ও CKD ডকুমেন্ট'),

                where:'Inventory Management > Inventory Status > Motor Bike Stock > Technical Records, and CKD Documents Status',

                inFlow:false,

                summary:t(
                    'Every bike with its chassis, engine, key and battery number, where a wrong number is corrected. And the CKD documents of each chassis : Yes or No.',
                    'প্রতিটি বাইক তার চেসিস, ইঞ্জিন, চাবি ও ব্যাটারি নম্বরসহ, যেখানে ভুল নম্বর ঠিক করা হয়। এবং প্রতি চেসিসের CKD ডকুমেন্ট : Yes বা No।'),

                steps:
                [
                    t('Technical Records : pick the As of date and the branch, and search the chassis, engine, key or battery number.', 'Technical Records : As of তারিখ ও শাখা বাছুন, এবং চেসিস, ইঞ্জিন, চাবি বা ব্যাটারি নম্বর সার্চ করুন।'),
                    t('To correct a number press the pencil on the row, change the number and press Save.', 'নম্বর ঠিক করতে সারির পেন্সিল চেপে নম্বর বদলে Save চাপুন।'),
                    t('CKD Documents Status : the Pending tab lists the chassis with CKD No.', 'CKD Documents Status : Pending ট্যাবে CKD No থাকা চেসিস দেখায়।'),
                    t('When the documents are in hand or on the distributor\'s portal, change CKD Docs of the row to Yes. It is saved at once.', 'ডকুমেন্ট হাতে বা ডিস্ট্রিবিউটরের পোর্টালে এলে সারির CKD Docs Yes করুন। সাথে সাথে Save হয়।'),
                    t('To change Yes to No, give the reason in the side panel and press Save.', 'Yes থেকে No করতে সাইড প্যানেলে কারণ দিয়ে Save চাপুন।')
                ],

                controls:
                [
                    t('Technical Records : cards Bikes, In Stock, In Transit; pencil Edit bike numbers; CKD column opens the CKD pop-up; Technical Record History; Print (Bike Units).', 'Technical Records : কার্ড Bikes, In Stock, In Transit; পেন্সিল Edit bike numbers; CKD কলাম CKD পপ-আপ খোলে; Technical Record History; Print (Bike Units)।'),
                    t('Pencil : shows only with the switch ON and the Update permission on Motor Bike Stock.', 'পেন্সিল : শুধু সুইচ ON ও Motor Bike Stock-এ Update অনুমতি থাকলে দেখায়।'),
                    t('CKD Documents Status : tabs Pending, Available, All; filters All Sources, All Bikes, All Branches; Refresh, History.', 'CKD Documents Status : ট্যাব Pending, Available, All; ফিল্টার All Sources, All Bikes, All Branches; Refresh, History।'),
                    t('CKD Docs and Year on the row, and Save in the side panel : need Update on CKD Documents Status.', 'সারির CKD Docs ও Year, এবং সাইড প্যানেলের Save : CKD Documents Status-এ Update অনুমতি লাগে।')
                ],

                rules:
                [
                    t('Only Chassis No, Engine No, Key No and Battery No are corrected here. Chassis No and Engine No are required.', 'এখানে শুধু Chassis No, Engine No, Key No ও Battery No ঠিক করা হয়। Chassis No ও Engine No আবশ্যক।'),
                    t('A number already on another bike or on a service vehicle is refused.', 'অন্য বাইকে বা সার্ভিস ভেহিকেলে থাকা নম্বর নেওয়া হয় না।'),
                    t('A new number is also written on the bike\'s transfers and barcode labels; for a sold bike also on its service vehicle, memberships and service enquiries.', 'নতুন নম্বর বাইকের ট্রান্সফার ও বারকোড লেবেলেও লেখা হয়; বিক্রি হওয়া বাইকে তার সার্ভিস ভেহিকেল, মেম্বারশিপ ও সার্ভিস এনকোয়ারিতেও।'),
                    t('The sales invoice and the registration papers of a sold bike keep the number they were made with.', 'বিক্রি হওয়া বাইকের সেলস ইনভয়েস ও রেজিস্ট্রেশনের কাগজে আগের নম্বরই থাকে।'),
                    t('A returned bike and a bike of a draft purchase are not edited here. Every change is kept in the history.', 'ফেরত বাইক ও ড্রাফট পারচেজের বাইক এখানে এডিট হয় না। প্রতিটি পরিবর্তন হিস্ট্রিতে থাকে।'),
                    t('CKD Yes = the import documents of the chassis are in hand or on the distributor\'s CKD portal. A new bike starts with No unless set at purchase or receiving.', 'CKD Yes = চেসিসের আমদানি ডকুমেন্ট হাতে বা ডিস্ট্রিবিউটরের CKD পোর্টালে আছে। পারচেজ বা রিসিভিংয়ে না দিলে নতুন বাইক No দিয়ে শুরু হয়।'),
                    t('Yes to No always needs a reason. The Year of Manufacture is 2000 to next year.', 'Yes থেকে No-তে সবসময় কারণ লাগে। Year of Manufacture ২০০০ থেকে আগামী বছর।'),
                    t('While CKD is No the customer file cannot be made Ready for Delivery, and Document Printing does not print the set.', 'CKD No থাকলে কাস্টমার ফাইল Ready for Delivery করা যায় না, এবং Document Printing সেট প্রিন্ট করে না।')
                ],

                switches:
                [
                    t('Inventory Configuration > Edit Bike Technical Info Before Sale : ON = the pencil shows on bikes not yet sold. OFF = bike numbers are read only.', 'Inventory Configuration > Edit Bike Technical Info Before Sale : ON = বিক্রি না হওয়া বাইকে পেন্সিল দেখায়। OFF = বাইকের নম্বর শুধু দেখার।'),
                    t('Inventory Configuration > Edit Bike Technical Info After Sale : ON = sold bikes can be corrected too (the first switch must be ON). OFF = sold bikes are read only.', 'Inventory Configuration > Edit Bike Technical Info After Sale : ON = বিক্রি হওয়া বাইকও ঠিক করা যায় (প্রথম সুইচ ON থাকতে হবে)। OFF = বিক্রি হওয়া বাইক শুধু দেখার।'),
                    t('Procurement Configuration > Key & Battery Required : ON = Key No and Battery No can be corrected. OFF = they are view only.', 'Procurement Configuration > Key & Battery Required : ON = Key No ও Battery No ঠিক করা যায়। OFF = এগুলো শুধু দেখার।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            },

            //===================================================
            // 12. Product Ledgers
            //===================================================
            {
                key:'product-ledgers',

                icon:'fas fa-book',

                art:'ledger',

                title:t('Product Ledgers', 'প্রোডাক্ট লেজার (Product Ledgers)'),

                where:'Inventory Management > Product Ledgers > Motor Bikes Ledger / Spare Parts & Lubricants Ledger / Accessories Ledger',

                inFlow:false,

                summary:t(
                    'The stock in and out of a product over a period, document by document, with its opening and closing balance. View only.',
                    'একটি সময়ে প্রোডাক্টের স্টক আসা ও যাওয়া, ডকুমেন্ট ধরে, ওপেনিং ও ক্লোজিং ব্যালেন্সসহ। শুধু দেখার।'),

                steps:
                [
                    t('Open the ledger page of the product type.', 'প্রোডাক্ট টাইপের লেজার পেজ খুলুন।'),
                    t('In Ledger Filter give From and To, and pick the Branch, the Warehouse, the Category and the Product.', 'Ledger Filter-এ From ও To দিন, এবং Branch, Warehouse, Category ও Product বাছুন।'),
                    t('Press Submit. With no product chosen it shows one row per product.', 'Submit চাপুন। প্রোডাক্ট না বাছলে প্রতি প্রোডাক্টে এক সারি দেখায়।'),
                    t('Click a row of the summary to open the ledger of that product.', 'ওই প্রোডাক্টের লেজার খুলতে সামারির সারিতে ক্লিক করুন।'),
                    t('Press Print for the Ledger or the Summary.', 'Ledger বা Summary-র জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('Submit : nothing loads before it. Refresh : back to this month, all branches, nothing loaded.', 'Submit : এর আগে কিছু লোড হয় না। Refresh : এই মাস, সব শাখা, কিছু লোড নেই অবস্থায় ফেরে।'),
                    t('View : Show cancelled purchases, Show batch, Show location, Show value, Show chassis / engine (motor bikes).', 'View : Show cancelled purchases, Show batch, Show location, Show value, Show chassis / engine (মোটর বাইক)।'),
                    t('Show value : only for a user with the View Cost action on the ledger page.', 'Show value : শুধু লেজার পেজে View Cost অ্যাকশন থাকা ইউজারের জন্য।'),
                    t('Print : needs Print. Submit first.', 'Print : Print অনুমতি লাগে। আগে Submit করুন।')
                ],

                rules:
                [
                    t('Balance, Opening and Closing = In Transit + On Hand. In and Out = into and out of the warehouses.', 'Balance, Opening ও Closing = In Transit + On Hand। In ও Out = ওয়্যারহাউসে আসা ও যাওয়া।'),
                    t('One row per document : purchase, receiving, opening stock, sale, return, transfer, parts issue, gift issue and their cancels.', 'প্রতি ডকুমেন্টে এক সারি : পারচেজ, রিসিভিং, ওপেনিং স্টক, বিক্রি, ফেরত, ট্রান্সফার, পার্টস ইস্যু, গিফট ইস্যু ও এদের বাতিল।'),
                    t('Cancelled purchases are left out unless Show cancelled purchases is on.', 'Show cancelled purchases চালু না থাকলে বাতিল পারচেজ বাদ থাকে।'),
                    t('What goes out is valued at the cost of its own batch, oldest first.', 'যা বের হয় তা নিজ ব্যাচের কস্টে মূল্যায়িত হয়, পুরোনো আগে।'),
                    t('At most 3,000 rows are listed; the totals and the closing cover the whole period. Narrow the period to see the rest.', 'সর্বোচ্চ ৩,০০০ সারি দেখায়; মোট ও ক্লোজিং পুরো সময়ের। বাকিটা দেখতে সময় কমান।'),
                    t('The motor bikes ledger is per model, not per chassis.', 'মোটর বাইকের লেজার মডেল অনুযায়ী, চেসিস অনুযায়ী নয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            }
        ]
    };
