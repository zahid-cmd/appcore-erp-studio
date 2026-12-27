//===============================================================
// Operation Guideline : Settings (MOD-003)
//
// Written from the rules of General Settings (Company, Wings,
// Branches, Warehouses, Business Configuration, Financial Years,
// Locations, Configuration, Terms & Conditions, Backup Center,
// Website Configuration), Application Configuration (Login Pages,
// Dashboards, Widget Configuration, Menu Order), Product Settings
// (Chart of Inventory, Product Category, Product Sub Category,
// Color Management, Brand Management, Bike Models, Bike Accessory
// Schemes, Price List, Product List) and Client Settings (Customer
// Profiles, Supplier Profiles), as they stood on 2026-12-25. When
// a rule or a switch of these pages changes, change its line here
// too.
//
// Account Settings and Service Settings are no longer menus of
// this module (Accounts & Finance > Accounts Setup, Service
// Operations > Service Setup) : the last operation only says
// where each page is now.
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


export const SETTINGS_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-003',

        title:t('Settings', 'সেটিংস'),

        intro:t(
            'The master data of the company, set up once and in this order : the company, its branches and warehouses, the business lines of each branch, the financial year, the locations, the switches and the printed terms; then brands, colours, bike models and product categories; then suppliers and customers. After the flow come the side pages : accessory schemes, the lists, the backup, the website and the pages that moved to other modules.',
            'কোম্পানির মাস্টার ডেটা, একবার এবং এই ক্রমে সেটআপ হয় : কোম্পানি, তার শাখা ও ওয়্যারহাউস, প্রতি শাখার বিজনেস লাইন, অর্থবছর, লোকেশন, সুইচ ও প্রিন্টের শর্তাবলী; তারপর ব্র্যান্ড, রং, বাইক মডেল ও প্রোডাক্ট ক্যাটাগরি; তারপর সাপ্লায়ার ও গ্রাহক। ধারার পরে আছে পাশের পেজগুলো : অ্যাক্সেসরি স্কিম, তালিকা, ব্যাকআপ, ওয়েবসাইট এবং যে পেজগুলো অন্য মডিউলে সরে গেছে।'),

        operations:
        [
            //===================================================
            // 1. Company
            //===================================================
            {
                key:'company',

                icon:'fas fa-building',

                art:'company',

                title:t('Company', 'কোম্পানি (Company)'),

                where:'Settings > General Settings > Company',

                summary:t(
                    'The business itself : its name, registration numbers, contact and logo, shown on every print. There is one company only; its code starts with CMP.',
                    'ব্যবসা নিজেই : তার নাম, রেজিস্ট্রেশন নম্বর, যোগাযোগ ও লোগো, যা প্রতিটি প্রিন্টে দেখায়। কোম্পানি একটিই; কোড শুরু হয় CMP দিয়ে।'),

                steps:
                [
                    t('Open Company and press Edit on the row. The company is already there : it is made when the database is created.', 'Company খুলে সারিতে Edit চাপুন। কোম্পানি আগে থেকেই আছে : ডেটাবেস তৈরির সময় এটি তৈরি হয়।'),
                    t('Step Company : give the Company Name, Short Name, Ownership Type, Economic Activity, BIN No., TIN No. and Trade License No.', 'Company ধাপ : Company Name, Short Name, Ownership Type, Economic Activity, BIN No., TIN No. ও Trade License No. দিন।'),
                    t('Step Contact : give the Phone, Mobile, Email, Website and the two address lines.', 'Contact ধাপ : Phone, Mobile, Email, Website ও দুটি ঠিকানার লাইন দিন।'),
                    t('Step Logo & Remarks : pick the logo, then press Update.', 'Logo & Remarks ধাপ : লোগো বেছে Update চাপুন।')
                ],

                controls:
                [
                    t('List : Refresh, History; rows View and Edit. There is no Add, no Delete and no Restore.', 'তালিকা : Refresh, History; সারি View ও Edit। Add, Delete ও Restore নেই।'),
                    t('Form : Update, Clear (loads the saved record again), back arrow. Leaving with changes asks Cancel Changes.', 'ফর্ম : Update, Clear (সেভ করা রেকর্ড আবার আনে), ফেরার তীর। পরিবর্তনসহ বের হলে Cancel Changes জিজ্ঞেস করে।'),
                    t('Permissions : Update needs Update; rows View and Edit need View and Update.', 'অনুমতি : Update-এ Update; সারির View ও Edit-এ View ও Update লাগে।')
                ],

                rules:
                [
                    t('Only the Company Name is required. The Company Code is made by the system.', 'শুধু Company Name আবশ্যক। Company Code সিস্টেম তৈরি করে।'),
                    t('One company per client : a second one is refused, and the company is never deleted.', 'প্রতি ক্লায়েন্টে একটি কোম্পানি : দ্বিতীয়টি নেওয়া হয় না, এবং কোম্পানি কখনো মোছা যায় না।'),
                    t('The only company cannot be made Inactive.', 'একমাত্র কোম্পানিকে Inactive করা যায় না।'),
                    t('Logo : a JPG, PNG or WEBP picture. It is uploaded as soon as it is picked; removing it is saved on Update.', 'লোগো : JPG, PNG বা WEBP ছবি। বাছার সাথে সাথে আপলোড হয়; সরালে তা Update-এ সেভ হয়।'),
                    t('The name, BIN, TIN and logo are printed on invoices, vouchers and every print.', 'নাম, BIN, TIN ও লোগো ইনভয়েস, ভাউচার ও প্রতিটি প্রিন্টে ছাপা হয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is setup. A new company gets its five wings by itself.', 'কিছু নয় : এটি সেটআপ। নতুন কোম্পানি নিজে থেকেই তার পাঁচটি উইং পায়।')
                ]
            },

            //===================================================
            // 2. Wings, Branches and Warehouses
            //===================================================
            {
                key:'wings-branches-warehouses',

                icon:'fas fa-code-branch',

                art:'branches',

                title:t('Wings, Branches and Warehouses', 'উইং, শাখা ও ওয়্যারহাউস (Wings, Branches, Warehouses)'),

                where:'Settings > General Settings > Wings / Branches / Warehouses',

                summary:t(
                    'The five wings are fixed. Branches (showrooms and service points) are added under a wing, and each branch gets its own warehouse. More warehouses can be added.',
                    'পাঁচটি উইং নির্দিষ্ট। শাখা (শোরুম ও সার্ভিস পয়েন্ট) একটি উইংয়ের অধীনে যোগ হয়, এবং প্রতি শাখা নিজের একটি ওয়্যারহাউস পায়। আরও ওয়্যারহাউস যোগ করা যায়।'),

                steps:
                [
                    t('Open Wings to see the five wings : Corporate Office, Sales Center, Service Center, Accessory Shop, Resale & Exchange.', 'পাঁচটি উইং দেখতে Wings খুলুন : Corporate Office, Sales Center, Service Center, Accessory Shop, Resale & Exchange।'),
                    t('Open Branches and press Add. Pick the Company and the Wing; the Branch Code is made.', 'Branches খুলে Add চাপুন। Company ও Wing বাছুন; Branch Code তৈরি হয়।'),
                    t('Give the Branch Name, Short Name, Mobile and Address, then press Save. Its warehouse is made with it.', 'Branch Name, Short Name, Mobile ও Address দিয়ে Save চাপুন। তার ওয়্যারহাউস সাথে তৈরি হয়।'),
                    t('For an extra store open Warehouses and press Add. Pick the Company, Wing and Branch, give the Warehouse Name, Display Name and Address, then press Save.', 'বাড়তি স্টোরের জন্য Warehouses খুলে Add চাপুন। Company, Wing ও Branch বাছুন, Warehouse Name, Display Name ও Address দিয়ে Save চাপুন।')
                ],

                controls:
                [
                    t('Wings list : Refresh, History; row View only.', 'Wings তালিকা : Refresh, History; সারিতে শুধু View।'),
                    t('Branches list : Add, Refresh, Restore, History; filters All Wings and All Status; rows View, Edit, Delete.', 'Branches তালিকা : Add, Refresh, Restore, History; ফিল্টার All Wings ও All Status; সারি View, Edit, Delete।'),
                    t('Warehouses list : Add, Refresh, Restore, History; filters All Wings, All Branches and All Status; rows View, Edit, Delete.', 'Warehouses তালিকা : Add, Refresh, Restore, History; ফিল্টার All Wings, All Branches ও All Status; সারি View, Edit, Delete।'),
                    t('Forms : Save or Update, Clear, back arrow; Status Active or Inactive. Warehouse form also has Default warehouse Yes or No.', 'ফর্ম : Save বা Update, Clear, ফেরার তীর; Status Active বা Inactive। Warehouse ফর্মে Default warehouse Yes বা No-ও আছে।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('Wings cannot be added, changed or deleted.', 'উইং যোগ, পরিবর্তন বা মোছা যায় না।'),
                    t('The Corporate Office wing runs no business line : accounts, payments and central cash only.', 'Corporate Office উইং কোনো বিজনেস লাইন চালায় না : শুধু হিসাব, পেমেন্ট ও সেন্ট্রাল ক্যাশ।'),
                    t('Branch : Company, Wing, Branch Name, Short Name, Mobile and Address are required. Company and Wing are fixed once saved.', 'শাখা : Company, Wing, Branch Name, Short Name, Mobile ও Address আবশ্যক। Save-এর পরে Company ও Wing বদলায় না।'),
                    t('Codes are made by the system from the company, wing and branch numbers (e.g. BRN-01-02-01, WH-01-02-01-01) and are not typed.', 'কোড সিস্টেম কোম্পানি, উইং ও শাখার নম্বর থেকে তৈরি করে (যেমন BRN-01-02-01, WH-01-02-01-01), লিখতে হয় না।'),
                    t('The number of branches follows the subscription. At the limit Add shows Branch Limit Reached.', 'শাখার সংখ্যা সাবস্ক্রিপশন অনুযায়ী। সীমায় পৌঁছালে Add চাপলে Branch Limit Reached দেখায়।'),
                    t('A new branch gets one warehouse named after its Short Name, marked Default. A Corporate Office branch gets none.', 'নতুন শাখা তার Short Name অনুযায়ী একটি ওয়্যারহাউস পায়, Default চিহ্নিত। Corporate Office শাখা কোনোটি পায় না।'),
                    t('The warehouse made with a branch is managed by the branch : only its Mobile, Email, Address and Remarks change on the Warehouses form.', 'শাখার সাথে তৈরি ওয়্যারহাউস শাখাই নিয়ন্ত্রণ করে : Warehouses ফর্মে শুধু তার Mobile, Email, Address ও Remarks বদলায়।'),
                    t('It is renamed when the branch\'s Short Name changes, and it is deleted and restored with the branch.', 'শাখার Short Name বদলালে এর নাম বদলায়, এবং শাখার সাথে এটি মোছে ও ফেরে।'),
                    t('A branch with added warehouses, cash accounts or bank accounts is not deleted : delete those first.', 'বাড়তি ওয়্যারহাউস, ক্যাশ অ্যাকাউন্ট বা ব্যাংক অ্যাকাউন্ট থাকা শাখা মোছা যায় না : আগে সেগুলো মুছুন।'),
                    t('Restore brings back the record deleted last.', 'Restore সর্বশেষ মোছা রেকর্ডটি ফিরিয়ে আনে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is setup. No ledger and no cash account is made with a branch : those are made on Cash Accounts.', 'কিছু নয় : এটি সেটআপ। শাখার সাথে কোনো লেজার বা ক্যাশ অ্যাকাউন্ট তৈরি হয় না : সেগুলো Cash Accounts-এ তৈরি হয়।')
                ]
            },

            //===================================================
            // 3. Business Configuration
            //===================================================
            {
                key:'business-configuration',

                icon:'fas fa-diagram-project',

                art:'wings',

                title:t('Business Configuration', 'বিজনেস কনফিগারেশন (Business Configuration)'),

                where:'Settings > General Settings > Business Configuration',

                summary:t(
                    'Which business lines each branch runs : Motor Bikes, Spare Parts, Accessories, Services, Resale & Exchange. A wing gives its core lines to all its branches; one branch can get an extra line.',
                    'কোন শাখা কোন বিজনেস লাইন চালায় : Motor Bikes, Spare Parts, Accessories, Services, Resale & Exchange। উইং তার কোর লাইন সব শাখাকে দেয়; একটি শাখা বাড়তি লাইন পেতে পারে।'),

                steps:
                [
                    t('Tab Wing Core Business : on the card of a wing switch its core lines on or off and press Save on the card.', 'Wing Core Business ট্যাব : উইংয়ের কার্ডে তার কোর লাইন চালু বা বন্ধ করে কার্ডের Save চাপুন।'),
                    t('Tab Branch Overview : check each branch against the five lines (Core, Granted, Scheduled, Expired / Inactive).', 'Branch Overview ট্যাব : প্রতি শাখা পাঁচটি লাইনের সাথে মিলিয়ে দেখুন (Core, Granted, Scheduled, Expired / Inactive)।'),
                    t('To give one branch another line press Grant (or + Add in an empty cell). Pick the Branch, the Business Line and the Access Type.', 'একটি শাখাকে আরেকটি লাইন দিতে Grant চাপুন (বা খালি ঘরে + Add)। Branch, Business Line ও Access Type বাছুন।'),
                    t('Temporary access : give the Valid Until. Accessories : pick the Scope (Full or Gifts Only). Press Grant.', 'Temporary অ্যাক্সেস : Valid Until দিন। Accessories : Scope বাছুন (Full বা Gifts Only)। Grant চাপুন।')
                ],

                controls:
                [
                    t('Header : Grant, Refresh, Restore, History. Tabs : Wing Core Business, Branch Overview, Extra Business.', 'হেডার : Grant, Refresh, Restore, History। ট্যাব : Wing Core Business, Branch Overview, Extra Business।'),
                    t('Wing card : Reset and Save, active only while something is changed.', 'উইং কার্ড : Reset ও Save, কিছু বদলালে তবেই সক্রিয়।'),
                    t('Extra Business list : rows Edit and Delete. Delete is Revoke Business. Edit needs Update, Delete needs Delete, Restore needs Restore.', 'Extra Business তালিকা : সারি Edit ও Delete। Delete মানে Revoke Business। Edit-এ Update, Delete-এ Delete, Restore-এ Restore লাগে।'),
                    t('Today column : Active, Scheduled (Valid From is ahead), Expired (Valid Until is past) or Inactive.', 'Today কলাম : Active, Scheduled (Valid From সামনে), Expired (Valid Until পার) বা Inactive।')
                ],

                rules:
                [
                    t('Every branch of a wing always runs the wing\'s core lines : they are not removed for one branch.', 'উইংয়ের প্রতিটি শাখা সবসময় উইংয়ের কোর লাইন চালায় : একটি শাখার জন্য তা সরানো যায় না।'),
                    t('A wing needs at least one core line. The Corporate Office wing and its branches take no line.', 'উইংয়ের কমপক্ষে একটি কোর লাইন লাগে। Corporate Office উইং ও তার শাখা কোনো লাইন নেয় না।'),
                    t('A line that is already core needs no grant. One grant per branch and line : edit the one that exists.', 'যে লাইন আগেই কোর তার জন্য গ্রান্ট লাগে না। প্রতি শাখা ও লাইনে একটি গ্রান্ট : যেটি আছে সেটি Edit করুন।'),
                    t('Fixed access has no end date. Temporary access needs a Valid Until, not before the Valid From, and ends by itself.', 'Fixed অ্যাক্সেসের শেষ তারিখ নেই। Temporary অ্যাক্সেসে Valid Until লাগে, Valid From-এর আগে নয়, এবং নিজে থেকেই শেষ হয়।'),
                    t('Branch and Business Line are fixed after saving : revoke the grant and add a new one.', 'Save-এর পরে Branch ও Business Line বদলায় না : গ্রান্ট Revoke করে নতুন যোগ করুন।'),
                    t('Gifts Only (Accessories) : the branch holds and transfers accessories to give with bikes only; no counter sale, purchase or receiving.', 'Gifts Only (Accessories) : শাখা শুধু বাইকের সাথে দেওয়ার অ্যাক্সেসরিজ রাখে ও ট্রান্সফার করে; কাউন্টার বিক্রি, ক্রয় বা রিসিভ নয়।'),
                    t('A branch that does not run a line cannot purchase, sell or stock for it : the page says to switch to a branch that does.', 'যে শাখা কোনো লাইন চালায় না সে তার জন্য ক্রয়, বিক্রয় বা স্টক করতে পারে না : পেজ বলে যে শাখা চালায় সেখানে যান।'),
                    t('After a revoke the branch\'s warehouses are no longer offered for that line; items already stored stay.', 'Revoke-এর পরে শাখার ওয়্যারহাউস ওই লাইনের জন্য আর দেখায় না; আগে রাখা আইটেম থেকে যায়।')
                ],

                switches:
                [
                    t('Gift Stock at Showrooms (on Product Transfer) : ON = a Gifts Only branch may receive accessories to give with bikes. OFF = accessories move only between branches running the Accessories line.', 'Gift Stock at Showrooms (Product Transfer-এ) : ON = Gifts Only শাখা বাইকের সাথে দেওয়ার অ্যাক্সেসরিজ নিতে পারে। OFF = অ্যাক্সেসরিজ শুধু Accessories লাইন চালানো শাখাগুলোর মধ্যে চলে।')
                ],

                posts:
                [
                    t('Nothing : it is setup.', 'কিছু নয় : এটি সেটআপ।')
                ]
            },

            //===================================================
            // 4. Financial Years
            //===================================================
            {
                key:'financial-years',

                icon:'fas fa-calendar-days',

                art:'financial-years',

                title:t('Financial Years', 'অর্থবছর (Financial Years)'),

                where:'Settings > General Settings > Financial Years',

                summary:t(
                    'The accounting years : their dates, the current year and which years are closed. A voucher is saved only in an Open year that covers its date. The code starts with FY.',
                    'হিসাববছর : তারিখ, চলতি বছর এবং কোন বছর বন্ধ। ভাউচার শুধু সেই Open বছরে সেভ হয় যা তার তারিখ ঢাকে। কোড শুরু হয় FY দিয়ে।'),

                steps:
                [
                    t('Open Financial Years and press Add.', 'Financial Years খুলে Add চাপুন।'),
                    t('Check the Start Date and the End Date. They are filled for 12 months after the last year; Set 12 months puts the End Date back.', 'Start Date ও End Date দেখে নিন। শেষ বছরের পরের ১২ মাস নিজে থেকে বসে; Set 12 months End Date আবার ঠিক করে।'),
                    t('Leave the Year Status Open and set Current year to Yes for the running year.', 'Year Status Open রাখুন এবং চলতি বছরের জন্য Current year Yes করুন।'),
                    t('Press Save. The name is made from the dates (e.g. FY 2026-2027).', 'Save চাপুন। নাম তারিখ থেকে তৈরি হয় (যেমন FY 2026-2027)।'),
                    t('At the year end open the year, change the Year Status to Closed and press Update.', 'বছর শেষে বছরটি খুলে Year Status Closed করে Update চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filters All Year Status and All Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Year Status ও All Status; সারি View, Edit, Delete।'),
                    t('Form : Year Status (Open, Closed, Locked), Current year Yes or No, Status Active or Inactive; Save or Update, Clear.', 'ফর্ম : Year Status (Open, Closed, Locked), Current year Yes বা No, Status Active বা Inactive; Save বা Update, Clear।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('A year is from 1 to 18 months long, and the End Date is after the Start Date.', 'একটি বছর ১ থেকে ১৮ মাস দীর্ঘ, এবং End Date থাকে Start Date-এর পরে।'),
                    t('Two years never overlap.', 'দুটি বছরের তারিখ কখনো একে অপরের ওপর পড়ে না।'),
                    t('Only one year is the current year, and only an Open year can be it. Saving another as current asks Change Current Year.', 'শুধু একটি বছর চলতি বছর, এবং শুধু Open বছরই তা হতে পারে। অন্যটিকে চলতি করে Save করলে Change Current Year জিজ্ঞেস করে।'),
                    t('Vouchers follow the voucher date : a date with no year, or a year that is Closed, Locked or Inactive, is refused.', 'ভাউচার তার তারিখ অনুসরণ করে : যে তারিখের বছর নেই, বা বছর Closed, Locked বা Inactive, তা নেওয়া হয় না।'),
                    t('Closed can be set back to Open. A Locked year cannot be changed at all.', 'Closed আবার Open করা যায়। Locked বছর একেবারেই বদলানো যায় না।'),
                    t('Closing a year makes no closing entry : it only stops new vouchers.', 'বছর Closed করলে কোনো ক্লোজিং এন্ট্রি হয় না : শুধু নতুন ভাউচার বন্ধ হয়।'),
                    t('Delete : not the current year, and not a Closed or Locked year.', 'Delete : চলতি বছর নয়, এবং Closed বা Locked বছর নয়।'),
                    t('Restore brings back the year deleted last, never as current, and not when its dates now overlap another year.', 'Restore সর্বশেষ মোছা বছর ফেরায়, কখনো চলতি হিসেবে নয়, এবং তারিখ অন্য বছরের ওপর পড়লে নয়।')
                ],

                switches:
                [
                    t('Auto Create Next Financial Year (value in days, 1 to 180) : ON = the next 12-month year is made that many days before the running year ends, Open and not current. OFF = nothing is made; the bell reminds you to create it.', 'Auto Create Next Financial Year (দিনে মান, ১ থেকে ১৮০) : ON = চলতি বছর শেষের তত দিন আগে পরের ১২ মাসের বছর তৈরি হয়, Open এবং চলতি নয়। OFF = কিছু তৈরি হয় না; ঘণ্টা (bell) তৈরি করার কথা মনে করায়।')
                ],

                posts:
                [
                    t('Nothing : it is setup. No ledger, opening balance or closing entry is made.', 'কিছু নয় : এটি সেটআপ। কোনো লেজার, ওপেনিং ব্যালেন্স বা ক্লোজিং এন্ট্রি তৈরি হয় না।')
                ]
            },

            //===================================================
            // 5. Locations
            //===================================================
            {
                key:'locations',

                icon:'fas fa-location-dot',

                art:'locations',

                title:t('Locations', 'লোকেশন (Locations)'),

                where:'Settings > General Settings > Locations',

                summary:t(
                    'The areas, thanas and upazilas used on customer addresses. Each one sits under a division and a district. The code starts with LOC.',
                    'গ্রাহকের ঠিকানায় ব্যবহৃত এলাকা, থানা ও উপজেলা। প্রতিটি একটি বিভাগ ও জেলার অধীনে। কোড শুরু হয় LOC দিয়ে।'),

                steps:
                [
                    t('Open Locations and press Add.', 'Locations খুলে Add চাপুন।'),
                    t('Give the Location Name (e.g. Mirpur).', 'Location Name দিন (যেমন Mirpur)।'),
                    t('Pick the Division, then the District. The Postal Code is optional.', 'Division, তারপর District বাছুন। Postal Code ঐচ্ছিক।'),
                    t('Press Save. The Display Name is made as name and district (e.g. Mirpur, Dhaka).', 'Save চাপুন। Display Name তৈরি হয় নাম ও জেলা দিয়ে (যেমন Mirpur, Dhaka)।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filters All Divisions, All Districts and All Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Divisions, All Districts ও All Status; সারি View, Edit, Delete।'),
                    t('Form : Save or Update, Clear, back arrow; Status Active or Inactive.', 'ফর্ম : Save বা Update, Clear, ফেরার তীর; Status Active বা Inactive।'),
                    t('New Location pop-up : on Customer Profiles a missing area is added without leaving the customer.', 'New Location পপ-আপ : Customer Profiles-এ না থাকা এলাকা গ্রাহক ছেড়ে না গিয়েই যোগ হয়।')
                ],

                rules:
                [
                    t('Divisions and districts are a fixed list. The district must belong to the division.', 'বিভাগ ও জেলা নির্দিষ্ট তালিকা। জেলা অবশ্যই ওই বিভাগের হতে হবে।'),
                    t('The Location Name is unique within its district. The same name in another district is allowed.', 'Location Name তার জেলার ভেতরে আলাদা হতে হবে। অন্য জেলায় একই নাম চলে।'),
                    t('The Postal Code is 4 digits, or left empty.', 'Postal Code ৪ অঙ্কের, অথবা খালি।'),
                    t('A location used by a customer is not deleted : make it Inactive.', 'গ্রাহকে ব্যবহৃত লোকেশন মোছা যায় না : Inactive করুন।'),
                    t('Restore brings back the location deleted last, unless its name is taken again in its district.', 'Restore সর্বশেষ মোছা লোকেশন ফেরায়, যদি না তার নাম ওই জেলায় আবার নেওয়া হয়ে থাকে।')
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
            // 6. Configuration (switches)
            //===================================================
            {
                key:'configuration',

                icon:'fas fa-sliders',

                art:'workspace',

                title:t('Configuration (Switches)', 'কনফিগারেশন (সুইচ)'),

                where:'Settings > General Settings > Configuration',

                summary:t(
                    'The switches of this module. Every module has the same Configuration page in its own setup menu : a switch is changed there, never on the page it controls.',
                    'এই মডিউলের সুইচ। প্রতি মডিউলের নিজের সেটআপ মেনুতে একই Configuration পেজ আছে : সুইচ সেখানে বদলানো হয়, যে পেজ সে নিয়ন্ত্রণ করে সেখানে নয়।'),

                steps:
                [
                    t('Open Configuration. The switches are grouped by page; each shows what ON and OFF do.', 'Configuration খুলুন। সুইচ পেজ অনুযায়ী সাজানো; প্রতিটি দেখায় ON ও OFF কী করে।'),
                    t('Flip the switch, or change its value. It is marked Unsaved : nothing has changed yet.', 'সুইচ উল্টান, বা তার মান বদলান। Unsaved চিহ্ন পড়ে : এখনো কিছু বদলায়নি।'),
                    t('Press Review & Apply on the bar at the bottom.', 'নিচের বারে Review & Apply চাপুন।'),
                    t('Give a reason for each Critical switch, then press Apply.', 'প্রতিটি Critical সুইচের জন্য কারণ দিন, তারপর Apply চাপুন।'),
                    t('A Critical change by a page user waits on the Pending Approval tab until an administrator presses Approve.', 'পেজ ব্যবহারকারীর Critical পরিবর্তন Pending Approval ট্যাবে অপেক্ষা করে, যতক্ষণ না অ্যাডমিনিস্ট্রেটর Approve চাপেন।')
                ],

                controls:
                [
                    t('Tabs : Configurations, Pending Approval (administrators only). Filters : All Menus, All Submenus; search by name or code.', 'ট্যাব : Configurations, Pending Approval (শুধু অ্যাডমিনিস্ট্রেটর)। ফিল্টার : All Menus, All Submenus; নাম বা কোড দিয়ে সার্চ।'),
                    t('Right side : Display Style (Classic, Card, List) and Show (All, ON, OFF, Changed, Has value).', 'ডান পাশ : Display Style (Classic, Card, List) ও Show (All, ON, OFF, Changed, Has value)।'),
                    t('Tags on a switch : Critical, Pending, Unsaved, Changed (not the default setting).', 'সুইচের ট্যাগ : Critical, Pending, Unsaved, Changed (ডিফল্ট সেটিং নয়)।'),
                    t('Reset : on a Changed switch, puts its default back (then Apply). Discard : drops all unsaved changes.', 'Reset : Changed সুইচে, ডিফল্ট ফিরিয়ে আনে (তারপর Apply)। Discard : সব Unsaved পরিবর্তন বাদ দেয়।'),
                    t('Value : a number (the − and + buttons, or click to type), a text, or a date Effective From.', 'Value : একটি সংখ্যা (− ও + বোতাম, বা ক্লিক করে লিখুন), একটি লেখা, বা Effective From তারিখ।'),
                    t('Pending Approval : Approve and Reject on each request. History : every change with its user and reason.', 'Pending Approval : প্রতি অনুরোধে Approve ও Reject। History : ব্যবহারকারী ও কারণসহ প্রতিটি পরিবর্তন।')
                ],

                rules:
                [
                    t('Manage Configurations on the Configuration page : changes every switch of the module and approves requests. A Critical change applies at once, with a reason.', 'Configuration পেজে Manage Configurations : মডিউলের প্রতিটি সুইচ বদলায় ও অনুরোধ অনুমোদন করে। Critical পরিবর্তন কারণসহ সাথে সাথে কার্যকর হয়।'),
                    t('Change Configuration on a page : sees and changes only that page\'s switches. A normal switch applies at once; a Critical one goes for approval.', 'কোনো পেজে Change Configuration : শুধু ওই পেজের সুইচ দেখে ও বদলায়। সাধারণ সুইচ সাথে সাথে কার্যকর; Critical সুইচ অনুমোদনে যায়।'),
                    t('With neither permission the page shows No Configuration Access.', 'কোনো অনুমতি না থাকলে পেজ No Configuration Access দেখায়।'),
                    t('A Critical switch always needs a reason (up to 500 characters). It is kept in the history.', 'Critical সুইচে সবসময় কারণ লাগে (৫০০ অক্ষর পর্যন্ত)। তা History-তে থাকে।'),
                    t('A switch with a change waiting for approval is locked until the request is approved or rejected.', 'অনুমোদনের অপেক্ষায় থাকা সুইচ অনুরোধ Approve বা Reject না হওয়া পর্যন্ত লক থাকে।'),
                    t('Nobody approves their own request. A request is closed as Stale when the switch changed after it was made.', 'কেউ নিজের অনুরোধ অনুমোদন করতে পারেন না। অনুরোধের পরে সুইচ বদলে গেলে অনুরোধ Stale হয়ে বন্ধ হয়।'),
                    t('A switch that depends on another shows Needs ON : turn the other one on first.', 'অন্য সুইচের ওপর নির্ভরশীল সুইচ Needs ON দেখায় : আগে অন্যটি চালু করুন।'),
                    t('A number must be whole and inside its limits. The value is locked while the switch is OFF.', 'সংখ্যা পূর্ণ এবং সীমার ভেতরে হতে হবে। সুইচ OFF থাকলে মান লক থাকে।'),
                    t('Effective From left empty : the day the change is applied is written in.', 'Effective From খালি রাখলে : যেদিন পরিবর্তন কার্যকর হয় সেই দিন বসে যায়।'),
                    t('Switches are not added, edited or deleted here : turn a switch OFF instead.', 'এখানে সুইচ যোগ, সম্পাদনা বা মোছা হয় না : বরং সুইচ OFF করুন।')
                ],

                switches:
                [
                    t('Auto Create Next Financial Year : see Financial Years.', 'Auto Create Next Financial Year : Financial Years দেখুন।'),
                    t('Print Terms & Conditions (one per document, on the Configuration page of its module) : see Terms & Conditions.', 'Print Terms & Conditions (প্রতি ডকুমেন্টে একটি, তার মডিউলের Configuration পেজে) : Terms & Conditions দেখুন।')
                ],

                posts:
                [
                    t('Nothing : a switch changes how pages work from then on. Saved documents are not changed.', 'কিছু নয় : সুইচ তখন থেকে পেজের কাজের ধরন বদলায়। সেভ করা ডকুমেন্ট বদলায় না।')
                ]
            },

            //===================================================
            // 7. Terms & Conditions
            //===================================================
            {
                key:'terms-conditions',

                icon:'fas fa-file-contract',

                art:'terms',

                title:t('Terms & Conditions', 'শর্তাবলী (Terms & Conditions)'),

                where:'Settings > General Settings > Terms & Conditions',

                summary:t(
                    'The numbered terms printed on a document, in English and Bangla. One set is for one document; the Default set of a document prints on its A4 copy. The code starts with TC.',
                    'ডকুমেন্টে ছাপা নম্বরযুক্ত শর্ত, ইংরেজি ও বাংলায়। একটি সেট একটি ডকুমেন্টের জন্য; ডকুমেন্টের Default সেট তার A4 কপিতে ছাপা হয়। কোড শুরু হয় TC দিয়ে।'),

                steps:
                [
                    t('Open Terms & Conditions and press Add.', 'Terms & Conditions খুলে Add চাপুন।'),
                    t('Pick the Operation (document). The Title is made from it.', 'Operation (document) বাছুন। Title তা থেকে তৈরি হয়।'),
                    t('Write each term in English; the Bangla text is optional. Use Line or Add line for more.', 'প্রতিটি শর্ত English-এ লিখুন; Bangla লেখা ঐচ্ছিক। আরও লাইনের জন্য Line বা Add line চাপুন।'),
                    t('On each line leave the tick Default, or untick it to make the line Optional. On a sales invoice set pick its Sale Types.', 'প্রতি লাইনে Default টিক রাখুন, বা টিক তুলে লাইনটি Optional করুন। সেলস ইনভয়েসের সেটে তার Sale Types বাছুন।'),
                    t('Turn on Default for this operation, pick the Print Language and press Preview to check.', 'Default for this operation চালু করুন, Print Language বাছুন এবং দেখে নিতে Preview চাপুন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; tabs All, Active, Inactive; filter All Operations; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ট্যাব All, Active, Inactive; ফিল্টার All Operations; সারি View, Edit, Delete।'),
                    t('Form : Save or Update, Clear, back arrow; Status; Default for this operation; Print Language (English or Bangla); Note (internal).', 'ফর্ম : Save বা Update, Clear, ফেরার তীর; Status; Default for this operation; Print Language (English বা Bangla); Note (internal)।'),
                    t('Line tools : Move up, Move down, Insert a line below, Remove line; Default or Optional tick; All Types and one button per sale type.', 'লাইন টুল : Move up, Move down, Insert a line below, Remove line; Default বা Optional টিক; All Types ও প্রতি সেল টাইপে একটি বোতাম।'),
                    t('Preview : the terms as they print, in English or Bangla and by sale type.', 'Preview : শর্ত যেমন ছাপা হবে, English বা Bangla-য় এবং সেল টাইপ অনুযায়ী।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('Documents : Sales Invoice, Sales Quotation, Booking and Purchase Order (MB, SP, AC each), Service Estimate, Service Invoice, EMI Agreement, Sales Invoice - Resale & Exchange.', 'ডকুমেন্ট : Sales Invoice, Sales Quotation, Booking ও Purchase Order (প্রতিটির MB, SP, AC), Service Estimate, Service Invoice, EMI Agreement, Sales Invoice - Resale & Exchange।'),
                    t('The operation and the title are fixed once saved. For another document add a new set.', 'Save-এর পরে অপারেশন ও টাইটেল বদলায় না। অন্য ডকুমেন্টের জন্য নতুন সেট যোগ করুন।'),
                    t('One Default set per operation : saving a new Default moves it from the old set. An Inactive set cannot be the Default.', 'প্রতি অপারেশনে একটি Default সেট : নতুন Default সেভ করলে পুরনো সেট থেকে তা সরে আসে। Inactive সেট Default হতে পারে না।'),
                    t('An operation with no Default set prints no terms.', 'যে অপারেশনের Default সেট নেই তাতে কোনো শর্ত ছাপা হয় না।'),
                    t('A set has from 1 to 50 lines, each up to 1000 characters. Every line needs its English text.', 'একটি সেটে ১ থেকে ৫০ লাইন, প্রতিটি ১০০০ অক্ষর পর্যন্ত। প্রতি লাইনে English লেখা লাগে।'),
                    t('A line without Bangla prints in English.', 'Bangla ছাড়া লাইন English-এ ছাপা হয়।'),
                    t('Default line : on every new document. Optional line : printed only on a document it is picked for.', 'Default লাইন : প্রতিটি নতুন ডকুমেন্টে। Optional লাইন : শুধু যে ডকুমেন্টে বাছা হয় সেখানে ছাপা হয়।'),
                    t('At least one line keeps the Default tick, and every sale type keeps at least one Default line.', 'কমপক্ষে একটি লাইনে Default টিক থাকে, এবং প্রতি সেল টাইপে কমপক্ষে একটি Default লাইন থাকে।'),
                    t('Sale types : Cash, Credit, Credit Card EMI and In-House EMI on Sales Invoice - MB; the first three on Sales Invoice - SP and AC.', 'সেল টাইপ : Sales Invoice - MB-তে Cash, Credit, Credit Card EMI ও In-House EMI; Sales Invoice - SP ও AC-তে প্রথম তিনটি।'),
                    t('Restore brings back the set deleted last as a normal set, not the Default.', 'Restore সর্বশেষ মোছা সেট সাধারণ সেট হিসেবে ফেরায়, Default হিসেবে নয়।')
                ],

                switches:
                [
                    t('Print Terms & Conditions - <document> (on the Configuration page of the document\'s module) : ON = the document prints its terms. OFF = it prints none; the terms are still kept with the document.', 'Print Terms & Conditions - <document> (ডকুমেন্টের মডিউলের Configuration পেজে) : ON = ডকুমেন্ট তার শর্ত ছাপে। OFF = কিছু ছাপে না; শর্ত তবুও ডকুমেন্টের সাথে থাকে।')
                ],

                posts:
                [
                    t('Nothing : it is setup.', 'কিছু নয় : এটি সেটআপ।')
                ]
            },

            //===================================================
            // 8. Brands, Colours and Bike Models
            //===================================================
            {
                key:'brands-colours-models',

                icon:'fas fa-tags',

                art:'brand',

                title:t('Brands, Colours and Bike Models', 'ব্র্যান্ড, রং ও বাইক মডেল (Brand Management, Color Management, Bike Models)'),

                where:'Settings > Product Settings > Brand Management / Color Management / Bike Models',

                summary:t(
                    'The brands the company sells, the colours bikes come in and the bike models of each brand. Categories, products and schemes are built on them.',
                    'কোম্পানি যে ব্র্যান্ড বিক্রি করে, বাইকের রং এবং প্রতি ব্র্যান্ডের বাইক মডেল। ক্যাটাগরি, প্রোডাক্ট ও স্কিম এগুলোর ওপর তৈরি হয়।'),

                steps:
                [
                    t('Brand Management : open the tab Motor Bike Brands or Parts & Accessories Brands and press Add.', 'Brand Management : Motor Bike Brands বা Parts & Accessories Brands ট্যাব খুলে Add চাপুন।'),
                    t('Give the Brand Name. For a motor bike brand also give the Maker\'s Name; the HS Code (Mushak 6.3) and the Motor Bikes Supplier are optional. Press Save, then add the logo.', 'Brand Name দিন। মোটর বাইক ব্র্যান্ডে Maker\'s Name-ও দিন; HS Code (Mushak 6.3) ও Motor Bikes Supplier ঐচ্ছিক। Save চাপুন, তারপর লোগো দিন।'),
                    t('Color Management : press Add. Single : type the Color Name and pick the Shade. Two-color : pick the First Colour and the Second Colour.', 'Color Management : Add চাপুন। Single : Color Name লিখে Shade বাছুন। Two-color : First Colour ও Second Colour বাছুন।'),
                    t('Bike Models : press Add. Pick the Brand and the Bike Type, give the Model Name and press Save.', 'Bike Models : Add চাপুন। Brand ও Bike Type বাছুন, Model Name দিয়ে Save চাপুন।')
                ],

                controls:
                [
                    t('Each list : Add, Refresh, Restore, History; rows View, Edit, Delete. Each form : Save or Update, Clear, back arrow; Status.', 'প্রতি তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete। প্রতি ফর্ম : Save বা Update, Clear, ফেরার তীর; Status।'),
                    t('Filters : colours by All Palette, Single Palette, Double Palette; models by All Brands and All Bike Types.', 'ফিল্টার : রং All Palette, Single Palette, Double Palette দিয়ে; মডেল All Brands ও All Bike Types দিয়ে।'),
                    t('Brand form steps : Brand, Logo & Remarks, and Brand Ledgers (motor bike brands only).', 'Brand ফর্মের ধাপ : Brand, Logo & Remarks, এবং Brand Ledgers (শুধু মোটর বাইক ব্র্যান্ড)।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('Codes are made by the system : BRAND-01 for motor bike brands, BRAND-02 for parts and accessories brands, CLR for colours, BMD for models.', 'কোড সিস্টেম তৈরি করে : মোটর বাইক ব্র্যান্ডে BRAND-01, পার্টস ও অ্যাক্সেসরিজ ব্র্যান্ডে BRAND-02, রংয়ে CLR, মডেলে BMD।'),
                    t('The kind of a brand never changes. A Parts & Accessories brand is never offered where a motor bike is picked.', 'ব্র্যান্ডের ধরন কখনো বদলায় না। Parts & Accessories ব্র্যান্ড মোটর বাইক বাছার জায়গায় কখনো দেখায় না।'),
                    t('The Brand Name is unique. The Motor Bikes Supplier must be an Active supplier whose Supply Type is Motor Bikes.', 'Brand Name আলাদা হতে হবে। Motor Bikes Supplier অবশ্যই Active এবং Supply Type Motor Bikes হতে হবে।'),
                    t('Brand logo : a JPG, PNG, WEBP or GIF picture of at most 2 MB.', 'ব্র্যান্ড লোগো : JPG, PNG, WEBP বা GIF ছবি, সর্বোচ্চ ২ MB।'),
                    t('A brand used by a product category, or whose ledger has postings, is not deleted.', 'প্রোডাক্ট ক্যাটাগরিতে ব্যবহৃত, বা লেজারে পোস্টিং থাকা ব্র্যান্ড মোছা যায় না।'),
                    t('An Inactive brand is not offered for new categories, models or schemes.', 'Inactive ব্র্যান্ড নতুন ক্যাটাগরি, মডেল বা স্কিমে দেখায় না।'),
                    t('Colour : the name is unique. A two-colour is made of two different single colours, and the same pair exists once.', 'রং : নাম আলাদা হতে হবে। Two-color দুটি ভিন্ন Single রং দিয়ে তৈরি, এবং একই জোড়া একবারই থাকে।'),
                    t('Renaming a single colour renames its two-colours. A colour used in a two-colour is not deleted.', 'Single রংয়ের নাম বদলালে তার Two-color-এর নামও বদলায়। Two-color-এ ব্যবহৃত রং মোছা যায় না।'),
                    t('Model : the Model Name is unique within its brand. The brand must be an Active motor bike brand.', 'মডেল : Model Name তার ব্র্যান্ডের ভেতরে আলাদা হতে হবে। ব্র্যান্ড অবশ্যই Active মোটর বাইক ব্র্যান্ড হতে হবে।'),
                    t('Bike Type : Scooter, Commuter, Sports, Cruiser, Electric Bike, Electric Scooter or Off-road.', 'Bike Type : Scooter, Commuter, Sports, Cruiser, Electric Bike, Electric Scooter বা Off-road।'),
                    t('A model with an empty HS Code uses its brand\'s. A model linked to a product sub category is not deleted.', 'HS Code খালি থাকলে মডেল তার ব্র্যান্ডের কোড নেয়। প্রোডাক্ট সাব ক্যাটাগরিতে যুক্ত মডেল মোছা যায় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal. Saving a motor bike brand makes its EMI Claim Receivable ledger, named after the brand.', 'জার্নাল নেই। মোটর বাইক ব্র্যান্ড Save করলে ব্র্যান্ডের নামে তার EMI Claim Receivable লেজার তৈরি হয়।'),
                    t('The ledger is renamed, made inactive, deleted and restored with the brand. Colours and models make nothing.', 'লেজার ব্র্যান্ডের সাথে নাম বদলায়, নিষ্ক্রিয় হয়, মোছে ও ফেরে। রং ও মডেল কিছু তৈরি করে না।')
                ]
            },

            //===================================================
            // 9. Product Category and Sub Category
            //===================================================
            {
                key:'product-categories',

                icon:'fas fa-sitemap',

                art:'catalog',

                title:t('Product Category and Sub Category', 'প্রোডাক্ট ক্যাটাগরি ও সাব ক্যাটাগরি (Product Category, Product Sub Category)'),

                where:'Settings > Product Settings > Product Category / Product Sub Category',

                summary:t(
                    'A category is one product type of one brand; a sub category sits inside it, and the products are made under the sub category. Saving them makes their account groups and sub groups.',
                    'ক্যাটাগরি হলো একটি ব্র্যান্ডের একটি প্রোডাক্ট টাইপ; সাব ক্যাটাগরি তার ভেতরে থাকে, এবং প্রোডাক্ট সাব ক্যাটাগরির অধীনে তৈরি হয়। এগুলো Save করলে তাদের অ্যাকাউন্ট গ্রুপ ও সাব গ্রুপ তৈরি হয়।'),

                steps:
                [
                    t('Product Category : press Add. Pick the Category Type (Motor Bikes, Spare Parts, Lubricants or Accessories) and the Brand.', 'Product Category : Add চাপুন। Category Type (Motor Bikes, Spare Parts, Lubricants বা Accessories) ও Brand বাছুন।'),
                    t('The Category Name is made from the type and the brand; for Accessories type it by hand. Press Save.', 'Category Name টাইপ ও ব্র্যান্ড থেকে তৈরি হয়; Accessories-এ হাতে লিখুন। Save চাপুন।'),
                    t('Product Sub Category : press Add and pick the Product Category.', 'Product Sub Category : Add চাপুন এবং Product Category বাছুন।'),
                    t('Motor Bikes and Spare Parts : pick the Model. Accessories : pick the Accessory Use and type the name. Lubricants : type the name.', 'Motor Bikes ও Spare Parts : Model বাছুন। Accessories : Accessory Use বেছে নাম লিখুন। Lubricants : নাম লিখুন।'),
                    t('Press Save. The step Account Sub Groups shows what was made.', 'Save চাপুন। Account Sub Groups ধাপে যা তৈরি হলো তা দেখায়।')
                ],

                controls:
                [
                    t('Each list : Add, Refresh, Restore, History; filter All Status (sub categories also All Categories); rows View, Edit, Delete.', 'প্রতি তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status (সাব ক্যাটাগরিতে All Categories-ও); সারি View, Edit, Delete।'),
                    t('Category form : steps Category and Account Groups; Sub categories Allowed or Not allowed; Status.', 'Category ফর্ম : ধাপ Category ও Account Groups; Sub categories Allowed বা Not allowed; Status।'),
                    t('Sub Category form : steps Sub Category and Account Sub Groups; Status.', 'Sub Category ফর্ম : ধাপ Sub Category ও Account Sub Groups; Status।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('Category codes : MB, SP, LB or AC and a number (e.g. MB-001). The sub category code follows its category (e.g. MB-001-001).', 'ক্যাটাগরি কোড : MB, SP, LB বা AC ও একটি নম্বর (যেমন MB-001)। সাব ক্যাটাগরির কোড তার ক্যাটাগরি অনুসরণ করে (যেমন MB-001-001)।'),
                    t('One category per brand and type. Accessories categories are named by hand, so a brand can have several.', 'প্রতি ব্র্যান্ড ও টাইপে একটি ক্যাটাগরি। Accessories ক্যাটাগরির নাম হাতে লেখা হয়, তাই একটি ব্র্যান্ডের একাধিক হতে পারে।'),
                    t('The Category Type is fixed once saved. A Motor Bikes category takes a motor bike brand only.', 'Save-এর পরে Category Type বদলায় না। Motor Bikes ক্যাটাগরি শুধু মোটর বাইক ব্র্যান্ড নেয়।'),
                    t('The account classes for Inventory, Work In Progress, Cost of Goods Sold and sales must exist and be Active before a category is saved.', 'ক্যাটাগরি Save-এর আগে Inventory, Work In Progress, Cost of Goods Sold ও সেলসের অ্যাকাউন্ট ক্লাস থাকতে হবে এবং Active হতে হবে।'),
                    t('A sub category is added only under an Active category that allows sub categories. Its category is fixed once saved.', 'সাব ক্যাটাগরি শুধু Active এবং সাব ক্যাটাগরি অনুমোদিত ক্যাটাগরির অধীনে যোগ হয়। Save-এর পরে তার ক্যাটাগরি বদলায় না।'),
                    t('A model is used once per category, and it must be a model of the category\'s brand.', 'একটি মডেল প্রতি ক্যাটাগরিতে একবার ব্যবহার হয়, এবং তা ক্যাটাগরির ব্র্যান্ডের মডেল হতে হবে।'),
                    t('Accessory Use : For Sale, Additional Accessories or Promotional Accessories. Changing it changes every accessory of the sub category.', 'Accessory Use : For Sale, Additional Accessories বা Promotional Accessories। এটি বদলালে সাব ক্যাটাগরির প্রতিটি অ্যাক্সেসরির ব্যবহারও বদলায়।'),
                    t('A category with sub categories is not deleted : delete the sub categories first.', 'সাব ক্যাটাগরি থাকা ক্যাটাগরি মোছা যায় না : আগে সাব ক্যাটাগরি মুছুন।'),
                    t('A sub category whose sub groups hold ledgers (its products) is not deleted.', 'যে সাব ক্যাটাগরির সাব গ্রুপে লেজার (তার প্রোডাক্ট) আছে তা মোছা যায় না।'),
                    t('Restore : the brand of a category, and the category and model of a sub category, must be there first.', 'Restore : ক্যাটাগরির ব্র্যান্ড, এবং সাব ক্যাটাগরির ক্যাটাগরি ও মডেল আগে থাকতে হবে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal. Saving a category makes four account groups : INV, WIP, COGS and Sales, named after the category.', 'জার্নাল নেই। ক্যাটাগরি Save করলে চারটি অ্যাকাউন্ট গ্রুপ তৈরি হয় : INV, WIP, COGS ও Sales, ক্যাটাগরির নামে।'),
                    t('Saving a sub category makes the four account sub groups under them. The product ledgers are made later by the products.', 'সাব ক্যাটাগরি Save করলে তাদের অধীনে চারটি অ্যাকাউন্ট সাব গ্রুপ তৈরি হয়। প্রোডাক্ট লেজার পরে প্রোডাক্ট থেকে তৈরি হয়।'),
                    t('The groups and sub groups are renamed, made inactive, deleted and restored with their category or sub category.', 'গ্রুপ ও সাব গ্রুপ তাদের ক্যাটাগরি বা সাব ক্যাটাগরির সাথে নাম বদলায়, নিষ্ক্রিয় হয়, মোছে ও ফেরে।')
                ]
            },

            //===================================================
            // 10. Supplier Profiles
            //===================================================
            {
                key:'supplier-profiles',

                icon:'fas fa-truck-field',

                art:'truck',

                title:t('Supplier Profiles', 'সাপ্লায়ার প্রোফাইল (Supplier Profiles)'),

                where:'Settings > Client Settings > Supplier Profiles',

                summary:t(
                    'The brand distributors, local vendors and service providers the company buys from. Saving a supplier makes its payable ledger. The code starts with SUP.',
                    'কোম্পানি যাদের কাছ থেকে কেনে সেই ব্র্যান্ড ডিস্ট্রিবিউটর, লোকাল ভেন্ডর ও সার্ভিস প্রোভাইডার। সাপ্লায়ার Save করলে তার পেয়েবল লেজার তৈরি হয়। কোড শুরু হয় SUP দিয়ে।'),

                steps:
                [
                    t('Open Supplier Profiles and press Add.', 'Supplier Profiles খুলে Add চাপুন।'),
                    t('Pick the Supplier Type and the Supply Type, give the Supplier Name and, when it has one, the Brand.', 'Supplier Type ও Supply Type বাছুন, Supplier Name দিন এবং থাকলে Brand দিন।'),
                    t('Give the Phone 1; Contact Person, Phone 2, Email and BIN (VAT Reg. No) are optional.', 'Phone 1 দিন; Contact Person, Phone 2, Email ও BIN (VAT Reg. No) ঐচ্ছিক।'),
                    t('Step Address, License & Credit : give the Address and the Credit Days; Trade License No and TIN are optional.', 'Address, License & Credit ধাপ : Address ও Credit Days দিন; Trade License No ও TIN ঐচ্ছিক।'),
                    t('Pick Prices and Invoice Price with its Margin % or Profit %, then press Save.', 'Prices এবং Margin % বা Profit %-সহ Invoice Price বেছে Save চাপুন।')
                ],

                controls:
                [
                    t('Tabs : All Suppliers, Brand Distributors, Local Vendors, Service Providers. Filters : All Supply Types, All Brands, All Status.', 'ট্যাব : All Suppliers, Brand Distributors, Local Vendors, Service Providers। ফিল্টার : All Supply Types, All Brands, All Status।'),
                    t('List : Add, Refresh, Restore, History; rows View, Edit, Delete. Form : Save or Update, Clear, back arrow; Status.', 'তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete। ফর্ম : Save বা Update, Clear, ফেরার তীর; Status।'),
                    t('Prices : Not set, Incl. VAT, Excl. VAT or No VAT. Invoice Price (not for Motor Bikes) : Not set, DP or MRP.', 'Prices : Not set, Incl. VAT, Excl. VAT বা No VAT। Invoice Price (Motor Bikes-এ নয়) : Not set, DP বা MRP।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('Supplier Type : Brand Distributor, Local Vendor or Service Provider. Supply Type : Motor Bikes, Spare Parts, Accessories or General.', 'Supplier Type : Brand Distributor, Local Vendor বা Service Provider। Supply Type : Motor Bikes, Spare Parts, Accessories বা General।'),
                    t('Purchase pages take only Active suppliers of their own Supply Type, or General.', 'ক্রয়ের পেজ শুধু নিজের Supply Type-এর, বা General-এর Active সাপ্লায়ার নেয়।'),
                    t('Phone : 11 digits starting with 01. Phone 2 cannot be the same as Phone 1.', 'ফোন : ০১ দিয়ে শুরু ১১ অঙ্ক। Phone 2 ও Phone 1 এক হতে পারে না।'),
                    t('BIN is 9 to 13 digits and TIN is 12 digits, or left empty.', 'BIN ৯ থেকে ১৩ অঙ্ক এবং TIN ১২ অঙ্ক, অথবা খালি।'),
                    t('Phone 1, BIN and TIN are each unique among suppliers of the same Supply Type. The name may repeat.', 'Phone 1, BIN ও TIN প্রতিটি একই Supply Type-এর সাপ্লায়ারদের মধ্যে আলাদা হতে হবে। নাম একই হতে পারে।'),
                    t('Credit Days is from 0 to 365 (0 = pay on purchase).', 'Credit Days ০ থেকে ৩৬৫ (০ = ক্রয়ের সময় পরিশোধ)।'),
                    t('An MRP invoice is always VAT inclusive : choose Incl. VAT or No VAT for Prices.', 'MRP ইনভয়েস সবসময় VAT-সহ : Prices-এ Incl. VAT বা No VAT বাছুন।'),
                    t('Margin % (on MRP) must be under 100; it gives the cost on the purchase order and the purchase. Profit % (on DP) is at most 999.99 and is for the pricing page.', 'Margin % (on MRP) ১০০-র কম হতে হবে; তা পারচেজ অর্ডার ও ক্রয়ে খরচ ঠিক করে। Profit % (on DP) সর্বোচ্চ ৯৯৯.৯৯ এবং প্রাইসিং পেজের জন্য।'),
                    t('A supplier that is the Motor Bikes Supplier of a brand is not deleted and keeps its Supply Type : change it on Brand Management first.', 'যে সাপ্লায়ার কোনো ব্র্যান্ডের Motor Bikes Supplier তা মোছা যায় না এবং Supply Type বদলায় না : আগে Brand Management-এ বদলান।'),
                    t('Restore brings back the supplier deleted last, unless its Phone 1, BIN or TIN is taken.', 'Restore সর্বশেষ মোছা সাপ্লায়ার ফেরায়, যদি না তার Phone 1, BIN বা TIN অন্য কেউ নিয়ে থাকে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal. Save makes the supplier\'s payable ledger, named with the supplier, brand, supply type and Phone 1.', 'জার্নাল নেই। Save করলে সাপ্লায়ারের পেয়েবল লেজার তৈরি হয়, নাম হয় সাপ্লায়ার, ব্র্যান্ড, সাপ্লাই টাইপ ও Phone 1 দিয়ে।'),
                    t('The ledger is renamed, made inactive, deleted and restored with the supplier.', 'লেজার সাপ্লায়ারের সাথে নাম বদলায়, নিষ্ক্রিয় হয়, মোছে ও ফেরে।')
                ]
            },

            //===================================================
            // 11. Customer Profiles
            //===================================================
            {
                key:'customer-profiles',

                icon:'fas fa-users',

                art:'people',

                title:t('Customer Profiles', 'গ্রাহক প্রোফাইল (Customer Profiles)'),

                where:'Settings > Client Settings > Customer Profiles',

                summary:t(
                    'The customers : Inbound (bike buyers, individual or corporate) and Outside (service and counter customers). Saving a customer makes its receivable ledger. Codes start with CIB and COS.',
                    'গ্রাহক : Inbound (বাইক ক্রেতা, ব্যক্তি বা প্রতিষ্ঠান) ও Outside (সার্ভিস ও কাউন্টার গ্রাহক)। গ্রাহক Save করলে তার রিসিভেবল লেজার তৈরি হয়। কোড শুরু হয় CIB ও COS দিয়ে।'),

                steps:
                [
                    t('Open Customer Profiles, pick the tab and press Add. On the form choose Inbound Customer or Outside Customer.', 'Customer Profiles খুলে ট্যাব বেছে Add চাপুন। ফর্মে Inbound Customer বা Outside Customer বাছুন।'),
                    t('Inbound, Individual : give the Customer Name, Father\'s Name, Mother\'s Name, NID No, Date of Birth, Sex and Phone 1.', 'Inbound, Individual : Customer Name, Father\'s Name, Mother\'s Name, NID No, Date of Birth, Sex ও Phone 1 দিন।'),
                    t('Inbound, Corporate / Institution : give the Customer Name, Contact Person, Contact Person NID and Phone 1; TIN No and BIN No are optional.', 'Inbound, Corporate / Institution : Customer Name, Contact Person, Contact Person NID ও Phone 1 দিন; TIN No ও BIN No ঐচ্ছিক।'),
                    t('Step Addresses & Accounts : pick the Location, give the Present Address and the Registration Address, and the Credit Limit (0 = cash only).', 'Addresses & Accounts ধাপ : Location বাছুন, Present Address ও Registration Address দিন, এবং Credit Limit দিন (০ = শুধু নগদ)।'),
                    t('Outside : the Customer Name and Phone 1 are enough; give the Credit Limit on the second step.', 'Outside : Customer Name ও Phone 1 যথেষ্ট; দ্বিতীয় ধাপে Credit Limit দিন।'),
                    t('Press Save, then add the Photo if needed.', 'Save চাপুন, তারপর দরকার হলে Photo দিন।')
                ],

                controls:
                [
                    t('Tabs : Individual Customers - Inbound, Corporate Customers - Inbound, Outside Customers. Filters : All Locations, All Status.', 'ট্যাব : Individual Customers - Inbound, Corporate Customers - Inbound, Outside Customers। ফিল্টার : All Locations, All Status।'),
                    t('List : Add, Refresh, Restore, History; rows View, Edit, Delete. Form : Save or Update, Clear, back arrow.', 'তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete। ফর্ম : Save বা Update, Clear, ফেরার তীর।'),
                    t('Right panel : Status (Active or Inactive) and Stop Sale Until Due Cleared (Stopped While Due or Cash Sale Allowed).', 'ডান প্যানেল : Status (Active বা Inactive) এবং Stop Sale Until Due Cleared (Stopped While Due বা Cash Sale Allowed)।'),
                    t('Walk-in strip with Clear tag : only on an Outside customer added at a sales counter.', 'Clear tag-সহ Walk-in স্ট্রিপ : শুধু সেলস কাউন্টারে যোগ করা Outside গ্রাহকে।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Restore needs Restore; rows View, Edit, Delete need View, Update, Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Restore-এ Restore; সারির View, Edit, Delete-এ View, Update, Delete লাগে।')
                ],

                rules:
                [
                    t('Phone 1 is unique among all customers : 11 digits starting with 01. Phone 2 cannot be the same.', 'Phone 1 সব গ্রাহকের মধ্যে আলাদা হতে হবে : ০১ দিয়ে শুরু ১১ অঙ্ক। Phone 2 একই হতে পারে না।'),
                    t('NID No is 10, 13 or 17 digits and unique among Inbound customers. TIN is 12 digits; BIN is 9 or 13 digits.', 'NID No ১০, ১৩ বা ১৭ অঙ্ক এবং Inbound গ্রাহকদের মধ্যে আলাদা। TIN ১২ অঙ্ক; BIN ৯ বা ১৩ অঙ্ক।'),
                    t('The Display Name is the name and Phone 1. The Customer Code is made by the system.', 'Display Name হলো নাম ও Phone 1। Customer Code সিস্টেম তৈরি করে।'),
                    t('A motor bike is quoted, booked or sold only to an Inbound customer with the full profile.', 'মোটর বাইক শুধু পূর্ণ প্রোফাইলসহ Inbound গ্রাহককে কোটেশন, বুকিং বা বিক্রি করা হয়।'),
                    t('An Outside customer can be converted to Inbound : it gets a new code and keeps the old one as Previous Code, with the same ledger. Inbound is never changed to Outside.', 'Outside গ্রাহককে Inbound-এ রূপান্তর করা যায় : নতুন কোড পায় এবং পুরনোটি Previous Code হিসেবে থাকে, লেজার একই। Inbound কখনো Outside হয় না।'),
                    t('Credit Limit 0 = cash only. A customer who already owes gets no new credit until the due is cleared.', 'Credit Limit ০ = শুধু নগদ। যে গ্রাহকের বকেয়া আছে তিনি বকেয়া পরিশোধ না হওয়া পর্যন্ত নতুন বাকি পান না।'),
                    t('Stop Sale Until Due Cleared ticked : while the customer owes, no sales invoice and no service bill is made for him, cash too.', 'Stop Sale Until Due Cleared টিক দেওয়া : গ্রাহকের বকেয়া থাকলে তার জন্য কোনো সেলস ইনভয়েস বা সার্ভিস বিল হয় না, নগদেও নয়।'),
                    t('A walk-in customer is cash only, with no EMI and no booking, until the profile is completed and the tag cleared.', 'Walk-in গ্রাহক শুধু নগদে, EMI ও বুকিং ছাড়া, যতক্ষণ না প্রোফাইল সম্পূর্ণ হয় ও ট্যাগ সরানো হয়।'),
                    t('An Inactive customer is refused on sales invoices. Delete also deletes the ledger.', 'Inactive গ্রাহক সেলস ইনভয়েসে নেওয়া হয় না। Delete করলে লেজারও মোছে।'),
                    t('Restore brings back the customer deleted last, unless its Phone 1 or NID is taken.', 'Restore সর্বশেষ মোছা গ্রাহক ফেরায়, যদি না তার Phone 1 বা NID অন্য কেউ নিয়ে থাকে।'),
                    t('Photo : JPG or PNG, at most 2 MB. Remarks are only for your team, never printed.', 'Photo : JPG বা PNG, সর্বোচ্চ ২ MB। Remarks শুধু আপনার টিমের জন্য, কখনো ছাপা হয় না।')
                ],

                switches:
                [
                    t('Allow Credit Sale (Sales Configuration, one for MB, SP, AC) : ON = an invoice may keep an unpaid balance. OFF = it must be paid in full.', 'Allow Credit Sale (Sales Configuration, MB, SP, AC-র জন্য একটি করে) : ON = ইনভয়েসে বকেয়া থাকতে পারে। OFF = পুরো পরিশোধ করতে হবে।'),
                    t('Enforce Credit Limit : ON = a sale above the Credit Limit is refused. OFF = only a warning.', 'Enforce Credit Limit : ON = Credit Limit-এর ওপরে বিক্রি নেওয়া হয় না। OFF = শুধু সতর্কবার্তা।'),
                    t('Edit Credit Limit on Sales Invoice : ON = the limit can be changed from the invoice, up to the switch\'s value. OFF = only on Customer Profiles.', 'Edit Credit Limit on Sales Invoice : ON = ইনভয়েস থেকে লিমিট বদলানো যায়, সুইচের মান পর্যন্ত। OFF = শুধু Customer Profiles-এ।'),
                    t('Allow Walk-in Customers (SP, AC) : ON = Add Customer on the invoice makes a walk-in Outside customer. OFF = the customer must already be in Customer Profiles.', 'Allow Walk-in Customers (SP, AC) : ON = ইনভয়েসে Add Customer একটি Walk-in Outside গ্রাহক তৈরি করে। OFF = গ্রাহক আগে থেকেই Customer Profiles-এ থাকতে হবে।'),
                    t('Stop Sale While Customer Owes (MB, SP, AC) : ON = any customer who owes cannot buy on that page. OFF = cash is allowed, new credit is not.', 'Stop Sale While Customer Owes (MB, SP, AC) : ON = বকেয়া থাকা কোনো গ্রাহক ওই পেজে কিনতে পারেন না। OFF = নগদ চলে, নতুন বাকি নয়।')
                ],

                posts:
                [
                    t('No journal. Save makes the customer\'s receivable ledger, named with the Display Name.', 'জার্নাল নেই। Save করলে গ্রাহকের রিসিভেবল লেজার তৈরি হয়, নাম হয় Display Name দিয়ে।'),
                    t('The ledger is renamed, made inactive, deleted and restored with the customer.', 'লেজার গ্রাহকের সাথে নাম বদলায়, নিষ্ক্রিয় হয়, মোছে ও ফেরে।')
                ]
            },

            //===================================================
            // 12. Bike Accessory Schemes
            //===================================================
            {
                key:'bike-accessory-schemes',

                icon:'fas fa-gift',

                art:'helmet',

                title:t('Bike Accessory Schemes', 'বাইক অ্যাক্সেসরি স্কিম (Bike Accessory Schemes)'),

                where:'Settings > Product Settings > Bike Accessory Schemes',

                inFlow:false,

                summary:t(
                    'The free or promotional accessories given with a bike model, all year or for a window. A purchase and a bike sale read the scheme by themselves. The code starts with BAS.',
                    'বাইক মডেলের সাথে দেওয়া ফ্রি বা প্রমোশনাল অ্যাক্সেসরিজ, সারা বছর বা নির্দিষ্ট সময়ের জন্য। ক্রয় ও বাইক বিক্রি নিজে থেকেই স্কিম পড়ে। কোড শুরু হয় BAS দিয়ে।'),

                steps:
                [
                    t('Open Bike Accessory Schemes and press Add.', 'Bike Accessory Schemes খুলে Add চাপুন।'),
                    t('Give the Scheme Name, pick the Accessory Type (Additional or Promotional) and the Source (Supplier or Company).', 'Scheme Name দিন, Accessory Type (Additional বা Promotional) ও Source (Supplier বা Company) বাছুন।'),
                    t('Give the Valid From. A Promotional scheme also needs the Valid To; an Additional scheme runs all year.', 'Valid From দিন। Promotional স্কিমে Valid To-ও লাগে; Additional স্কিম সারা বছর চলে।'),
                    t('Step Bikes & Accessories : pick the Brand, the Bike Models and the Accessories with the Quantity per bike.', 'Bikes & Accessories ধাপ : Brand, Bike Models ও Quantity per bike-সহ Accessories বাছুন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filters All Types (Additional, Promotional, Expired) and All Brands; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Types (Additional, Promotional, Expired) ও All Brands; সারি View, Edit, Delete।'),
                    t('Product List button : the Additional Accessories and Promotional Accessories, read only; Back to Schemes returns.', 'Product List বোতাম : Additional Accessories ও Promotional Accessories, শুধু দেখার; Back to Schemes ফেরায়।'),
                    t('Form : steps Scheme and Bikes & Accessories; Add all for the models; Save or Update, Clear.', 'ফর্ম : ধাপ Scheme ও Bikes & Accessories; মডেলের জন্য Add all; Save বা Update, Clear।')
                ],

                rules:
                [
                    t('The Scheme Name is unique. A scheme needs at least one bike model and one accessory.', 'Scheme Name আলাদা হতে হবে। স্কিমে কমপক্ষে একটি বাইক মডেল ও একটি অ্যাক্সেসরি লাগে।'),
                    t('Quantity per bike is from 1 to 99. The same accessory is listed once.', 'Quantity per bike ১ থেকে ৯৯। একই অ্যাক্সেসরি একবারই থাকে।'),
                    t('Source Supplier : only Additional or Promotional Accessories, at zero cost. Source Company : For Sale accessories, given at cost.', 'Source Supplier : শুধু Additional বা Promotional Accessories, শূন্য খরচে। Source Company : For Sale অ্যাক্সেসরিজ, খরচমূল্যে দেওয়া।'),
                    t('A bike model is in one active scheme of the same type and source for the same dates.', 'একই তারিখে একটি বাইক মডেল একই টাইপ ও সোর্সের একটি সক্রিয় স্কিমে থাকে।'),
                    t('Motor bike purchase : a Supplier scheme valid on the purchase date makes the accessories due from the supplier, received at zero cost.', 'মোটর বাইক ক্রয় : ক্রয়ের তারিখে বৈধ Supplier স্কিম সাপ্লায়ারের কাছ থেকে পাওনা অ্যাক্সেসরিজ তৈরি করে, শূন্য খরচে রিসিভ হয়।'),
                    t('Bike sale : every active scheme of the model valid on the invoice date gives its accessories as gifts from the branch\'s stock.', 'বাইক বিক্রি : ইনভয়েসের তারিখে বৈধ মডেলের প্রতিটি সক্রিয় স্কিম শাখার স্টক থেকে তার অ্যাক্সেসরিজ উপহার হিসেবে দেয়।'),
                    t('A gift with no stock stays Pending and is given later on the delivery.', 'স্টক না থাকা উপহার Pending থাকে এবং পরে ডেলিভারিতে দেওয়া হয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing on save. On the bike sale the cost of a gift is posted : Debit Promotional Expenses; Credit the accessory\'s stock ledger. A zero-cost gift posts nothing.', 'Save-এ কিছু নয়। বাইক বিক্রিতে উপহারের খরচ পোস্ট হয় : Promotional Expenses ডেবিট; অ্যাক্সেসরির স্টক লেজার ক্রেডিট। শূন্য খরচের উপহারে কিছু পোস্ট হয় না।')
                ]
            },

            //===================================================
            // 13. Chart of Inventory, Price List, Product List
            //===================================================
            {
                key:'product-lists',

                icon:'fas fa-list-ul',

                art:'parts',

                title:t('Chart of Inventory, Price List and Product List', 'চার্ট অব ইনভেন্টরি, প্রাইস লিস্ট ও প্রোডাক্ট লিস্ট'),

                where:'Settings > Product Settings > Chart of Inventory / Price List / Product List',

                inFlow:false,

                summary:t(
                    'Three read-only pages : the tree of types, categories, sub categories and products; the current MRP of every product with cost and markup; and the product catalogue to print.',
                    'তিনটি শুধু দেখার পেজ : টাইপ, ক্যাটাগরি, সাব ক্যাটাগরি ও প্রোডাক্টের ট্রি; প্রতি প্রোডাক্টের বর্তমান MRP, খরচ ও মার্কআপসহ; এবং প্রিন্টের জন্য প্রোডাক্ট ক্যাটালগ।'),

                steps:
                [
                    t('Chart of Inventory : open a Category Type in the Navigator and go down to its products. Check the tile Links checked.', 'Chart of Inventory : Navigator-এ একটি Category Type খুলে তার প্রোডাক্ট পর্যন্ত যান। Links checked টাইল দেখে নিন।'),
                    t('Price List : pick the Product Type and the other filters, then press Submit.', 'Price List : Product Type ও অন্য ফিল্টার বেছে Submit চাপুন।'),
                    t('Product List : pick the Product Type and the Status, then press Submit.', 'Product List : Product Type ও Status বেছে Submit চাপুন।'),
                    t('Press Print for the paper or the Excel sheet.', 'কাগজ বা Excel শিটের জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('Chart of Inventory : Print, Refresh, Expand all, Collapse all; All, Active, Inactive; Print asks the scope, how far down, the columns and the page.', 'Chart of Inventory : Print, Refresh, Expand all, Collapse all; All, Active, Inactive; Print-এ পরিসর, কত নিচ পর্যন্ত, কলাম ও পেজ জিজ্ঞেস করে।'),
                    t('Price List filter : Product Type, Stock Type, Brand, Category, Sub Category, Stock (All, In stock, No stock), Price (All, Priced, Unpriced).', 'Price List ফিল্টার : Product Type, Stock Type, Brand, Category, Sub Category, Stock (All, In stock, No stock), Price (All, Priced, Unpriced)।'),
                    t('View switches : Group by sub category, Show part number; on Product List also Show MRP.', 'ভিউ সুইচ : Group by sub category, Show part number; Product List-এ Show MRP-ও।'),
                    t('Print : needs the Print permission on the page, and the list must be shown with Submit first.', 'Print : পেজে Print অনুমতি লাগে, এবং আগে Submit দিয়ে তালিকা দেখাতে হবে।')
                ],

                rules:
                [
                    t('Nothing is added or changed on these pages.', 'এই পেজগুলোতে কিছু যোগ বা পরিবর্তন হয় না।'),
                    t('Chart of Inventory lists a link issue when a category, sub category or product lost its parent or its account group, sub group or ledger.', 'ক্যাটাগরি, সাব ক্যাটাগরি বা প্রোডাক্ট তার প্যারেন্ট বা অ্যাকাউন্ট গ্রুপ, সাব গ্রুপ বা লেজার হারালে Chart of Inventory লিংক সমস্যা দেখায়।'),
                    t('Price List shows every product, in stock or not. Unpriced = no MRP declared and no priced batch : not saleable.', 'Price List প্রতিটি প্রোডাক্ট দেখায়, স্টকে থাকুক বা না থাকুক। Unpriced = MRP ঘোষণা নেই এবং দামসহ ব্যাচ নেই : বিক্রিযোগ্য নয়।'),
                    t('Price List marks a product whose MRP is below its cost.', 'যে প্রোডাক্টের MRP খরচের নিচে, Price List তা চিহ্নিত করে।'),
                    t('Product List never shows stock, cost or markup : it may be handed out.', 'Product List কখনো স্টক, খরচ বা মার্কআপ দেখায় না : এটি বাইরে দেওয়া যায়।')
                ],

                switches:
                [
                    t('Profit % On Sale Price : OFF = Markup % is worked on the cost. ON = it is worked on the net sale price (MRP less its VAT).', 'Profit % On Sale Price : OFF = Markup % খরচের ওপর হিসাব হয়। ON = নিট বিক্রয়মূল্যের (MRP থেকে তার VAT বাদ) ওপর হিসাব হয়।')
                ],

                posts:
                [
                    t('Nothing : they are reports.', 'কিছু নয় : এগুলো রিপোর্ট।')
                ]
            },

            //===================================================
            // 14. Backup Center
            //===================================================
            {
                key:'backup-center',

                icon:'fas fa-database',

                art:'backup',

                title:t('Backup Center', 'ব্যাকআপ সেন্টার (Backup Center)'),

                where:'Settings > General Settings > Backup Center',

                inFlow:false,

                summary:t(
                    'The status of the nightly backup and the last backups. A backup can also be taken by hand, for example before a month end.',
                    'রাতের ব্যাকআপের অবস্থা ও সর্বশেষ ব্যাকআপগুলো। হাতেও ব্যাকআপ নেওয়া যায়, যেমন মাস শেষের আগে।'),

                steps:
                [
                    t('Open Backup Center and read the status card : Last backup, Next run, Saved on, Kept.', 'Backup Center খুলে স্ট্যাটাস কার্ড পড়ুন : Last backup, Next run, Saved on, Kept।'),
                    t('To take one now press Backup.', 'এখনই নিতে Backup চাপুন।'),
                    t('Give a note if you want (e.g. Before month end) and press Backup. It takes about a minute.', 'চাইলে নোট দিন (যেমন Before month end) এবং Backup চাপুন। প্রায় এক মিনিট লাগে।'),
                    t('The new backup shows in the list with its kind, size and copies.', 'নতুন ব্যাকআপ তার ধরন, আকার ও কপিসহ তালিকায় দেখায়।')
                ],

                controls:
                [
                    t('Refresh : always there.', 'Refresh : সবসময় থাকে।'),
                    t('Backup : only for a user with the Take Backup activity on this page.', 'Backup : শুধু এই পেজে Take Backup অ্যাক্টিভিটি থাকা ব্যবহারকারীর জন্য।'),
                    t('List : the last 10 backups : Taken, Kind, Note, Size, By, Copies (2 PCs or 1 PC).', 'তালিকা : সর্বশেষ ১০টি ব্যাকআপ : Taken, Kind, Note, Size, By, Copies (2 PCs বা 1 PC)।')
                ],

                rules:
                [
                    t('The page is read only : there is no restore, delete or download here. Restores are done by AppCore support.', 'পেজটি শুধু দেখার : এখানে রিস্টোর, মোছা বা ডাউনলোড নেই। রিস্টোর AppCore সাপোর্ট করে।'),
                    t('Opening the page needs View on it.', 'পেজ খুলতে তাতে View অনুমতি লাগে।'),
                    t('Kinds : Nightly, Weekly, Monthly, and Client for one taken here. A backup taken here is not removed by the automatic clean-up.', 'ধরন : Nightly, Weekly, Monthly, এবং এখানে নেওয়াটির জন্য Client। এখানে নেওয়া ব্যাকআপ স্বয়ংক্রিয় পরিষ্কারে মোছে না।'),
                    t('When the card says the last backup failed or there is no recent backup : take a backup now and tell AppCore support.', 'কার্ড যখন বলে শেষ ব্যাকআপ ব্যর্থ বা সাম্প্রতিক ব্যাকআপ নেই : এখনই ব্যাকআপ নিন এবং AppCore সাপোর্টকে জানান।'),
                    t('When the nightly backup is turned off, ask AppCore support to turn it on.', 'রাতের ব্যাকআপ বন্ধ থাকলে AppCore সাপোর্টকে চালু করতে বলুন।'),
                    t('A warning after Backup means it was saved on this PC only : the copy to the second PC failed.', 'Backup-এর পরে সতর্কবার্তা মানে শুধু এই PC-তে সেভ হয়েছে : দ্বিতীয় PC-তে কপি ব্যর্থ হয়েছে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : no accounting entry.', 'কিছু নয় : কোনো হিসাবের এন্ট্রি নেই।')
                ]
            },

            //===================================================
            // 15. Website and Application Configuration
            //===================================================
            {
                key:'website-application-configuration',

                icon:'fas fa-globe',

                art:'workspace',

                title:t('Website and Application Configuration', 'ওয়েবসাইট ও অ্যাপ্লিকেশন কনফিগারেশন'),

                where:'Settings > General Settings > Website Configuration, and Settings > Application Configuration',

                inFlow:false,

                summary:t(
                    'What the company\'s public website shows, and how the application itself looks : the login page, the dashboards with their widgets and the order of the menu.',
                    'কোম্পানির পাবলিক ওয়েবসাইট কী দেখায়, এবং অ্যাপ্লিকেশন নিজে কেমন দেখায় : লগইন পেজ, উইজেটসহ ড্যাশবোর্ড এবং মেনুর ক্রম।'),

                steps:
                [
                    t('Website Configuration : go through the tabs (Design, General, Contact & Location, Brands, Bikes and the rest) and press Update.', 'Website Configuration : ট্যাবগুলো (Design, General, Contact & Location, Brands, Bikes ও বাকিগুলো) দেখে Update চাপুন।'),
                    t('Press Website to open the site and check it. Changes show within a minute.', 'সাইট খুলে দেখতে Website চাপুন। পরিবর্তন এক মিনিটের মধ্যে দেখায়।'),
                    t('Login Pages : add a page, then edit it and set the Status to Active to use it.', 'Login Pages : একটি পেজ যোগ করুন, তারপর Edit করে ব্যবহারের জন্য Status Active করুন।'),
                    t('Dashboards : add a dashboard (Default or Role Based). Widget Configuration : pick the dashboard and add each widget with its width and order.', 'Dashboards : একটি ড্যাশবোর্ড যোগ করুন (Default বা Role Based)। Widget Configuration : ড্যাশবোর্ড বেছে প্রতিটি উইজেট তার প্রস্থ ও ক্রমসহ যোগ করুন।'),
                    t('Menu Order : move modules, menus and pages up or down, or hide them, then press Save and sign in again.', 'Menu Order : মডিউল, মেনু ও পেজ ওপরে বা নিচে সরান, বা লুকান, তারপর Save চেপে আবার সাইন ইন করুন।')
                ],

                controls:
                [
                    t('Website Configuration : Update (needs Update), Website, History. Design tab : Preview Deep, Preview Light, Set as default.', 'Website Configuration : Update (Update অনুমতি লাগে), Website, History। Design ট্যাব : Preview Deep, Preview Light, Set as default।'),
                    t('Login Pages, Dashboards, Widget Configuration lists : Add, Refresh, Restore, History; rows View, Edit, Delete; Preview or View on the row.', 'Login Pages, Dashboards, Widget Configuration তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete; সারিতে Preview বা View।'),
                    t('Menu Order : Save (needs Update on Menu Order) and Clear.', 'Menu Order : Save (Menu Order-এ Update লাগে) ও Clear।')
                ],

                rules:
                [
                    t('Website : the company, branches, bikes, prices and stock come from their own pages, not from here.', 'ওয়েবসাইট : কোম্পানি, শাখা, বাইক, দাম ও স্টক তাদের নিজের পেজ থেকে আসে, এখান থেকে নয়।'),
                    t('Public website on switched off : the website address opens the login page.', 'Public website on বন্ধ থাকলে : ওয়েবসাইটের ঠিকানা লগইন পেজ খোলে।'),
                    t('Visitors see only the default design. Set as default, then Update, publishes it.', 'ভিজিটর শুধু ডিফল্ট ডিজাইন দেখেন। Set as default, তারপর Update করলে তা প্রকাশ হয়।'),
                    t('Website photos : JPG, PNG or WEBP, at most 5 MB. A photo is saved with the next Update.', 'ওয়েবসাইটের ছবি : JPG, PNG বা WEBP, সর্বোচ্চ ৫ MB। ছবি পরের Update-এ সেভ হয়।'),
                    t('Social links must start with https://. EMI down payment options are from 0 to 90 % and months from 1 to 120.', 'সোশ্যাল লিংক https:// দিয়ে শুরু হতে হবে। EMI ডাউন পেমেন্ট অপশন ০ থেকে ৯০ % এবং মাস ১ থেকে ১২০।'),
                    t('Login Pages : a new page is saved Inactive. Making one Active makes all the others Inactive.', 'Login Pages : নতুন পেজ Inactive হিসেবে সেভ হয়। একটিকে Active করলে বাকি সব Inactive হয়।'),
                    t('Dashboards : a Role Based dashboard needs its Role Profile.', 'Dashboards : Role Based ড্যাশবোর্ডে তার Role Profile লাগে।'),
                    t('Widget Configuration : one configuration per dashboard; a widget and an order number are used once; widths are 12, 8, 6, 4 or 3.', 'Widget Configuration : প্রতি ড্যাশবোর্ডে একটি কনফিগারেশন; একটি উইজেট ও একটি ক্রম নম্বর একবার ব্যবহার হয়; প্রস্থ ১২, ৮, ৬, ৪ বা ৩।'),
                    t('Menu Order : Security & Permission, Settings, Application Configuration and Menu Order can be moved but never hidden.', 'Menu Order : Security & Permission, Settings, Application Configuration ও Menu Order সরানো যায় কিন্তু কখনো লুকানো যায় না।')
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
            // 16. Pages now under other modules
            //===================================================
            {
                key:'pages-moved',

                icon:'fas fa-right-left',

                art:'accounts',

                title:t('Setup Pages Now Under Other Modules', 'যে সেটআপ পেজগুলো এখন অন্য মডিউলে'),

                where:'Accounts & Finance, Service Operations, Sales Operations, Accessories Operations, Membership Management',

                inFlow:false,

                summary:t(
                    'Some setup pages were once under Settings and now sit in the module that uses them. The old addresses open the new place by themselves.',
                    'কিছু সেটআপ পেজ আগে Settings-এ ছিল, এখন যে মডিউল সেগুলো ব্যবহার করে সেখানে আছে। পুরনো ঠিকানা নিজে থেকেই নতুন জায়গা খোলে।'),

                steps:
                [
                    t('Accounts pages : open Accounts & Finance > Accounts Setup.', 'অ্যাকাউন্টসের পেজ : Accounts & Finance > Accounts Setup খুলুন।'),
                    t('Service pages : open Service Operations > Service Setup.', 'সার্ভিসের পেজ : Service Operations > Service Setup খুলুন।'),
                    t('Product pages of one module : open the Product Setup menu of that module.', 'একটি মডিউলের প্রোডাক্ট পেজ : ওই মডিউলের Product Setup মেনু খুলুন।'),
                    t('Read the Operation Guideline of that module for the rules of these pages.', 'এই পেজগুলোর নিয়মের জন্য ওই মডিউলের Operation Guideline পড়ুন।')
                ],

                controls:
                [
                    t('Accounts & Finance > Accounts Setup : Account Class, Account Group, Account Sub Group, General Ledgers, Chart of Accounts, Posting Setup.', 'Accounts & Finance > Accounts Setup : Account Class, Account Group, Account Sub Group, General Ledgers, Chart of Accounts, Posting Setup।'),
                    t('Accounts & Finance > Accounts Setup : Cash Accounts, Bank Setup, Bank Accounts, Check Books, MFS Accounts, POS Accounts, Card Setup, Card Charges, EMI Accounts, EMI Reimbursement Schemes.', 'Accounts & Finance > Accounts Setup : Cash Accounts, Bank Setup, Bank Accounts, Check Books, MFS Accounts, POS Accounts, Card Setup, Card Charges, EMI Accounts, EMI Reimbursement Schemes।'),
                    t('Service Operations > Service Setup : Service Category, Service Sub Category, Service Policy, Labor Chart, Scheduled Services, Customized Services, Chart of Services.', 'Service Operations > Service Setup : Service Category, Service Sub Category, Service Policy, Labor Chart, Scheduled Services, Customized Services, Chart of Services।'),
                    t('Sales Operations > Product Setup : Motor Bikes, Model Onboarding, Motor Bike Specifications. Sales Operations > Sales Setup : PDI Templates.', 'Sales Operations > Product Setup : Motor Bikes, Model Onboarding, Motor Bike Specifications। Sales Operations > Sales Setup : PDI Templates।'),
                    t('Service Operations > Product Setup : Spare Parts & Lubricants, Parts Onboarding.', 'Service Operations > Product Setup : Spare Parts & Lubricants, Parts Onboarding।'),
                    t('Accessories Operations > Product Setup : Accessories, Accessories Onboarding.', 'Accessories Operations > Product Setup : Accessories, Accessories Onboarding।'),
                    t('Membership Management > Membership Setup : Membership Services.', 'Membership Management > Membership Setup : Membership Services।')
                ],

                rules:
                [
                    t('Set these up after the Settings flow : the accounts first, then the products and the services.', 'Settings-এর ধারার পরে এগুলো সেটআপ করুন : আগে অ্যাকাউন্টস, তারপর প্রোডাক্ট ও সার্ভিস।'),
                    t('The account classes must be there before a Product Category is saved, and the receivable and payable sub groups before a customer or a supplier is saved.', 'Product Category Save-এর আগে অ্যাকাউন্ট ক্লাস থাকতে হবে, এবং গ্রাহক বা সাপ্লায়ার Save-এর আগে রিসিভেবল ও পেয়েবল সাব গ্রুপ থাকতে হবে।'),
                    t('A cash account, with its Central Cash or Petty Cash tick, is made on Cash Accounts for each branch.', 'ক্যাশ অ্যাকাউন্ট, তার Central Cash বা Petty Cash টিকসহ, প্রতি শাখার জন্য Cash Accounts-এ তৈরি হয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : this is only a list of where the pages are.', 'কিছু নয় : এটি শুধু পেজগুলো কোথায় আছে তার তালিকা।')
                ]
            }
        ]
    };
