//===============================================================
// Operation Guideline : Service Operations (MOD-014)
//
// Written from the rules of the workshop engines (Service
// Estimate, Job Card, Requirements, Parts Issue, Outsourcing, Work
// Done, Job Card Closing, Service Invoices, Service Return, Free
// Service Claims, Service Campaign), the spare parts counter sale
// and the Service Cafe, as they stood on 2026-12-25. When a rule
// or a switch of these pages changes, change its line here too.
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


export const SERVICE_OPERATIONS_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-014',

        title:t('Service Operations', 'সার্ভিস কার্যক্রম'),

        intro:t(
            'The workshop from the bike coming in to the bike going out : estimate, job card, technician and bay, parts, outside work, the bill, payment and delivery. After the flow come the service return, free service claims, the service campaign, the spare parts counter sale and the Service Cafe.',
            'বাইক আসা থেকে বাইক যাওয়া পর্যন্ত ওয়ার্কশপ : এস্টিমেট, জব কার্ড, টেকনিশিয়ান ও বে, পার্টস, বাইরের কাজ, বিল, পেমেন্ট ও ডেলিভারি। ধারার পরে আছে সার্ভিস রিটার্ন, ফ্রি সার্ভিস ক্লেইম, সার্ভিস ক্যাম্পেইন, স্পেয়ার পার্টস কাউন্টার সেল এবং Service Cafe।'),

        operations:
        [
            //===================================================
            // 1. Service Estimate
            //===================================================
            {
                key:'service-estimate',

                icon:'fas fa-file-lines',

                art:'terms',

                title:t('Service Estimate', 'সার্ভিস এস্টিমেট (Service Estimate)'),

                where:'Service Operations > Workshop Management > Service Estimates',

                summary:t(
                    'The expected cost of a job, given to the customer before the work. The estimate posts nothing; only its Estimate Charge is collected. Its number starts with EST.',
                    'কাজের আগে গ্রাহককে দেওয়া সম্ভাব্য খরচ। এস্টিমেটে কিছু পোস্ট হয় না; শুধু এর Estimate Charge সংগ্রহ হয়। নম্বর শুরু হয় EST দিয়ে।'),

                steps:
                [
                    t('Open Service Estimates and press Add.', 'Service Estimates খুলে Add চাপুন।'),
                    t('Give the date, the bike or model, the customer name and mobile, and the service type.', 'তারিখ, বাইক বা মডেল, গ্রাহকের নাম ও মোবাইল এবং সার্ভিসের ধরন দিন।'),
                    t('Mark the observations, then add the works (New Work, Outside Works) and the parts (Shelf, Parts Outsourcing).', 'Observation চিহ্নিত করুন, তারপর কাজ (New Work, Outside Works) ও পার্টস (Shelf, Parts Outsourcing) যোগ করুন।'),
                    t('Give Valid Until and Save. The estimate is a Draft.', 'Valid Until দিয়ে Save করুন। এস্টিমেটটি Draft থাকে।'),
                    t('Collect the Estimate Charge with Receive Payment on the list, then Print.', 'তালিকার Receive Payment দিয়ে Estimate Charge সংগ্রহ করুন, তারপর Print।'),
                    t('Open the estimate : mark it Sent, then Approved or Rejected as the customer answers.', 'এস্টিমেট খুলুন : Sent করুন, তারপর গ্রাহকের উত্তর অনুযায়ী Approved বা Rejected।'),
                    t('Press Create Job Card to start the job from it.', 'এ থেকে কাজ শুরু করতে Create Job Card চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History. Rows : View, Edit and Delete (Draft only), Receive Payment (charge still to collect), Print.', 'তালিকা : Add, Refresh, Restore, History। সারি : View, Edit ও Delete (শুধু Draft), Receive Payment (চার্জ বাকি থাকলে), Print।'),
                    t('Print : only after the charge is collected, or when there is no charge.', 'Print : চার্জ সংগ্রহের পরে, অথবা চার্জ না থাকলে।'),
                    t('View page, Summary tab : Sent, Approved, Rejected, Revise, Create Job Card.', 'View পাতা, Summary ট্যাব : Sent, Approved, Rejected, Revise, Create Job Card।'),
                    t('Form : Save or Update, New Work, Outside Works, Parts Outsourcing, Add New Observation, Exclude / Include Accessories, Hide / Show Zero Stock.', 'ফর্ম : Save বা Update, New Work, Outside Works, Parts Outsourcing, Add New Observation, Exclude / Include Accessories, Hide / Show Zero Stock।')
                ],

                rules:
                [
                    t('Statuses : Draft, Sent, Approved, Rejected, Revised, Converted (once a job card uses it).', 'অবস্থা : Draft, Sent, Approved, Rejected, Revised, Converted (জব কার্ড এটি ব্যবহার করলে)।'),
                    t('Only a Draft can be changed. To change a sent one press Revise : a new version is made and the prices are read again.', 'শুধু Draft বদলানো যায়। পাঠানো এস্টিমেট বদলাতে Revise চাপুন : নতুন ভার্সন হয় এবং দাম আবার পড়া হয়।'),
                    t('Needed : date (not future), service center, bike or model, customer name and mobile, service type, and at least one work or part.', 'লাগবে : তারিখ (ভবিষ্যতের নয়), সার্ভিস সেন্টার, বাইক বা মডেল, গ্রাহকের নাম ও মোবাইল, সার্ভিসের ধরন এবং কমপক্ষে একটি কাজ বা পার্ট।'),
                    t('It is priced like the bill : the same discount and VAT rules.', 'বিলের মতোই দাম হয় : একই ডিসকাউন্ট ও VAT নিয়ম।'),
                    t('Reject needs a reason. No approval after Valid Until.', 'Reject করতে কারণ লাগে। Valid Until-এর পরে Approve হয় না।'),
                    t('The Estimate Charge is collected in full and needs a customer profile.', 'Estimate Charge পুরোটা সংগ্রহ হয় এবং গ্রাহকের প্রোফাইল লাগে।'),
                    t('The charge comes off the bill only when the job is opened on the same date as the estimate.', 'জব এস্টিমেটের একই তারিখে খোলা হলে তবেই চার্জ বিল থেকে বাদ যায়।'),
                    t('Delete : a Draft only, and only while its charge is not collected.', 'Delete : শুধু Draft, এবং চার্জ সংগ্রহ না হওয়া পর্যন্ত।')
                ],

                switches:
                [
                    t('Estimate Charges Required in Estimate (Workshop Configuration) : ON adds the estimate charge with its name and amount.', 'Estimate Charges Required in Estimate (Workshop Configuration) : ON হলে নাম ও টাকাসহ এস্টিমেট চার্জ যোগ হয়।'),
                    t('A diagnosis puts its labour and parts on the estimate : ON adds them when a diagnosis is picked.', 'A diagnosis puts its labour and parts on the estimate : ON হলে Diagnosis বাছলে তার লেবার ও পার্টস যোগ হয়।'),
                    t('Estimate Driven Job Card : ON brings the bike\'s estimate onto Job Card Requirements.', 'Estimate Driven Job Card : ON হলে বাইকের এস্টিমেট Job Card Requirements-এ আসে।'),
                    t('Show VAT on Prints : ON shows the VAT on the estimate print.', 'Show VAT on Prints : ON হলে এস্টিমেট প্রিন্টে VAT দেখায়।'),
                    t('VAT Configuration > VAT Included in MRP : Service Charges : ON = VAT inside the charge. OFF = added on top.', 'VAT Configuration > VAT Included in MRP : Service Charges : ON = চার্জের ভেতরে VAT। OFF = উপরে যোগ হয়।')
                ],

                posts:
                [
                    t('The estimate itself : nothing.', 'এস্টিমেট নিজে : কিছু নয়।'),
                    t('Estimate Charge : Debit the customer; Credit the charge income and the VAT. A Receipt Voucher takes the money.', 'Estimate Charge : গ্রাহক ডেবিট; চার্জ আয় ও VAT ক্রেডিট। Receipt Voucher-এ টাকা গ্রহণ হয়।')
                ]
            },

            //===================================================
            // 2. Job Card Opening
            //===================================================
            {
                key:'job-card-opening',

                icon:'fas fa-clipboard-list',

                art:'bike',

                title:t('Job Card Opening', 'জব কার্ড খোলা (Job Card Opening)'),

                where:'Service Operations > Workshop Management > Job Card Opening / Job Cards',

                summary:t(
                    'Taking the bike into the workshop : the customer, the bike, the service type, what the customer says and the check-in checklist. Its number starts with JOB.',
                    'বাইক ওয়ার্কশপে গ্রহণ : গ্রাহক, বাইক, সার্ভিসের ধরন, গ্রাহকের অভিযোগ এবং চেক-ইন চেকলিস্ট। নম্বর শুরু হয় JOB দিয়ে।'),

                steps:
                [
                    t('Open Job Cards and press New Job.', 'Job Cards খুলে New Job চাপুন।'),
                    t('Find the bike by chassis or registration number. A new bike or customer : Add bike, Add customer.', 'চেসিস বা রেজিস্ট্রেশন নম্বর দিয়ে বাইক খুঁজুন। নতুন বাইক বা গ্রাহক হলে : Add bike, Add customer।'),
                    t('Pick the service : the Scheduled Service box, the Membership box, or the Service Type (General, Special, Quick ...).', 'সার্ভিস বাছুন : Scheduled Service ঘর, Membership ঘর, অথবা Service Type (General, Special, Quick ...)।'),
                    t('Give the KM reading and the last service date.', 'KM রিডিং ও শেষ সার্ভিসের তারিখ দিন।'),
                    t('Mark the observations (what the customer says). "No complaint or problem" when there is none.', 'Observation চিহ্নিত করুন (গ্রাহক যা বলেন)। কিছু না থাকলে "No complaint or problem"।'),
                    t('Mark every item of the check-in checklist. "All OK" marks them all.', 'চেক-ইন চেকলিস্টের প্রতিটি আইটেম চিহ্নিত করুন। "All OK" সব চিহ্নিত করে।'),
                    t('Save. Print the job card and the tokens.', 'Save করুন। জব কার্ড ও টোকেন প্রিন্ট করুন।')
                ],

                controls:
                [
                    t('Job Cards page : New Job, Job Assignment, Job Closing, Waiting to Start (with its count).', 'Job Cards পাতা : New Job, Job Assignment, Job Closing, Waiting to Start (সংখ্যাসহ)।'),
                    t('Rows : Start Now (assigned, technician and bay free), Work Done (work started), Print the tokens, Print the job card, Edit.', 'সারি : Start Now (অ্যাসাইন হয়েছে, টেকনিশিয়ান ও বে খালি), Work Done (কাজ শুরু হয়েছে), Print the tokens, Print the job card, Edit।'),
                    t('Form : Save or Update, Print, Tokens, Clear, All OK, No complaint or problem, New Observation, Add customer, Add bike.', 'ফর্ম : Save বা Update, Print, Tokens, Clear, All OK, No complaint or problem, New Observation, Add customer, Add bike।'),
                    t('Edit on an Assigned job opens its assignment.', 'Assigned জবে Edit চাপলে তার অ্যাসাইনমেন্ট খোলে।')
                ],

                rules:
                [
                    t('Statuses of a job : Open, Assigned, Allocated, In Progress, Waiting Parts, Work Done, Closed, Delivered, Cancelled.', 'জবের অবস্থা : Open, Assigned, Allocated, In Progress, Waiting Parts, Work Done, Closed, Delivered, Cancelled।'),
                    t('A bike can have only one open job card at a time.', 'একটি বাইকের একই সময়ে শুধু একটি খোলা জব কার্ড থাকতে পারে।'),
                    t('Needed : date (not future), service type, the bike, customer name and mobile, purchase date or last service date, and at least one observation.', 'লাগবে : তারিখ (ভবিষ্যতের নয়), সার্ভিসের ধরন, বাইক, গ্রাহকের নাম ও মোবাইল, ক্রয়ের তারিখ বা শেষ সার্ভিসের তারিখ এবং কমপক্ষে একটি Observation।'),
                    t('Every active checklist item must be marked on a new job card.', 'নতুন জব কার্ডে প্রতিটি সক্রিয় চেকলিস্ট আইটেম চিহ্নিত করতে হবে।'),
                    t('Schedule Free and Schedule Paid come from the Scheduled Service box; Membership from the Membership box. They are not picked by hand.', 'Schedule Free ও Schedule Paid আসে Scheduled Service ঘর থেকে; Membership আসে Membership ঘর থেকে। এগুলো হাতে বাছা যায় না।'),
                    t('A free scheduled service : not taken before, inside the warranty, not lapsed, and not before its open day.', 'ফ্রি শিডিউল সার্ভিস : আগে নেওয়া হয়নি, ওয়ারেন্টির ভেতরে, মেয়াদ পার হয়নি এবং খোলার দিনের আগে নয়।'),
                    t('One free service per visit : the brand\'s or the membership\'s, not both.', 'এক ভিজিটে একটি ফ্রি সার্ভিস : ব্র্যান্ডের অথবা মেম্বারশিপের, দুটি নয়।'),
                    t('General Service : the charge is the Customized Service set on the brand\'s Service Policy.', 'General Service : চার্জ হলো ব্র্যান্ডের Service Policy-তে নির্ধারিত Customized Service।'),
                    t('Special Service : pick one Customized Service; its charge and checklist come with it.', 'Special Service : একটি Customized Service বাছুন; তার চার্জ ও চেকলিস্ট সাথে আসে।'),
                    t('Quick Service : no general charge; only Labor Chart works.', 'Quick Service : সাধারণ চার্জ নেই; শুধু Labor Chart-এর কাজ।'),
                    t('Every job card except Internal gets a customer token (W-001) for the day; it is served a welcome drink at the Service Cafe.', 'Internal ছাড়া প্রতিটি জব কার্ড দিনের জন্য একটি কাস্টমার টোকেন (W-001) পায়; Service Cafe-তে এতে ওয়েলকাম ড্রিংক দেওয়া হয়।'),
                    t('Cancel needs a reason and is refused once parts are issued or charges are added.', 'Cancel করতে কারণ লাগে এবং পার্টস ইস্যু বা চার্জ যোগ হলে হয় না।')
                ],

                switches:
                [
                    t('KM reading is required (Workshop Configuration) : ON makes the KM a must.', 'KM reading is required (Workshop Configuration) : ON হলে KM বাধ্যতামূলক।'),
                    t('Check-in checklist is required : ON blocks the start of work until the checklist is marked.', 'Check-in checklist is required : ON হলে চেকলিস্ট চিহ্নিত না হওয়া পর্যন্ত কাজ শুরু বন্ধ।'),
                    t('Sales Configuration > Daily Cash Remittance Required - SP : ON stops a new job while earlier cash is not sent to Central Cash.', 'Sales Configuration > Daily Cash Remittance Required - SP : ON হলে আগের ক্যাশ Central Cash-এ না পাঠানো পর্যন্ত নতুন জব বন্ধ।')
                ],

                posts:
                [
                    t('Nothing in accounts and nothing in stock.', 'হিসাবে কিছু নয়, মজুদেও কিছু নয়।'),
                    t('A scheduled service or a general service puts its charge on the job by itself.', 'শিডিউল সার্ভিস বা জেনারেল সার্ভিস নিজে থেকেই জবে তার চার্জ বসায়।')
                ]
            },

            //===================================================
            // 3. Job Card Assignment
            //===================================================
            {
                key:'job-card-assignment',

                icon:'fas fa-user-gear',

                art:'people',

                title:t('Job Card Assignment', 'জব কার্ড অ্যাসাইনমেন্ট (Job Card Assignment)'),

                where:'Service Operations > Workshop Management > Job Card Assignment',

                summary:t(
                    'Giving the job to a technician and a bay, with the time allowed and the delivery date. The job starts only when both are free.',
                    'জবটি একজন টেকনিশিয়ান ও একটি বে-তে দেওয়া, অনুমোদিত সময় ও ডেলিভারির তারিখসহ। দুটোই খালি থাকলে তবেই জব শুরু হয়।'),

                steps:
                [
                    t('Open Job Card Assignment and pick the Open job.', 'Job Card Assignment খুলে Open জবটি বাছুন।'),
                    t('Pick the Service Engineer, the Technician and the Bay (or Outside Bay). The Foreman is optional.', 'Service Engineer, Technician ও Bay (বা Outside Bay) বাছুন। Foreman ঐচ্ছিক।'),
                    t('Give the Allowed Time, the Assign Date and the Delivery Date.', 'Allowed Time, Assign Date ও Delivery Date দিন।'),
                    t('Tick "Start on Assignment" to start at once, and "No Parts Required" when the job needs no parts.', 'সাথে সাথে শুরু করতে "Start on Assignment" এবং পার্টস না লাগলে "No Parts Required" টিক দিন।'),
                    t('Press Assign Job Card.', 'Assign Job Card চাপুন।'),
                    t('A job that could not start waits : open Waiting to Start and press Start when the technician and the bay are free.', 'যে জব শুরু হতে পারেনি তা অপেক্ষায় থাকে : Waiting to Start খুলে টেকনিশিয়ান ও বে খালি হলে Start চাপুন।')
                ],

                controls:
                [
                    t('Assign Job Card or Update Assignment, Back.', 'Assign Job Card বা Update Assignment, Back।'),
                    t('Waiting to Start pop-up : Start, Change Bay (a waiting job only), Refresh.', 'Waiting to Start পপ-আপ : Start, Change Bay (শুধু অপেক্ষমাণ জব), Refresh।'),
                    t('It needs the "Assign Job Card" activity.', 'এতে "Assign Job Card" অনুমতি লাগে।')
                ],

                rules:
                [
                    t('Needed : Service Engineer, one Technician, a Bay or Outside Bay, Allowed Time, Assign Date and Delivery Date.', 'লাগবে : Service Engineer, একজন Technician, একটি Bay বা Outside Bay, Allowed Time, Assign Date ও Delivery Date।'),
                    t('A job starts only when the technician AND the bay are free. Outside Bay waits for the technician only.', 'টেকনিশিয়ান এবং বে দুটোই খালি হলে তবেই জব শুরু হয়। Outside Bay শুধু টেকনিশিয়ানের জন্য অপেক্ষা করে।'),
                    t('The next waiting job never starts by itself : someone presses Start.', 'পরের অপেক্ষমাণ জব কখনো নিজে থেকে শুরু হয় না : কাউকে Start চাপতে হয়।'),
                    t('The Assign Date cannot be before the job card date or in the future.', 'Assign Date জব কার্ডের তারিখের আগের বা ভবিষ্যতের হতে পারে না।'),
                    t('The people offered are of the service center\'s own wing and Head Office.', 'যাদের বাছা যায় তারা সার্ভিস সেন্টারের নিজ উইং ও Head Office-এর।')
                ],

                switches:
                [
                    t('"Start on Assignment" and "No Parts Required" are ticks on this page, not switches. "No Parts Required" takes the job straight to In Progress.', '"Start on Assignment" ও "No Parts Required" এই পাতার টিক, সুইচ নয়। "No Parts Required" জবকে সরাসরি In Progress-এ নেয়।')
                ],

                posts:
                [
                    t('Nothing in accounts and nothing in stock. The job becomes Assigned.', 'হিসাবে কিছু নয়, মজুদেও কিছু নয়। জবটি Assigned হয়।')
                ]
            },

            //===================================================
            // 4. Job Card Requirements
            //===================================================
            {
                key:'job-card-requirements',

                icon:'fas fa-list-check',

                art:'catalog',

                title:t('Job Card Requirements', 'জব কার্ডের চাহিদা (Job Card Requirements)'),

                where:'Service Operations > Workshop Management > Job Card Requirements',

                summary:t(
                    'The parts, lubricants and service charges the job needs. It shows the expected discount of each line. Its number starts with PRQ.',
                    'জবের জন্য প্রয়োজনীয় পার্টস, লুব্রিকেন্ট ও সার্ভিস চার্জ। প্রতি লাইনের সম্ভাব্য ডিসকাউন্ট দেখায়। নম্বর শুরু হয় PRQ দিয়ে।'),

                steps:
                [
                    t('Open Job Card Requirements and pick the assigned job.', 'Job Card Requirements খুলে অ্যাসাইন হওয়া জবটি বাছুন।'),
                    t('Parts tab : add the parts and lubricants from the Shelf, with the quantity.', 'Parts ট্যাব : Shelf থেকে পরিমাণসহ পার্টস ও লুব্রিকেন্ট যোগ করুন।'),
                    t('Service Charges tab : add the works from the Labor Chart or a Customized Service.', 'Service Charges ট্যাব : Labor Chart বা Customized Service থেকে কাজ যোগ করুন।'),
                    t('Check the Summary, give the Requirement Date and press Save Requirement.', 'Summary দেখে Requirement Date দিন এবং Save Requirement চাপুন।')
                ],

                controls:
                [
                    t('Tabs : Parts, Service Charges, Location, Summary.', 'ট্যাব : Parts, Service Charges, Location, Summary।'),
                    t('Buttons : Add, Save or Update Requirement, Clear, Location Chart, Shelf, Remove, Exclude / Include Accessories, Hide / Show Zero Stock.', 'বাটন : Add, Save বা Update Requirement, Clear, Location Chart, Shelf, Remove, Exclude / Include Accessories, Hide / Show Zero Stock।'),
                    t('Cancel Job : on an Assigned or Allocated job, with a reason.', 'Cancel Job : Assigned বা Allocated জবে, কারণসহ।')
                ],

                rules:
                [
                    t('At least one part or one service is needed.', 'কমপক্ষে একটি পার্ট বা একটি সার্ভিস লাগবে।'),
                    t('A part or lubricant of another brand never goes onto the job.', 'অন্য ব্র্যান্ডের পার্ট বা লুব্রিকেন্ট কখনো জবে যায় না।'),
                    t('One line per part. The rate of a part comes from the price list (MRP).', 'প্রতি পার্টে একটি লাইন। পার্টের দর প্রাইস লিস্ট (MRP) থেকে আসে।'),
                    t('A part already issued cannot be removed or cut below the issued quantity.', 'ইস্যু হয়ে যাওয়া পার্ট সরানো বা ইস্যু পরিমাণের নিচে কমানো যায় না।'),
                    t('A work that is already on the job\'s service checklist cannot be added again.', 'যে কাজ জবের সার্ভিস চেকলিস্টে আগে থেকেই আছে তা আবার যোগ করা যায় না।'),
                    t('The Requirement Date cannot be before the Assign Date or in the future.', 'Requirement Date Assign Date-এর আগের বা ভবিষ্যতের হতে পারে না।'),
                    t('The requirement can be edited while the job is in progress.', 'জব চলাকালে চাহিদা সম্পাদনা করা যায়।'),
                    t('The discount shown on a line is the one expected on the bill : campaign or member, the one that wins.', 'লাইনে দেখানো ডিসকাউন্ট বিলে যা প্রত্যাশিত তা-ই : ক্যাম্পেইন বা মেম্বার, যেটি জেতে।')
                ],

                switches:
                [
                    t('Estimate Driven Job Card (Workshop Configuration) : ON brings the lines of the bike\'s estimate here.', 'Estimate Driven Job Card (Workshop Configuration) : ON হলে বাইকের এস্টিমেটের লাইন এখানে আসে।')
                ],

                posts:
                [
                    t('Nothing in accounts and no stock movement. The job becomes Allocated.', 'হিসাবে কিছু নয়, মজুদেও নড়াচড়া নেই। জবটি Allocated হয়।')
                ]
            },

            //===================================================
            // 5. Parts Issue
            //===================================================
            {
                key:'parts-issue',

                icon:'fas fa-boxes-packing',

                art:'parts',

                title:t('Parts Issue and Return', 'পার্টস ইস্যু ও ফেরত (Parts Issues / Parts Returns)'),

                where:'Service Operations > Workshop Management > Parts Issues / Parts Returns',

                summary:t(
                    'Giving the required parts from the store to the job, on a Material Issue Slip (MIS). The stock goes out here. Unused parts come back on Parts Returns.',
                    'স্টোর থেকে প্রয়োজনীয় পার্টস জবে দেওয়া, Material Issue Slip (MIS)-এ। মজুদ এখানেই বের হয়। অব্যবহৃত পার্টস Parts Returns-এ ফেরত আসে।'),

                steps:
                [
                    t('Open Parts Issues and press Add.', 'Parts Issues খুলে Add চাপুন।'),
                    t('Pick the job. Its required parts come with the quantity still to issue.', 'জব বাছুন। ইস্যু বাকি থাকা পরিমাণসহ তার প্রয়োজনীয় পার্টস আসে।'),
                    t('Give the quantity issued and press Issue Parts. Print the slip.', 'ইস্যু করা পরিমাণ দিয়ে Issue Parts চাপুন। স্লিপ প্রিন্ট করুন।'),
                    t('A part not used : open Parts Returns, press Add, pick the job, give the quantity and press Return Parts.', 'অব্যবহৃত পার্ট : Parts Returns খুলে Add চাপুন, জব বাছুন, পরিমাণ দিন এবং Return Parts চাপুন।')
                ],

                controls:
                [
                    t('Parts Issues : Add, Refresh, History; tabs All, Today, Single Job, Multiple Jobs; Issue Parts, Clear, Location Chart; View, Print slip.', 'Parts Issues : Add, Refresh, History; ট্যাব All, Today, Single Job, Multiple Jobs; Issue Parts, Clear, Location Chart; View, Print slip।'),
                    t('An issue has no Edit and no Cancel : use Parts Returns.', 'ইস্যুতে Edit বা Cancel নেই : Parts Returns ব্যবহার করুন।'),
                    t('Parts Returns : Add, Return Parts, Clear, View, Print.', 'Parts Returns : Add, Return Parts, Clear, View, Print।'),
                    t('Parts Back-Orders : a read-only list of required parts that have no stock, oldest first.', 'Parts Back-Orders : মজুদ না থাকা প্রয়োজনীয় পার্টসের শুধু-পড়ার তালিকা, পুরনো আগে।')
                ],

                rules:
                [
                    t('Only parts on the requirement are issued, up to the quantity left.', 'শুধু চাহিদায় থাকা পার্টস ইস্যু হয়, বাকি পরিমাণ পর্যন্ত।'),
                    t('The parts go from the service center\'s own warehouse, oldest batch first.', 'পার্টস সার্ভিস সেন্টারের নিজ ওয়্যারহাউস থেকে যায়, পুরনো ব্যাচ আগে।'),
                    t('The issue date cannot be in the future or before the Assign Date.', 'ইস্যুর তারিখ ভবিষ্যতের বা Assign Date-এর আগের হতে পারে না।'),
                    t('The first issue takes the job to In Progress.', 'প্রথম ইস্যুতে জব In Progress হয়।'),
                    t('A return is refused after the job is billed : use a Service Return.', 'জবের বিল হয়ে গেলে ফেরত হয় না : Service Return ব্যবহার করুন।')
                ],

                switches:
                [
                    t('Parts Issue To Multiple Job Cards (Workshop Configuration) : ON lets one slip issue to many jobs.', 'Parts Issue To Multiple Job Cards (Workshop Configuration) : ON হলে এক স্লিপে অনেক জবে ইস্যু করা যায়।'),
                    t('Bulk Issue Per Job : ON issues all waiting parts of the job at once. OFF : line by line.', 'Bulk Issue Per Job : ON হলে জবের সব অপেক্ষমাণ পার্টস একবারে ইস্যু হয়। OFF : লাইন ধরে।')
                ],

                posts:
                [
                    t('Issue : Debit Workshop Work In Progress; Credit Inventory, at the cost of the batch. The stock goes out.', 'ইস্যু : Workshop Work In Progress ডেবিট; Inventory ক্রেডিট, ব্যাচের খরচে। মজুদ বের হয়।'),
                    t('Return : Debit Inventory; Credit Workshop Work In Progress. The stock goes back to the same batch.', 'ফেরত : Inventory ডেবিট; Workshop Work In Progress ক্রেডিট। মজুদ একই ব্যাচে ফেরে।')
                ]
            },

            //===================================================
            // 6. Job Outsourcing
            //===================================================
            {
                key:'job-outsourcing',

                icon:'fas fa-people-carry-box',

                art:'truck',

                title:t('Job Outsourcing', 'বাইরের কাজ (Job Outsourcing)'),

                where:'Service Operations > Workshop Management > Job Outsourcing',

                summary:t(
                    'Work done outside the workshop and parts bought outside for a job. It is posted on save. Its number starts with WOP.',
                    'ওয়ার্কশপের বাইরে করানো কাজ এবং জবের জন্য বাইরে থেকে কেনা পার্টস। Save করলেই পোস্ট হয়। নম্বর শুরু হয় WOP দিয়ে।'),

                steps:
                [
                    t('Open Job Outsourcing and open the job from Jobs In Work.', 'Job Outsourcing খুলে Jobs In Work থেকে জবটি খুলুন।'),
                    t('Press Add Outsourcing. Pick the outside work or the part, and the vendor.', 'Add Outsourcing চাপুন। বাইরের কাজ বা পার্ট এবং ভেন্ডর বাছুন।'),
                    t('Give the date, the quantity, the cost and the selling rate, then Add To List.', 'তারিখ, পরিমাণ, খরচ ও বিক্রয় দর দিয়ে Add To List চাপুন।'),
                    t('Press Save.', 'Save চাপুন।')
                ],

                controls:
                [
                    t('Tabs : Jobs In Work, With Outsourcing. Buttons : Add Outsourcing, Refresh, Open, Save, Add To List, Change Line, Cancel.', 'ট্যাব : Jobs In Work, With Outsourcing। বাটন : Add Outsourcing, Refresh, Open, Save, Add To List, Change Line, Cancel।')
                ],

                rules:
                [
                    t('The job must be Allocated, In Progress or Waiting Parts.', 'জব অবশ্যই Allocated, In Progress বা Waiting Parts হতে হবে।'),
                    t('Needed : the work or part, the vendor, a date not in the future, the quantity and the cost.', 'লাগবে : কাজ বা পার্ট, ভেন্ডর, ভবিষ্যতের নয় এমন তারিখ, পরিমাণ ও খরচ।'),
                    t('Selling above the MRP needs the "Sell Above MRP" activity.', 'MRP-র বেশি দামে বিক্রিতে "Sell Above MRP" অনুমতি লাগে।'),
                    t('Changing the bill number, the note or the selling rate keeps the entry. Changing the work, vendor, date or cost cancels it and makes a new number.', 'বিল নম্বর, নোট বা বিক্রয় দর বদলালে এন্ট্রি থাকে। কাজ, ভেন্ডর, তারিখ বা খরচ বদলালে এটি বাতিল হয়ে নতুন নম্বর হয়।'),
                    t('Cancel needs a reason and is refused once the job is billed.', 'Cancel করতে কারণ লাগে এবং জবের বিল হয়ে গেলে হয় না।'),
                    t('No member or campaign discount on outside work.', 'বাইরের কাজে মেম্বার বা ক্যাম্পেইন ডিসকাউন্ট নেই।'),
                    t('The vendor is paid later by a Payment Voucher.', 'ভেন্ডরকে পরে Payment Voucher দিয়ে পরিশোধ করা হয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('On save : Debit Workshop Work In Progress; Credit the vendor (payable). No stock.', 'Save করলে : Workshop Work In Progress ডেবিট; ভেন্ডর (প্রদেয়) ক্রেডিট। মজুদে কিছু নয়।'),
                    t('Cancel reverses the journal.', 'Cancel করলে জার্নাল উল্টে যায়।')
                ]
            },

            //===================================================
            // 7. Work Done
            //===================================================
            {
                key:'work-done',

                icon:'fas fa-circle-check',

                art:'workspace',

                title:t('Work Done', 'কাজ সম্পন্ন (Work Done)'),

                where:'Service Operations > Workshop Management > Job Cards > Work Done on the row',

                summary:t(
                    'Marking the workshop work as finished, with its date and time. It frees the technician and the bay.',
                    'ওয়ার্কশপের কাজ শেষ বলে চিহ্নিত করা, তারিখ ও সময়সহ। এতে টেকনিশিয়ান ও বে খালি হয়।'),

                steps:
                [
                    t('On Job Cards press Work Done on the row of the job.', 'Job Cards-এ জবের সারিতে Work Done চাপুন।'),
                    t('Give the Work Done date and time in the pop-up and confirm.', 'পপ-আপে Work Done-এর তারিখ ও সময় দিয়ে নিশ্চিত করুন।'),
                    t('If more work is found later, open the job and press Reopen Work with a reason.', 'পরে আরও কাজ পাওয়া গেলে জব খুলে কারণসহ Reopen Work চাপুন।')
                ],

                controls:
                [
                    t('Work Done : shows once the work has started and can be finished. It needs the "Job Card Work Done" activity.', 'Work Done : কাজ শুরু হয়ে শেষ করা সম্ভব হলে আসে। এতে "Job Card Work Done" অনুমতি লাগে।'),
                    t('Reopen Work : on a Work Done job that is not billed. It needs the "Job Card Reopen Work" activity.', 'Reopen Work : বিল না হওয়া Work Done জবে। এতে "Job Card Reopen Work" অনুমতি লাগে।')
                ],

                rules:
                [
                    t('The job must have a service charge, and all its required parts must be issued.', 'জবে একটি সার্ভিস চার্জ থাকতে হবে এবং প্রয়োজনীয় সব পার্টস ইস্যু হতে হবে।'),
                    t('Not while the job is Waiting Parts.', 'জব Waiting Parts থাকাকালে নয়।'),
                    t('The date and time cannot be in the future, or before the Assign Date or the last parts issue.', 'তারিখ ও সময় ভবিষ্যতের, অথবা Assign Date বা শেষ পার্টস ইস্যুর আগের হতে পারে না।'),
                    t('Reopen takes the job back to Allocated; issued parts stay on it. It is refused after the bill.', 'Reopen করলে জব আবার Allocated হয়; ইস্যু করা পার্টস থেকে যায়। বিলের পরে হয় না।'),
                    t('The time taken against the Allowed Time prints on the completed job card.', 'Allowed Time-এর বিপরীতে নেওয়া সময় সম্পন্ন জব কার্ডে প্রিন্ট হয়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts and nothing in stock. The job becomes Work Done.', 'হিসাবে কিছু নয়, মজুদেও কিছু নয়। জবটি Work Done হয়।')
                ]
            },

            //===================================================
            // 8. Job Card Closing
            //===================================================
            {
                key:'job-card-closing',

                icon:'fas fa-file-invoice-dollar',

                art:'ledger',

                title:t('Job Card Closing', 'জব কার্ড ক্লোজিং (Job Card Closing)'),

                where:'Service Operations > Workshop Management > Job Card Closing',

                summary:t(
                    'Closing the job makes the bill : the Service Invoice. No money is taken here. The invoice number starts with SVI.',
                    'জব ক্লোজ করলেই বিল তৈরি হয় : Service Invoice। এখানে টাকা নেওয়া হয় না। ইনভয়েস নম্বর শুরু হয় SVI দিয়ে।'),

                steps:
                [
                    t('Open Job Card Closing. The Work Done jobs are on the To Close tab.', 'Job Card Closing খুলুন। Work Done জবগুলো To Close ট্যাবে থাকে।'),
                    t('Press Close Job on the row.', 'সারিতে Close Job চাপুন।'),
                    t('Mark the result of every observation : Solved, Service Provided, Needs Further Work or Not Done.', 'প্রতিটি Observation-এর ফল চিহ্নিত করুন : Solved, Service Provided, Needs Further Work বা Not Done।'),
                    t('Check The Bill tab : service charges, parts, outsourcing, discounts and VAT.', 'The Bill ট্যাব দেখুন : সার্ভিস চার্জ, পার্টস, আউটসোর্সিং, ডিসকাউন্ট ও VAT।'),
                    t('Give the Bill Date, and the Item Discount or Round Off if any. Press Close Job.', 'Bill Date দিন, থাকলে Item Discount বা Round Off দিন। Close Job চাপুন।')
                ],

                controls:
                [
                    t('Tabs : To Close, Closed. Buttons : Close Job, Refresh.', 'ট্যাব : To Close, Closed। বাটন : Close Job, Refresh।'),
                    t('Rows : Close Job, Reopen Work. Closed rows : Print completed job card, View.', 'সারি : Close Job, Reopen Work। Closed সারি : Print completed job card, View।'),
                    t('Form : Close Job, Clear, Price Again. Form tabs : The Bill, Service Charges, Parts, Outsourcing, Observations, Checklist, Job Details.', 'ফর্ম : Close Job, Clear, Price Again। ফর্মের ট্যাব : The Bill, Service Charges, Parts, Outsourcing, Observations, Checklist, Job Details।')
                ],

                rules:
                [
                    t('Only a Work Done job is closed. The bill is made only here, never on Service Invoices.', 'শুধু Work Done জব ক্লোজ হয়। বিল শুধু এখানেই হয়, Service Invoices-এ কখনো নয়।'),
                    t('The Bill Date cannot be in the future, or before the job date or the Work Done date.', 'Bill Date ভবিষ্যতের, অথবা জবের তারিখ বা Work Done তারিখের আগের হতে পারে না।'),
                    t('Parts billed = issued less returned. A part required but never issued is not billed.', 'বিলে পার্টস = ইস্যু থেকে ফেরত বাদ। চাহিদায় থাকা কিন্তু ইস্যু না হওয়া পার্ট বিলে আসে না।'),
                    t('Discount by line : the better of the membership and the campaign, never both. If equal, the membership card wins.', 'লাইন অনুযায়ী ডিসকাউন্ট : মেম্বারশিপ ও ক্যাম্পেইনের মধ্যে যেটি ভালো, দুটি একসাথে নয়। সমান হলে মেম্বারশিপ কার্ড জেতে।'),
                    t('A campaign applies by the job date, not the bill date.', 'ক্যাম্পেইন জবের তারিখ অনুযায়ী প্রযোজ্য, বিলের তারিখ নয়।'),
                    t('Lubricants have their own section and their own member discount %.', 'লুব্রিকেন্টের নিজস্ব অংশ ও নিজস্ব মেম্বার ডিসকাউন্ট % আছে।'),
                    t('VAT is worked after the discount : service charges and outside work at the Service Charges rate, parts at the spare parts rate.', 'ডিসকাউন্টের পরে VAT হিসাব হয় : সার্ভিস চার্জ ও বাইরের কাজ Service Charges রেটে, পার্টস স্পেয়ার পার্টস রেটে।'),
                    t('An Internal job bills nobody : only its cost is posted.', 'Internal জবে কাউকে বিল করা হয় না : শুধু খরচ পোস্ট হয়।'),
                    t('The customer needs a profile. One invoice per job.', 'গ্রাহকের প্রোফাইল লাগে। এক জবে একটি ইনভয়েস।')
                ],

                switches:
                [
                    t('Item Discount Allowed to Card Holders (Workshop Configuration) : ON allows the Item Discount on a member\'s bill. OFF locks it.', 'Item Discount Allowed to Card Holders (Workshop Configuration) : ON হলে মেম্বারের বিলে Item Discount দেওয়া যায়। OFF হলে লক।'),
                    t('VAT Configuration > Sales VAT Applicable : Service Charges : OFF means no VAT on service charges.', 'VAT Configuration > Sales VAT Applicable : Service Charges : OFF হলে সার্ভিস চার্জে VAT নেই।'),
                    t('VAT Included in MRP : Service Charges / Spare Parts & Lubricants : ON = VAT inside the price. OFF = added on top.', 'VAT Included in MRP : Service Charges / Spare Parts & Lubricants : ON = দামের ভেতরে VAT। OFF = উপরে যোগ হয়।'),
                    t('Show VAT on Prints : ON shows the VAT on the service invoice print.', 'Show VAT on Prints : ON হলে সার্ভিস ইনভয়েস প্রিন্টে VAT দেখায়।'),
                    t('Daily Cash Remittance Required - SP : ON stops closing while earlier cash is not sent to Central Cash.', 'Daily Cash Remittance Required - SP : ON হলে আগের ক্যাশ Central Cash-এ না পাঠানো পর্যন্ত ক্লোজিং বন্ধ।')
                ],

                posts:
                [
                    t('Debit : the customer, with the bill.', 'ডেবিট : গ্রাহক, বিলের টাকায়।'),
                    t('Credit : Service Income, Parts Sales, Outside Work Income, and VAT Payable - Service Charges.', 'ক্রেডিট : Service Income, Parts Sales, Outside Work Income এবং VAT Payable - Service Charges।'),
                    t('Discounts : Debit the campaign, membership or service discount ledger.', 'ডিসকাউন্ট : ক্যাম্পেইন, মেম্বারশিপ বা সার্ভিস ডিসকাউন্ট লেজার ডেবিট।'),
                    t('Cost : Debit Cost of Sales; Credit Workshop Work In Progress. No stock moves at the bill.', 'খরচ : Cost of Sales ডেবিট; Workshop Work In Progress ক্রেডিট। বিলে মজুদ নড়ে না।'),
                    t('Free scheduled service : Debit the brand\'s claim ledger; Credit Service Income, at the Brand Reimbursement.', 'ফ্রি শিডিউল সার্ভিস : ব্র্যান্ডের ক্লেইম লেজার ডেবিট; Service Income ক্রেডিট, Brand Reimbursement-এর টাকায়।')
                ]
            },

            //===================================================
            // 9. Payment and Delivery
            //===================================================
            {
                key:'service-payment-delivery',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('Payment and Delivery', 'পেমেন্ট ও ডেলিভারি (Service Invoices)'),

                where:'Service Operations > Service Billing > Service Invoices',

                summary:t(
                    'Collecting the service bill and handing the bike back. The bill is collected before the delivery.',
                    'সার্ভিস বিল সংগ্রহ এবং বাইক ফেরত দেওয়া। ডেলিভারির আগে বিল সংগ্রহ করা হয়।'),

                steps:
                [
                    t('Open Service Invoices. The list shows Bill, Credit Allowed, Collected and Due.', 'Service Invoices খুলুন। তালিকায় Bill, Credit Allowed, Collected ও Due দেখায়।'),
                    t('Press Receive Payment on the row and enter the payment.', 'সারিতে Receive Payment চেপে পেমেন্ট দিন।'),
                    t('If part of the bill is on credit, approve the Credit Allowed in the same pop-up.', 'বিলের কিছু অংশ বাকিতে হলে একই পপ-আপে Credit Allowed অনুমোদন করুন।'),
                    t('Print the invoice.', 'ইনভয়েস প্রিন্ট করুন।'),
                    t('Press "Deliver the bike" on the row.', 'সারিতে "Deliver the bike" চাপুন।')
                ],

                controls:
                [
                    t('Tabs : All, Posted, With Due, Not Delivered, Returned. There is no Add button.', 'ট্যাব : All, Posted, With Due, Not Delivered, Returned। Add বাটন নেই।'),
                    t('Rows : View and Print always; Receive Payment on a Posted invoice with a due (needs Add on the Receipt Voucher page).', 'সারি : View ও Print সবসময়; বকেয়া থাকা Posted ইনভয়েসে Receive Payment (Receipt Voucher পাতার Add অনুমতি লাগে)।'),
                    t('Deliver the bike : on a Posted invoice not yet delivered; closed while a due is left.', 'Deliver the bike : ডেলিভারি না হওয়া Posted ইনভয়েসে; বকেয়া থাকলে বন্ধ।'),
                    t('The Cash balance button opens Daily Cash Remittance.', 'Cash balance বাটন Daily Cash Remittance খোলে।')
                ],

                rules:
                [
                    t('No delivery while a due is left. Only the Credit Allowed part may remain.', 'বকেয়া থাকলে ডেলিভারি নয়। শুধু Credit Allowed অংশ বাকি থাকতে পারে।'),
                    t('Receive Payment : whole taka, up to the due; the Receipt Voucher is posted at once.', 'Receive Payment : পূর্ণ টাকা, বকেয়া পর্যন্ত; Receipt Voucher সাথে সাথে পোস্ট হয়।'),
                    t('Credit Allowed : the customer has a profile, no other due and enough credit limit.', 'Credit Allowed : গ্রাহকের প্রোফাইল আছে, অন্য কোনো বকেয়া নেই এবং যথেষ্ট ক্রেডিট লিমিট আছে।'),
                    t('On delivery the job becomes Delivered and its scheduled service becomes Taken.', 'ডেলিভারিতে জব Delivered হয় এবং তার শিডিউল সার্ভিস Taken হয়।')
                ],

                switches:
                [
                    t('Credit on service invoices (Workshop Configuration) : ON lets a role with "Credit Sale" allow credit. OFF : full payment.', 'Credit on service invoices (Workshop Configuration) : ON হলে "Credit Sale" অনুমতি থাকা রোল বাকি অনুমোদন করতে পারে। OFF : পুরো পেমেন্ট।')
                ],

                posts:
                [
                    t('Receive Payment : a Receipt Voucher. Debit the cash, bank or MFS account; Credit the customer.', 'Receive Payment : একটি Receipt Voucher। ক্যাশ, ব্যাংক বা MFS হিসাব ডেবিট; গ্রাহক ক্রেডিট।'),
                    t('Delivery : no journal.', 'ডেলিভারি : জার্নাল নেই।')
                ]
            },

            //===================================================
            // 10. Service Return
            //===================================================
            {
                key:'service-return',

                icon:'fas fa-rotate-left',

                art:'accounts',

                title:t('Service Return', 'সার্ভিস রিটার্ন (Service Returns)'),

                where:'Service Operations > Service Billing > Service Returns',

                inFlow:false,

                summary:t(
                    'Taking back a whole service invoice. The job becomes Work Done again, so it can be corrected and closed again. Its number starts with SRTN.',
                    'পুরো সার্ভিস ইনভয়েস ফেরত নেওয়া। জব আবার Work Done হয়, যাতে সংশোধন করে আবার ক্লোজ করা যায়। নম্বর শুরু হয় SRTN দিয়ে।'),

                steps:
                [
                    t('Open Service Returns and press Add.', 'Service Returns খুলে Add চাপুন।'),
                    t('Pick the invoice and write the reason.', 'ইনভয়েস বাছুন এবং কারণ লিখুন।'),
                    t('Say whether the parts go back to the store, and whether the receipt is cancelled too.', 'পার্টস স্টোরে ফিরবে কিনা এবং রিসিটও বাতিল হবে কিনা বলুন।'),
                    t('Press Return.', 'Return চাপুন।')
                ],

                controls:
                [
                    t('Add, Refresh, History, View, Return, Open the invoice.', 'Add, Refresh, History, View, Return, Open the invoice।')
                ],

                rules:
                [
                    t('The whole invoice only, with a reason.', 'শুধু পুরো ইনভয়েস, কারণসহ।'),
                    t('Refused when its free service is already on a brand claim.', 'এর ফ্রি সার্ভিস ব্র্যান্ড ক্লেইমে থাকলে হয় না।'),
                    t('The money stays as the customer\'s credit, unless the receipt is cancelled with it.', 'রিসিট সাথে বাতিল না করলে টাকা গ্রাহকের ক্রেডিট হিসেবে থাকে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('The journal and the VAT of the invoice are reversed.', 'ইনভয়েসের জার্নাল ও VAT উল্টে যায়।'),
                    t('Parts go back to the store only if chosen.', 'বাছলে তবেই পার্টস স্টোরে ফেরে।')
                ]
            },

            //===================================================
            // 11. Free Service Claims
            //===================================================
            {
                key:'free-service-claims',

                icon:'fas fa-file-shield',

                art:'brand',

                title:t('Free Service Claims', 'ফ্রি সার্ভিস ক্লেইম (Free Service Claims)'),

                where:'Service Operations > Service Billing > Free Service Claims',

                inFlow:false,

                summary:t(
                    'Claiming from the brand the free scheduled services given to customers, and recording what the brand pays.',
                    'গ্রাহকদের দেওয়া ফ্রি শিডিউল সার্ভিসের টাকা ব্র্যান্ডের কাছে দাবি করা এবং ব্র্যান্ড যা দেয় তা রেকর্ড করা।'),

                steps:
                [
                    t('Open Free Service Claims and make the claim for one brand, with its free services.', 'Free Service Claims খুলে একটি ব্র্যান্ডের ফ্রি সার্ভিসগুলো নিয়ে ক্লেইম তৈরি করুন।'),
                    t('When the brand pays, settle the claim : the amount received, and any cut with its reason, then Save and Post.', 'ব্র্যান্ড টাকা দিলে ক্লেইম সেটেল করুন : প্রাপ্ত টাকা এবং কর্তন থাকলে কারণসহ, তারপর Save and Post।')
                ],

                controls:
                [
                    t('Save and Post (settle), Cancel Claim.', 'Save and Post (সেটেল), Cancel Claim।')
                ],

                rules:
                [
                    t('Statuses : Open, Partly Settled, Settled, Cancelled. One brand per claim.', 'অবস্থা : Open, Partly Settled, Settled, Cancelled। এক ক্লেইমে একটি ব্র্যান্ড।'),
                    t('A cut by the brand needs a reason and goes to the Claim Cut Account of the Service Policy.', 'ব্র্যান্ডের কর্তনে কারণ লাগে এবং তা Service Policy-র Claim Cut Account-এ যায়।'),
                    t('Cancel Claim only before any money is received; its services are then free for another claim.', 'কোনো টাকা পাওয়ার আগেই শুধু Cancel Claim; তখন এর সার্ভিসগুলো অন্য ক্লেইমে নেওয়া যায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Making the claim : nothing.', 'ক্লেইম তৈরি : কিছু নয়।'),
                    t('Settle : Debit the cash or bank account (or the brand\'s supplier account); Credit the claim receivable.', 'Settle : ক্যাশ বা ব্যাংক হিসাব (বা ব্র্যান্ডের সাপ্লায়ার হিসাব) ডেবিট; ক্লেইম রিসিভেবল ক্রেডিট।')
                ]
            },

            //===================================================
            // 12. Service Campaign
            //===================================================
            {
                key:'service-campaign',

                icon:'fas fa-bullhorn',

                art:'palette',

                title:t('Service Campaign', 'সার্ভিস ক্যাম্পেইন (Service Campaign)'),

                where:'Service Operations > Business Promotions > Service Campaign',

                inFlow:false,

                summary:t(
                    'A campaign for a period : a free service with its checklist, and discounts on parts and lubricants. The bill applies it by itself.',
                    'একটি সময়ের ক্যাম্পেইন : চেকলিস্টসহ ফ্রি সার্ভিস এবং পার্টস ও লুব্রিকেন্টে ডিসকাউন্ট। বিল নিজে থেকেই এটি প্রয়োগ করে।'),

                steps:
                [
                    t('Open Service Campaign and press Add.', 'Service Campaign খুলে Add চাপুন।'),
                    t('Give the name, the period, the branches, the brand and the models.', 'নাম, সময়, শাখা, ব্র্যান্ড ও মডেল দিন।'),
                    t('Pick the free Customized Service (its checklist comes with it) and the discounts on parts.', 'ফ্রি Customized Service (এর চেকলিস্ট সাথে আসে) এবং পার্টসের ডিসকাউন্ট বাছুন।'),
                    t('Save, then open the draft and press Activate.', 'Save করুন, তারপর Draft খুলে Activate চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore. Form : Save, Clear. View of a Draft : Activate. Close on an Active one; Cancel with a reason.', 'তালিকা : Add, Refresh, Restore। ফর্ম : Save, Clear। Draft-এর View : Activate। Active-এ Close; কারণসহ Cancel।')
                ],

                rules:
                [
                    t('Statuses : Draft, Active, Closed, Cancelled. Only a Draft is deleted.', 'অবস্থা : Draft, Active, Closed, Cancelled। শুধু Draft মুছে ফেলা যায়।'),
                    t('It needs a free service or discounted parts, and the brand when it has a free service.', 'এতে একটি ফ্রি সার্ভিস বা ডিসকাউন্টের পার্টস লাগে, এবং ফ্রি সার্ভিস থাকলে ব্র্যান্ড লাগে।'),
                    t('It applies by the job date, with matching branch, brand and model.', 'এটি জবের তারিখ অনুযায়ী প্রযোজ্য, শাখা, ব্র্যান্ড ও মডেল মিললে।'),
                    t('On an Active campaign only the name, end date, branches and terms can change.', 'Active ক্যাম্পেইনে শুধু নাম, শেষ তারিখ, শাখা ও শর্ত বদলানো যায়।'),
                    t('The free service never applies on a counter sale.', 'কাউন্টার সেলে ফ্রি সার্ভিস কখনো প্রযোজ্য নয়।'),
                    t('Service Reports > Campaign Report shows what each campaign gave.', 'Service Reports > Campaign Report-এ প্রতিটি ক্যাম্পেইন কী দিয়েছে তা দেখায়।')
                ],

                switches:
                [
                    t('Sales Configuration > Allow Campaign Discount On Counter Sale : ON applies the campaign\'s parts discount on Sales Invoices - SP too. OFF : the workshop bill only.', 'Sales Configuration > Allow Campaign Discount On Counter Sale : ON হলে ক্যাম্পেইনের পার্টস ডিসকাউন্ট Sales Invoices - SP-তেও প্রযোজ্য। OFF : শুধু ওয়ার্কশপের বিলে।')
                ],

                posts:
                [
                    t('Nothing by itself. On the bill its discount is debited to the campaign\'s ledger.', 'নিজে থেকে কিছু নয়। বিলে এর ডিসকাউন্ট ক্যাম্পেইনের লেজারে ডেবিট হয়।')
                ]
            },

            //===================================================
            // 13. Counter Sale - Spare Parts
            //===================================================
            {
                key:'counter-sale-sp',

                icon:'fas fa-cash-register',

                art:'pos',

                title:t('Counter Sale', 'কাউন্টার সেল (Sales Invoices - SP)'),

                where:'Service Operations > Spare Parts & Lubricant Sales > Sales Quotations - SP / Sales Invoices - SP / Sales Returns - SP',

                inFlow:false,

                summary:t(
                    'Selling spare parts and lubricants over the counter. Invoice number SISP, quotation SQSP, return SRSP.',
                    'কাউন্টারে স্পেয়ার পার্টস ও লুব্রিকেন্ট বিক্রি। ইনভয়েস নম্বর SISP, কোটেশন SQSP, ফেরত SRSP।'),

                steps:
                [
                    t('Open Sales Invoices - SP and press Add.', 'Sales Invoices - SP খুলে Add চাপুন।'),
                    t('Add the items : open the Shelf and pick several, scan the barcode, or use Add.', 'মাল যোগ করুন : Shelf খুলে কয়েকটি বাছুন, বারকোড স্ক্যান করুন, অথবা Add ব্যবহার করুন।'),
                    t('Pick the customer by phone or name. A new walk-in : Add Customer (name and phone).', 'ফোন বা নাম দিয়ে গ্রাহক বাছুন। নতুন Walk-in হলে : Add Customer (নাম ও ফোন)।'),
                    t('Write the Narration, press Checkout and enter the payment.', 'Narration লিখুন, Checkout চেপে পেমেন্ট দিন।'),
                    t('Save. Print the invoice or the 80 mm Receipt.', 'Save করুন। ইনভয়েস বা ৮০ মিমি Receipt প্রিন্ট করুন।'),
                    t('A return : open Sales Returns - SP, Add, find the posted invoice, give the quantity (or All) and the reason, then Post Return.', 'ফেরত : Sales Returns - SP খুলে Add, পোস্ট হওয়া ইনভয়েস খুঁজুন, পরিমাণ (বা All) ও কারণ দিন, তারপর Post Return।')
                ],

                controls:
                [
                    t('List : Add (closed while sales are blocked), Refresh, Restore, History, "Cash Tk ..." (Daily Cash Remittance).', 'তালিকা : Add (বিক্রি বন্ধ থাকলে বন্ধ), Refresh, Restore, History, "Cash Tk ..." (Daily Cash Remittance)।'),
                    t('Rows : View, Edit and Delete (Draft only), Print (not on a Draft), Receive Payment (Posted with a due).', 'সারি : View, Edit ও Delete (শুধু Draft), Print (Draft-এ নয়), Receive Payment (বকেয়া থাকা Posted)।'),
                    t('New or edited : Save or Update, Checkout, Clear. Shelf and Add are open before the customer is picked; Checkout opens after.', 'নতুন বা সম্পাদনা : Save বা Update, Checkout, Clear। গ্রাহক বাছার আগেই Shelf ও Add খোলা; Checkout পরে খোলে।'),
                    t('Draft being viewed : Approve, Edit, Print (Allow Draft Print ON). Posted : Print, Receipt, Cancel (when allowed).', 'Draft দেখার সময় : Approve, Edit, Print (Allow Draft Print ON)। Posted : Print, Receipt, Cancel (অনুমতি থাকলে)।'),
                    t('Quotation rows : Edit, Convert, Cancel, Delete (Open), Print, History.', 'কোটেশনের সারি : Edit, Convert, Cancel, Delete (Open), Print, History।'),
                    t('Return : Save Draft or Post Return; view : Approve, Post, Edit or To Draft, Print credit note.', 'ফেরত : Save Draft বা Post Return; View : Approve, Post, Edit বা To Draft, Print credit note।')
                ],

                rules:
                [
                    t('Needed : Invoice Date, Warehouse, Customer, at least one item and the Narration. One line per item.', 'লাগবে : Invoice Date, Warehouse, Customer, কমপক্ষে একটি মাল এবং Narration। প্রতি মালে একটি লাইন।'),
                    t('Price : the MRP of the stock batches, oldest first. An item "Not Priced" cannot be sold : price it on Product Pricing first.', 'দাম : মজুদের ব্যাচের MRP, পুরনো আগে। "Not Priced" মাল বিক্রি হয় না : আগে Product Pricing-এ দাম দিন।'),
                    t('Discount by line : the campaign or the membership, the larger wins. By hand : Special or Fractional, one method per invoice.', 'লাইন অনুযায়ী ডিসকাউন্ট : ক্যাম্পেইন বা মেম্বারশিপ, যেটি বড়। হাতে : Special বা Fractional, এক ইনভয়েসে একটি পদ্ধতি।'),
                    t('VAT is worked on the price after discount.', 'ডিসকাউন্টের পরের দামে VAT হিসাব হয়।'),
                    t('A cash sale is paid in full; no change is given. A walk-in customer buys in cash only.', 'Cash বিক্রিতে পুরো টাকা দিতে হয়; খুচরা ফেরত নেই। Walk-in গ্রাহক শুধু Cash-এ কেনে।'),
                    t('A customer who owes anything, at any branch, gets no new credit.', 'যে গ্রাহকের যে কোনো শাখায় বকেয়া আছে সে নতুন বাকি পায় না।'),
                    t('Cancel : the receipt is kept and the customer is left in credit; Accounts refunds by a Payment Voucher.', 'Cancel : রিসিট থেকে যায় এবং গ্রাহকের ক্রেডিট থাকে; Accounts Payment Voucher দিয়ে ফেরত দেয়।'),
                    t('Return : the customer ledger is credited, no cash; the goods go back to the same batch. A posted return is final.', 'ফেরত : গ্রাহকের লেজারে ক্রেডিট হয়, ক্যাশ নয়; মাল একই ব্যাচে ফেরে। পোস্ট হওয়া ফেরত চূড়ান্ত।')
                ],

                switches:
                [
                    t('VAT Configuration > VAT Included in MRP : Spare Parts & Lubricants : ON = VAT inside the MRP. OFF = added on top at the Sales VAT rate, with an "Add VAT" row on the print.', 'VAT Configuration > VAT Included in MRP : Spare Parts & Lubricants : ON = MRP-র ভেতরে VAT। OFF = Sales VAT রেটে উপরে যোগ হয়, প্রিন্টে "Add VAT" সারিসহ।'),
                    t('Post on Approval : ON makes Save a Draft and Approve posts it. OFF : Save posts at once.', 'Post on Approval : ON হলে Save করলে Draft হয় এবং Approve করলে পোস্ট হয়। OFF : Save করলেই পোস্ট।'),
                    t('Allow Credit Sale, Enforce Credit Limit, Edit Credit Limit on Sales Invoice - SP, Allow Credit Card EMI - SP.', 'Allow Credit Sale, Enforce Credit Limit, Edit Credit Limit on Sales Invoice - SP, Allow Credit Card EMI - SP।'),
                    t('Edit Price - SP (raise only), Special Discount - SP, Fractional Discount - SP, Sell at Batch MRP, Block Sale Below Cost.', 'Edit Price - SP (শুধু বাড়ানো), Special Discount - SP, Fractional Discount - SP, Sell at Batch MRP, Block Sale Below Cost।'),
                    t('Allow Sale Without Stock : ON sells an item that is short. OFF refuses.', 'Allow Sale Without Stock : ON হলে মজুদ কম থাকা মাল বিক্রি হয়। OFF হলে হয় না।'),
                    t('Allow Walk-in Customers : ON gives the quick Add Customer. OFF : Customer Profiles only.', 'Allow Walk-in Customers : ON হলে দ্রুত Add Customer আসে। OFF : শুধু Customer Profiles।'),
                    t('Back Dated Sales, Allow Cancel of Posted Invoice (days), Stop Sale While Customer Owes - SP, Daily Cash Remittance Required - SP.', 'Back Dated Sales, Allow Cancel of Posted Invoice (দিন), Stop Sale While Customer Owes - SP, Daily Cash Remittance Required - SP।'),
                    t('Allow Campaign Discount On Counter Sale : ON applies the Service Campaign here.', 'Allow Campaign Discount On Counter Sale : ON হলে Service Campaign এখানে প্রযোজ্য।'),
                    t('Return : Post on Approval, Return Window (days). Quotation : Quotation Validity - SP (days).', 'ফেরত : Post on Approval, Return Window (দিন)। কোটেশন : Quotation Validity - SP (দিন)।'),
                    t('Print : Print After Posting, Allow Draft Print - SP, Print Payment Details on Customer Copy, Show Discount on Print, Print Workflow Dates - SP.', 'প্রিন্ট : Print After Posting, Allow Draft Print - SP, Print Payment Details on Customer Copy, Show Discount on Print, Print Workflow Dates - SP।')
                ],

                posts:
                [
                    t('Debit : the customer. Credit : the Sales ledger of each product; VAT Current Account (the VAT paid at source); VAT Payable - Spare Parts (the VAT above it).', 'ডেবিট : গ্রাহক। ক্রেডিট : প্রতিটি পণ্যের Sales লেজার; VAT Current Account (উৎসে দেওয়া VAT); VAT Payable - Spare Parts (এর উপরের VAT)।'),
                    t('Discounts : Debit the campaign, membership, Special or Fractional Discount ledger.', 'ডিসকাউন্ট : ক্যাম্পেইন, মেম্বারশিপ, Special বা Fractional Discount লেজার ডেবিট।'),
                    t('Cost : Debit Cost of Goods Sold; Credit Inventory. The stock goes out of the batches.', 'খরচ : Cost of Goods Sold ডেবিট; Inventory ক্রেডিট। ব্যাচ থেকে মজুদ বের হয়।'),
                    t('Money : a separate posted Receipt Voucher.', 'টাকা : আলাদা পোস্ট হওয়া Receipt Voucher।'),
                    t('Return : Debit Sales and VAT; Credit the customer. Debit Inventory; Credit Cost of Goods Sold.', 'ফেরত : Sales ও VAT ডেবিট; গ্রাহক ক্রেডিট। Inventory ডেবিট; Cost of Goods Sold ক্রেডিট।')
                ]
            },

            //===================================================
            // 14. Service Cafe
            //===================================================
            {
                key:'service-cafe',

                icon:'fas fa-mug-hot',

                art:'card',

                title:t('Service Cafe', 'সার্ভিস ক্যাফে (Service Cafe)'),

                where:'Service Operations > Service Cafe > Cafe Items / Purchase - Cafe / Cafe Stock / Cafe Sale / Token Serve / Day End - Cafe',

                inFlow:false,

                summary:t(
                    'The cafe of the service center : items and prices, purchase, sale, the free welcome drink on a job card token, and the day end. It works only when the working branch is a service center.',
                    'সার্ভিস সেন্টারের ক্যাফে : আইটেম ও দাম, ক্রয়, বিক্রি, জব কার্ড টোকেনে ফ্রি ওয়েলকাম ড্রিংক এবং দিন শেষ। কাজের শাখা সার্ভিস সেন্টার হলে তবেই চলে।'),

                steps:
                [
                    t('Cafe Items : make the category, the sub category and the item, then set its price on the Price Setup tab.', 'Cafe Items : ক্যাটাগরি, সাব ক্যাটাগরি ও আইটেম তৈরি করুন, তারপর Price Setup ট্যাবে দাম দিন।'),
                    t('Purchase - Cafe : supplier, items, quantity and cost; tick VAT Bill if the bill has VAT. Save, then Post.', 'Purchase - Cafe : সাপ্লায়ার, আইটেম, পরিমাণ ও খরচ; বিলে VAT থাকলে VAT Bill টিক দিন। Save, তারপর Post।'),
                    t('Cafe Sale : New Sale, the customer (or New Customer), the items from the Shelf, Checkout, then Save & Post.', 'Cafe Sale : New Sale, গ্রাহক (বা New Customer), Shelf থেকে আইটেম, Checkout, তারপর Save & Post।'),
                    t('Token Serve : find the token (W-001) on the Waiting tab and press Serve.', 'Token Serve : Waiting ট্যাবে টোকেন (W-001) খুঁজে Serve চাপুন।'),
                    t('Day End - Cafe : New Day End, give the Dispose and Return quantity of each item, then Post Day End.', 'Day End - Cafe : New Day End, প্রতি আইটেমের Dispose ও Return পরিমাণ দিন, তারপর Post Day End।')
                ],

                controls:
                [
                    t('Cafe Items : tabs Cafe Items, Item Sub Category, Item Category, Price Setup; Add, Save Prices, Refresh, History; rows View, Edit, Delete.', 'Cafe Items : ট্যাব Cafe Items, Item Sub Category, Item Category, Price Setup; Add, Save Prices, Refresh, History; সারি View, Edit, Delete।'),
                    t('Purchase - Cafe : Save or Update, Clear, Shelf. Draft : Edit, Post. Posted : Print, Cancel Purchase.', 'Purchase - Cafe : Save বা Update, Clear, Shelf। Draft : Edit, Post। Posted : Print, Cancel Purchase।'),
                    t('Purchase Return - Cafe : New Return, Post Return, Print, Cancel Return.', 'Purchase Return - Cafe : New Return, Post Return, Print, Cancel Return।'),
                    t('Cafe Sale : Checkout, Clear, Shelf, New Customer; Save & Post; on a posted sale Print Slip, Cancel Sale.', 'Cafe Sale : Checkout, Clear, Shelf, New Customer; Save & Post; পোস্ট হওয়া বিক্রিতে Print Slip, Cancel Sale।'),
                    t('Token Serve : tabs Waiting, Served, All; Serve on a waiting token; the undo arrow on a served one.', 'Token Serve : ট্যাব Waiting, Served, All; অপেক্ষমাণ টোকেনে Serve; পরিবেশিত টোকেনে আনডু তীর।'),
                    t('Day End - Cafe : New Day End, Post Day End, Clear, Print, Cancel Day End. Cafe Stock : Refresh and filters only.', 'Day End - Cafe : New Day End, Post Day End, Clear, Print, Cancel Day End। Cafe Stock : শুধু Refresh ও ফিল্টার।')
                ],

                rules:
                [
                    t('Item : a Stock Item is bought and kept in stock; an item made at the counter (tea) has no stock and no cost.', 'আইটেম : Stock Item কেনা হয় ও মজুদে থাকে; কাউন্টারে বানানো আইটেমের (চা) মজুদ বা খরচ নেই।'),
                    t('An item without a price cannot be sold. A stock item that is short is refused.', 'দাম ছাড়া আইটেম বিক্রি হয় না। মজুদ কম থাকা Stock Item নেওয়া হয় না।'),
                    t('Purchase : a General supplier, stock items only, never dated after today. Cancel only while none of it has gone out.', 'ক্রয় : General সাপ্লায়ার, শুধু Stock Item, আজকের পরের তারিখ নয়। কিছু বের না হওয়া পর্যন্তই Cancel।'),
                    t('Cafe Sale : always today, always a customer, paid in full, no credit.', 'Cafe Sale : সবসময় আজ, সবসময় একজন গ্রাহক, পুরো পরিশোধ, বাকি নয়।'),
                    t('Sale discount : whole taka, not for a walk-in, up to the Cafe Sale Max Discount %.', 'বিক্রির ডিসকাউন্ট : পূর্ণ টাকা, Walk-in-এর জন্য নয়, Cafe Sale Max Discount % পর্যন্ত।'),
                    t('Cancel Sale cancels its receipt too (unlike a parts invoice).', 'Cancel Sale করলে এর রিসিটও বাতিল হয় (পার্টস ইনভয়েসের মতো নয়)।'),
                    t('Token : one free Welcome Drink, once, only on the date of the job card. An older token shows Expired.', 'টোকেন : একটি ফ্রি Welcome Drink, একবার, শুধু জব কার্ডের তারিখে। পুরনো টোকেন Expired দেখায়।'),
                    t('Day End does not close the day or count the cash : it only disposes or returns leftover stock.', 'Day End দিন বন্ধ করে না বা ক্যাশ গোনে না : শুধু অবশিষ্ট মজুদ ফেলে দেয় বা ফেরত দেয়।'),
                    t('Purchase, sale, return and day end cancels need a reason.', 'ক্রয়, বিক্রি, ফেরত ও Day End-এর Cancel-এ কারণ লাগে।')
                ],

                switches:
                [
                    t('VAT Configuration > Sales VAT Applicable : Service Cafe : ON puts VAT on the cafe sale.', 'VAT Configuration > Sales VAT Applicable : Service Cafe : ON হলে ক্যাফের বিক্রিতে VAT বসে।'),
                    t('VAT Included in MRP : Service Cafe : ON = VAT inside the price. OFF = added on top (100 at 10% = 110).', 'VAT Included in MRP : Service Cafe : ON = দামের ভেতরে VAT। OFF = উপরে যোগ হয় (১০০-তে ১০% = ১১০)।'),
                    t('Purchase VAT Applicable : Service Cafe : ON lets the VAT Bill tick be used.', 'Purchase VAT Applicable : Service Cafe : ON হলে VAT Bill টিক ব্যবহার করা যায়।'),
                    t('Workshop Configuration : Cafe Purchase Cost In Fraction (ON allows paisa in the cost) and Cafe Sale Max Discount %.', 'Workshop Configuration : Cafe Purchase Cost In Fraction (ON হলে খরচে পয়সা দেওয়া যায়) এবং Cafe Sale Max Discount %।'),
                    t('Daily Cash Remittance Required - SP : ON also blocks a cafe sale while earlier cash is not sent.', 'Daily Cash Remittance Required - SP : ON হলে আগের ক্যাশ না পাঠানো পর্যন্ত ক্যাফের বিক্রিও বন্ধ।')
                ],

                posts:
                [
                    t('Purchase : Debit Inventory and VAT Current Account - Service Cafe; Credit the supplier.', 'ক্রয় : Inventory ও VAT Current Account - Service Cafe ডেবিট; সাপ্লায়ার ক্রেডিট।'),
                    t('Sale : Debit the customer; Credit the item\'s Sales and VAT Payable - Service Cafe. Debit Cost of Goods Sold; Credit Inventory. A Receipt Voucher takes the money.', 'বিক্রি : গ্রাহক ডেবিট; আইটেমের Sales ও VAT Payable - Service Cafe ক্রেডিট। Cost of Goods Sold ডেবিট; Inventory ক্রেডিট। Receipt Voucher-এ টাকা গ্রহণ হয়।'),
                    t('Token Serve : Debit Welcome Drink Expense (cost with its input VAT); Credit Inventory and VAT Current Account.', 'Token Serve : Welcome Drink Expense ডেবিট (ইনপুট VAT সহ খরচ); Inventory ও VAT Current Account ক্রেডিট।'),
                    t('Day End dispose : Debit Cafe Wastage (cost with its input VAT); Credit Inventory and VAT Current Account. Return : Debit the supplier; Credit Inventory.', 'Day End-এ ফেলে দেওয়া : Cafe Wastage ডেবিট (ইনপুট VAT সহ খরচ); Inventory ও VAT Current Account ক্রেডিট। ফেরত : সাপ্লায়ার ডেবিট; Inventory ক্রেডিট।')
                ]
            }
        ]
    };
