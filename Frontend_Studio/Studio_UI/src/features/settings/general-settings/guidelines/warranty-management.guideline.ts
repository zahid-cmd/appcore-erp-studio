//===============================================================
// Operation Guideline : Warranty Management (MOD-015)
//
// Written from the rules of Warranty Configuration, Warranty
// Policies, Service Warranty, Sales Warranty, Warranty Settlement,
// Warranty Stock, Manufacturer Claims and Warranty Dashboard, as
// they stood on 2027-01-01. When a rule or a switch of these pages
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


export const WARRANTY_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-015',

        title:t('Warranty Management', 'ওয়ারেন্টি ব্যবস্থাপনা'),

        intro:t(
            'The warranty of a bike : the policy of each brand is set up once. Then a claim is made for a customer\'s bike (Service Warranty) or for a stock bike (Sales Warranty), the manufacturer answers, the claim is settled and the parts are followed on Warranty Stock. After the flow come the statement of each manufacturer and the dashboard.',
            'বাইকের ওয়ারেন্টি : প্রতি ব্র্যান্ডের পলিসি একবার সেটআপ হয়। এরপর গ্রাহকের বাইকের জন্য (Service Warranty) বা স্টকের বাইকের জন্য (Sales Warranty) ক্লেইম করা হয়, ম্যানুফ্যাকচারার উত্তর দেয়, ক্লেইম সেটেল হয় এবং পার্টস Warranty Stock-এ দেখা যায়। ধারার পরে আছে প্রতি ম্যানুফ্যাকচারারের স্টেটমেন্ট ও ড্যাশবোর্ড।'),

        operations:
        [
            //===================================================
            // 1. Warranty Configuration
            //===================================================
            {
                key:'warranty-configuration',

                icon:'fas fa-sliders',

                art:'workspace',

                title:t('Warranty Configuration', 'ওয়ারেন্টি কনফিগারেশন (Warranty Configuration)'),

                where:'Warranty Management > Warranty Setup > Warranty Configuration',

                inFlow:false,

                summary:t(
                    'The page of the switches of this module. Today the warranty pages read no switch : claims, settlement and stock work by fixed rules.',
                    'এই মডিউলের সুইচের পেজ। এখন ওয়ারেন্টির পেজগুলো কোনো সুইচ পড়ে না : ক্লেইম, সেটেলমেন্ট ও স্টক নির্দিষ্ট নিয়মে চলে।'),

                steps:
                [
                    t('Open Warranty Configuration. It lists the switches of Warranty Management.', 'Warranty Configuration খুলুন। এখানে Warranty Management-এর সুইচগুলো থাকে।'),
                    t('When a switch is there, turn it ON or OFF and press Apply.', 'সুইচ থাকলে ON বা OFF করে Apply চাপুন।'),
                    t('A Critical switch needs a reason and changes only after an administrator approves it.', 'Critical সুইচে কারণ লাগে এবং অ্যাডমিনিস্ট্রেটর অনুমোদন করলেই বদলায়।')
                ],

                controls:
                [
                    t('Each switch : ON / OFF, Reset. Unsaved changes : Discard, Apply.', 'প্রতিটি সুইচ : ON / OFF, Reset। সেভ না হওয়া পরিবর্তন : Discard, Apply।'),
                    t('Critical tag : the change goes for approval.', 'Critical ট্যাগ : পরিবর্তন অনুমোদনে যায়।')
                ],

                rules:
                [
                    t('The warranty period, the parts and the conditions are not switches : they are set on Warranty Policies.', 'ওয়ারেন্টির মেয়াদ, পার্টস ও শর্ত সুইচ নয় : এগুলো Warranty Policies-এ সেট হয়।'),
                    t('The ledgers of the warranty journals are not here : they are picked on Posting Setup (group Warranty Management) and on the brand.', 'ওয়ারেন্টি জার্নালের লেজার এখানে নয় : Posting Setup (গ্রুপ Warranty Management) ও ব্র্যান্ডে বাছা হয়।')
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
            // 2. Warranty Policies
            //===================================================
            {
                key:'warranty-policies',

                icon:'fas fa-shield-halved',

                art:'terms',

                title:t('Warranty Policies', 'ওয়ারেন্টি পলিসি (Warranty Policies)'),

                where:'Warranty Management > Warranty Setup > Warranty Policies',

                inFlow:false,

                summary:t(
                    'The warranty of each brand : one policy per brand (or per model) with its dates and whole bike period, then its part coverages, after-sales benefits and conditions. A Service Warranty claim is checked against it.',
                    'প্রতি ব্র্যান্ডের ওয়ারেন্টি : প্রতি ব্র্যান্ডে (বা মডেলে) একটি পলিসি, তার তারিখ ও পুরো বাইকের মেয়াদসহ, এরপর পার্টসের কভারেজ, বিক্রয়োত্তর সুবিধা ও শর্ত। Service Warranty ক্লেইম এই পলিসি দিয়ে যাচাই হয়।'),

                steps:
                [
                    t('Warranty Parts tab : press Add and give the Part Name (Battery, Motor, Controller ...).', 'Warranty Parts ট্যাব : Add চেপে Part Name দিন (Battery, Motor, Controller ...)।'),
                    t('Brand Policies tab : press Add. Pick the Brand (and the Model, or all models), give Effective From and Ends.', 'Brand Policies ট্যাব : Add চাপুন। Brand (এবং Model, বা সব মডেল) বাছুন, Effective From ও Ends দিন।'),
                    t('Whole Bike Warranty : give the Period, the Unit and the Km Limit. Add the Warranty Contact, Terms and Exclusions, then press Save.', 'Whole Bike Warranty : Period, Unit ও Km Limit দিন। Warranty Contact, Terms ও Exclusions দিয়ে Save চাপুন।'),
                    t('Part Coverages tab : pick the Warranty Policy and the Part, the models and the Part Warranty period.', 'Part Coverages ট্যাব : Warranty Policy ও Part বাছুন, মডেল ও Part Warranty মেয়াদ দিন।'),
                    t('After-Sales Benefits tab : pick the Benefit Type (Free Services, Home Service, Post-Repair Warranty, Roadside Help, Other) and write the Benefit.', 'After-Sales Benefits ট্যাব : Benefit Type বাছুন (Free Services, Home Service, Post-Repair Warranty, Roadside Help, Other) এবং Benefit লিখুন।'),
                    t('Conditions tab : pick the Kind (Eligibility or Exclusion), write the Rule and the Impact, and what it Voids.', 'Conditions ট্যাব : Kind বাছুন (Eligibility বা Exclusion), Rule ও Impact লিখুন, এবং কী Voids করে তা দিন।')
                ],

                controls:
                [
                    t('Tabs : Brand Policies, Part Coverages, After-Sales Benefits, Conditions, Warranty Parts.', 'ট্যাব : Brand Policies, Part Coverages, After-Sales Benefits, Conditions, Warranty Parts।'),
                    t('List : Add, Refresh, Restore, History; filter All Brands or All Policies; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Brands বা All Policies; সারি View, Edit, Delete।'),
                    t('Form (panel on the right) : Save or Update, Clear, back arrow; Status Active or Inactive.', 'ফর্ম (ডান পাশের প্যানেল) : Save বা Update, Clear, ফেরার তীর; Status Active বা Inactive।'),
                    t('Policy card : Whole Bike, Models, Warranty Contact, Free Services, In Use; Edit the policy.', 'পলিসি কার্ড : Whole Bike, Models, Warranty Contact, Free Services, In Use; Edit the policy।'),
                    t('Permissions : Add needs Add; Restore needs Restore.', 'অনুমতি : Add-এ Add; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('Active policies of the same brand and model may not overlap in dates : set Effective To of the old one first.', 'একই ব্র্যান্ড ও মডেলের Active পলিসির তারিখ একে অপরের ওপর পড়তে পারে না : আগে পুরোনোটির Effective To দিন।'),
                    t('A policy for a model wins over the policy for all models of the brand.', 'মডেলের পলিসি ব্র্যান্ডের সব মডেলের পলিসির চেয়ে আগে ধরা হয়।'),
                    t('The brand and model of a policy cannot be changed after saving. Add a new policy instead.', 'Save-এর পরে পলিসির ব্র্যান্ড ও মডেল বদলানো যায় না। নতুন পলিসি যোগ করুন।'),
                    t('A period is in Days, Months or Years, at most 10 years. Km Limit is from 1 to 1,000,000 km, or empty for no limit.', 'মেয়াদ Days, Months বা Years-এ, সর্বোচ্চ ১০ বছর। Km Limit ১ থেকে ১০,০০,০০০ কিমি, বা সীমা না থাকলে খালি।'),
                    t('The whole bike period is optional on the page, but a claim is saved only when the policy has a period.', 'পেজে পুরো বাইকের মেয়াদ ঐচ্ছিক, কিন্তু পলিসিতে মেয়াদ থাকলেই ক্লেইম Save হয়।'),
                    t('A coverage : the policy and the part are locked after saving. A model can be in one row of a part only.', 'কভারেজ : Save-এর পরে পলিসি ও পার্ট বদলায় না। একটি মডেল একটি পার্টের একটি সারিতেই থাকতে পারে।'),
                    t('A policy with coverage, benefit or condition rows is not deleted : delete them first, or make the policy Inactive.', 'কভারেজ, সুবিধা বা শর্ত থাকা পলিসি মোছা যায় না : আগে সেগুলো মুছুন, বা পলিসি Inactive করুন।'),
                    t('A Warranty Part used by a coverage is not deleted : make it Inactive.', 'কভারেজে ব্যবহৃত Warranty Part মোছা যায় না : Inactive করুন।'),
                    t('Codes are made by the system and never used again.', 'কোড সিস্টেম তৈরি করে এবং আর কখনো ব্যবহার হয় না।')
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
            // 3. Service Warranty claim
            //===================================================
            {
                key:'service-warranty-claim',

                icon:'fas fa-user-shield',

                art:'people',

                title:t('Service Warranty Claim', 'সার্ভিস ওয়ারেন্টি ক্লেইম (Service Warranty)'),

                where:'Warranty Management > Warranty Control > Service Warranty',

                flowNote:t('Customer\'s bike', 'গ্রাহকের বাইক'),

                summary:t(
                    'A claim for a customer\'s bike after the sale, made at the service center : the customer, the chassis and the part or parts under warranty. It waits for the answer of the manufacturer. Its number starts with SVC.',
                    'বিক্রির পরে গ্রাহকের বাইকের ক্লেইম, সার্ভিস সেন্টারে করা হয় : গ্রাহক, চেসিস ও ওয়ারেন্টির পার্ট। এটি ম্যানুফ্যাকচারারের উত্তরের অপেক্ষায় থাকে। নম্বর শুরু হয় SVC দিয়ে।'),

                steps:
                [
                    t('Open Service Warranty and press New Claim. Find the customer or the bike and pick it, or press Outside Bike and type it.', 'Service Warranty খুলে New Claim চাপুন। গ্রাহক বা বাইক খুঁজে বাছুন, অথবা Outside Bike চেপে লিখুন।'),
                    t('Problem & Parts step : pick the Part, give the Qty, the Fault and the Action (Replace, Repair or Repaint) and press Add. Write the Problem Reported.', 'Problem & Parts ধাপ : Part বাছুন, Qty, Fault ও Action (Replace, Repair বা Repaint) দিয়ে Add চাপুন। Problem Reported লিখুন।'),
                    t('Parts & Document Image step : add the pictures, then press Save. The claim is Pending.', 'Parts & Document Image ধাপ : ছবি যোগ করে Save চাপুন। ক্লেইম Pending হয়।'),
                    t('Mail the claim to the manufacturer yourself, then press Email and Mark As Emailed. The claim is Emailed.', 'ক্লেইম নিজে ম্যানুফ্যাকচারারকে মেইল করুন, তারপর Email চেপে Mark As Emailed করুন। ক্লেইম Emailed হয়।'),
                    t('When the manufacturer answers press Approve : give the Manufacturer Reference, the date and the action confirmed for each part. Or press Reject with the reason.', 'ম্যানুফ্যাকচারার উত্তর দিলে Approve চাপুন : Manufacturer Reference, তারিখ ও প্রতি পার্টের নিশ্চিত Action দিন। অথবা কারণসহ Reject চাপুন।'),
                    t('On the Approved claim press Settle. It becomes Processing and goes to Warranty Settlement.', 'Approved ক্লেইমে Settle চাপুন। এটি Processing হয়ে Warranty Settlement-এ যায়।'),
                    t('When the work is done and the bike is delivered there, the claim is Settled.', 'সেখানে কাজ শেষ ও বাইক ডেলিভারি হলে ক্লেইম Settled হয়।')
                ],

                controls:
                [
                    t('Tabs : All, Pending, Emailed, Approved, Processing, Settled, Rejected, Cancelled.', 'ট্যাব : All, Pending, Emailed, Approved, Processing, Settled, Rejected, Cancelled।'),
                    t('List : New Claim, Refresh, Restore, History; search; rows View, Edit, Delete.', 'তালিকা : New Claim, Refresh, Restore, History; সার্চ; সারি View, Edit, Delete।'),
                    t('Form : steps Customer & Bike, Problem & Parts, Parts & Document Image; Find, Outside Bike, Change; Save or Update.', 'ফর্ম : ধাপ Customer & Bike, Problem & Parts, Parts & Document Image; Find, Outside Bike, Change; Save বা Update।'),
                    t('View of a Pending claim : Email, Edit, Cancel Claim. Emailed : Approve, Reject, Cancel Claim. Approved : Settle.', 'Pending ক্লেইমের View : Email, Edit, Cancel Claim। Emailed : Approve, Reject, Cancel Claim। Approved : Settle।'),
                    t('Pictures : 12 boxes with a Caption each; Download All (one file a picture) and Download Zip (one zip file named by the claim).', 'ছবি : ১২টি বক্স, প্রতিটিতে Caption; Download All (প্রতি ছবি আলাদা ফাইল) ও Download Zip (ক্লেইমের নামে একটি zip ফাইল)।'),
                    t('Permissions : New Claim needs Add; Restore needs Restore.', 'অনুমতি : New Claim-এ Add; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('The claim is made in a Service Center branch only.', 'ক্লেইম শুধু Service Center শাখায় করা যায়।'),
                    t('The warranty is counted from the sale date : for a bike we sold and for a bike of another showroom alike. No claim without a sale date.', 'ওয়ারেন্টি বিক্রির তারিখ থেকে গোনা হয় : আমাদের বিক্রি করা ও অন্য শোরুমের বাইক একইভাবে। বিক্রির তারিখ ছাড়া ক্লেইম হয় না।'),
                    t('The policy of the brand in force on the sale date is used. No policy, a policy with no period, or a claim date after the warranty end : the claim is refused.', 'বিক্রির তারিখে চালু থাকা ব্র্যান্ডের পলিসি ধরা হয়। পলিসি নেই, পলিসিতে মেয়াদ নেই, বা ক্লেইমের তারিখ ওয়ারেন্টি শেষের পরে : ক্লেইম নেওয়া হয় না।'),
                    t('The km limit is shown for information only.', 'Km limit শুধু তথ্যের জন্য দেখায়।'),
                    t('One open claim (Pending or Emailed) per chassis.', 'প্রতি চেসিসে একটি খোলা ক্লেইম (Pending বা Emailed)।'),
                    t('Only parts of the bike\'s brand; a part once on a claim; the quantity is required.', 'শুধু বাইকের ব্র্যান্ডের পার্টস; এক ক্লেইমে একটি পার্ট একবার; পরিমাণ দিতে হবে।'),
                    t('Only a Pending claim can be changed. Approve needs the Manufacturer Reference; Reject needs the reason.', 'শুধু Pending ক্লেইম বদলানো যায়। Approve-এ Manufacturer Reference লাগে; Reject-এ কারণ লাগে।'),
                    t('No date in the future. The answer is not before the email date; the settle date is not before the approval.', 'ভবিষ্যতের তারিখ চলে না। উত্তরের তারিখ ইমেইলের তারিখের আগে নয়; Settle-এর তারিখ অনুমোদনের আগে নয়।'),
                    t('Cancel Claim : only before the manufacturer answers. Delete : only a Pending or a Cancelled claim.', 'Cancel Claim : শুধু ম্যানুফ্যাকচারারের উত্তরের আগে। Delete : শুধু Pending বা Cancelled ক্লেইম।'),
                    t('A picture is JPG, PNG or WEBP, one picture a box.', 'ছবি JPG, PNG বা WEBP, প্রতি বক্সে একটি ছবি।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal and no stock movement : the claim only takes a number. The parts and the journals follow on Warranty Settlement.', 'জার্নাল নেই, স্টকও নড়ে না : ক্লেইম শুধু একটি নম্বর নেয়। পার্টস ও জার্নাল Warranty Settlement-এ হয়।')
                ]
            },

            //===================================================
            // 4. Sales Warranty claim
            //===================================================
            {
                key:'sales-warranty-claim',

                icon:'fas fa-motorcycle',

                art:'bike',

                title:t('Sales Warranty Claim', 'সেলস ওয়ারেন্টি ক্লেইম (Sales Warranty)'),

                where:'Warranty Management > Warranty Control > Sales Warranty',

                flowNote:t('Stock bike', 'স্টকের বাইক'),

                summary:t(
                    'A claim for a bike of the showroom stock : a part found defective at PDI or at delivery. The bike is in stock, or invoiced and not delivered yet. Its number starts with SWC.',
                    'শোরুমের স্টকের বাইকের ক্লেইম : PDI বা ডেলিভারির সময় কোনো পার্ট ত্রুটিপূর্ণ পাওয়া গেলে। বাইক স্টকে আছে, অথবা ইনভয়েস হয়েছে কিন্তু ডেলিভারি হয়নি। নম্বর শুরু হয় SWC দিয়ে।'),

                steps:
                [
                    t('Open Sales Warranty and press New Claim.', 'Sales Warranty খুলে New Claim চাপুন।'),
                    t('Find The Stock Bike by chassis, engine no or model, or press Bike Shelf and pick the chassis.', 'চেসিস, ইঞ্জিন নম্বর বা মডেল দিয়ে Find The Stock Bike করুন, অথবা Bike Shelf চেপে চেসিস বাছুন।'),
                    t('Problem & Parts step : add the defective part or parts with the Fault and the Action.', 'Problem & Parts ধাপ : Fault ও Action-সহ ত্রুটিপূর্ণ পার্ট যোগ করুন।'),
                    t('Add the pictures and press Save. The claim is Pending.', 'ছবি যোগ করে Save চাপুন। ক্লেইম Pending হয়।'),
                    t('Then the same as a Service Warranty claim : Email, Approve or Reject, Settle.', 'এরপর Service Warranty ক্লেইমের মতোই : Email, Approve বা Reject, Settle।'),
                    t('On Warranty Settlement the claim ends with Work Done / Ready For Sale.', 'Warranty Settlement-এ ক্লেইম Work Done / Ready For Sale দিয়ে শেষ হয়।')
                ],

                controls:
                [
                    t('Tabs and list buttons : the same as Service Warranty. Views : Warranty Claims, Warranty Records.', 'ট্যাব ও তালিকার বাটন : Service Warranty-র মতোই। ভিউ : Warranty Claims, Warranty Records।'),
                    t('Form : steps Stock Bike, Problem & Parts, Parts & Document Image; Find, Bike Shelf, Change.', 'ফর্ম : ধাপ Stock Bike, Problem & Parts, Parts & Document Image; Find, Bike Shelf, Change।'),
                    t('Stock Bike Shelf : All Bikes or Invoiced, Not Delivered; Pick The Chassis.', 'Stock Bike Shelf : All Bikes বা Invoiced, Not Delivered; Pick The Chassis।'),
                    t('Stock box : In Stock, or Invoiced with the invoice number. Invoiced To shows the customer, or Not sold yet.', 'Stock বক্স : In Stock, অথবা ইনভয়েস নম্বরসহ Invoiced। Invoiced To গ্রাহক দেখায়, বা Not sold yet।'),
                    t('Warranty Records (read only) : the warranty given with each delivered bike; tabs All, In Warranty, Expiring (30 days), Expired, Claimed, Void.', 'Warranty Records (শুধু দেখার) : প্রতিটি ডেলিভারি হওয়া বাইকের সাথে দেওয়া ওয়ারেন্টি; ট্যাব All, In Warranty, Expiring (30 days), Expired, Claimed, Void।')
                ],

                rules:
                [
                    t('The claim is made in a Sales Center branch only, for a bike in the stock of that branch.', 'ক্লেইম শুধু Sales Center শাখায় করা যায়, সেই শাখার স্টকের বাইকের জন্য।'),
                    t('A bike not delivered yet is always covered : no warranty period is checked.', 'ডেলিভারি না হওয়া বাইক সবসময় কভারে থাকে : ওয়ারেন্টির মেয়াদ যাচাই হয় না।'),
                    t('A bike delivered to its customer takes no claim here : make a Service Warranty claim for it.', 'গ্রাহককে ডেলিভারি দেওয়া বাইকের ক্লেইম এখানে হয় না : তার জন্য Service Warranty ক্লেইম করুন।'),
                    t('The bike must have a brand on its product category.', 'বাইকের প্রোডাক্ট ক্যাটাগরিতে ব্র্যান্ড থাকতে হবে।'),
                    t('One open claim (Pending or Emailed) per chassis. A claim is changed on its own page only.', 'প্রতি চেসিসে একটি খোলা ক্লেইম (Pending বা Emailed)। ক্লেইম শুধু তার নিজের পেজে বদলানো যায়।'),
                    t('The other rules (parts, dates, Cancel Claim, Delete, pictures) are the same as Service Warranty.', 'বাকি নিয়ম (পার্টস, তারিখ, Cancel Claim, Delete, ছবি) Service Warranty-র মতোই।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal and no stock movement : the claim only takes a number.', 'জার্নাল নেই, স্টকও নড়ে না : ক্লেইম শুধু একটি নম্বর নেয়।')
                ]
            },

            //===================================================
            // 5. Warranty Settlement
            //===================================================
            {
                key:'warranty-settlement',

                icon:'fas fa-handshake',

                art:'parts',

                title:t('Warranty Settlement', 'ওয়ারেন্টি সেটেলমেন্ট (Warranty Settlement)'),

                where:'Warranty Management > Warranty Control > Warranty Settlement',

                flowNote:t('Part and work', 'পার্ট ও কাজ'),

                summary:t(
                    'Every claim sent by Settle, sales and service together, is finished here : each part is replaced, repaired or repainted, then the bike is delivered or ready for sale. No job card is used.',
                    'Settle দিয়ে পাঠানো প্রতিটি ক্লেইম, সেলস ও সার্ভিস একসাথে, এখানে শেষ হয় : প্রতিটি পার্ট বদল, মেরামত বা রং করা হয়, তারপর বাইক ডেলিভারি বা বিক্রির জন্য প্রস্তুত হয়। জব কার্ড লাগে না।'),

                steps:
                [
                    t('Open Warranty Settlement and press View on the claim.', 'Warranty Settlement খুলে ক্লেইমে View চাপুন।'),
                    t('Replace, the manufacturer\'s part has come : press Parts Receiving, give the Received Date and the Reference No. Then press Parts Replacement to fit it.', 'Replace, ম্যানুফ্যাকচারারের পার্ট এসেছে : Parts Receiving চেপে Received Date ও Reference No দিন। তারপর Parts Replacement চেপে লাগান।'),
                    t('Replace, the part has not come : press Parts Replacement, pick the Warehouse and the Issue Date and press Issue. The part goes out of our stock.', 'Replace, পার্ট আসেনি : Parts Replacement চেপে Warehouse ও Issue Date বেছে Issue চাপুন। পার্ট আমাদের স্টক থেকে যায়।'),
                    t('Sales claim only : in Parts Replacement pick Another Chassis and the Taken From Chassis, to take the part from another stock bike.', 'শুধু সেলস ক্লেইম : Parts Replacement-এ Another Chassis ও Taken From Chassis বাছুন, অন্য স্টকের বাইক থেকে পার্ট নিতে।'),
                    t('Later, when the manufacturer\'s part comes for our stock or for the giving bike : press Parts Receiving with the Reference No.', 'পরে আমাদের স্টকের জন্য বা পার্ট দেওয়া বাইকের জন্য ম্যানুফ্যাকচারারের পার্ট এলে : Reference No দিয়ে Parts Receiving চাপুন।'),
                    t('Repair or Repaint : press Record Repair or Record Repaint. Give Done By, the Cost and Cost Borne By (Manufacturer or Company).', 'Repair বা Repaint : Record Repair বা Record Repaint চাপুন। Done By, Cost ও Cost Borne By (Manufacturer বা Company) দিন।'),
                    t('When every part is done press Work Done / Delivered (sales claim : Work Done / Ready For Sale). The claim is Settled.', 'সব পার্টের কাজ শেষ হলে Work Done / Delivered চাপুন (সেলস ক্লেইম : Work Done / Ready For Sale)। ক্লেইম Settled হয়।')
                ],

                controls:
                [
                    t('List : Refresh, History; search; tabs All, In Process, Part Due From Manufacturer, Delivered / Ready; rows View. No Add, Delete or Restore.', 'তালিকা : Refresh, History; সার্চ; ট্যাব All, In Process, Part Due From Manufacturer, Delivered / Ready; সারি View। Add, Delete বা Restore নেই।'),
                    t('Parts Receiving and Parts Replacement : on each Replace part. Parts Replacement is off once the part is issued.', 'Parts Receiving ও Parts Replacement : প্রতিটি Replace পার্টে। পার্ট Issue হলে Parts Replacement বন্ধ থাকে।'),
                    t('Defective part taken into our custody : a tick on Parts Replacement, ticked by default. Take Defective Part : when it was not taken with the issue.', 'Defective part taken into our custody : Parts Replacement-এ একটি টিক, শুরুতে টিক দেওয়া থাকে। Take Defective Part : Issue-র সাথে না নেওয়া হলে।'),
                    t('Take Back Issue : while a part given from our stock or from another chassis still waits for the manufacturer.', 'Take Back Issue : আমাদের স্টক বা অন্য চেসিস থেকে দেওয়া পার্ট যতক্ষণ ম্যানুফ্যাকচারারের অপেক্ষায়।'),
                    t('Clear : a wrong entry, the part starts again. Not for a part given from our stock or another chassis.', 'Clear : ভুল এন্ট্রি, পার্ট আবার শুরু হয়। আমাদের স্টক বা অন্য চেসিস থেকে দেওয়া পার্টে নয়।'),
                    t('Work Done / Delivered or Work Done / Ready For Sale, History, back arrow : on the top of the claim.', 'Work Done / Delivered বা Work Done / Ready For Sale, History, ফেরার তীর : ক্লেইমের ওপরে।')
                ],

                rules:
                [
                    t('Warehouse : a service claim takes the part from a warehouse of its own branch (the service center).', 'Warehouse : সার্ভিস ক্লেইম তার নিজের শাখার (সার্ভিস সেন্টার) ওয়্যারহাউস থেকে পার্ট নেয়।'),
                    t('A sales claim takes it from a warehouse of the showroom, or of a Service Center. Then the issue and its journal are in the books of that Service Center.', 'সেলস ক্লেইম শোরুমের বা কোনো Service Center-এর ওয়্যারহাউস থেকে নেয়। তখন Issue ও তার জার্নাল ওই Service Center-এর হিসাবে থাকে।'),
                    t('The part must be in stock in the warehouse picked. It goes out oldest batch first, at cost.', 'বাছাই করা ওয়্যারহাউসে পার্ট স্টকে থাকতে হবে। পুরোনো ব্যাচ আগে, ক্রয়মূল্যে বের হয়।'),
                    t('Another Chassis : any other bike In Stock in the same branch. A bike cannot give the same part twice. It is Part Missing until the manufacturer\'s part is received.', 'Another Chassis : একই শাখার In Stock থাকা অন্য যেকোনো বাইক। একটি বাইক একই পার্ট দুবার দিতে পারে না। ম্যানুফ্যাকচারারের পার্ট না আসা পর্যন্ত এটি Part Missing।'),
                    t('Parts Receiving needs the Reference No. No date in the future, and none before the approval of the manufacturer.', 'Parts Receiving-এ Reference No লাগে। ভবিষ্যতের তারিখ চলে না, ম্যানুফ্যাকচারারের অনুমোদনের আগের তারিখও নয়।'),
                    t('Repair or Repaint : Outside needs the name of the Outside Workshop. With a cost, Cost Borne By is required.', 'Repair বা Repaint : Outside হলে Outside Workshop-এর নাম লাগে। Cost থাকলে Cost Borne By দিতে হবে।'),
                    t('The claim is not closed while a Replace part is not fitted or a repair or repaint is not recorded.', 'কোনো Replace পার্ট না লাগানো বা মেরামত / রং রেকর্ড না হওয়া পর্যন্ত ক্লেইম বন্ধ হয় না।'),
                    t('After Settled nothing changes, except Parts Receiving for a part still due and Take Defective Part.', 'Settled-এর পরে কিছু বদলায় না, শুধু বকেয়া পার্টের Parts Receiving ও Take Defective Part ছাড়া।'),
                    t('A defective part is returned or destroyed on Warranty Stock, not here.', 'ত্রুটিপূর্ণ পার্ট ফেরত বা নষ্ট করা হয় Warranty Stock-এ, এখানে নয়।'),
                    t('Ledgers : Warranty Claim Receivable is the ledger picked on the brand (Settings > Brand Management), else Posting Setup WARRANTY-CLAIM-RECEIVABLE. Without it the save is refused.', 'লেজার : Warranty Claim Receivable হলো ব্র্যান্ডে বাছা লেজার (Settings > Brand Management), না থাকলে Posting Setup WARRANTY-CLAIM-RECEIVABLE। এটি ছাড়া Save হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Part from our stock (WSI) : stock out. Debit Warranty Claim Receivable; Credit the inventory of the part, at cost.', 'আমাদের স্টক থেকে পার্ট (WSI) : স্টক বের হয়। Warranty Claim Receivable ডেবিট; পার্টের ইনভেন্টরি ক্রেডিট, ক্রয়মূল্যে।'),
                    t('Parts Receiving for that issue (WPR) : a new batch at the cost of the issue, into the same warehouse. Debit the inventory; Credit Warranty Claim Receivable.', 'সেই Issue-র Parts Receiving (WPR) : Issue-র মূল্যে নতুন ব্যাচ, একই ওয়্যারহাউসে। ইনভেন্টরি ডেবিট; Warranty Claim Receivable ক্রেডিট।'),
                    t('Take Back Issue : the stock comes back and the WSI journal is reversed.', 'Take Back Issue : স্টক ফেরে এবং WSI জার্নাল উল্টে যায়।'),
                    t('Manufacturer\'s own part received and fitted : a WPR on the Product Ledger at zero value. No journal.', 'ম্যানুফ্যাকচারারের নিজের পার্ট গ্রহণ ও লাগানো : Product Ledger-এ শূন্য মূল্যে একটি WPR। জার্নাল নেই।'),
                    t('Another Chassis, and the defective part : no stock movement and no journal.', 'Another Chassis, এবং ত্রুটিপূর্ণ পার্ট : স্টক নড়ে না, জার্নালও নেই।'),
                    t('Repair or Repaint cost (WWC), Outside : Debit Warranty Claim Receivable (Manufacturer) or WARRANTY-WORK-EXPENSE (Company); Credit WARRANTY-WORK-PAYABLE.', 'Repair বা Repaint খরচ (WWC), Outside : Warranty Claim Receivable (Manufacturer) বা WARRANTY-WORK-EXPENSE (Company) ডেবিট; WARRANTY-WORK-PAYABLE ক্রেডিট।'),
                    t('Own Workshop, borne by the Manufacturer : Debit Warranty Claim Receivable; Credit WARRANTY-WORK-INCOME. Own Workshop at the company\'s cost, or no cost : no journal.', 'Own Workshop, Manufacturer বহন করলে : Warranty Claim Receivable ডেবিট; WARRANTY-WORK-INCOME ক্রেডিট। Own Workshop কোম্পানির খরচে, বা খরচ না থাকলে : জার্নাল নেই।'),
                    t('Clear of a repair or repaint : its WWC journal is reversed.', 'মেরামত বা রং-এর Clear : তার WWC জার্নাল উল্টে যায়।')
                ]
            },

            //===================================================
            // 6. Warranty Stock
            //===================================================
            {
                key:'warranty-stock',

                icon:'fas fa-boxes-stacked',

                art:'warehouses',

                title:t('Warranty Stock', 'ওয়ারেন্টি স্টক (Warranty Stock)'),

                where:'Warranty Management > Warranty Control > Warranty Stock',

                flowNote:t('Parts followed', 'পার্টসের হিসাব'),

                summary:t(
                    'The parts of the claims in one place : the manufacturer\'s parts in hand, the defective parts we hold, the parts still with the manufacturer, the record of every part, and the stock bikes that gave a part.',
                    'ক্লেইমের পার্টস এক জায়গায় : হাতে থাকা ম্যানুফ্যাকচারারের পার্টস, আমাদের কাছে থাকা ত্রুটিপূর্ণ পার্টস, এখনো ম্যানুফ্যাকচারারের কাছে থাকা পার্টস, প্রতিটি পার্টের রেকর্ড, এবং পার্ট দেওয়া স্টকের বাইক।'),

                steps:
                [
                    t('Warranty Parts in Hand : parts received on Warranty Settlement and not on the bike yet. Fit them there.', 'Warranty Parts in Hand : Warranty Settlement-এ গ্রহণ করা, এখনো বাইকে না লাগানো পার্টস। সেখানে লাগান।'),
                    t('Defective Parts : tick the parts In Custody and press Return / Destroy.', 'Defective Parts : In Custody পার্টসে টিক দিয়ে Return / Destroy চাপুন।'),
                    t('Pick Return To Manufacturer (Dispatch Date, Courier / Challan No) or Destroy (Destroy Date, Reason), then save.', 'Return To Manufacturer (Dispatch Date, Courier / Challan No) বা Destroy (Destroy Date, Reason) বেছে সেভ করুন।'),
                    t('Warranty Parts in Transit : the approved parts the manufacturer has not sent yet, with their value.', 'Warranty Parts in Transit : অনুমোদিত কিন্তু ম্যানুফ্যাকচারার এখনো পাঠায়নি এমন পার্টস, মূল্যসহ।'),
                    t('Warranty Parts Record : every part of the approved claims with its status, by date range.', 'Warranty Parts Record : অনুমোদিত ক্লেইমের প্রতিটি পার্ট তার অবস্থাসহ, তারিখের সীমা অনুযায়ী।'),
                    t('Bikes With Part Missing : when such a bike must be delivered, press Take From Another Bike and pick the Taken From Chassis.', 'Bikes With Part Missing : এমন বাইক ডেলিভারি দিতে হলে Take From Another Bike চেপে Taken From Chassis বাছুন।')
                ],

                controls:
                [
                    t('Tabs : Warranty Parts in Hand, Defective Parts, Warranty Parts in Transit, Warranty Parts Record, Bikes With Part Missing.', 'ট্যাব : Warranty Parts in Hand, Defective Parts, Warranty Parts in Transit, Warranty Parts Record, Bikes With Part Missing।'),
                    t('Top : Refresh, Return / Destroy (Defective Parts tab only), Print (the list of the tab), Clear, History; search.', 'ওপরে : Refresh, Return / Destroy (শুধু Defective Parts ট্যাব), Print (ট্যাবের তালিকা), Clear, History; সার্চ।'),
                    t('Defective Parts : filter In Custody, Returned, Destroyed, All; Tick All In Custody, Untick.', 'Defective Parts : ফিল্টার In Custody, Returned, Destroyed, All; Tick All In Custody, Untick।'),
                    t('Warranty Parts Record : date range and All status (In Transit, Received In Hand, Fitted, Stock Filled Back, Work Pending, Repaired, Repainted).', 'Warranty Parts Record : তারিখের সীমা ও All status (In Transit, Received In Hand, Fitted, Stock Filled Back, Work Pending, Repaired, Repainted)।'),
                    t('Rows : View. Bikes With Part Missing rows : Take From Another Bike. No Add, Delete or Restore.', 'সারি : View। Bikes With Part Missing সারি : Take From Another Bike। Add, Delete বা Restore নেই।')
                ],

                rules:
                [
                    t('A stock bike that gave a part cannot be delivered while the part is missing. It can be sold; Bike Deliveries and a sale with delivery refuse it.', 'পার্ট দেওয়া স্টকের বাইক পার্ট না থাকা অবস্থায় ডেলিভারি দেওয়া যায় না। বিক্রি করা যায়; Bike Deliveries ও ডেলিভারিসহ বিক্রি এটি আটকায়।'),
                    t('It is complete again when the manufacturer\'s part is received for it on Warranty Settlement, or the missing part is moved to another bike here.', 'Warranty Settlement-এ তার জন্য ম্যানুফ্যাকচারারের পার্ট গ্রহণ হলে, অথবা এখানে অনুপস্থিত পার্ট অন্য বাইকে সরালে, বাইক আবার সম্পূর্ণ হয়।'),
                    t('Take From Another Bike : another bike In Stock in the same branch, which has not given the same part. That bike is then Part Missing.', 'Take From Another Bike : একই শাখার In Stock থাকা অন্য বাইক, যে একই পার্ট আগে দেয়নি। তখন সেই বাইক Part Missing হয়।'),
                    t('Return / Destroy : only parts In Custody, all the ticked parts or none. Destroy needs the Reason.', 'Return / Destroy : শুধু In Custody পার্টস, টিক দেওয়া সব পার্ট অথবা একটিও নয়। Destroy-তে Reason লাগে।'),
                    t('The date is not in the future and not before the day the part came into our custody.', 'তারিখ ভবিষ্যতের নয়, এবং পার্ট আমাদের হেফাজতে আসার দিনের আগের নয়।'),
                    t('Parts in Transit value : the cost of the issue when our stock gave the part; else the latest cost of the part, an estimate.', 'Parts in Transit মূল্য : আমাদের স্টক পার্ট দিলে Issue-র মূল্য; নাহলে পার্টের সর্বশেষ ক্রয়মূল্য, একটি অনুমান।'),
                    t('The manufacturer\'s parts in hand belong to their claim : they are not our stock and cannot be sold or issued to a job.', 'হাতে থাকা ম্যানুফ্যাকচারারের পার্টস তাদের ক্লেইমের : এগুলো আমাদের স্টক নয়, বিক্রি বা জবে ইস্যু করা যায় না।'),
                    t('A search looks in every date; the date range is then not used.', 'সার্চ সব তারিখে খোঁজে; তখন তারিখের সীমা ধরা হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('No journal and no stock movement. A defective part is kept by quantity only, with no value.', 'জার্নাল নেই, স্টকও নড়ে না। ত্রুটিপূর্ণ পার্ট শুধু পরিমাণে রাখা হয়, কোনো মূল্য ছাড়া।')
                ]
            },

            //===================================================
            // 7. Manufacturer Claims
            //===================================================
            {
                key:'manufacturer-claims',

                icon:'fas fa-industry',

                art:'brand',

                title:t('Manufacturer Claims', 'ম্যানুফ্যাকচারার ক্লেইম (Manufacturer Claims)'),

                where:'Warranty Management > Warranty Control > Manufacturer Claims',

                inFlow:false,

                summary:t(
                    'A read-only statement per brand : what the manufacturer was claimed, what it answered and what it still owes us (parts, the value of the stock we gave, repair and repaint cost, the defective parts we hold for it).',
                    'প্রতি ব্র্যান্ডের শুধু দেখার স্টেটমেন্ট : ম্যানুফ্যাকচারারের কাছে কী দাবি করা হয়েছে, সে কী উত্তর দিয়েছে এবং এখনো আমাদের কাছে তার কী দেনা (পার্টস, আমাদের দেওয়া স্টকের মূল্য, মেরামত ও রং-এর খরচ, তার জন্য রাখা ত্রুটিপূর্ণ পার্টস)।'),

                steps:
                [
                    t('Open Manufacturer Claims. Each brand is one row.', 'Manufacturer Claims খুলুন। প্রতিটি ব্র্যান্ড একটি সারি।'),
                    t('Set the date range for the counts of the claims.', 'ক্লেইমের সংখ্যার জন্য তারিখের সীমা দিন।'),
                    t('Press View on a brand to open its statement, claim by claim.', 'ব্র্যান্ডে View চেপে তার স্টেটমেন্ট খুলুন, ক্লেইম ধরে ধরে।'),
                    t('Press Print for the list of the brands, or for the statement of the brand.', 'ব্র্যান্ডের তালিকা বা ব্র্যান্ডের স্টেটমেন্টের জন্য Print চাপুন।')
                ],

                controls:
                [
                    t('Top : Refresh, Print, Clear (the search and the dates), History; search; date range.', 'ওপরে : Refresh, Print, Clear (সার্চ ও তারিখ), History; সার্চ; তারিখের সীমা।'),
                    t('Brand list columns : Claims, Parts Due, Stock Value Due, Work Cost Claimed, Defective Parts, Ledger Balance; rows View.', 'ব্র্যান্ড তালিকার কলাম : Claims, Parts Due, Stock Value Due, Work Cost Claimed, Defective Parts, Ledger Balance; সারি View।'),
                    t('Statement columns : Claim No, Customer / Stock, Parts, Manufacturer, Parts Due, Stock Value Due, Work Cost, Status; back arrow.', 'স্টেটমেন্টের কলাম : Claim No, Customer / Stock, Parts, Manufacturer, Parts Due, Stock Value Due, Work Cost, Status; ফেরার তীর।'),
                    t('No Add, Delete or Restore : the rows come from the claims and Warranty Settlement.', 'Add, Delete বা Restore নেই : সারিগুলো ক্লেইম ও Warranty Settlement থেকে আসে।')
                ],

                rules:
                [
                    t('The counts of the claims go by the claim date in the date range. A search looks in every date.', 'ক্লেইমের সংখ্যা তারিখের সীমার ভেতরে ক্লেইমের তারিখ ধরে। সার্চ সব তারিখে খোঁজে।'),
                    t('The dues are always as of now, whatever the dates.', 'দেনা সবসময় এখনকার হিসাবে, তারিখ যাই হোক।'),
                    t('The statement shows the claims of the period, and every older claim the manufacturer still owes something for.', 'স্টেটমেন্টে ওই সময়ের ক্লেইম থাকে, এবং যে পুরোনো ক্লেইমে ম্যানুফ্যাকচারারের এখনো দেনা আছে সেগুলোও।'),
                    t('Parts Due : approved parts to be replaced that the manufacturer has not sent. Its value is an estimate (est.) when nothing was issued from our stock.', 'Parts Due : বদলের জন্য অনুমোদিত পার্টস যা ম্যানুফ্যাকচারার পাঠায়নি। আমাদের স্টক থেকে কিছু Issue না হলে এর মূল্য অনুমান (est.)।'),
                    t('Stock Value Due : the cost of the parts given from our stock and not filled back. Work Cost Claimed : repair and repaint cost borne by the manufacturer.', 'Stock Value Due : আমাদের স্টক থেকে দেওয়া, এখনো ফেরত না আসা পার্টসের মূল্য। Work Cost Claimed : ম্যানুফ্যাকচারারের বহন করা মেরামত ও রং-এর খরচ।'),
                    t('Ledger Balance : the Warranty Claim Receivable ledger of the brand. With no ledger on the brand it is the general one of Posting Setup, shared by the brands.', 'Ledger Balance : ব্র্যান্ডের Warranty Claim Receivable লেজার। ব্র্যান্ডে লেজার না থাকলে Posting Setup-এর সাধারণ লেজার, যা সব ব্র্যান্ড মিলে ব্যবহার করে।'),
                    t('Nothing is saved here : money received from the manufacturer is not entered on this page.', 'এখানে কিছু সেভ হয় না : ম্যানুফ্যাকচারারের কাছ থেকে পাওয়া টাকা এই পেজে এন্ট্রি হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is a report.', 'কিছু নয় : এটি রিপোর্ট।')
                ]
            },

            //===================================================
            // 8. Warranty Dashboard
            //===================================================
            {
                key:'warranty-dashboard',

                icon:'fas fa-chart-column',

                art:'accounts',

                title:t('Warranty Dashboard', 'ওয়ারেন্টি ড্যাশবোর্ড (Warranty Dashboard)'),

                where:'Warranty Management > Warranty Control > Warranty Dashboard',

                inFlow:false,

                summary:t(
                    'A read-only view of the sales and service warranty claims and what waits on them, as of now.',
                    'সেলস ও সার্ভিস ওয়ারেন্টি ক্লেইম এবং সেগুলোতে কী অপেক্ষায় আছে তার শুধু দেখার চিত্র, এখনকার হিসাবে।'),

                steps:
                [
                    t('Open Warranty Dashboard.', 'Warranty Dashboard খুলুন।'),
                    t('Read the six cards. Press a card to open its page.', 'ছয়টি কার্ড দেখুন। কার্ডে চাপলে তার পেজ খোলে।'),
                    t('Set the date range for Claims By Status and Manufacturers.', 'Claims By Status ও Manufacturers-এর জন্য তারিখের সীমা দিন।'),
                    t('In Needs Attention press a row to open the claim.', 'Needs Attention-এ সারিতে চেপে ক্লেইম খুলুন।')
                ],

                controls:
                [
                    t('Cards : Waiting For Answer, Approved, To Settle, In Settlement, Parts In Transit, Bikes With Part Missing, Defective Parts With Us.', 'কার্ড : Waiting For Answer, Approved, To Settle, In Settlement, Parts In Transit, Bikes With Part Missing, Defective Parts With Us।'),
                    t('Claims By Status : Sales, Service and Total for each status.', 'Claims By Status : প্রতি অবস্থায় Sales, Service ও Total।'),
                    t('Manufacturers : Claims, Parts Due and Ledger Balance per brand; a row opens the statement of the brand.', 'Manufacturers : প্রতি ব্র্যান্ডে Claims, Parts Due ও Ledger Balance; সারি ব্র্যান্ডের স্টেটমেন্ট খোলে।'),
                    t('Needs Attention : the open claims, the longest waiting first, with the Days. Top : Refresh, date range.', 'Needs Attention : খোলা ক্লেইম, সবচেয়ে বেশি দিন অপেক্ষায় থাকা আগে, Days-সহ। ওপরে : Refresh, তারিখের সীমা।')
                ],

                rules:
                [
                    t('The cards are as of now. The dates are only for Claims By Status and for the claims of Manufacturers.', 'কার্ডগুলো এখনকার হিসাবে। তারিখ শুধু Claims By Status ও Manufacturers-এর ক্লেইমের জন্য।'),
                    t('Waiting For Answer and Approved, To Settle open Manufacturer Claims. In Settlement opens Warranty Settlement. The other three open Warranty Stock.', 'Waiting For Answer ও Approved, To Settle খোলে Manufacturer Claims। In Settlement খোলে Warranty Settlement। বাকি তিনটি খোলে Warranty Stock।'),
                    t('A claim waiting 7 days or more shows its Days in red.', '৭ দিন বা তার বেশি অপেক্ষায় থাকা ক্লেইমের Days লাল দেখায়।'),
                    t('Nothing is entered here.', 'এখানে কিছু এন্ট্রি হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is a report.', 'কিছু নয় : এটি রিপোর্ট।')
                ]
            }
        ]
    };
