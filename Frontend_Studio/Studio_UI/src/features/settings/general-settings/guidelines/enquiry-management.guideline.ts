//===============================================================
// Operation Guideline : Enquiry Management (MOD-010)
//
// Written from the rules of Sales Enquiries, the Log a call
// pop-up, Test Rides and the Test Ride Board, the enquiry link of
// Sales Invoice - MB (Enquiry Driven Customer Setup), Reference
// Sales, Service Enquiries, Sold Bikes, Service Appointments,
// Enquiry Settings and the Enquiry Dashboard, as they stood on
// 2026-12-25. When a rule or a switch of these pages changes,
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


export const ENQUIRY_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-010',

        title:t('Enquiry Management', 'এনকোয়ারি ব্যবস্থাপনা'),

        intro:t(
            'The people who ask about a bike : the enquiry is written, every call is logged, a test ride is booked and the sale makes the enquiry Matured. After the flow come the service enquiries, the sold bikes, the service appointments, the settings and the dashboard.',
            'যারা বাইক সম্পর্কে জানতে চান : এনকোয়ারি লেখা হয়, প্রতিটি কল লগ হয়, টেস্ট রাইড বুক হয় এবং বিক্রি হলে এনকোয়ারি Matured হয়। ধারার পরে আছে সার্ভিস এনকোয়ারি, বিক্রি হওয়া বাইক, সার্ভিস অ্যাপয়েন্টমেন্ট, সেটিংস ও ড্যাশবোর্ড।'),

        operations:
        [
            //===================================================
            // 1. Sales Enquiries
            //===================================================
            {
                key:'sales-enquiries',

                icon:'fas fa-motorcycle',

                art:'bike',

                title:t('Sales Enquiries', 'সেলস এনকোয়ারি (Sales Enquiries)'),

                where:'Enquiry Management > Enquiry Profiles > Sales Enquiries',

                summary:t(
                    'Who asked, about which bike, and when to call again. One enquiry is one bike. Its number starts with ENQ-SAL.',
                    'কে জানতে চেয়েছেন, কোন বাইক সম্পর্কে, এবং আবার কবে কল করতে হবে। একটি এনকোয়ারি মানে একটি বাইক। নম্বর শুরু হয় ENQ-SAL দিয়ে।'),

                steps:
                [
                    t('Open Sales Enquiries and press Add.', 'Sales Enquiries খুলে Add চাপুন।'),
                    t('Type the Mobile first : a known person fills in by itself. Give the Enquirer Name, Enquiry For and the Location.', 'আগে Mobile লিখুন : পরিচিত ব্যক্তির তথ্য নিজে থেকে বসে যায়। Enquirer Name, Enquiry For ও Location দিন।'),
                    t('Pick the Model, the Interest Level, the Quantity, the Payment Mode and the Expected Purchase Date.', 'Model, Interest Level, Quantity, Payment Mode ও Expected Purchase Date বাছুন।'),
                    t('Check the Enquiry Date, the Source of Enquiry, the Executive and the Enquiry Status.', 'Enquiry Date, Source of Enquiry, Executive ও Enquiry Status দেখে নিন।'),
                    t('On the step Follow-up give the Next Follow-up Date, the Follow-up Method and the Remarks.', 'Follow-up ধাপে Next Follow-up Date, Follow-up Method ও Remarks দিন।'),
                    t('Press Save. The page goes back to the list.', 'Save চাপুন। পেজ তালিকায় ফিরে যায়।')
                ],

                controls:
                [
                    t('Tabs : All Enquiries, Open, Due, Lapsed, Matured, Suspended. Website button : enquiries sent from the website that nobody has taken yet.', 'ট্যাব : All Enquiries, Open, Due, Lapsed, Matured, Suspended। Website বাটন : ওয়েবসাইট থেকে আসা এনকোয়ারি যা এখনো কেউ নেয়নি।'),
                    t('Interest : the chips on the right filter the list by interest level, with counts.', 'Interest : ডান পাশের চিপগুলো ইন্টারেস্ট লেভেল অনুযায়ী তালিকা ফিল্টার করে, সংখ্যাসহ।'),
                    t('List : Add, Refresh, Restore, Print, History; rows Log a call, View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, Print, History; সারি Log a call, View, Edit, Delete।'),
                    t('Form : steps Enquirer & Bike and Follow-up; Save or Update, Clear (new enquiry only), back arrow.', 'ফর্ম : ধাপ Enquirer & Bike ও Follow-up; Save বা Update, Clear (শুধু নতুন এনকোয়ারিতে), ফেরার তীর।'),
                    t('Same Person : on a saved enquiry, opens a new enquiry for the same mobile (one more bike).', 'Same Person : Save হওয়া এনকোয়ারিতে, একই মোবাইলের জন্য নতুন এনকোয়ারি খোলে (আরও একটি বাইক)।'),
                    t('New Location : the + beside Location adds an area that is not in the list and picks it.', 'New Location : Location-এর পাশের + তালিকায় না থাকা এলাকা যোগ করে এবং বেছে নেয়।'),
                    t('Right panel : shows Existing customer and the earlier enquiries of the mobile (Sold, Open); an earlier enquiry opens in a new tab.', 'ডান প্যানেল : Existing customer এবং ঐ মোবাইলের আগের এনকোয়ারি (Sold, Open) দেখায়; আগের এনকোয়ারি নতুন ট্যাবে খোলে।'),
                    t('Permissions : Add and Same Person need Add; Update needs Update; Delete needs Delete; Restore needs Restore; Print needs Print.', 'অনুমতি : Add ও Same Person-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore; Print-এ Print লাগে।')
                ],

                rules:
                [
                    t('The number is ENQ-SAL, the month, the year and a serial; a new serial starts every month.', 'নম্বর হলো ENQ-SAL, মাস, বছর ও একটি ক্রমিক; প্রতি মাসে নতুন ক্রমিক শুরু হয়।'),
                    t('A sales enquiry is made from a Sales Center branch. From another branch the form is locked : change the working branch first.', 'সেলস এনকোয়ারি Sales Center শাখা থেকে করা হয়। অন্য শাখা থেকে ফর্ম লক থাকে : আগে কাজের শাখা বদলান।'),
                    t('The Enquiry Date cannot be in the future. On edit it must stay in the month of the number. The branch never changes.', 'Enquiry Date ভবিষ্যতের হতে পারে না। Edit-এ তা নম্বরের মাসের ভেতরেই থাকতে হবে। শাখা কখনো বদলায় না।'),
                    t('Mobile and Alternate Phone are 11 digits starting with 01.', 'Mobile ও Alternate Phone ০১ দিয়ে শুরু ১১ সংখ্যার।'),
                    t('Required : Mobile, Enquirer Name, Enquiry For, Location, Model, Interest Level, Quantity (1 to 99), Payment Mode, Source of Enquiry, Executive, Enquiry Status.', 'আবশ্যক : Mobile, Enquirer Name, Enquiry For, Location, Model, Interest Level, Quantity (১ থেকে ৯৯), Payment Mode, Source of Enquiry, Executive, Enquiry Status।'),
                    t('Enquiry For is Self or Referrer. Payment Mode is Cash, EMI or Exchange; Exchange needs the Exchange Bike.', 'Enquiry For হলো Self বা Referrer। Payment Mode হলো Cash, EMI বা Exchange; Exchange-এ Exchange Bike লাগে।'),
                    t('The Second Model must differ from the Model. The Expected Purchase Date cannot be before the Enquiry Date.', 'Second Model অবশ্যই Model থেকে আলাদা হতে হবে। Expected Purchase Date, Enquiry Date-এর আগে হতে পারে না।'),
                    t('Enquiry Status : an Open status or Suspended. Suspended needs a Suspend Reason and clears the next follow-up.', 'Enquiry Status : একটি Open অবস্থা বা Suspended। Suspended-এ Suspend Reason লাগে এবং পরের ফলো-আপ মুছে যায়।'),
                    t('An enquiry becomes Matured only through its sale. It is never set by hand.', 'এনকোয়ারি শুধু তার বিক্রির মাধ্যমে Matured হয়। হাতে কখনো করা যায় না।'),
                    t('Due = the follow-up is today. Lapsed = the follow-up date has passed with no call logged.', 'Due = ফলো-আপ আজ। Lapsed = ফলো-আপের তারিখ পার হয়েছে, কোনো কল লগ হয়নি।'),
                    t('After the first save the Next Follow-up Date and the Follow-up Method change only by Log a call.', 'প্রথম Save-এর পরে Next Follow-up Date ও Follow-up Method শুধু Log a call দিয়ে বদলায়।'),
                    t('A Suspended enquiry set back to an Open status gets its follow-up due today.', 'Suspended এনকোয়ারি আবার Open অবস্থায় আনলে তার ফলো-আপ আজকের তারিখে পড়ে।'),
                    t('A Matured enquiry opens in View only : no edit, no delete.', 'Matured এনকোয়ারি শুধু View-তে খোলে : Edit নেই, Delete নেই।'),
                    t('Restore brings back the most recently deleted enquiry.', 'Restore সর্বশেষ মোছা এনকোয়ারিটি ফিরিয়ে আনে।'),
                    t('A website enquiry has no Executive : the user who saves it, or logs its first call, becomes its Executive.', 'ওয়েবসাইটের এনকোয়ারিতে Executive থাকে না : যিনি এটি Save করেন বা প্রথম কল লগ করেন, তিনিই Executive হন।'),
                    t('The Executive list shows the people of the branch\'s wing and the Head Office people.', 'Executive তালিকায় শাখার উইংয়ের লোক এবং Head Office-এর লোক দেখায়।')
                ],

                switches:
                [
                    t('Enquiry Configuration > Expected Purchase Date Required : ON = an enquiry is not saved without the date. OFF = the date may be left empty.', 'Enquiry Configuration > Expected Purchase Date Required : ON = তারিখ ছাড়া এনকোয়ারি Save হয় না। OFF = তারিখ খালি রাখা যায়।'),
                    t('Enquiry Configuration > Auto Interest Level by Days : ON = an open enquiry with the date takes the interest level of the days left and heats up as the date comes near. OFF = the level is always chosen by hand.', 'Enquiry Configuration > Auto Interest Level by Days : ON = তারিখসহ খোলা এনকোয়ারি বাকি দিনের ইন্টারেস্ট লেভেল নেয় এবং তারিখ কাছে এলে লেভেল বাড়ে। OFF = লেভেল সবসময় হাতে বাছা হয়।'),
                    t('Enquiry Configuration > Repeat Mobile Joins the Open Enquiry : ON = a website enquiry from a mobile with an open enquiry is added to it as a note. OFF = every website enquiry gets a new number.', 'Enquiry Configuration > Repeat Mobile Joins the Open Enquiry : ON = খোলা এনকোয়ারি থাকা মোবাইলের ওয়েবসাইট এনকোয়ারি সেটিতে নোট হিসেবে যোগ হয়। OFF = প্রতিটি ওয়েবসাইট এনকোয়ারি নতুন নম্বর পায়।'),
                    t('Enquiry Configuration > Website Enquiries per Hour : ON = one address may send only this many website enquiries in an hour (5 at first). OFF = no hourly limit.', 'Enquiry Configuration > Website Enquiries per Hour : ON = একটি ঠিকানা ঘণ্টায় শুধু এতগুলো ওয়েবসাইট এনকোয়ারি পাঠাতে পারে (শুরুতে ৫)। OFF = ঘণ্টার কোনো সীমা নেই।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু যায় না।')
                ]
            },

            //===================================================
            // 2. Log a call (sales follow-up)
            //===================================================
            {
                key:'sales-follow-up',

                icon:'fas fa-phone',

                art:'people',

                title:t('Follow-up Call', 'ফলো-আপ কল (Log a call)'),

                where:'Enquiry Management > Enquiry Profiles > Sales Enquiries > Log a call',

                summary:t(
                    'Every call or visit on an open enquiry is logged in a pop-up. The call sets the status, the interest and the next follow-up of the enquiry.',
                    'খোলা এনকোয়ারির প্রতিটি কল বা ভিজিট একটি পপ-আপে লগ হয়। কলটি এনকোয়ারির অবস্থা, ইন্টারেস্ট ও পরের ফলো-আপ ঠিক করে।'),

                steps:
                [
                    t('On the list press the phone icon (Log a call) on the row, or on the form press Add follow-up.', 'তালিকায় সারির ফোন আইকন (Log a call) চাপুন, অথবা ফর্মে Add follow-up চাপুন।'),
                    t('Check Called by, pick the Method and the Outcome, and write the Note.', 'Called by দেখে নিন, Method ও Outcome বাছুন এবং Note লিখুন।'),
                    t('Pick the new Status. For Suspended pick the Suspend Reason.', 'নতুন Status বাছুন। Suspended হলে Suspend Reason বাছুন।'),
                    t('Change the Expected Purchase date if the customer gave a new one.', 'গ্রাহক নতুন তারিখ দিলে Expected Purchase বদলান।'),
                    t('Give the Next Follow-up (Tomorrow, 3 days, 1 week, 15 days, or a date) and press Update.', 'Next Follow-up দিন (Tomorrow, 3 days, 1 week, 15 days, বা একটি তারিখ) এবং Update চাপুন।')
                ],

                controls:
                [
                    t('Log a call : on a list row that is not Matured and not Suspended. Needs Update.', 'Log a call : Matured বা Suspended নয় এমন তালিকার সারিতে। Update অনুমতি লাগে।'),
                    t('Add follow-up : on the Follow-up step of a saved enquiry that is not Matured.', 'Add follow-up : Matured নয় এমন Save হওয়া এনকোয়ারির Follow-up ধাপে।'),
                    t('Outcome : Reached, No answer, Call back later, Visited showroom, Not interested.', 'Outcome : Reached, No answer, Call back later, Visited showroom, Not interested।'),
                    t('Call History : every call with its outcome, note, caller, method and next date.', 'Call History : প্রতিটি কল তার ফলাফল, নোট, কলকারী, মেথড ও পরের তারিখসহ।'),
                    t('Call : the button at the bottom dials the enquirer\'s mobile from this device.', 'Call : নিচের বাটনটি এই ডিভাইস থেকে এনকোয়ারারের মোবাইলে ডায়াল করে।')
                ],

                rules:
                [
                    t('A Matured enquiry takes no more follow-ups.', 'Matured এনকোয়ারিতে আর ফলো-আপ হয় না।'),
                    t('The first follow-up must move the enquiry on from the status New : choose the status it moves to.', 'প্রথম ফলো-আপে এনকোয়ারিকে New অবস্থা থেকে এগিয়ে নিতে হবে : যে অবস্থায় যাবে তা বাছুন।'),
                    t('Status is an Open status or Suspended. Won comes only from a sale.', 'Status হলো একটি Open অবস্থা বা Suspended। Won শুধু বিক্রি থেকে আসে।'),
                    t('While open the Next Follow-up is required : from today, within a year.', 'খোলা থাকাকালে Next Follow-up আবশ্যক : আজ থেকে, এক বছরের মধ্যে।'),
                    t('Suspended needs a Suspend Reason; the next follow-up is cleared.', 'Suspended-এ Suspend Reason লাগে; পরের ফলো-আপ মুছে যায়।'),
                    t('The Expected Purchase date cannot be before the enquiry date. With it the Interest Level follows the days left.', 'Expected Purchase তারিখ এনকোয়ারির তারিখের আগে হতে পারে না। এটি থাকলে Interest Level বাকি দিন অনুযায়ী বসে।'),
                    t('An enquiry with no Executive takes the caller as its Executive.', 'Executive ছাড়া এনকোয়ারিতে কলকারীই Executive হন।'),
                    t('A logged call is kept in the history; it is not edited or deleted.', 'লগ করা কল ইতিহাসে থাকে; তা Edit বা Delete হয় না।')
                ],

                switches:
                [
                    t('Enquiry Configuration > Call Note Required : ON = a call needs a short note of what the customer said (not for No answer). OFF = a call may be logged without a note.', 'Enquiry Configuration > Call Note Required : ON = কলে গ্রাহক কী বললেন তার ছোট নোট লাগে (No answer-এ নয়)। OFF = নোট ছাড়াই কল লগ করা যায়।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু যায় না।')
                ]
            },

            //===================================================
            // 3. Test Rides
            //===================================================
            {
                key:'test-rides',

                icon:'fas fa-road',

                art:'helmet',

                title:t('Test Rides', 'টেস্ট রাইড (Test Rides)'),

                where:'Enquiry Management > Follow-ups & Appointments > Test Rides',

                summary:t(
                    'A test ride is booked for an open sales enquiry in a time slot of the day, then marked Confirmed, Ridden, No-show or Cancelled.',
                    'খোলা সেলস এনকোয়ারির জন্য দিনের একটি টাইম স্লটে টেস্ট রাইড বুক হয়, তারপর Confirmed, Ridden, No-show বা Cancelled চিহ্নিত হয়।'),

                steps:
                [
                    t('Open Test Rides and press Add.', 'Test Rides খুলে Add চাপুন।'),
                    t('Pick the Sales Enquiry and the Bike to Ride.', 'Sales Enquiry ও Bike to Ride বাছুন।'),
                    t('Pick the Date and a Time Slot; the free places of each slot are shown.', 'Date ও একটি Time Slot বাছুন; প্রতিটি স্লটের খালি জায়গা দেখানো হয়।'),
                    t('Pick the Sales Executive, write a Note and press Save. The ride is Booked.', 'Sales Executive বাছুন, Note লিখুন এবং Save চাপুন। রাইড Booked হয়।'),
                    t('Later open it with Edit and set the Status : Confirmed, then Ridden, No-show or Cancelled.', 'পরে Edit দিয়ে খুলে Status দিন : Confirmed, তারপর Ridden, No-show বা Cancelled।')
                ],

                controls:
                [
                    t('Tabs : Upcoming, Today, Past, All. Filters : All Status (Live, Overdue and each status) and Branch (My Branch, All Branches).', 'ট্যাব : Upcoming, Today, Past, All। ফিল্টার : All Status (Live, Overdue ও প্রতিটি অবস্থা) এবং Branch (My Branch, All Branches)।'),
                    t('List : Add, Refresh, Restore, Board, History; rows Open the day on the board, Open the sales enquiry, View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, Board, History; সারি Open the day on the board, Open the sales enquiry, View, Edit, Delete।'),
                    t('Form : steps Sales Enquiry & Test Ride and Status & Note; Save or Update, Clear, Board.', 'ফর্ম : ধাপ Sales Enquiry & Test Ride ও Status & Note; Save বা Update, Clear, Board।'),
                    t('Board : the day with its slots. Waiting list (Asked a ride, All open) on the left; press Book on a free slot; pick a ride to confirm, move or cancel it.', 'Board : স্লটসহ দিনটি। বাঁয়ে Waiting তালিকা (Asked a ride, All open); খালি স্লটে Book চাপুন; রাইড বেছে Confirm, Move বা Cancel করুন।'),
                    t('Permissions : Add needs Add; Update needs Update; Delete needs Delete; Restore needs Restore. On the Board, booking and changes need Update on Sales Enquiries.', 'অনুমতি : Add-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে। Board-এ বুকিং ও পরিবর্তনে Sales Enquiries-এর Update লাগে।')
                ],

                rules:
                [
                    t('Only an open sales enquiry gets a ride : not Matured, not Suspended. A Suspended one is opened again with a follow-up first.', 'শুধু খোলা সেলস এনকোয়ারি রাইড পায় : Matured নয়, Suspended নয়। Suspended হলে আগে ফলো-আপ দিয়ে আবার খুলুন।'),
                    t('One live ride (Booked or Confirmed) per enquiry : reschedule it instead of booking a second one.', 'প্রতি এনকোয়ারিতে একটি চালু রাইড (Booked বা Confirmed) : দ্বিতীয়টি বুক না করে এটিই সরান।'),
                    t('The Bike to Ride is the enquiry\'s Model or its Second Model.', 'Bike to Ride হলো এনকোয়ারির Model বা তার Second Model।'),
                    t('The date is today or later. The slots come from the default Test Ride time slot of Enquiry Settings; a slot already over today is refused.', 'তারিখ আজ বা পরের। স্লট আসে Enquiry Settings-এর ডিফল্ট Test Ride টাইম স্লট থেকে; আজ পার হয়ে যাওয়া স্লট নেওয়া যায় না।'),
                    t('Booking or moving a ride sets the enquiry\'s next follow-up to the day before the ride (today at the earliest) and writes Test ride booked in its call history.', 'রাইড বুক বা সরালে এনকোয়ারির পরের ফলো-আপ রাইডের আগের দিনে বসে (সবচেয়ে আগে আজ) এবং কল ইতিহাসে Test ride booked লেখা হয়।'),
                    t('A new date or slot moves a live ride and makes it Booked again. Save the new date first, then mark the status.', 'নতুন তারিখ বা স্লট চালু রাইডকে সরায় এবং আবার Booked করে। আগে নতুন তারিখ Save করুন, তারপর অবস্থা দিন।'),
                    t('Ridden and No-show can be marked only on the ride date or later. Cancelled needs a Cancel Reason.', 'Ridden ও No-show শুধু রাইডের তারিখে বা পরে দেওয়া যায়। Cancelled-এ Cancel Reason লাগে।'),
                    t('No-show or Cancelled : the enquiry\'s follow-up is due today and it is back on the waiting list.', 'No-show বা Cancelled : এনকোয়ারির ফলো-আপ আজ পড়ে এবং তা আবার Waiting তালিকায় ফেরে।'),
                    t('A closed ride (Ridden, No-show, Cancelled) : only the Sales Executive and the Note can change. Book a new ride for the enquiry.', 'বন্ধ রাইড (Ridden, No-show, Cancelled) : শুধু Sales Executive ও Note বদলানো যায়। এনকোয়ারির জন্য নতুন রাইড বুক করুন।'),
                    t('Delete : closed rides only. A live ride holds its slot : cancel it first. Restore brings back the most recently deleted ride.', 'Delete : শুধু বন্ধ রাইড। চালু রাইড স্লট ধরে রাখে : আগে Cancel করুন। Restore সর্বশেষ মোছা রাইড ফিরিয়ে আনে।'),
                    t('Overdue : the date has passed and the ride is still Booked or Confirmed.', 'Overdue : তারিখ পার হয়েছে কিন্তু রাইড এখনো Booked বা Confirmed।')
                ],

                switches:
                [
                    t('Enquiry Configuration > Allow Test Ride Overbooking : ON = a full slot can still be booked after a warning. OFF = a full slot is refused; pick another slot.', 'Enquiry Configuration > Allow Test Ride Overbooking : ON = সতর্কবার্তার পরে ভরা স্লটেও বুক করা যায়। OFF = ভরা স্লট নেওয়া যায় না; অন্য স্লট বাছুন।'),
                    t('Enquiry Configuration > Test Ride Booking Window : ON = a ride can be booked up to this many days ahead (90 at first). OFF = up to a year ahead.', 'Enquiry Configuration > Test Ride Booking Window : ON = এত দিন আগে পর্যন্ত রাইড বুক করা যায় (শুরুতে ৯০)। OFF = এক বছর আগে পর্যন্ত।'),
                    t('Enquiry Configuration > Follow-up After a Test Ride : ON = marking Ridden sets the next follow-up this many days later (1 at first). OFF = the next follow-up is left as it is.', 'Enquiry Configuration > Follow-up After a Test Ride : ON = Ridden দিলে পরের ফলো-আপ এত দিন পরে বসে (শুরুতে ১)। OFF = পরের ফলো-আপ যেমন আছে তেমন থাকে।'),
                    t('Enquiry Configuration > Website Test Ride Booking : ON = the website shows the free ride times and books the one picked. OFF = the website asks Morning, Afternoon or Evening only; staff book the ride.', 'Enquiry Configuration > Website Test Ride Booking : ON = ওয়েবসাইট খালি রাইডের সময় দেখায় এবং বাছাই করা সময় বুক করে। OFF = ওয়েবসাইট শুধু Morning, Afternoon বা Evening জানতে চায়; কর্মীরা রাইড বুক করেন।'),
                    t('Enquiry Configuration > Driving Licence Required for Test Ride : ON = a website test ride request without a driving licence is refused. OFF = the licence is only asked.', 'Enquiry Configuration > Driving Licence Required for Test Ride : ON = ড্রাইভিং লাইসেন্স ছাড়া ওয়েবসাইটের টেস্ট রাইড অনুরোধ নেওয়া হয় না। OFF = লাইসেন্স আছে কি না শুধু জানতে চাওয়া হয়।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু যায় না।')
                ]
            },

            //===================================================
            // 4. Enquiry to sale (Sales Invoice - MB)
            //===================================================
            {
                key:'enquiry-to-sale',

                icon:'fas fa-handshake',

                art:'pos',

                title:t('Enquiry to Sale', 'এনকোয়ারি থেকে বিক্রি (Sales Invoice - MB)'),

                where:'Sales Operations > Motor Bike Sales > Sales Invoices - MB',

                summary:t(
                    'With the switch ON a bike sale starts from a Sales Enquiry. The enquirer becomes the customer, and posting the invoice makes the enquiry Matured.',
                    'সুইচ ON থাকলে বাইক বিক্রি একটি Sales Enquiry থেকে শুরু হয়। এনকোয়ারার গ্রাহক হন, এবং ইনভয়েস পোস্ট করলে এনকোয়ারি Matured হয়।'),

                steps:
                [
                    t('On Sales Invoice - MB type the phone or the name in the customer box and press Search.', 'Sales Invoice - MB-তে গ্রাহক বক্সে ফোন বা নাম লিখে Search চাপুন।'),
                    t('In Find Customer and Enquiry click the customer on the left and his Sales Enquiry on the right, then press OK.', 'Find Customer and Enquiry-তে বাঁয়ে গ্রাহক ও ডানে তার Sales Enquiry ক্লিক করে OK চাপুন।'),
                    t('Nothing found : press New Enquiry. Sales Enquiries opens; after Save you come back with the enquiry picked.', 'কিছু না পেলে : New Enquiry চাপুন। Sales Enquiries খোলে; Save-এর পরে এনকোয়ারি বাছাই অবস্থায় ফিরে আসবেন।'),
                    t('The enquirer is not a customer yet : press Complete Profile, or Another Buyer when someone else is buying.', 'এনকোয়ারার এখনো গ্রাহক নন : Complete Profile চাপুন, অথবা অন্য কেউ কিনলে Another Buyer চাপুন।'),
                    t('Save and post the invoice as usual. The enquiry becomes Matured with the sale number and the customer.', 'ইনভয়েস স্বাভাবিকভাবে Save ও পোস্ট করুন। এনকোয়ারি বিক্রির নম্বর ও গ্রাহকসহ Matured হয়।'),
                    t('See the sales each referrer brought on Enquiry Profiles > Reference Sales.', 'প্রতিটি রেফারার কোন বিক্রি এনেছেন তা Enquiry Profiles > Reference Sales-এ দেখুন।')
                ],

                controls:
                [
                    t('Search : opens Find Customer and Enquiry (Customer Profiles on the left, Enquiry Profiles on the right, each with its own search box).', 'Search : Find Customer and Enquiry খোলে (বাঁয়ে Customer Profiles, ডানে Enquiry Profiles, প্রতিটির নিজস্ব সার্চ বক্স)।'),
                    t('Enquiry row : shows Customer, Not a customer yet or Referrer. A double click brings its customer too.', 'এনকোয়ারির সারি : Customer, Not a customer yet বা Referrer দেখায়। ডাবল ক্লিকে তার গ্রাহকও আসে।'),
                    t('Customer card : the enquiry number with Change; or No enquiry found with Pick Enquiry.', 'গ্রাহক কার্ড : Change-সহ এনকোয়ারি নম্বর; অথবা Pick Enquiry-সহ No enquiry found।'),
                    t('Complete Profile : Customer Profiles opens with the enquirer\'s name, mobile and location; after saving you come back with the customer picked.', 'Complete Profile : এনকোয়ারারের নাম, মোবাইল ও লোকেশনসহ Customer Profiles খোলে; Save-এর পরে গ্রাহক বাছাই অবস্থায় ফিরে আসবেন।'),
                    t('Link Customer : on a Referrer\'s enquiry, picks the customer he brought.', 'Link Customer : Referrer-এর এনকোয়ারিতে, তিনি যে গ্রাহক এনেছেন তাকে বাছে।'),
                    t('A saved or posted invoice shows the number of its Sales Enquiry.', 'Save বা পোস্ট হওয়া ইনভয়েস তার Sales Enquiry-র নম্বর দেখায়।'),
                    t('Reference Sales : read only. Tabs This Month, This Year, All, Custom; search; Refresh, Print.', 'Reference Sales : শুধু দেখার। ট্যাব This Month, This Year, All, Custom; সার্চ; Refresh, Print।')
                ],

                rules:
                [
                    t('The link is on Sales Invoice - MB only. A quotation takes no enquiry.', 'এই সংযোগ শুধু Sales Invoice - MB-তে। কোটেশনে এনকোয়ারি লাগে না।'),
                    t('One enquiry per invoice. Only open enquiries that are on no other invoice are offered.', 'প্রতি ইনভয়েসে একটি এনকোয়ারি। শুধু অন্য কোনো ইনভয়েসে নেই এমন খোলা এনকোয়ারি দেখানো হয়।'),
                    t('A Suspended enquiry is refused : open it again with a follow-up first. A Matured one is refused too.', 'Suspended এনকোয়ারি নেওয়া যায় না : আগে ফলো-আপ দিয়ে আবার খুলুন। Matured এনকোয়ারিও নেওয়া যায় না।'),
                    t('No enquiry picked : the system makes the buyer\'s enquiry on Save, or uses his own open one.', 'এনকোয়ারি না বাছলে : Save-এ সিস্টেম ক্রেতার এনকোয়ারি তৈরি করে, অথবা তার নিজের খোলা এনকোয়ারি নেয়।'),
                    t('The enquirer is another person than the buyer : he is the Referrer. His enquiry stays open for more sales; the buyer gets his own enquiry.', 'এনকোয়ারার ক্রেতা থেকে আলাদা ব্যক্তি হলে : তিনি Referrer। তার এনকোয়ারি আরও বিক্রির জন্য খোলা থাকে; ক্রেতা নিজের এনকোয়ারি পান।'),
                    t('Post : the enquiry is Matured. It takes no edit, delete, follow-up or test ride after that.', 'পোস্ট : এনকোয়ারি Matured হয়। এরপর Edit, Delete, ফলো-আপ বা টেস্ট রাইড হয় না।'),
                    t('Invoice Cancel, or a draft deleted : the enquiry is open again with its follow-up due today.', 'ইনভয়েস Cancel, বা ড্রাফট মোছা হলে : এনকোয়ারি আবার খোলে এবং ফলো-আপ আজ পড়ে।'),
                    t('Sales Return : the enquiry stays Matured. Reference Sales marks the sale Returned or Partly Returned; a fully returned sale is not counted.', 'Sales Return : এনকোয়ারি Matured থাকে। Reference Sales বিক্রিটিকে Returned বা Partly Returned দেখায়; পুরো ফেরত বিক্রি গণনায় ধরা হয় না।'),
                    t('An invoice saved before the switch was turned ON is not posted until its Sales Enquiry is picked.', 'সুইচ ON করার আগে Save হওয়া ইনভয়েস তার Sales Enquiry না বাছা পর্যন্ত পোস্ট হয় না।')
                ],

                switches:
                [
                    t('Enquiry Configuration > Enquiry Driven Customer Setup : ON = a Sales Invoice - MB starts from a Sales Enquiry and posting it makes the enquiry Matured. OFF = sales invoices do not ask for an enquiry; Enquiry Management works on its own.', 'Enquiry Configuration > Enquiry Driven Customer Setup : ON = Sales Invoice - MB একটি Sales Enquiry থেকে শুরু হয় এবং পোস্ট করলে এনকোয়ারি Matured হয়। OFF = সেলস ইনভয়েস এনকোয়ারি চায় না; Enquiry Management আলাদাভাবে চলে।')
                ],

                posts:
                [
                    t('Nothing in accounts from the enquiry. The invoice posts as it always does.', 'এনকোয়ারি থেকে হিসাবে কিছু যায় না। ইনভয়েস আগের মতোই পোস্ট হয়।')
                ]
            },

            //===================================================
            // 5. Service Enquiries
            //===================================================
            {
                key:'service-enquiries',

                icon:'fas fa-screwdriver-wrench',

                art:'parts',

                title:t('Service Enquiries', 'সার্ভিস এনকোয়ারি (Service Enquiries)'),

                where:'Enquiry Management > Enquiry Profiles > Service Enquiries',

                inFlow:false,

                summary:t(
                    'Service bookings and spare parts requests of customers, with their follow-up calls. The number starts with ENQ-SER.',
                    'গ্রাহকদের সার্ভিস বুকিং ও স্পেয়ার পার্টসের অনুরোধ, তাদের ফলো-আপ কলসহ। নম্বর শুরু হয় ENQ-SER দিয়ে।'),

                steps:
                [
                    t('Open Service Enquiries and press Add. Choose Service or Parts at the top.', 'Service Enquiries খুলে Add চাপুন। উপরে Service বা Parts বাছুন।'),
                    t('Give the Source of Enquiry, the Service Advisor and the Enquiry Status.', 'Source of Enquiry, Service Advisor ও Enquiry Status দিন।'),
                    t('Type the Mobile and the Enquirer Name; pick the Model (and the Preferred Date for a service).', 'Mobile ও Enquirer Name লিখুন; Model বাছুন (সার্ভিস হলে Preferred Date-ও)।'),
                    t('Open Services & Parts and add the services or the parts asked for, with quantity and rate.', 'Services & Parts খুলে চাওয়া সার্ভিস বা পার্টস যোগ করুন, পরিমাণ ও রেটসহ।'),
                    t('Give the Next Follow-up Date and the Follow-up Method, then press Save.', 'Next Follow-up Date ও Follow-up Method দিয়ে Save চাপুন।'),
                    t('Log every call with the phone icon on the row, or Add follow-up on the form.', 'সারির ফোন আইকন বা ফর্মের Add follow-up দিয়ে প্রতিটি কল লগ করুন।')
                ],

                controls:
                [
                    t('Tabs : All Enquiries, Open, Due, Converted, Suspended. Buttons : Website and Sold Bikes. Chips : All, Service, Parts.', 'ট্যাব : All Enquiries, Open, Due, Converted, Suspended। বাটন : Website ও Sold Bikes। চিপ : All, Service, Parts।'),
                    t('List : Add, Refresh, Restore, History; rows Log a call, View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; সারি Log a call, View, Edit, Delete।'),
                    t('Form : Save or Update, Clear (new enquiry only), Services & Parts, back arrow.', 'ফর্ম : Save বা Update, Clear (শুধু নতুন এনকোয়ারিতে), Services & Parts, ফেরার তীর।'),
                    t('Log a call : Called by, Method, Outcome (Reached, No answer, Call back later, Visit booked, Not interested), Note, Status, Visit Date, Next Follow-up.', 'Log a call : Called by, Method, Outcome (Reached, No answer, Call back later, Visit booked, Not interested), Note, Status, Visit Date, Next Follow-up।'),
                    t('Permissions : Add needs Add; Update and Log a call need Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add-এ Add; Update ও Log a call-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('A service enquiry is made from a Service Center branch. From another branch Save is refused.', 'সার্ভিস এনকোয়ারি Service Center শাখা থেকে করা হয়। অন্য শাখা থেকে Save হয় না।'),
                    t('Service : the Model and at least one service are needed. Parts : at least one part is needed.', 'Service : Model ও কমপক্ষে একটি সার্ভিস লাগে। Parts : কমপক্ষে একটি পার্ট লাগে।'),
                    t('Only one scheduled service can be on an enquiry. Every line needs a quantity above 0.', 'এক এনকোয়ারিতে শুধু একটি শিডিউলড সার্ভিস থাকতে পারে। প্রতি লাইনে ০-র বেশি পরিমাণ লাগে।'),
                    t('The Enquiry Date cannot be in the future and stays in the month of the number. Mobile is 11 digits starting with 01.', 'Enquiry Date ভবিষ্যতের হতে পারে না এবং নম্বরের মাসের ভেতরে থাকে। Mobile ০১ দিয়ে শুরু ১১ সংখ্যার।'),
                    t('Enquiry Status : an Open status or Suspended (with a Suspend Reason). Converted is never set by hand.', 'Enquiry Status : একটি Open অবস্থা বা Suspended (Suspend Reason-সহ)। Converted কখনো হাতে করা যায় না।'),
                    t('An enquiry raised for a scheduled service becomes Converted when that service is taken on a job card and the bike is delivered.', 'শিডিউলড সার্ভিসের জন্য তৈরি এনকোয়ারি Converted হয় যখন সেই সার্ভিস জব কার্ডে নেওয়া হয় এবং বাইক ডেলিভারি হয়।'),
                    t('A Converted enquiry opens in View only : no edit, no delete, no follow-up.', 'Converted এনকোয়ারি শুধু View-তে খোলে : Edit, Delete বা ফলো-আপ নেই।'),
                    t('Due = the next follow-up is today or earlier.', 'Due = পরের ফলো-আপ আজ বা তার আগের।'),
                    t('Log a call : the first call moves the enquiry on from New; the Next Follow-up is from today within a year; the Visit Date is from today within 6 months.', 'Log a call : প্রথম কল এনকোয়ারিকে New থেকে এগিয়ে নেয়; Next Follow-up আজ থেকে এক বছরের মধ্যে; Visit Date আজ থেকে ৬ মাসের মধ্যে।'),
                    t('After the first save the Next Follow-up Date and the Follow-up Method change only by Log a call.', 'প্রথম Save-এর পরে Next Follow-up Date ও Follow-up Method শুধু Log a call দিয়ে বদলায়।')
                ],

                switches:
                [
                    t('Enquiry Configuration > Call Note Required (Service Enquiries) : ON = a call needs a short note (not for No answer). OFF = a call may be logged without a note.', 'Enquiry Configuration > Call Note Required (Service Enquiries) : ON = কলে ছোট নোট লাগে (No answer-এ নয়)। OFF = নোট ছাড়াই কল লগ করা যায়।')
                ],

                posts:
                [
                    t('Nothing in accounts. The rates on the enquiry are an estimate only.', 'হিসাবে কিছু যায় না। এনকোয়ারির রেট শুধু একটি আনুমানিক হিসাব।')
                ]
            },

            //===================================================
            // 6. Sold Bikes (service schedule reminders)
            //===================================================
            {
                key:'sold-bikes',

                icon:'fas fa-calendar-days',

                art:'catalog',

                title:t('Sold Bikes', 'বিক্রি হওয়া বাইক (Sold Bikes)'),

                where:'Enquiry Management > Enquiry Profiles > Service Enquiries > Sold Bikes',

                inFlow:false,

                summary:t(
                    'The bikes sold by the company and their service schedule. When a service comes due the system raises its Service Enquiry for follow-up.',
                    'কোম্পানির বিক্রি করা বাইক ও তাদের সার্ভিস শিডিউল। সার্ভিসের সময় হলে সিস্টেম ফলো-আপের জন্য তার Service Enquiry তৈরি করে।'),

                steps:
                [
                    t('A bike sold on Sales Invoice - MB comes here by itself when the invoice is posted.', 'Sales Invoice - MB-তে বিক্রি হওয়া বাইক ইনভয়েস পোস্ট হলে নিজে থেকেই এখানে আসে।'),
                    t('For a bike sold before the software : press Sold Bikes on Service Enquiries, then Add.', 'সফটওয়্যারের আগে বিক্রি হওয়া বাইকের জন্য : Service Enquiries-এ Sold Bikes চেপে Add চাপুন।'),
                    t('Give the Chassis No, the Model, the Sale Date, the Mobile and the Customer Name.', 'Chassis No, Model, Sale Date, Mobile ও Customer Name দিন।'),
                    t('Check the Service Schedule. For a service already taken give Taken On and Taken KM, then press Save.', 'Service Schedule দেখে নিন। আগে নেওয়া সার্ভিসের Taken On ও Taken KM দিয়ে Save চাপুন।')
                ],

                controls:
                [
                    t('Sold Bikes button : the count is the bikes whose next service is due now. Chips : All, Due, Upcoming, Missed, Completed, Stopped.', 'Sold Bikes বাটন : সংখ্যাটি হলো যেসব বাইকের পরের সার্ভিস এখন প্রাপ্য। চিপ : All, Due, Upcoming, Missed, Completed, Stopped।'),
                    t('In this view Add, Restore, History and the rows View, Edit, Delete work on the bikes.', 'এই ভিউতে Add, Restore, History এবং সারির View, Edit, Delete বাইকের ওপর কাজ করে।'),
                    t('Service Schedule table : Service, Due Date, Last Day, Due KM, Status, Taken On, Taken KM, Skip, Note.', 'Service Schedule টেবিল : Service, Due Date, Last Day, Due KM, Status, Taken On, Taken KM, Skip, Note।'),
                    t('Skip : the service is not taken and not wanted; no reminder is raised for it.', 'Skip : সার্ভিস নেওয়া হয়নি এবং চাওয়াও হয়নি; এর জন্য রিমাইন্ডার তৈরি হয় না।')
                ],

                rules:
                [
                    t('The schedule comes from the Service Policy of the bike\'s brand. Adding a bike by hand needs an active Service Policy for the brand.', 'শিডিউল আসে বাইকের ব্র্যান্ডের Service Policy থেকে। হাতে বাইক যোগ করতে ব্র্যান্ডের সক্রিয় Service Policy লাগে।'),
                    t('A bike from a sale : the chassis, the model and the sale date are locked. Open it only to correct data or to stop the reminders (Inactive).', 'বিক্রি থেকে আসা বাইক : চেসিস, মডেল ও বিক্রির তারিখ লক থাকে। শুধু তথ্য ঠিক করতে বা রিমাইন্ডার বন্ধ করতে (Inactive) খুলুন।'),
                    t('Delete : only a bike added by hand. A bike from a sale is not deleted : set it Inactive.', 'Delete : শুধু হাতে যোগ করা বাইক। বিক্রি থেকে আসা বাইক মোছা যায় না : Inactive করুন।'),
                    t('The Chassis No is at least 5 characters and one chassis is listed once.', 'Chassis No কমপক্ষে ৫ অক্ষরের এবং একটি চেসিস একবারই তালিকায় থাকে।'),
                    t('The Sale Date cannot be in the future or more than 20 years ago.', 'Sale Date ভবিষ্যতের বা ২০ বছরের বেশি আগের হতে পারে না।'),
                    t('A service taken through a job card is not changed here.', 'জব কার্ডের মাধ্যমে নেওয়া সার্ভিস এখানে বদলানো যায় না।'),
                    t('Taken dates must follow the order of the services, cannot be in the future and cannot be before the sale date.', 'Taken তারিখ সার্ভিসের ক্রম অনুযায়ী হতে হবে, ভবিষ্যতের হতে পারে না এবং বিক্রির তারিখের আগে হতে পারে না।'),
                    t('A due service raises a Service Enquiry with no advisor, or is added to the open service enquiry of the same mobile.', 'প্রাপ্য সার্ভিস অ্যাডভাইজার ছাড়া একটি Service Enquiry তৈরি করে, অথবা একই মোবাইলের খোলা সার্ভিস এনকোয়ারিতে যোগ হয়।'),
                    t('A bike with a raised enquiry still open gets no second one.', 'তৈরি হওয়া এনকোয়ারি খোলা থাকলে সেই বাইকের জন্য দ্বিতীয়টি তৈরি হয় না।')
                ],

                switches:
                [
                    t('Enquiry Configuration > Service Reminder Lead Days : ON = the Service Enquiry is raised this many days before the due date (7 at first). OFF = it is raised on the due date.', 'Enquiry Configuration > Service Reminder Lead Days : ON = প্রাপ্য তারিখের এত দিন আগে Service Enquiry তৈরি হয় (শুরুতে ৭)। OFF = প্রাপ্য তারিখেই তৈরি হয়।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু যায় না।')
                ]
            },

            //===================================================
            // 7. Service Appointments
            //===================================================
            {
                key:'service-appointments',

                icon:'fas fa-calendar-check',

                art:'workspace',

                title:t('Service Appointments', 'সার্ভিস অ্যাপয়েন্টমেন্ট (Service Appointments)'),

                where:'Enquiry Management > Follow-ups & Appointments > Service Appointments',

                inFlow:false,

                summary:t(
                    'A workshop visit is booked for an open Service enquiry in a time slot of the day, then marked Confirmed, Arrived, No-show or Cancelled.',
                    'খোলা Service এনকোয়ারির জন্য দিনের একটি টাইম স্লটে ওয়ার্কশপ ভিজিট বুক হয়, তারপর Confirmed, Arrived, No-show বা Cancelled চিহ্নিত হয়।'),

                steps:
                [
                    t('Open Service Appointments and press Add.', 'Service Appointments খুলে Add চাপুন।'),
                    t('Pick the Service Enquiry, the Date and a Time Slot.', 'Service Enquiry, Date ও একটি Time Slot বাছুন।'),
                    t('Pick the Service Advisor, write a Note and press Save. The appointment is Booked.', 'Service Advisor বাছুন, Note লিখুন এবং Save চাপুন। অ্যাপয়েন্টমেন্ট Booked হয়।'),
                    t('Later open it with Edit and set the Status : Confirmed, then Arrived, No-show or Cancelled.', 'পরে Edit দিয়ে খুলে Status দিন : Confirmed, তারপর Arrived, No-show বা Cancelled।')
                ],

                controls:
                [
                    t('Tabs : Upcoming, Today, Past, All. Filters : All Status and Branch (My Branch, All Branches).', 'ট্যাব : Upcoming, Today, Past, All। ফিল্টার : All Status ও Branch (My Branch, All Branches)।'),
                    t('List : Add, Refresh, Restore, Board, History; rows Open the day on the board, Open the service enquiry, View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, Board, History; সারি Open the day on the board, Open the service enquiry, View, Edit, Delete।'),
                    t('Form : Save or Update, Clear, Board; boxes Date, Time Slot, Service Advisor, Status, Cancel Reason, Note.', 'ফর্ম : Save বা Update, Clear, Board; বক্স Date, Time Slot, Service Advisor, Status, Cancel Reason, Note।'),
                    t('Permissions : Add needs Add; Update needs Update; Delete needs Delete; Restore needs Restore. On the Board, booking and changes need Update on Service Enquiries.', 'অনুমতি : Add-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে। Board-এ বুকিং ও পরিবর্তনে Service Enquiries-এর Update লাগে।')
                ],

                rules:
                [
                    t('Appointments are for Service enquiries only : a Parts enquiry is refused. The enquiry must be open, not Converted and not Suspended.', 'অ্যাপয়েন্টমেন্ট শুধু Service এনকোয়ারির জন্য : Parts এনকোয়ারি নেওয়া হয় না। এনকোয়ারি খোলা থাকতে হবে, Converted বা Suspended নয়।'),
                    t('One live appointment (Booked or Confirmed) per enquiry.', 'প্রতি এনকোয়ারিতে একটি চালু অ্যাপয়েন্টমেন্ট (Booked বা Confirmed)।'),
                    t('The date is today or later. The slots come from the default Service Appointment time slot of Enquiry Settings.', 'তারিখ আজ বা পরের। স্লট আসে Enquiry Settings-এর ডিফল্ট Service Appointment টাইম স্লট থেকে।'),
                    t('Booking or moving sets the enquiry\'s visit date and writes Visit booked in its call history.', 'বুক বা সরালে এনকোয়ারির ভিজিটের তারিখ বসে এবং কল ইতিহাসে Visit booked লেখা হয়।'),
                    t('A new date or slot moves a live appointment and makes it Booked again.', 'নতুন তারিখ বা স্লট চালু অ্যাপয়েন্টমেন্টকে সরায় এবং আবার Booked করে।'),
                    t('Arrived and No-show can be marked only on the appointment date or later. Cancelled needs a Cancel Reason.', 'Arrived ও No-show শুধু অ্যাপয়েন্টমেন্টের তারিখে বা পরে দেওয়া যায়। Cancelled-এ Cancel Reason লাগে।'),
                    t('No-show or Cancelled : the enquiry\'s follow-up is due today.', 'No-show বা Cancelled : এনকোয়ারির ফলো-আপ আজ পড়ে।'),
                    t('A closed appointment (Arrived, No-show, Cancelled) : only the Service Advisor and the Note can change.', 'বন্ধ অ্যাপয়েন্টমেন্ট (Arrived, No-show, Cancelled) : শুধু Service Advisor ও Note বদলানো যায়।'),
                    t('Delete : closed appointments only; cancel a live one first. Restore brings back the most recently deleted one.', 'Delete : শুধু বন্ধ অ্যাপয়েন্টমেন্ট; চালুটি আগে Cancel করুন। Restore সর্বশেষ মোছাটি ফিরিয়ে আনে।')
                ],

                switches:
                [
                    t('Enquiry Configuration > Allow Appointment Overbooking : ON = a full slot can still be booked after a warning. OFF = a full slot is refused; pick another slot.', 'Enquiry Configuration > Allow Appointment Overbooking : ON = সতর্কবার্তার পরে ভরা স্লটেও বুক করা যায়। OFF = ভরা স্লট নেওয়া যায় না; অন্য স্লট বাছুন।'),
                    t('Enquiry Configuration > Appointment Booking Window : ON = an appointment can be booked up to this many days ahead (180 at first). OFF = up to a year ahead.', 'Enquiry Configuration > Appointment Booking Window : ON = এত দিন আগে পর্যন্ত অ্যাপয়েন্টমেন্ট বুক করা যায় (শুরুতে ১৮০)। OFF = এক বছর আগে পর্যন্ত।'),
                    t('Enquiry Configuration > Follow-up Before the Visit : ON = booking or moving sets the next follow-up this many days before the visit (1 at first; today at the earliest). OFF = the next follow-up is left as it is.', 'Enquiry Configuration > Follow-up Before the Visit : ON = বুক বা সরালে পরের ফলো-আপ ভিজিটের এত দিন আগে বসে (শুরুতে ১; সবচেয়ে আগে আজ)। OFF = পরের ফলো-আপ যেমন আছে তেমন থাকে।'),
                    t('Enquiry Configuration > Website Service Booking : ON = the website shows the free service times and books the one picked. OFF = the website shows no times; staff book the appointment.', 'Enquiry Configuration > Website Service Booking : ON = ওয়েবসাইট খালি সার্ভিসের সময় দেখায় এবং বাছাই করা সময় বুক করে। OFF = ওয়েবসাইট কোনো সময় দেখায় না; কর্মীরা অ্যাপয়েন্টমেন্ট বুক করেন।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু যায় না।')
                ]
            },

            //===================================================
            // 8. Enquiry Settings
            //===================================================
            {
                key:'enquiry-settings',

                icon:'fas fa-sliders',

                art:'palette',

                title:t('Enquiry Settings', 'এনকোয়ারি সেটিংস (Enquiry Settings)'),

                where:'Enquiry Management > Enquiry Setup > Enquiry Settings',

                inFlow:false,

                summary:t(
                    'The lists the enquiry pages pick from : sources, statuses, interest levels, follow-up methods, suspend reasons and time slots.',
                    'এনকোয়ারি পেজগুলো যে তালিকা থেকে বাছে : সোর্স, অবস্থা, ইন্টারেস্ট লেভেল, ফলো-আপ মেথড, সাসপেন্ড কারণ ও টাইম স্লট।'),

                steps:
                [
                    t('Open Enquiry Settings and pick the tab of the list.', 'Enquiry Settings খুলে তালিকার ট্যাব বাছুন।'),
                    t('Press Add. The form opens on the right; the Code is made by itself.', 'Add চাপুন। ডানে ফর্ম খোলে; Code নিজে থেকে তৈরি হয়।'),
                    t('Give the Name and the Display Order. A status takes a Stage and a Colour Code; an interest level a Colour Code and Days From / Days To.', 'Name ও Display Order দিন। অবস্থায় Stage ও Colour Code; ইন্টারেস্ট লেভেলে Colour Code এবং Days From / Days To লাগে।'),
                    t('For a time slot pick Used For, the Time Interval, the Bookings per Slot, the Start Time and End Time, and the lunch break.', 'টাইম স্লটে Used For, Time Interval, Bookings per Slot, Start Time ও End Time এবং লাঞ্চ বিরতি বাছুন।'),
                    t('Set Default and Status, then press Save.', 'Default ও Status দিয়ে Save চাপুন।')
                ],

                controls:
                [
                    t('Tabs : Source of Enquiry, Enquiry Status, Interest Levels, Follow-up Methods, Suspend Reasons, Time Slots.', 'ট্যাব : Source of Enquiry, Enquiry Status, Interest Levels, Follow-up Methods, Suspend Reasons, Time Slots।'),
                    t('List : Add, Refresh, Restore, History; rows View, Edit, Delete. Delete and Restore act on the tab that is open.', 'তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete। Delete ও Restore খোলা ট্যাবের ওপর কাজ করে।'),
                    t('Form : Save or Update, Clear.', 'ফর্ম : Save বা Update, Clear।'),
                    t('Permissions : Add needs Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('The Name is required and unique inside its list.', 'Name আবশ্যক এবং নিজের তালিকার ভেতরে আলাদা হতে হবে।'),
                    t('Stage of a status : Open, Won or Suspended. The system statuses (New, Won, Suspended) are not deleted or made Inactive and keep their Stage; they can be renamed.', 'অবস্থার Stage : Open, Won বা Suspended। সিস্টেম অবস্থা (New, Won, Suspended) মোছা বা Inactive করা যায় না এবং তাদের Stage বদলায় না; নাম বদলানো যায়।'),
                    t('Interest Levels : Days From is 0 or more; Days To is not less than Days From, or empty for "and more". The day ranges may not overlap.', 'Interest Levels : Days From ০ বা তার বেশি; Days To, Days From-এর কম নয়, অথবা "এবং তার বেশি" বোঝাতে খালি। দিনের পরিসর একটির ওপর আরেকটি পড়তে পারে না।'),
                    t('An interest level with no days is chosen by hand only.', 'দিন ছাড়া ইন্টারেস্ট লেভেল শুধু হাতে বাছা হয়।'),
                    t('One Default per list. A default row must be Active; it is not deleted until another default is set.', 'প্রতি তালিকায় একটি Default। ডিফল্ট সারি Active থাকতে হবে; অন্য ডিফল্ট না দেওয়া পর্যন্ত তা মোছা যায় না।'),
                    t('Time Slots : Used For is Service Appointment or Test Ride and is locked after saving. One default per page : the page books with it.', 'Time Slots : Used For হলো Service Appointment বা Test Ride এবং Save-এর পরে লক থাকে। প্রতি পেজে একটি ডিফল্ট : পেজ সেটি দিয়েই বুক করে।'),
                    t('Time Interval is 15, 30, 45 or 60 minutes. Bookings per Slot is from 1 to 20.', 'Time Interval ১৫, ৩০, ৪৫ বা ৬০ মিনিট। Bookings per Slot ১ থেকে ২০।'),
                    t('End Time is after Start Time. The lunch break is inside the working hours; give both Lunch From and Lunch To, or neither.', 'End Time, Start Time-এর পরে। লাঞ্চ বিরতি কাজের সময়ের ভেতরে; Lunch From ও Lunch To দুটিই দিন, অথবা কোনোটিই নয়।'),
                    t('With no default Test Ride or Service Appointment time slot, that page cannot book.', 'ডিফল্ট Test Ride বা Service Appointment টাইম স্লট না থাকলে সেই পেজ বুক করতে পারে না।')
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
            // 9. Enquiry Dashboard
            //===================================================
            {
                key:'enquiry-dashboard',

                icon:'fas fa-chart-pie',

                art:'ledger',

                title:t('Enquiry Dashboard', 'এনকোয়ারি ড্যাশবোর্ড (Enquiry Dashboard)'),

                where:'Enquiry Management > Enquiry Profiles > Enquiry Dashboard',

                inFlow:false,

                summary:t(
                    'Sales and service enquiries at a glance for a period, a branch and an executive. Read only.',
                    'একটি সময়, একটি শাখা ও একজন এক্সিকিউটিভের সেলস ও সার্ভিস এনকোয়ারি এক নজরে। শুধু দেখার।'),

                steps:
                [
                    t('Open Enquiry Dashboard and pick the period.', 'Enquiry Dashboard খুলে সময় বাছুন।'),
                    t('Pick the branch and the executive if needed.', 'প্রয়োজনে শাখা ও এক্সিকিউটিভ বাছুন।'),
                    t('Click a figure or a line of Today\'s Agenda to open its list or record.', 'কোনো সংখ্যা বা Today\'s Agenda-র লাইনে ক্লিক করে তার তালিকা বা রেকর্ড খুলুন।')
                ],

                controls:
                [
                    t('Tabs : This Month, Last 30 Days, This Year, Custom (From, To). Filters : All Branches, All Executives. Refresh.', 'ট্যাব : This Month, Last 30 Days, This Year, Custom (From, To)। ফিল্টার : All Branches, All Executives। Refresh।'),
                    t('Panels : Sales Funnel, Source of Sales Enquiries, Open Enquiries by Interest, Top Models Asked, Today\'s Agenda, Lost Reasons, Executives.', 'প্যানেল : Sales Funnel, Source of Sales Enquiries, Open Enquiries by Interest, Top Models Asked, Today\'s Agenda, Lost Reasons, Executives।'),
                    t('The headline figures open Sales Enquiries, Service Enquiries, Test Rides and Service Appointments.', 'প্রধান সংখ্যাগুলো Sales Enquiries, Service Enquiries, Test Rides ও Service Appointments খোলে।')
                ],

                rules:
                [
                    t('The period goes by the enquiry date.', 'সময় ধরা হয় এনকোয়ারির তারিখ অনুযায়ী।'),
                    t('Follow-ups due and today\'s test rides and appointments are figures of now, whatever the period.', 'প্রাপ্য ফলো-আপ এবং আজকের টেস্ট রাইড ও অ্যাপয়েন্টমেন্ট বর্তমানের সংখ্যা, সময় যা-ই হোক।'),
                    t('Nothing is added, edited or deleted here.', 'এখানে কিছু যোগ, Edit বা Delete হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing : it is a view.', 'কিছু নয় : এটি শুধু দেখার।')
                ]
            }
        ]
    };
