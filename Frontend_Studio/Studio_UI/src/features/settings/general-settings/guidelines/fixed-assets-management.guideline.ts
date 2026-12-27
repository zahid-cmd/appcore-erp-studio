//===============================================================
// Operation Guideline : Fixed Assets Management (MOD-017)
//
// Written from the rules of Asset Groups, Depreciation Setup,
// Asset Locations, Asset Configuration, Opening Assets, Asset
// Acquisitions, Fixed Asset Register, Charge Depreciation, Asset
// Disposals, Asset Verification, Depreciation Schedule, Fixed
// Asset Schedule and Asset Tags, as they stood on 2026-12-25.
// When a rule or a switch of these pages changes, change its line
// here too.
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


export const FIXED_ASSETS_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-017',

        title:t('Fixed Assets Management', 'স্থায়ী সম্পদ ব্যবস্থাপনা'),

        intro:t(
            'The fixed assets of the company : the asset groups, their depreciation and the locations are set up once. Then the old assets are entered, new assets are bought, depreciation is charged every month and an asset is disposed at the end. After the flow come the configuration, the physical count and the reports.',
            'কোম্পানির স্থায়ী সম্পদ : অ্যাসেট গ্রুপ, তাদের অবচয় ও লোকেশন একবার সেটআপ হয়। তারপর পুরনো সম্পদ এন্ট্রি হয়, নতুন সম্পদ কেনা হয়, প্রতি মাসে অবচয় চার্জ হয় এবং শেষে সম্পদ ডিসপোজ হয়। ধারার পরে আছে কনফিগারেশন, বাস্তব গণনা ও রিপোর্ট।'),

        operations:
        [
            //===================================================
            // 1. Asset Groups
            //===================================================
            {
                key:'asset-groups',

                icon:'fas fa-layer-group',

                art:'catalog',

                title:t('Asset Groups', 'অ্যাসেট গ্রুপ (Asset Groups)'),

                where:'Fixed Assets Management > Asset Setup > Asset Groups',

                summary:t(
                    'The kinds of asset the company owns (furniture, computers, vehicles). Saving a group makes its two ledgers. Its code starts with FAC.',
                    'কোম্পানির সম্পদের ধরন (ফার্নিচার, কম্পিউটার, গাড়ি)। গ্রুপ Save করলে তার দুটি লেজার তৈরি হয়। কোড শুরু হয় FAC দিয়ে।'),

                steps:
                [
                    t('Open Asset Groups and press Add. The next Code is shown.', 'Asset Groups খুলে Add চাপুন। পরের Code দেখায়।'),
                    t('Give the Asset Group Name.', 'Asset Group Name দিন।'),
                    t('Set One card for many items allowed and Active as needed, then press Save.', 'প্রয়োজনমতো One card for many items allowed ও Active ঠিক করে Save চাপুন।'),
                    t('Next declare the depreciation of the group on Depreciation Setup (the next step).', 'এরপর Depreciation Setup-এ গ্রুপের অবচয় ঘোষণা করুন (পরের ধাপ)।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; tabs All Asset Groups and Depreciation Not Declared; filter All Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ট্যাব All Asset Groups ও Depreciation Not Declared; ফিল্টার All Status; সারি View, Edit, Delete।'),
                    t('Form : Save or Update, back arrow. The panel Ledgers made for this group shows the two ledgers.', 'ফর্ম : Save বা Update, ফেরার তীর। Ledgers made for this group প্যানেলে দুটি লেজার দেখায়।'),
                    t('Declare depreciation : on the form of a saved group not declared yet; it opens Depreciation Setup.', 'Declare depreciation : Save হওয়া কিন্তু অবচয় ঘোষণা না হওয়া গ্রুপের ফর্মে; এটি Depreciation Setup খোলে।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('Asset Group Name is required, unique, 90 characters at most.', 'Asset Group Name আবশ্যক, আলাদা হতে হবে, সর্বোচ্চ ৯০ অক্ষর।'),
                    t('The two ledgers are made by the system, nothing is picked : the Asset Ledger "PPE - name" under Property, Plant & Equipment and the Accumulated Depreciation Ledger "ACD - name" under Accumulated Depreciation.', 'দুটি লেজার সিস্টেম তৈরি করে, কিছু বাছতে হয় না : Property, Plant & Equipment-এর নিচে Asset Ledger "PPE - নাম" এবং Accumulated Depreciation-এর নিচে Accumulated Depreciation Ledger "ACD - নাম"।'),
                    t('If one of the two account sub groups is not found, the save is refused : make it on Account Sub Groups first.', 'দুটি অ্যাকাউন্ট সাব গ্রুপের কোনোটি না পাওয়া গেলে Save হয় না : আগে Account Sub Groups-এ তৈরি করুন।'),
                    t('Renaming the group renames its two ledgers.', 'গ্রুপের নাম বদলালে তার দুটি লেজারের নামও বদলায়।'),
                    t('One card for many items allowed : ON = a card of this group may hold a quantity (a group card). OFF = the quantity of a card is always 1.', 'One card for many items allowed : ON = এই গ্রুপের একটি কার্ডে পরিমাণ রাখা যায় (গ্রুপ কার্ড)। OFF = কার্ডের পরিমাণ সবসময় ১।'),
                    t('An Inactive group cannot be picked for a new asset.', 'Inactive গ্রুপ নতুন সম্পদের জন্য বাছা যায় না।'),
                    t('A group with asset cards is not deleted : make it Inactive.', 'অ্যাসেট কার্ড থাকা গ্রুপ মোছা যায় না : Inactive করুন।'),
                    t('Deleting a group makes its two ledgers inactive; Restore brings back the last deleted group and its ledgers.', 'গ্রুপ মুছলে তার দুটি লেজার নিষ্ক্রিয় হয়; Restore সর্বশেষ মোছা গ্রুপ ও তার লেজার ফিরিয়ে আনে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal. Save makes the two ledgers of the group.', 'জার্নাল নেই। Save করলে গ্রুপের দুটি লেজার তৈরি হয়।')
                ]
            },

            //===================================================
            // 2. Depreciation Setup
            //===================================================
            {
                key:'depreciation-setup',

                icon:'fas fa-percent',

                art:'terms',

                title:t('Depreciation Setup', 'অবচয় সেটআপ (Depreciation Setup)'),

                where:'Fixed Assets Management > Depreciations > Depreciation Setup',

                summary:t(
                    'How the assets of each asset group are depreciated : the method, the life or the rate, the residual value and the ledgers. A group must be declared before assets go into it.',
                    'প্রতিটি অ্যাসেট গ্রুপের সম্পদ কীভাবে অবচয় হয় : পদ্ধতি, আয়ুষ্কাল বা হার, রেসিডুয়াল ভ্যালু ও লেজার। গ্রুপে সম্পদ তোলার আগে তার অবচয় ঘোষণা করতে হয়।'),

                steps:
                [
                    t('Open Depreciation Setup. Every asset group is a row; nothing is added here.', 'Depreciation Setup খুলুন। প্রতিটি অ্যাসেট গ্রুপ একটি সারি; এখানে কিছু যোগ হয় না।'),
                    t('Press Edit on the group and pick the Depreciation Method.', 'গ্রুপের সারিতে Edit চেপে Depreciation Method বাছুন।'),
                    t('Straight line : give the Useful Life and pick Life In (Years or Months), or give the Rate % a Year. Reducing balance : give the Rate % a Year.', 'Straight line : Useful Life দিন ও Life In (Years বা Months) বাছুন, অথবা Rate % a Year দিন। Reducing balance : Rate % a Year দিন।'),
                    t('Give the Residual Value % and pick the Depreciation Expense Ledger if the group has its own.', 'Residual Value % দিন এবং গ্রুপের নিজস্ব লেজার থাকলে Depreciation Expense Ledger বাছুন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('List : Refresh, History; tabs All, Declared, Not Declared; rows View, Edit.', 'তালিকা : Refresh, History; ট্যাব All, Declared, Not Declared; সারি View, Edit।'),
                    t('Form : Save (needs Update), back arrow. Asset Ledger and Accumulated Depreciation Ledger are shown only.', 'ফর্ম : Save (Update অনুমতি লাগে), ফেরার তীর। Asset Ledger ও Accumulated Depreciation Ledger শুধু দেখায়।'),
                    t('Gain on Disposal Ledger, Loss on Disposal Ledger : optional; left empty, the Posting Setup ledger is used.', 'Gain on Disposal Ledger, Loss on Disposal Ledger : ঐচ্ছিক; খালি রাখলে Posting Setup-এর লেজার ব্যবহার হয়।'),
                    t('What this means : the panel tells the rule in words before saving.', 'What this means : Save-এর আগে প্যানেলে নিয়মটি কথায় দেখায়।')
                ],

                rules:
                [
                    t('Methods : Straight line, Reducing balance, No depreciation (land and the like).', 'পদ্ধতি : Straight line, Reducing balance, No depreciation (জমি ইত্যাদি)।'),
                    t('Straight line needs a useful life or a rate. Life is 0 to 100 years, or 1 to 1200 months; a life in months replaces the years.', 'Straight line-এ আয়ুষ্কাল বা হার লাগে। আয়ুষ্কাল ০ থেকে ১০০ বছর, অথবা ১ থেকে ১২০০ মাস; মাসে দিলে বছর বাদ যায়।'),
                    t('Reducing balance needs a rate above 0. The rate is 0 to 100 % a year.', 'Reducing balance-এ ০-র বেশি হার লাগে। হার বছরে ০ থেকে ১০০ %।'),
                    t('Residual Value % is 0 to under 100. The residual value of a card is the cost x this %.', 'Residual Value % ০ থেকে ১০০-র নিচে। কার্ডের রেসিডুয়াল ভ্যালু = খরচ x এই %।'),
                    t('The monthly charge : Straight line = (cost - residual value) / months of life, or cost x rate / 12. Reducing balance = (cost - depreciation so far) x rate / 12. Whole taka; the last month takes what is left.', 'মাসিক চার্জ : Straight line = (খরচ - রেসিডুয়াল ভ্যালু) / আয়ুষ্কালের মাস, অথবা খরচ x হার / ১২। Reducing balance = (খরচ - এ পর্যন্ত অবচয়) x হার / ১২। পূর্ণ টাকা; শেষ মাসে বাকিটা যায়।'),
                    t('An asset is never depreciated below its residual value.', 'সম্পদ কখনো তার রেসিডুয়াল ভ্যালুর নিচে অবচয় হয় না।'),
                    t('The ledgers picked must be active general ledgers, never cash or bank.', 'বাছা লেজার সক্রিয় জেনারেল লেজার হতে হবে, ক্যাশ বা ব্যাংক নয়।'),
                    t('Saving gives the new rule to the cards of the group that are not depreciated yet. A card already depreciated keeps its own rule.', 'Save করলে গ্রুপের যে কার্ডগুলো এখনো অবচয় হয়নি সেগুলো নতুন নিয়ম পায়। আগে অবচয় হওয়া কার্ড নিজের নিয়ম রাখে।'),
                    t('A group not declared is refused on Opening Assets, Asset Acquisitions and Asset Disposals.', 'অবচয় ঘোষণা না হওয়া গ্রুপ Opening Assets, Asset Acquisitions ও Asset Disposals-এ নেওয়া হয় না।')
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
            // 3. Asset Locations
            //===================================================
            {
                key:'asset-locations',

                icon:'fas fa-location-dot',

                art:'locations',

                title:t('Asset Locations', 'অ্যাসেট লোকেশন (Asset Locations)'),

                where:'Fixed Assets Management > Asset Setup > Asset Locations',

                summary:t(
                    'The places of a branch where assets are kept : a room, a floor, a store. Its code starts with FAL.',
                    'শাখার যেসব জায়গায় সম্পদ রাখা হয় : একটি রুম, একটি ফ্লোর, একটি স্টোর। কোড শুরু হয় FAL দিয়ে।'),

                steps:
                [
                    t('Open Asset Locations and press Add.', 'Asset Locations খুলে Add চাপুন।'),
                    t('Give the Location Name and pick the Branch.', 'Location Name দিন ও Branch বাছুন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; tabs All Locations, Holding Assets, No Assets Yet; filters All branches and status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ট্যাব All Locations, Holding Assets, No Assets Yet; ফিল্টার All branches ও অবস্থা; সারি View, Edit, Delete।'),
                    t('Form : Save or Update, back arrow; Active tick; Remarks.', 'ফর্ম : Save বা Update, ফেরার তীর; Active টিক; Remarks।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('Location Name and Branch are required. The name is unique inside its branch.', 'Location Name ও Branch আবশ্যক। নাম তার শাখার ভেতরে আলাদা হতে হবে।'),
                    t('The branch of a location that holds assets cannot be changed.', 'সম্পদ থাকা লোকেশনের শাখা বদলানো যায় না।'),
                    t('A location that holds assets is not deleted : make it Inactive.', 'সম্পদ থাকা লোকেশন মোছা যায় না : Inactive করুন।'),
                    t('An Inactive location cannot be picked for an asset.', 'Inactive লোকেশন সম্পদের জন্য বাছা যায় না।'),
                    t('An asset takes only a location of its own branch.', 'সম্পদ শুধু নিজের শাখার লোকেশন নেয়।')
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
            // 4. Opening Assets
            //===================================================
            {
                key:'opening-assets',

                icon:'fas fa-box-open',

                art:'ledger',

                title:t('Opening Assets', 'ওপেনিং অ্যাসেট (Opening Assets)'),

                where:'Fixed Assets Management > Asset Control > Opening Assets',

                summary:t(
                    'The assets the company owned before it started using this module. Each one is saved as an asset card with its cost and its depreciation to date, and a Journal Voucher puts it in the accounts.',
                    'এই মডিউল শুরুর আগে থেকে কোম্পানির যে সম্পদ ছিল। প্রতিটি সম্পদ খরচ ও এ পর্যন্ত অবচয়সহ একটি অ্যাসেট কার্ড হিসেবে Save হয়, এবং একটি Journal Voucher তা হিসাবে তোলে।'),

                steps:
                [
                    t('Open Opening Assets and press Add Opening Asset.', 'Opening Assets খুলে Add Opening Asset চাপুন।'),
                    t('Pick the Asset Group and the Branch (the Asset No is shown), and give the Name.', 'Asset Group ও Branch বাছুন (Asset No দেখায়) এবং Name দিন।'),
                    t('Give the Purchase Date, Put to Use, Quantity, Cost (Tk) and Residual Value (Tk).', 'Purchase Date, Put to Use, Quantity, Cost (Tk) ও Residual Value (Tk) দিন।'),
                    t('Pick Depreciated Up To (month and year). The Depreciation to Date is worked out; the pencil opens the box to type your own figure.', 'Depreciated Up To (মাস ও বছর) বাছুন। Depreciation to Date নিজে থেকে হিসাব হয়; পেন্সিল চাপলে নিজের অঙ্ক লেখা যায়।'),
                    t('Press Save. The Journal Voucher is posted at once.', 'Save চাপুন। Journal Voucher সাথে সাথে পোস্ট হয়।')
                ],

                controls:
                [
                    t('List : Add Opening Asset, Refresh, History; filters All Branches and All Asset Groups; rows View, Edit, Delete.', 'তালিকা : Add Opening Asset, Refresh, History; ফিল্টার All Branches ও All Asset Groups; সারি View, Edit, Delete।'),
                    t('Form : Save or Update, Edit (on view), back arrow; Location, Custodian, Purchase Reference, Brand, Model, Serial No, Remarks.', 'ফর্ম : Save বা Update, Edit (ভিউতে), ফেরার তীর; Location, Custodian, Purchase Reference, Brand, Model, Serial No, Remarks।'),
                    t('Book Value and Monthly charge that will follow : shown on the form before saving.', 'Book Value ও Monthly charge that will follow : Save-এর আগে ফর্মে দেখায়।'),
                    t('Permissions : Add and Save need Add; Update needs Update; Delete needs Delete.', 'অনুমতি : Add ও Save-এ Add; Update-এ Update; Delete-এ Delete লাগে।')
                ],

                rules:
                [
                    t('The Asset No is made as prefix - branch - asset group - running number (e.g. FA-01-003-00012).', 'Asset No তৈরি হয় প্রিফিক্স - শাখা - অ্যাসেট গ্রুপ - ক্রমিক নম্বর দিয়ে (যেমন FA-01-003-00012)।'),
                    t('The asset group must have its depreciation declared on Depreciation Setup.', 'অ্যাসেট গ্রুপের অবচয় Depreciation Setup-এ ঘোষণা থাকতে হবে।'),
                    t('Purchase Date and Put to Use cannot be in the future; Put to Use cannot be before the Purchase Date.', 'Purchase Date ও Put to Use ভবিষ্যতের হতে পারে না; Put to Use কখনো Purchase Date-এর আগে নয়।'),
                    t('Cost must be more than 0. The residual value must be below the cost.', 'Cost ০-র বেশি হতে হবে। রেসিডুয়াল ভ্যালু খরচের নিচে হতে হবে।'),
                    t('Quantity must be more than 0, and it must be 1 when the group does not allow one card for many items.', 'Quantity ০-র বেশি হতে হবে, এবং গ্রুপ One card for many items না দিলে অবশ্যই ১।'),
                    t('Depreciation to Date cannot be more than the cost less the residual value.', 'Depreciation to Date খরচ বিয়োগ রেসিডুয়াল ভ্যালুর বেশি হতে পারে না।'),
                    t('With a depreciation to date, Depreciated Up To is required : from the put to use month to this month. The monthly charge goes on from the month after it.', 'Depreciation to Date থাকলে Depreciated Up To আবশ্যক : Put to Use-এর মাস থেকে চলতি মাস পর্যন্ত। মাসিক চার্জ তার পরের মাস থেকে চলে।'),
                    t('The cost, dates, quantity and depreciation to date can be changed, and the card deleted, only until the card is depreciated or disposed. After that only the descriptive boxes change.', 'খরচ, তারিখ, পরিমাণ ও Depreciation to Date বদলানো এবং কার্ড মোছা যায় শুধু কার্ড অবচয় বা ডিসপোজ হওয়ার আগে পর্যন্ত। এরপর শুধু বিবরণের বক্স বদলায়।'),
                    t('Changing a figure cancels the old Journal Voucher and writes a new one. Delete cancels the voucher.', 'অঙ্ক বদলালে পুরনো Journal Voucher বাতিল হয়ে নতুনটি লেখা হয়। Delete করলে ভাউচার বাতিল হয়।'),
                    t('The opening ledger must be chosen on Posting Setup (Fixed Assets - Opening Assets), or the save is refused.', 'Posting Setup-এ ওপেনিং লেজার (Fixed Assets - Opening Assets) বাছা থাকতে হবে, নইলে Save হয় না।')
                ],

                switches:
                [
                    t('Asset Configuration > Location is required on an asset : ON = the card is not saved without a Location. OFF = optional.', 'Asset Configuration > Location is required on an asset : ON = Location ছাড়া কার্ড Save হয় না। OFF = ঐচ্ছিক।'),
                    t('Asset Configuration > Custodian is required on an asset : ON = the card is not saved without a Custodian. OFF = optional.', 'Asset Configuration > Custodian is required on an asset : ON = Custodian ছাড়া কার্ড Save হয় না। OFF = ঐচ্ছিক।'),
                    t('Asset Configuration > An asset may have its own depreciation rule : ON = Method, Rate % a Year and Life (Years) can be typed on the card. OFF = the card takes the rule of its group.', 'Asset Configuration > An asset may have its own depreciation rule : ON = কার্ডে Method, Rate % a Year ও Life (Years) লেখা যায়। OFF = কার্ড তার গ্রুপের নিয়ম নেয়।')
                ],

                posts:
                [
                    t('Save : a Journal Voucher. Debit the Asset Ledger of the group (the cost); Credit the Accumulated Depreciation Ledger of the group (the depreciation to date); Credit Fixed Assets - Opening Assets of Posting Setup (the book value).', 'Save : একটি Journal Voucher। গ্রুপের Asset Ledger ডেবিট (খরচ); গ্রুপের Accumulated Depreciation Ledger ক্রেডিট (এ পর্যন্ত অবচয়); Posting Setup-এর Fixed Assets - Opening Assets ক্রেডিট (বুক ভ্যালু)।'),
                    t('The voucher is dated the last day of the Depreciated Up To month (never after today), or the Put to Use date when there is none.', 'ভাউচারের তারিখ Depreciated Up To মাসের শেষ দিন (আজকের পরে নয়), অথবা তা না থাকলে Put to Use-এর তারিখ।')
                ]
            },

            //===================================================
            // 5. Asset Acquisitions
            //===================================================
            {
                key:'asset-acquisitions',

                icon:'fas fa-cart-plus',

                art:'truck',

                title:t('Asset Acquisitions', 'সম্পদ ক্রয় (Asset Acquisitions)'),

                where:'Fixed Assets Management > Asset Control > Asset Acquisitions',

                summary:t(
                    'Buying fixed assets. The acquisition is saved as a Draft; posting it writes the Journal Voucher and makes the asset cards. Its number starts with FAQ.',
                    'স্থায়ী সম্পদ কেনা। ক্রয়টি Draft হিসেবে Save হয়; Post করলে Journal Voucher লেখা হয় ও অ্যাসেট কার্ড তৈরি হয়। নম্বর শুরু হয় FAQ দিয়ে।'),

                steps:
                [
                    t('Open Asset Acquisitions and press Add Acquisition.', 'Asset Acquisitions খুলে Add Acquisition চাপুন।'),
                    t('Give the Date, the Branch and the Invoice No, and pick Payable To.', 'Date, Branch ও Invoice No দিন এবং Payable To বাছুন।'),
                    t('Add each item : Asset Group, Item Name, Qty, Unit Cost and the Asset Card (Each or Group).', 'প্রতিটি আইটেম যোগ করুন : Asset Group, Item Name, Qty, Unit Cost ও Asset Card (Each বা Group)।'),
                    t('Open the item to give the Brand, Model, Serial No, Location, Custodian and Put to Use.', 'আইটেম খুলে Brand, Model, Serial No, Location, Custodian ও Put to Use দিন।'),
                    t('Press Save : it is a Draft, nothing is in the accounts yet.', 'Save চাপুন : এটি Draft, হিসাবে এখনো কিছু যায়নি।'),
                    t('Open the Draft and press Post. The asset cards are made.', 'Draft খুলে Post চাপুন। অ্যাসেট কার্ড তৈরি হয়।'),
                    t('Pay the supplier later by a Payment Voucher against the Payable To ledger.', 'পরে Payable To লেজারের বিপরীতে Payment Voucher দিয়ে সরবরাহকারীকে পরিশোধ করুন।')
                ],

                controls:
                [
                    t('List : Add Acquisition, Refresh, History; tabs All Acquisitions, Draft, Posted; rows View, Edit, Delete.', 'তালিকা : Add Acquisition, Refresh, History; ট্যাব All Acquisitions, Draft, Posted; সারি View, Edit, Delete।'),
                    t('Form : Save (as a Draft); Post (on the edit of a Draft : saves, then posts); back arrow.', 'ফর্ম : Save (Draft হিসেবে); Post (Draft-এর এডিটে : Save করে তারপর পোস্ট করে); ফেরার তীর।'),
                    t('View of a Draft : Edit, Post, Delete. View of a Posted one : Unpost, Print.', 'Draft-এর ভিউ : Edit, Post, Delete। Posted-এর ভিউ : Unpost, Print।'),
                    t('Unpost : asks for a Reason (required).', 'Unpost : Reason চায় (আবশ্যক)।'),
                    t('Permissions : Add Acquisition and the first Save need Add; Edit, Post and Unpost need Update; Delete needs Update and Delete.', 'অনুমতি : Add Acquisition ও প্রথম Save-এ Add; Edit, Post ও Unpost-এ Update; Delete-এ Update ও Delete লাগে।')
                ],

                rules:
                [
                    t('The date cannot be in the future. At least one item is needed.', 'তারিখ ভবিষ্যতের হতে পারে না। অন্তত একটি আইটেম লাগে।'),
                    t('Payable To is required : a supplier\'s own ledger, or a ledger under Liability For Capital Assets. Never cash or bank.', 'Payable To আবশ্যক : সরবরাহকারীর নিজস্ব লেজার, অথবা Liability For Capital Assets-এর নিচের লেজার। ক্যাশ বা ব্যাংক কখনো নয়।'),
                    t('Each item needs an active asset group with its depreciation declared, a name, and a quantity and unit cost above 0.', 'প্রতিটি আইটেমে লাগে অবচয় ঘোষণা করা সক্রিয় অ্যাসেট গ্রুপ, নাম, এবং ০-র বেশি পরিমাণ ও ইউনিট খরচ।'),
                    t('Each = one asset card for every item : a whole quantity, 500 at most. Group = one card with the quantity : only when the asset group allows it.', 'Each = প্রতিটি আইটেমে একটি অ্যাসেট কার্ড : পূর্ণ সংখ্যার পরিমাণ, সর্বোচ্চ ৫০০। Group = পরিমাণসহ একটি কার্ড : শুধু অ্যাসেট গ্রুপ অনুমতি দিলে।'),
                    t('The location must be of the branch. Put to Use cannot be before the acquisition date.', 'লোকেশন ওই শাখার হতে হবে। Put to Use কখনো ক্রয়ের তারিখের আগে নয়।'),
                    t('Only a Draft is changed or deleted. A Posted one must be unposted first.', 'শুধু Draft বদলানো বা মোছা যায়। Posted হলে আগে Unpost করতে হয়।'),
                    t('Post gives each card the rule of its asset group, and a residual value of cost x Residual Value % in whole taka. The Serial No goes only on a line that makes one card.', 'Post করলে প্রতিটি কার্ড তার অ্যাসেট গ্রুপের নিয়ম পায়, এবং রেসিডুয়াল ভ্যালু হয় খরচ x Residual Value % পূর্ণ টাকায়। Serial No শুধু এক কার্ডের লাইনে বসে।'),
                    t('Unpost cancels the Journal Voucher, removes the asset cards and puts the acquisition back to Draft. It is refused once a card is depreciated or disposed : undo that first.', 'Unpost করলে Journal Voucher বাতিল হয়, অ্যাসেট কার্ড সরে যায় এবং ক্রয়টি Draft-এ ফেরে। কোনো কার্ড অবচয় বা ডিসপোজ হলে এটি হয় না : আগে সেটি ফেরান।'),
                    t('A posted acquisition payable to a supplier shows on Accounts Payable under Assets & Tools. One payable to a ledger of Liability For Capital Assets does not show there.', 'সরবরাহকারীর কাছে দেয় পোস্ট হওয়া ক্রয় Accounts Payable-এ Assets & Tools-এর নিচে দেখায়। Liability For Capital Assets-এর লেজারে দেয় ক্রয় সেখানে দেখায় না।'),
                    t('A workshop tool bought on Service Tools as an asset makes its acquisition here by itself.', 'Service Tools-এ সম্পদ হিসেবে কেনা ওয়ার্কশপ টুল নিজে থেকেই এখানে তার ক্রয় তৈরি করে।')
                ],

                switches:
                [
                    t('Asset Configuration > Location is required on an asset : ON = every item needs a Location. OFF = optional.', 'Asset Configuration > Location is required on an asset : ON = প্রতিটি আইটেমে Location লাগে। OFF = ঐচ্ছিক।'),
                    t('Asset Configuration > Custodian is required on an asset : ON = every item needs a Custodian. OFF = optional.', 'Asset Configuration > Custodian is required on an asset : ON = প্রতিটি আইটেমে Custodian লাগে। OFF = ঐচ্ছিক।')
                ],

                posts:
                [
                    t('Save (Draft) : nothing in accounts.', 'Save (Draft) : হিসাবে কিছু নয়।'),
                    t('Post : a Journal Voucher dated the acquisition date. Debit the Asset Ledger of each asset group; Credit the Payable To ledger with the total.', 'Post : ক্রয়ের তারিখে একটি Journal Voucher। প্রতিটি অ্যাসেট গ্রুপের Asset Ledger ডেবিট; মোট অঙ্কে Payable To লেজার ক্রেডিট।'),
                    t('Unpost : the Journal Voucher is cancelled.', 'Unpost : Journal Voucher বাতিল হয়।'),
                    t('No money moves here : the payment is made on a Payment Voucher.', 'এখানে টাকা লেনদেন হয় না : পরিশোধ Payment Voucher-এ হয়।')
                ]
            },

            //===================================================
            // 6. Fixed Asset Register
            //===================================================
            {
                key:'fixed-asset-register',

                icon:'fas fa-id-card',

                art:'workspace',

                title:t('Fixed Asset Register', 'স্থায়ী সম্পদ রেজিস্টার (Fixed Asset Register)'),

                where:'Fixed Assets Management > Asset Control > Fixed Asset Register',

                summary:t(
                    'Every asset card : its cost, depreciation, book value, where it is kept and who looks after it. Cards are not added here; they come from Opening Assets and Asset Acquisitions.',
                    'প্রতিটি অ্যাসেট কার্ড : খরচ, অবচয়, বুক ভ্যালু, কোথায় রাখা ও কে দেখাশোনা করেন। এখানে কার্ড যোগ হয় না; কার্ড আসে Opening Assets ও Asset Acquisitions থেকে।'),

                steps:
                [
                    t('Open Fixed Asset Register and find the card by the tabs, the filters or the search.', 'Fixed Asset Register খুলে ট্যাব, ফিল্টার বা সার্চ দিয়ে কার্ড খুঁজুন।'),
                    t('Press View to see the card with its History (bought, depreciation, disposal).', 'View চেপে কার্ড ও তার History (ক্রয়, অবচয়, ডিসপোজাল) দেখুন।'),
                    t('Press Edit to change the Status, the Location, the Custodian or the descriptive boxes, then Update.', 'Edit চেপে Status, Location, Custodian বা বিবরণের বক্স বদলে Update চাপুন।'),
                    t('For many cards at once press Assign Location : tick the assets, pick the Location (and the Custodian) and press Apply.', 'একসাথে অনেক কার্ডের জন্য Assign Location চাপুন : সম্পদ টিক দিন, Location (ও Custodian) বেছে Apply চাপুন।')
                ],

                controls:
                [
                    t('List : Assign Location, Refresh, Print (the cards of the list), History; tabs All Assets, In Use, Idle or Under Repair, Disposed; filters All Branches and All Asset Groups; rows View, Edit.', 'তালিকা : Assign Location, Refresh, Print (তালিকার কার্ড), History; ট্যাব All Assets, In Use, Idle or Under Repair, Disposed; ফিল্টার All Branches ও All Asset Groups; সারি View, Edit।'),
                    t('View : Edit (only a card still owned), Print (the card with its history).', 'ভিউ : Edit (শুধু মালিকানায় থাকা কার্ড), Print (History-সহ কার্ড)।'),
                    t('Assign Location : pick the Branch; tabs Without Location and All Assets of the Branch; Custodian "Keep as it is" leaves each custodian.', 'Assign Location : Branch বাছুন; ট্যাব Without Location ও All Assets of the Branch; Custodian "Keep as it is" রাখলে প্রতিটির কাস্টোডিয়ান থাকে।'),
                    t('Permissions : Edit, Update, Assign Location and Apply need Update.', 'অনুমতি : Edit, Update, Assign Location ও Apply-এ Update লাগে।')
                ],

                rules:
                [
                    t('Statuses : In Use, Idle, Under Repair (still owned); Disposed, Written Off, Lost (gone). Only the three owned statuses can be picked by hand.', 'অবস্থা : In Use, Idle, Under Repair (মালিকানায় আছে); Disposed, Written Off, Lost (চলে গেছে)। হাতে শুধু মালিকানার তিনটি অবস্থা বাছা যায়।'),
                    t('A card that is Disposed, Written Off or Lost can only be viewed.', 'Disposed, Written Off বা Lost কার্ড শুধু দেখা যায়।'),
                    t('A card from an acquisition : its cost, dates and quantity are never changed here. Unpost the acquisition, or dispose of the asset.', 'ক্রয় থেকে আসা কার্ড : তার খরচ, তারিখ ও পরিমাণ এখানে কখনো বদলায় না। ক্রয়টি Unpost করুন, অথবা সম্পদ ডিসপোজ করুন।'),
                    t('A card of Opening Assets : its figures can be changed until it is depreciated or disposed.', 'Opening Assets-এর কার্ড : অবচয় বা ডিসপোজ হওয়ার আগে পর্যন্ত তার অঙ্ক বদলানো যায়।'),
                    t('Idle and Under Repair cards are still charged depreciation every month.', 'Idle ও Under Repair কার্ডেও প্রতি মাসে অবচয় চার্জ হয়।'),
                    t('Assign Location : every ticked asset must be still owned and in the branch of the location.', 'Assign Location : টিক দেওয়া প্রতিটি সম্পদ মালিকানায় ও লোকেশনের শাখায় থাকতে হবে।'),
                    t('Next Month on the card is the charge of the next depreciation; 0 means fully depreciated.', 'কার্ডের Next Month হলো পরের অবচয়ের চার্জ; ০ মানে পুরো অবচয় হয়ে গেছে।')
                ],

                switches:
                [
                    t('Asset Configuration > An asset may have its own depreciation rule : ON = Method, Rate % a Year and Life (Years) of a card can be changed until its first depreciation charge. OFF = locked to the rule of the group.', 'Asset Configuration > An asset may have its own depreciation rule : ON = প্রথম অবচয় চার্জের আগে পর্যন্ত কার্ডের Method, Rate % a Year ও Life (Years) বদলানো যায়। OFF = গ্রুপের নিয়মে লক।'),
                    t('Asset Configuration > Location is required on an asset, Custodian is required on an asset : ON = the card is not updated without them.', 'Asset Configuration > Location is required on an asset, Custodian is required on an asset : ON = এগুলো ছাড়া কার্ড Update হয় না।')
                ],

                posts:
                [
                    t('Nothing in accounts for a change of status, location, custodian or description.', 'অবস্থা, লোকেশন, কাস্টোডিয়ান বা বিবরণ বদলে হিসাবে কিছু নয়।'),
                    t('Changing the figures of an opening card cancels its Journal Voucher and writes it again.', 'ওপেনিং কার্ডের অঙ্ক বদলালে তার Journal Voucher বাতিল হয়ে আবার লেখা হয়।')
                ]
            },

            //===================================================
            // 7. Charge Depreciation
            //===================================================
            {
                key:'charge-depreciation',

                icon:'fas fa-calendar-check',

                art:'financial-years',

                title:t('Charge Depreciation', 'অবচয় চার্জ (Charge Depreciation)'),

                where:'Fixed Assets Management > Depreciations > Charge Depreciation',

                summary:t(
                    'The depreciation of one month for one branch, posted to the accounts. The months go in order, with no gap. Its number starts with FDR.',
                    'এক শাখার এক মাসের অবচয়, হিসাবে পোস্ট হয়। মাসগুলো ক্রমানুসারে চলে, ফাঁক ছাড়া। নম্বর শুরু হয় FDR দিয়ে।'),

                steps:
                [
                    t('Open Charge Depreciation and press Charge Month.', 'Charge Depreciation খুলে Charge Month চাপুন।'),
                    t('Pick the Branch. The Month is worked out : it is never typed.', 'Branch বাছুন। Month নিজে থেকে হিসাব হয় : এটি লেখা যায় না।'),
                    t('Check the list : each asset with Depreciation Before, This Month, Depreciation After and Book Value.', 'তালিকা দেখুন : প্রতিটি সম্পদের Depreciation Before, This Month, Depreciation After ও Book Value।'),
                    t('Press Post Charge and confirm.', 'Post Charge চেপে নিশ্চিত করুন।')
                ],

                controls:
                [
                    t('List : Charge Month, Refresh, History; filters All Branches and All Years; the note on the left tells if the month end charge is ON; rows View.', 'তালিকা : Charge Month, Refresh, History; ফিল্টার All Branches ও All Years; বামের নোটে মাস শেষের চার্জ ON কি না দেখায়; সারি View।'),
                    t('Charge form : Post Charge, Refresh (works the month out again); Last Charged and Assets in Use are shown only.', 'চার্জ ফর্ম : Post Charge, Refresh (মাস আবার হিসাব করে); Last Charged ও Assets in Use শুধু দেখায়।'),
                    t('View of a charge : Undo Charge (only on the last charge of the branch, with a Reason), Print. A charge made by the system shows Auto.', 'চার্জের ভিউ : Undo Charge (শুধু শাখার সর্বশেষ চার্জে, Reason-সহ), Print। সিস্টেমের করা চার্জে Auto দেখায়।'),
                    t('Permissions : Charge Month and Post Charge need Add; Undo Charge needs Update and Delete.', 'অনুমতি : Charge Month ও Post Charge-এ Add; Undo Charge-এ Update ও Delete লাগে।')
                ],

                rules:
                [
                    t('The next month of a branch is the month after its last charge; with no charge yet, the first month an asset has to be charged.', 'শাখার পরের মাস হলো তার সর্বশেষ চার্জের পরের মাস; কোনো চার্জ না থাকলে যে মাসে প্রথম কোনো সম্পদ চার্জ হওয়ার কথা।'),
                    t('A month that has not started is refused. The month still going on is refused too, unless the switch allows it.', 'শুরু না হওয়া মাস নেওয়া হয় না। চলতি মাসও নেওয়া হয় না, সুইচ অনুমতি না দিলে।'),
                    t('An asset is charged from the month it was put to use (a full month), every month, until its residual value is reached.', 'সম্পদ Put to Use-এর মাস থেকে (পুরো মাস) প্রতি মাসে চার্জ হয়, রেসিডুয়াল ভ্যালুতে পৌঁছানো পর্যন্ত।'),
                    t('An opening asset goes on from the month after its Depreciated Up To.', 'ওপেনিং সম্পদ তার Depreciated Up To-র পরের মাস থেকে চলে।'),
                    t('Only assets still owned (In Use, Idle, Under Repair) are charged. The charge is in whole taka.', 'শুধু মালিকানায় থাকা সম্পদ (In Use, Idle, Under Repair) চার্জ হয়। চার্জ পূর্ণ টাকায়।'),
                    t('A branch with nothing to charge is refused : no asset in use, or every asset is at its residual value.', 'চার্জ করার কিছু না থাকা শাখা নেওয়া হয় না : কোনো সম্পদ ব্যবহারে নেই, অথবা সব সম্পদ রেসিডুয়াল ভ্যালুতে।'),
                    t('Undo Charge : only the last charge of the branch; a Reason is required. The assets get their figures back.', 'Undo Charge : শুধু শাখার সর্বশেষ চার্জ; Reason আবশ্যক। সম্পদগুলো আগের অঙ্ক ফিরে পায়।'),
                    t('Undo is refused when an asset of the charge was disposed after it, or a part of a group card left after it : delete that disposal first.', 'চার্জের কোনো সম্পদ পরে ডিসপোজ হলে, বা গ্রুপ কার্ডের অংশ পরে চলে গেলে Undo হয় না : আগে সেই ডিসপোজাল মুছুন।'),
                    t('Each asset group needs its expense ledger : its own from Depreciation Setup, or Fixed Assets - Depreciation Expense of Posting Setup.', 'প্রতিটি অ্যাসেট গ্রুপের ব্যয় লেজার লাগে : Depreciation Setup-এর নিজস্ব লেজার, অথবা Posting Setup-এর Fixed Assets - Depreciation Expense।')
                ],

                switches:
                [
                    t('Asset Configuration > Allow a depreciation charge before the month ends : ON = the month still going on can be charged. OFF = only a month that has ended.', 'Asset Configuration > Allow a depreciation charge before the month ends : ON = চলতি মাসও চার্জ করা যায়। OFF = শুধু শেষ হওয়া মাস।'),
                    t('Asset Configuration > Charge Depreciation on Month End : ON = at 00:05 on the 1st every branch is charged by the system for each ended month not charged yet; months missed are caught up when the server starts. A branch that fails is named in the note and waits for the next check or a charge by hand. OFF = charged by hand only.', 'Asset Configuration > Charge Depreciation on Month End : ON = মাসের ১ তারিখ 00:05-এ সিস্টেম প্রতিটি শাখার চার্জ না হওয়া প্রতিটি শেষ মাসের চার্জ করে; বাদ পড়া মাস সার্ভার চালু হলে চার্জ হয়। যে শাখায় ব্যর্থ হয় তা নোটে দেখায় এবং পরের চেক বা হাতে চার্জের অপেক্ষায় থাকে। OFF = শুধু হাতে চার্জ।')
                ],

                posts:
                [
                    t('Post Charge : one Journal Voucher for the branch, dated the last day of the month (never after today). For each asset group : Debit Depreciation Expense; Credit the Accumulated Depreciation Ledger of the group.', 'Post Charge : শাখার জন্য একটি Journal Voucher, মাসের শেষ দিনের তারিখে (আজকের পরে নয়)। প্রতি অ্যাসেট গ্রুপে : Depreciation Expense ডেবিট; গ্রুপের Accumulated Depreciation Ledger ক্রেডিট।'),
                    t('Undo Charge : the Journal Voucher is cancelled.', 'Undo Charge : Journal Voucher বাতিল হয়।')
                ]
            },

            //===================================================
            // 8. Asset Disposals
            //===================================================
            {
                key:'asset-disposals',

                icon:'fas fa-box-archive',

                art:'accounts',

                title:t('Asset Disposals', 'সম্পদ ডিসপোজাল (Asset Disposals)'),

                where:'Fixed Assets Management > Asset Disposal > Asset Disposals',

                summary:t(
                    'Taking an asset off the books : Sale, Scrap, Write Off or Lost, with the gain or loss. A part of a group card can leave too. Its number starts with FAD.',
                    'সম্পদ হিসাব থেকে বাদ দেওয়া : Sale, Scrap, Write Off বা Lost, লাভ বা ক্ষতিসহ। গ্রুপ কার্ডের অংশও বাদ দেওয়া যায়। নম্বর শুরু হয় FAD দিয়ে।'),

                steps:
                [
                    t('First charge the depreciation of every month before the disposal month on Charge Depreciation.', 'আগে Charge Depreciation-এ ডিসপোজালের মাসের আগের প্রতিটি মাসের অবচয় চার্জ করুন।'),
                    t('Open Asset Disposals and press Add Disposal.', 'Asset Disposals খুলে Add Disposal চাপুন।'),
                    t('Give the Date, pick the Kind and the Asset.', 'Date দিন, Kind ও Asset বাছুন।'),
                    t('On a group card give the Quantity that leaves; leave it empty for the whole card.', 'গ্রুপ কার্ডে যে Quantity যাচ্ছে তা দিন; পুরো কার্ডের জন্য খালি রাখুন।'),
                    t('Sale or Scrap : give the Buyer Name and the Price (Tk), and pick Receivable From.', 'Sale বা Scrap : Buyer Name ও Price (Tk) দিন এবং Receivable From বাছুন।'),
                    t('Check What It Does (book value, gain or loss, the Journal Voucher in words) and press Save.', 'What It Does (বুক ভ্যালু, লাভ বা ক্ষতি, কথায় Journal Voucher) দেখে Save চাপুন।'),
                    t('Receive the money later by a Receipt Voucher against the Receivable From ledger.', 'পরে Receivable From লেজারের বিপরীতে Receipt Voucher দিয়ে টাকা গ্রহণ করুন।')
                ],

                controls:
                [
                    t('List : Add Disposal, Refresh, Print (the list as filtered), History; tabs All, Sale, Scrap, Write Off & Lost; filter All Branches; rows View, Delete.', 'তালিকা : Add Disposal, Refresh, Print (ফিল্টার করা তালিকা), History; ট্যাব All, Sale, Scrap, Write Off & Lost; ফিল্টার All Branches; সারি View, Delete।'),
                    t('Form : Save, back arrow. A warning under the form tells what is missing and what to do; its button opens Charge Depreciation.', 'ফর্ম : Save, ফেরার তীর। ফর্মের নিচের সতর্কবার্তা কী বাকি ও কী করতে হবে তা জানায়; এর বোতাম Charge Depreciation খোলে।'),
                    t('View : Print, Delete.', 'ভিউ : Print, Delete।'),
                    t('Delete is greyed on a disposal made by Service Tools : undo it there.', 'Service Tools-এর করা ডিসপোজালে Delete ধূসর থাকে : সেখানে ফেরান।'),
                    t('Permissions : Add Disposal and Save need Add; Delete needs Delete (on the view also Update).', 'অনুমতি : Add Disposal ও Save-এ Add; Delete-এ Delete (ভিউতে Update-ও) লাগে।')
                ],

                rules:
                [
                    t('The date cannot be in the future or before the asset was bought. The asset must be still owned.', 'তারিখ ভবিষ্যতের বা সম্পদ কেনার আগের হতে পারে না। সম্পদ মালিকানায় থাকতে হবে।'),
                    t('An asset is not charged in the month it is disposed : the date must be after the last month charged.', 'ডিসপোজালের মাসে সম্পদ চার্জ হয় না : তারিখ সর্বশেষ চার্জ হওয়া মাসের পরে হতে হবে।'),
                    t('Every month before the disposal month must be charged first, or the save is refused.', 'ডিসপোজালের মাসের আগের প্রতিটি মাস আগে চার্জ হতে হবে, নইলে Save হয় না।'),
                    t('Sale needs a price above 0. Scrap may have a price. Write Off and Lost have no price.', 'Sale-এ ০-র বেশি দাম লাগে। Scrap-এ দাম থাকতে পারে। Write Off ও Lost-এ দাম নেই।'),
                    t('Receivable From : a customer or a general ledger, never cash or bank. Left empty, Fixed Assets - Sale Receivable of Posting Setup is used.', 'Receivable From : গ্রাহক বা জেনারেল লেজার, ক্যাশ বা ব্যাংক কখনো নয়। খালি রাখলে Posting Setup-এর Fixed Assets - Sale Receivable ব্যবহার হয়।'),
                    t('Gain or loss = price - book value. Book value = cost - accumulated depreciation.', 'লাভ বা ক্ষতি = দাম - বুক ভ্যালু। বুক ভ্যালু = খরচ - জমা অবচয়।'),
                    t('The whole card : the status becomes Disposed (Sale, Scrap), Written Off or Lost.', 'পুরো কার্ড : অবস্থা হয় Disposed (Sale, Scrap), Written Off বা Lost।'),
                    t('A part of a group card : the cost, depreciation and residual value leave in the share of the quantity, in whole taka. The card stays in use with the rest.', 'গ্রুপ কার্ডের অংশ : খরচ, অবচয় ও রেসিডুয়াল ভ্যালু পরিমাণের অনুপাতে পূর্ণ টাকায় বাদ যায়। বাকিটা নিয়ে কার্ড ব্যবহারে থাকে।'),
                    t('A disposal is not edited. Delete cancels its Journal Voucher and puts the asset (or the quantity) back.', 'ডিসপোজাল এডিট হয় না। Delete করলে Journal Voucher বাতিল হয় এবং সম্পদ (বা পরিমাণ) ফিরে আসে।'),
                    t('Delete of a part is refused when the card was depreciated after it, or the card is gone now : undo those first.', 'অংশের Delete হয় না যদি পরে কার্ডে অবচয় চার্জ হয়, বা কার্ড এখন চলে গিয়ে থাকে : আগে সেগুলো ফেরান।'),
                    t('A disposal made by a tool disposal or a tool count of Service Tools is undone there, not here.', 'Service Tools-এর টুল ডিসপোজাল বা টুল কাউন্ট থেকে হওয়া ডিসপোজাল সেখানে ফেরাতে হয়, এখানে নয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Save : one Journal Voucher dated the disposal date, in pairs.', 'Save : ডিসপোজালের তারিখে একটি Journal Voucher, জোড়ায় জোড়ায়।'),
                    t('Debit the Accumulated Depreciation Ledger of the group; Credit the Asset Ledger of the group (the depreciation so far).', 'গ্রুপের Accumulated Depreciation Ledger ডেবিট; গ্রুপের Asset Ledger ক্রেডিট (এ পর্যন্ত অবচয়)।'),
                    t('Debit Receivable From; Credit the Asset Ledger of the group (the price, up to the book value).', 'Receivable From ডেবিট; গ্রুপের Asset Ledger ক্রেডিট (দাম, বুক ভ্যালু পর্যন্ত)।'),
                    t('Price above book value : Debit Receivable From; Credit Gain on Disposal (the ledger of the group, or Fixed Assets - Gain on Disposal of Posting Setup).', 'দাম বুক ভ্যালুর বেশি : Receivable From ডেবিট; Gain on Disposal ক্রেডিট (গ্রুপের লেজার, অথবা Posting Setup-এর Fixed Assets - Gain on Disposal)।'),
                    t('Price below book value : Debit Loss on Disposal (the ledger of the group, or Fixed Assets - Loss on Disposal of Posting Setup); Credit the Asset Ledger of the group.', 'দাম বুক ভ্যালুর কম : Loss on Disposal ডেবিট (গ্রুপের লেজার, অথবা Posting Setup-এর Fixed Assets - Loss on Disposal); গ্রুপের Asset Ledger ক্রেডিট।'),
                    t('Delete : the Journal Voucher is cancelled.', 'Delete : Journal Voucher বাতিল হয়।')
                ]
            },

            //===================================================
            // 9. Asset Configuration
            //===================================================
            {
                key:'asset-configuration',

                icon:'fas fa-gear',

                art:'company',

                title:t('Asset Configuration', 'অ্যাসেট কনফিগারেশন (Asset Configuration)'),

                where:'Fixed Assets Management > Asset Setup > Asset Configuration',

                inFlow:false,

                summary:t(
                    'The switches of the module and how an asset number is made. One page, saved as a whole.',
                    'মডিউলের সুইচ এবং অ্যাসেট নম্বর কীভাবে তৈরি হয়। একটি পেজ, একসাথে Save হয়।'),

                steps:
                [
                    t('Open Asset Configuration.', 'Asset Configuration খুলুন।'),
                    t('Set the switches under Rules.', 'Rules-এর নিচের সুইচগুলো ঠিক করুন।'),
                    t('Under Asset Numbering give the Prefix and the Running number digits; the sample number is shown.', 'Asset Numbering-এর নিচে Prefix ও Running number digits দিন; নমুনা নম্বর দেখায়।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('Save : needs Update. Clear : discards the changes that are not saved. History.', 'Save : Update অনুমতি লাগে। Clear : Save না হওয়া পরিবর্তন বাদ দেয়। History।')
                ],

                rules:
                [
                    t('Prefix : letters and digits only, 1 to 10. Running number digits : 3 to 8.', 'Prefix : শুধু অক্ষর ও সংখ্যা, ১ থেকে ১০টি। Running number digits : ৩ থেকে ৮।'),
                    t('An asset number is prefix - branch - asset group - running number. The running number is counted for each asset group.', 'অ্যাসেট নম্বর হলো প্রিফিক্স - শাখা - অ্যাসেট গ্রুপ - ক্রমিক নম্বর। ক্রমিক নম্বর প্রতি অ্যাসেট গ্রুপে আলাদা গোনা হয়।'),
                    t('A change of the numbering is used for new cards only.', 'নম্বরের পরিবর্তন শুধু নতুন কার্ডে লাগে।')
                ],

                switches:
                [
                    t('Location is required on an asset : ON = no card or acquisition item is saved without a Location. OFF = optional.', 'Location is required on an asset : ON = Location ছাড়া কোনো কার্ড বা ক্রয়ের আইটেম Save হয় না। OFF = ঐচ্ছিক।'),
                    t('Custodian is required on an asset : ON = no card or acquisition item is saved without a Custodian. OFF = optional.', 'Custodian is required on an asset : ON = Custodian ছাড়া কোনো কার্ড বা ক্রয়ের আইটেম Save হয় না। OFF = ঐচ্ছিক।'),
                    t('An asset may have its own depreciation rule : ON = the method, rate and life of a card can differ from its group until its first depreciation charge. OFF = every card follows its group.', 'An asset may have its own depreciation rule : ON = প্রথম অবচয় চার্জের আগে পর্যন্ত কার্ডের পদ্ধতি, হার ও আয়ুষ্কাল গ্রুপ থেকে আলাদা হতে পারে। OFF = প্রতিটি কার্ড গ্রুপ অনুসরণ করে।'),
                    t('Allow a depreciation charge before the month ends : ON = the month still going on can be charged. OFF = only an ended month.', 'Allow a depreciation charge before the month ends : ON = চলতি মাস চার্জ করা যায়। OFF = শুধু শেষ হওয়া মাস।'),
                    t('Charge Depreciation on Month End : ON = the system charges every branch at 00:05 on the 1st for the month just ended. OFF = charged by hand.', 'Charge Depreciation on Month End : ON = সিস্টেম মাসের ১ তারিখ 00:05-এ সদ্য শেষ হওয়া মাসের জন্য প্রতিটি শাখা চার্জ করে। OFF = হাতে চার্জ।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            },

            //===================================================
            // 10. Asset Verification
            //===================================================
            {
                key:'asset-verification',

                icon:'fas fa-clipboard-check',

                art:'warehouses',

                title:t('Asset Verification', 'সম্পদ যাচাই (Asset Verification)'),

                where:'Fixed Assets Management > Asset Control > Asset Verification',

                inFlow:false,

                summary:t(
                    'The physical count of a branch (or one location) against the register. Each asset is marked Found or Missing. Its number starts with FAV.',
                    'রেজিস্টারের সাথে মিলিয়ে একটি শাখার (বা একটি লোকেশনের) বাস্তব গণনা। প্রতিটি সম্পদ Found বা Missing চিহ্নিত হয়। নম্বর শুরু হয় FAV দিয়ে।'),

                steps:
                [
                    t('Open Asset Verification and press New Count.', 'Asset Verification খুলে New Count চাপুন।'),
                    t('Give the Date, pick the Branch and, if wanted, the Location, then press Start Count.', 'Date দিন, Branch ও চাইলে Location বেছে Start Count চাপুন।'),
                    t('Mark each asset Found or Missing, with a Note when needed.', 'প্রতিটি সম্পদ Found বা Missing চিহ্নিত করুন, প্রয়োজনে Note দিন।'),
                    t('Write Things found that are not in the register, then press Save. The count is a Draft.', 'Things found that are not in the register লিখে Save চাপুন। গণনাটি Draft।'),
                    t('When every asset is marked, press Close Count.', 'সব সম্পদ চিহ্নিত হলে Close Count চাপুন।')
                ],

                controls:
                [
                    t('List : New Count, Refresh, Restore, History; filters All Branches and All Statuses (Draft, Closed); rows View, Delete.', 'তালিকা : New Count, Refresh, Restore, History; ফিল্টার All Branches ও All Statuses (Draft, Closed); সারি View, Delete।'),
                    t('Count sheet (Draft) : Save, Close Count, Delete (Discard before the first save), Print; tabs All, Not Counted, Found, Missing.', 'গণনা শিট (Draft) : Save, Close Count, Delete (প্রথম Save-এর আগে Discard), Print; ট্যাব All, Not Counted, Found, Missing।'),
                    t('Two buttons mark every asset shown as Found, or set them back to Not counted.', 'দুটি বোতাম দেখানো সব সম্পদ Found করে, অথবা Not counted-এ ফেরায়।'),
                    t('Permissions : New Count, Start Count and the first Save need Add; later Save and Close Count need Update; Delete needs Update and Delete; Restore needs Restore.', 'অনুমতি : New Count, Start Count ও প্রথম Save-এ Add; পরের Save ও Close Count-এ Update; Delete-এ Update ও Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('The sheet lists every asset of the branch (or the location) that is still owned. With no such asset the count is refused.', 'শিটে শাখার (বা লোকেশনের) মালিকানায় থাকা প্রতিটি সম্পদ থাকে। এমন সম্পদ না থাকলে গণনা হয় না।'),
                    t('The date cannot be in the future. Nothing is saved until Save is pressed on the sheet.', 'তারিখ ভবিষ্যতের হতে পারে না। শিটে Save না চাপা পর্যন্ত কিছু Save হয় না।'),
                    t('Close Count is refused while an asset is Not counted. A Closed count cannot be changed or deleted.', 'কোনো সম্পদ Not counted থাকলে Close Count হয় না। Closed গণনা বদলানো বা মোছা যায় না।'),
                    t('Only a Draft is deleted; Restore brings back the last deleted count.', 'শুধু Draft মোছা যায়; Restore সর্বশেষ মোছা গণনা ফিরিয়ে আনে।'),
                    t('Print shows the saved count : save what you marked first.', 'Print-এ Save হওয়া গণনা দেখায় : আগে চিহ্নিত করা তথ্য Save করুন।'),
                    t('A count changes nothing on the asset cards. A missing asset is taken off on Asset Disposals (Lost).', 'গণনা অ্যাসেট কার্ডে কিছু বদলায় না। হারানো সম্পদ Asset Disposals-এ (Lost) বাদ দিতে হয়।')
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
            // 11. Schedules and tags
            //===================================================
            {
                key:'asset-reports',

                icon:'fas fa-table-columns',

                art:'branches',

                title:t('Schedules and Asset Tags', 'শিডিউল ও অ্যাসেট ট্যাগ'),

                where:'Fixed Assets Management > Depreciations > Depreciation Schedule, and Asset Reports > Fixed Asset Schedule / Asset Tags',

                inFlow:false,

                summary:t(
                    'Three read-only pages : the month by month depreciation of one asset, the cost and depreciation of every asset group for a period, and the QR labels to stick on the assets.',
                    'তিনটি শুধু দেখার পেজ : একটি সম্পদের মাসওয়ারি অবচয়, একটি সময়ের জন্য প্রতিটি অ্যাসেট গ্রুপের খরচ ও অবচয়, এবং সম্পদে লাগানোর QR লেবেল।'),

                steps:
                [
                    t('Depreciation Schedule : pick the asset. The months Posted and the months To come are listed to the end of its life.', 'Depreciation Schedule : সম্পদ বাছুন। Posted মাস ও To come মাসগুলো আয়ুষ্কালের শেষ পর্যন্ত দেখায়।'),
                    t('Fixed Asset Schedule : give the From date and the To date, pick the branch and load.', 'Fixed Asset Schedule : From date ও To date দিন, শাখা বেছে লোড করুন।'),
                    t('Asset Tags : tick the assets that need a tag and press Print Tags.', 'Asset Tags : যেসব সম্পদে ট্যাগ লাগবে সেগুলো টিক দিয়ে Print Tags চাপুন।')
                ],

                controls:
                [
                    t('Depreciation Schedule : Refresh, Print; filters All Branches and All Asset Groups; shows Months Left and Ends in.', 'Depreciation Schedule : Refresh, Print; ফিল্টার All Branches ও All Asset Groups; Months Left ও Ends in দেখায়।'),
                    t('Fixed Asset Schedule : Refresh, Print; From date, To date, All Branches; totals Cost Closing, Depreciation Closing, Book Value Closing.', 'Fixed Asset Schedule : Refresh, Print; From date, To date, All Branches; মোট Cost Closing, Depreciation Closing, Book Value Closing।'),
                    t('Asset Tags : Print Tags, Refresh; filters All Branches, All Asset Groups, All Locations, and Assets in hand or All Statuses.', 'Asset Tags : Print Tags, Refresh; ফিল্টার All Branches, All Asset Groups, All Locations, এবং Assets in hand বা All Statuses।')
                ],

                rules:
                [
                    t('Fixed Asset Schedule : both dates empty = this financial year, up to today. The From date cannot be after the To date.', 'Fixed Asset Schedule : দুটি তারিখ খালি = চলতি অর্থবছর, আজ পর্যন্ত। From date কখনো To date-এর পরে নয়।'),
                    t('Cost : Opening + Additions - Disposals = Closing. Depreciation : Opening + Charge for the period - On disposals = Closing. Book Value = cost - depreciation.', 'Cost : Opening + Additions - Disposals = Closing। Depreciation : Opening + Charge for the period - On disposals = Closing। Book Value = খরচ - অবচয়।'),
                    t('An asset disposed before the period is not in the schedule. A part of a group card that left shows under Disposals.', 'সময়ের আগে ডিসপোজ হওয়া সম্পদ শিডিউলে থাকে না। গ্রুপ কার্ডের বাদ যাওয়া অংশ Disposals-এর নিচে দেখায়।'),
                    t('Depreciation Schedule : the months To come are worked out from the rule of the card, only for an asset still owned.', 'Depreciation Schedule : To come মাসগুলো কার্ডের নিয়ম থেকে হিসাব হয়, শুধু মালিকানায় থাকা সম্পদের জন্য।'),
                    t('Asset Tags : 3 labels across on an A4 page. With none ticked, all the assets shown are printed.', 'Asset Tags : A4 পাতায় পাশাপাশি ৩টি লেবেল। কিছু টিক না দিলে দেখানো সব সম্পদ প্রিন্ট হয়।')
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
