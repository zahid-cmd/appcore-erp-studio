//===============================================================
// Operation Guideline : Human Resource Management (MOD-005)
//
// Written from the rules of Department, Designation, Shifts,
// Holidays, Leave Types, Salary Heads, Salary Structures, Overtime
// Structures, Bonus Structures, Leave Encashment Policies,
// Employee Profiles, Employee Movements, Daily Attendance,
// Monthly Attendance, Leave Applications, Salary Advances, Salary
// Sheets, Overtime Sheets, Festival Bonus, Leave Encashments,
// Payroll Payments, the Provident Fund pages and the two report
// pages, as they stood on 2026-12-25. When a rule or a switch of
// these pages changes, change its line here too.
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


export const HUMAN_RESOURCE_MANAGEMENT_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-005',

        title:t('Human Resource Management', 'মানবসম্পদ ব্যবস্থাপনা'),

        intro:t(
            'The staff of the company : departments, designations, working hours and pay rules are set up once, then each employee gets a profile. Every month the attendance and the leave are kept, the salary sheet is made, posted and paid. After the flow come advances, movements, bonus, leave encashment, the provident fund and the reports.',
            'কোম্পানির কর্মী : ডিপার্টমেন্ট, পদবি, কাজের সময় ও বেতনের নিয়ম একবার সেটআপ হয়, তারপর প্রতি কর্মীর প্রোফাইল তৈরি হয়। প্রতি মাসে হাজিরা ও ছুটি রাখা হয়, স্যালারি শিট তৈরি, পোস্ট ও পরিশোধ হয়। ধারার পরে আছে অগ্রিম, মুভমেন্ট, বোনাস, ছুটি নগদায়ন, প্রভিডেন্ট ফান্ড ও রিপোর্ট।'),

        operations:
        [
            //===================================================
            // 1. Department and Designation
            //===================================================
            {
                key:'departments-designations',

                icon:'fas fa-sitemap',

                art:'wings',

                title:t('Department and Designation', 'ডিপার্টমেন্ট ও পদবি (Department, Designation)'),

                where:'Human Resource Management > Human Resource Setup > Department / Designation',

                summary:t(
                    'The departments of the company, each under a wing, and the job titles. Every employee has one department and one designation.',
                    'কোম্পানির ডিপার্টমেন্ট, প্রতিটি একটি উইং-এর অধীনে, এবং পদবিগুলো। প্রতি কর্মীর একটি ডিপার্টমেন্ট ও একটি পদবি থাকে।'),

                steps:
                [
                    t('Open Department and press Add.', 'Department খুলে Add চাপুন।'),
                    t('Give the Department Name and the Short Name, pick the Wing and press Save.', 'Department Name ও Short Name দিন, Wing বেছে Save চাপুন।'),
                    t('Open Designation and press Add. Give the Designation Name and the Short Name.', 'Designation খুলে Add চাপুন। Designation Name ও Short Name দিন।'),
                    t('Pick the Department of the designation, or leave All Departments.', 'পদবির Department বাছুন, অথবা All Departments রাখুন।'),
                    t('For a workshop job tick Service Engineer, Foreman or Technician, then press Save.', 'ওয়ার্কশপের পদ হলে Service Engineer, Foreman বা Technician টিক দিয়ে Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; search; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; সার্চ; সারি View, Edit, Delete।'),
                    t('Department list : filter All Wings.', 'Department তালিকা : ফিল্টার All Wings।'),
                    t('Form : Code (made by the system), name, Short Name, Status, Remarks; Save or Update.', 'ফর্ম : Code (সিস্টেম তৈরি করে), নাম, Short Name, Status, Remarks; Save বা Update।'),
                    t('Workshop Role : the ticks Service Engineer, Foreman and Technician on the Designation form.', 'Workshop Role : Designation ফর্মে Service Engineer, Foreman ও Technician টিক।')
                ],

                rules:
                [
                    t('A department needs a wing : without it the save is refused ("Wing is required.").', 'ডিপার্টমেন্টে উইং লাগবেই : না দিলে Save হয় না ("Wing is required.")।'),
                    t('The wings are Head Office, Sales Center, Service Center, Accessory Shop and Resale & Exchange.', 'উইংগুলো হলো Head Office, Sales Center, Service Center, Accessory Shop ও Resale & Exchange।'),
                    t('An operation page offers the employees of the departments of its own wing, with the Head Office people.', 'অপারেশন পেজ নিজের উইং-এর ডিপার্টমেন্টের কর্মী এবং Head Office-এর কর্মী দেখায়।'),
                    t('The name is required on both pages.', 'দুই পেজেই নাম দিতে হবে।'),
                    t('Designation follows the department : on the Employee Profile only the designations of the chosen department and those of All Departments are offered.', 'পদবি ডিপার্টমেন্ট অনুসরণ করে : Employee Profile-এ শুধু বাছাই করা ডিপার্টমেন্টের এবং All Departments-এর পদবি আসে।'),
                    t('Assign Job Card offers a person in the Service Engineer, Foreman or Technician box only when the designation has that tick. One designation can have more than one tick.', 'Assign Job Card-এ Service Engineer, Foreman বা Technician বক্সে শুধু সেই টিক থাকা পদবির কর্মী আসে। এক পদবিতে একাধিক টিক থাকতে পারে।'),
                    t('A department or designation no longer used : make it Inactive, it stays on the old records.', 'আর ব্যবহার না হওয়া ডিপার্টমেন্ট বা পদবি : Inactive করুন, পুরোনো রেকর্ডে তা থেকে যায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts : it is setup.', 'হিসাবে কিছু নয় : এটি সেটআপ।')
                ]
            },

            //===================================================
            // 2. Shifts, Holidays, Leave Types
            //===================================================
            {
                key:'shifts-holidays-leave-types',

                icon:'fas fa-business-time',

                art:'financial-years',

                title:t('Shifts, Holidays and Leave Types', 'শিফট, ছুটির দিন ও ছুটির ধরন (Shifts, Holidays, Leave Types)'),

                where:'Human Resource Management > Human Resource Setup > Shifts / Holidays / Leave Types',

                summary:t(
                    'The working hours, the weekly and public holidays and the kinds of leave. Attendance, leave and payroll read them. Codes start with SFT, HOL and LVT.',
                    'কাজের সময়, সাপ্তাহিক ও সরকারি ছুটি এবং ছুটির ধরন। হাজিরা, ছুটি ও বেতন এগুলো থেকে হিসাব হয়। কোড শুরু হয় SFT, HOL ও LVT দিয়ে।'),

                steps:
                [
                    t('Shifts : press Add, give the Shift Name, Start Time, End Time, Grace Time and Break, then Save.', 'Shifts : Add চেপে Shift Name, Start Time, End Time, Grace Time ও Break দিন, তারপর Save।'),
                    t('Holidays > Weekly Holidays : press Edit, tick the weekly holiday days and press Update.', 'Holidays > Weekly Holidays : Edit চেপে সাপ্তাহিক ছুটির দিনগুলো টিক দিন এবং Update চাপুন।'),
                    t('Holidays > Public Holidays : press Add, give the Holiday Name, Holiday Type, From Date and To Date, then Save.', 'Holidays > Public Holidays : Add চেপে Holiday Name, Holiday Type, From Date ও To Date দিন, তারপর Save।'),
                    t('Leave Types : press Add, give the Leave Name, Short Name and Days per Year, set Paid Leave, then Save.', 'Leave Types : Add চেপে Leave Name, Short Name ও Days per Year দিন, Paid Leave ঠিক করুন, তারপর Save।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filter All Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status; সারি View, Edit, Delete।'),
                    t('Holidays : tabs Weekly Holidays and Public Holidays; filter All Years.', 'Holidays : ট্যাব Weekly Holidays ও Public Holidays; ফিল্টার All Years।'),
                    t('Weekly Holidays : one record only, with Edit, then Update and Undo. No Add, no Delete.', 'Weekly Holidays : একটিই রেকর্ড, Edit, তারপর Update ও Undo। Add বা Delete নেই।'),
                    t('Holiday Type : Public, Festival or Company.', 'Holiday Type : Public, Festival বা Company।'),
                    t('Leave Types : Applies To (All Employees, Male Only, Female Only), Paid Leave, Carry Forward.', 'Leave Types : Applies To (All Employees, Male Only, Female Only), Paid Leave, Carry Forward।'),
                    t('Permissions : Add needs Add; Update needs Update; Delete needs Delete; Restore needs Restore. Weekly Holidays uses the permissions of Holidays.', 'অনুমতি : Add-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে। Weekly Holidays-এ Holidays পেজের অনুমতি চলে।')
                ],

                rules:
                [
                    t('The name must be unique on each page.', 'প্রতি পেজে নাম আলাদা হতে হবে।'),
                    t('Shift : Start Time and End Time cannot be the same. An End Time before the Start Time is a night shift.', 'শিফট : Start Time ও End Time এক হতে পারে না। Start Time-এর আগের End Time মানে নাইট শিফট।'),
                    t('Shift : Grace Time is 0 to 180 minutes, Break is 0 to 240 minutes and shorter than the shift.', 'শিফট : Grace Time ০ থেকে ১৮০ মিনিট, Break ০ থেকে ২৪০ মিনিট এবং শিফটের চেয়ে ছোট।'),
                    t('A shift used by employees is not deleted : move them to another shift first, or make it Inactive.', 'কর্মীর ব্যবহৃত শিফট মোছা যায় না : আগে তাদের অন্য শিফটে নিন, অথবা Inactive করুন।'),
                    t('Weekly holiday : the week needs at least one working day. It is for every employee unless the Employee Profile has its own.', 'সাপ্তাহিক ছুটি : সপ্তাহে কমপক্ষে একটি কর্মদিবস থাকতে হবে। Employee Profile-এ আলাদা না থাকলে এটি সব কর্মীর জন্য।'),
                    t('Holiday : To Date cannot be before From Date; at most 60 days; two holidays cannot share a date.', 'ছুটির দিন : To Date, From Date-এর আগে হতে পারে না; সর্বোচ্চ ৬০ দিন; দুটি ছুটি একই তারিখে পড়তে পারে না।'),
                    t('A holiday and a weekly holiday are paid days and never counted as absence.', 'ছুটির দিন ও সাপ্তাহিক ছুটি বেতনসহ দিন, কখনো অনুপস্থিতি ধরা হয় না।'),
                    t('Leave type : the Short Name is required and unique. Days per Year is 0 to 366 (0 = no limit).', 'ছুটির ধরন : Short Name লাগবে এবং আলাদা হতে হবে। Days per Year ০ থেকে ৩৬৬ (০ = সীমা নেই)।'),
                    t('Paid Leave off : the leave days are cut from the salary.', 'Paid Leave বন্ধ : ছুটির দিনগুলো বেতন থেকে কাটা যায়।'),
                    t('The leave year is the financial year.', 'ছুটির বছর হলো অর্থবছর (Financial Year)।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts : it is setup.', 'হিসাবে কিছু নয় : এটি সেটআপ।')
                ]
            },

            //===================================================
            // 3. Pay rules
            //===================================================
            {
                key:'pay-structures',

                icon:'fas fa-money-bill-wave',

                art:'terms',

                title:t('Salary Heads and Pay Structures', 'স্যালারি হেড ও বেতন কাঠামো (Salary Heads, Structures)'),

                where:'Human Resource Management > Human Resource Setup > Salary Heads / Salary Structures / Overtime Structures / Bonus Structures / Leave Encashment Policies',

                summary:t(
                    'The pay rules : the heads of a salary, how a gross salary is split, how overtime, festival bonus and leave encashment are worked out. Codes start with SLH, SST, OTS, BNS and LEP.',
                    'বেতনের নিয়ম : বেতনের হেড, গ্রস বেতন কীভাবে ভাগ হয়, ওভারটাইম, উৎসব বোনাস ও ছুটি নগদায়ন কীভাবে হিসাব হয়। কোড শুরু হয় SLH, SST, OTS, BNS ও LEP দিয়ে।'),

                steps:
                [
                    t('Salary Heads : press Add, give the Head Name and the Head Type (Earning or Deduction), then Save.', 'Salary Heads : Add চেপে Head Name ও Head Type (Earning বা Deduction) দিন, তারপর Save।'),
                    t('Salary Structures : press Add, type the percent of each earning, then each deduction as Fixed Tk, % of Gross or % of Basic, and Save.', 'Salary Structures : Add চেপে প্রতি আয়ের শতাংশ দিন, তারপর প্রতি কর্তন Fixed Tk, % of Gross বা % of Basic হিসেবে দিন এবং Save করুন।'),
                    t('Overtime Structures : press Add, pick Rate on, set Extra hours and Extra days with their multipliers, and Save.', 'Overtime Structures : Add চেপে Rate on বাছুন, Extra hours ও Extra days এবং তাদের Multiplier ঠিক করে Save করুন।'),
                    t('Bonus Structures : press Add, pick Bonus On and Service Counted From, add the service slabs, and Save.', 'Bonus Structures : Add চেপে Bonus On ও Service Counted From বাছুন, সার্ভিস স্ল্যাব যোগ করে Save করুন।'),
                    t('Leave Encashment Policies : press Add, pick Day Rate On, give the days and tick the leave types, and Save.', 'Leave Encashment Policies : Add চেপে Day Rate On বাছুন, দিনগুলো দিন, ছুটির ধরন টিক দিয়ে Save করুন।')
                ],

                controls:
                [
                    t('Lists : Add, Refresh, Restore, History; status filter; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; অবস্থার ফিল্টার; সারি View, Edit, Delete।'),
                    t('Default structure / Default policy : the tick that makes one record the default.', 'Default structure / Default policy : যে টিক একটি রেকর্ডকে ডিফল্ট করে।'),
                    t('Salary Heads : Payable Ledger (salary sheet posting) on a deduction head; Falls with unpaid days.', 'Salary Heads : কর্তন হেডে Payable Ledger (salary sheet posting); Falls with unpaid days।'),
                    t('Salary Structures : the button that gives Basic Salary what is left of the 100 %; an example gross salary shows the amounts.', 'Salary Structures : ১০০ %-এর বাকি অংশ Basic Salary-তে দেওয়ার বোতাম; একটি উদাহরণ গ্রস বেতনে অঙ্ক দেখায়।'),
                    t('Bonus Structures and Leave Encashment Policies : Confirmed employees only, Active; the policy also has Only after the leave year ends.', 'Bonus Structures ও Leave Encashment Policies : Confirmed employees only, Active; পলিসিতে আরও আছে Only after the leave year ends।')
                ],

                rules:
                [
                    t('The names of salary, overtime and bonus structures and of encashment policies are made by the system from the code.', 'স্যালারি, ওভারটাইম ও বোনাস স্ট্রাকচার এবং এনক্যাশমেন্ট পলিসির নাম সিস্টেম কোড থেকে তৈরি করে।'),
                    t('Payroll heads (Overtime, Absence, Late, Advance / Loan) are worked out by payroll : only their name, order and remarks change, and they are not deleted or made Inactive.', 'Payroll হেড (Overtime, Absence, Late, Advance / Loan) পেরোল নিজে হিসাব করে : শুধু নাম, ক্রম ও Remarks বদলায়, মোছা বা Inactive করা যায় না।'),
                    t('A salary head on a salary structure or on an employee is not deleted : remove it there first, or make it Inactive.', 'স্যালারি স্ট্রাকচারে বা কর্মীতে থাকা হেড মোছা যায় না : আগে সেখান থেকে সরান, অথবা Inactive করুন।'),
                    t('Salary structure : the earnings must add up to exactly 100 % of the gross salary.', 'স্যালারি স্ট্রাকচার : আয়গুলোর যোগফল গ্রস বেতনের ঠিক ১০০ % হতে হবে।'),
                    t('Salary structure : the deductions cannot be more than 100 % of the gross; a deduction on % of Basic needs a percent on Basic Salary.', 'স্যালারি স্ট্রাকচার : কর্তন গ্রসের ১০০ %-এর বেশি হতে পারে না; % of Basic কর্তনে Basic Salary-র শতাংশ থাকতে হবে।'),
                    t('Saving a salary structure works the salary out again for every employee on it.', 'স্যালারি স্ট্রাকচার Save করলে তার সব কর্মীর বেতন আবার হিসাব হয়।'),
                    t('Overtime structure : Extra hours or Extra days must be on; a multiplier is more than 0 and no more than 10; Days in the Month is 1 to 31.', 'ওভারটাইম স্ট্রাকচার : Extra hours বা Extra days চালু থাকতে হবে; Multiplier ০-র বেশি ও ১০-এর মধ্যে; Days in the Month ১ থেকে ৩১।'),
                    t('Overtime : the hours a day are the working hours of the shift of the employee, not typed.', 'ওভারটাইম : দিনের ঘণ্টা কর্মীর শিফটের কাজের ঘণ্টা, লিখতে হয় না।'),
                    t('Bonus structure : at least one slab; months of service 0 to 600; two slabs cannot start at the same months. Below the first slab there is no bonus.', 'বোনাস স্ট্রাকচার : কমপক্ষে একটি স্ল্যাব; সার্ভিস মাস ০ থেকে ৬০০; দুটি স্ল্যাব একই মাসে শুরু হতে পারে না। প্রথম স্ল্যাবের নিচে বোনাস নেই।'),
                    t('Encashment policy : tick at least one leave type. Leave without pay and maternity leave are never encashed.', 'এনক্যাশমেন্ট পলিসি : কমপক্ষে একটি ছুটির ধরন টিক দিন। বিনা বেতনের ছুটি ও মাতৃত্বকালীন ছুটি কখনো নগদায়ন হয় না।'),
                    t('The Default applies to every employee whose Employee Profile names no other. The employees of an Inactive bonus structure or policy follow the Default.', 'যে কর্মীর Employee Profile-এ অন্যটি নেই তার জন্য Default চলে। Inactive বোনাস স্ট্রাকচার বা পলিসির কর্মীরা Default অনুসরণ করে।'),
                    t('A structure or policy used by employees or by a bonus sheet is not deleted : make it Inactive.', 'কর্মী বা বোনাস শিটে ব্যবহৃত স্ট্রাকচার বা পলিসি মোছা যায় না : Inactive করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts : it is setup.', 'হিসাবে কিছু নয় : এটি সেটআপ।'),
                    t('The Payable Ledger of a deduction head is credited when a salary sheet is posted. With no ledger the deduction goes to Payroll - Other Deductions Payable.', 'স্যালারি শিট পোস্ট হলে কর্তন হেডের Payable Ledger ক্রেডিট হয়। লেজার না থাকলে কর্তন Payroll - Other Deductions Payable-এ যায়।')
                ]
            },

            //===================================================
            // 4. Employee Profiles
            //===================================================
            {
                key:'employee-profiles',

                icon:'fas fa-id-badge',

                art:'people',

                title:t('Employee Profiles', 'কর্মীর প্রোফাইল (Employee Profiles)'),

                where:'Human Resource Management > Human Resource Setup > Employee Profiles',

                summary:t(
                    'The record of one employee : personal, contact, job and salary. Attendance, leave and payroll follow it. Its code starts with EMP.',
                    'একজন কর্মীর রেকর্ড : ব্যক্তিগত, যোগাযোগ, চাকরি ও বেতন। হাজিরা, ছুটি ও পেরোল এটি অনুসরণ করে। কোড শুরু হয় EMP দিয়ে।'),

                steps:
                [
                    t('Open Employee Profiles and press Add.', 'Employee Profiles খুলে Add চাপুন।'),
                    t('Personal tab : give the Full Name and the other personal details.', 'Personal ট্যাব : Full Name ও অন্যান্য ব্যক্তিগত তথ্য দিন।'),
                    t('Contact tab : give the Mobile No, the addresses and the emergency contact.', 'Contact ট্যাব : Mobile No, ঠিকানা ও জরুরি যোগাযোগ দিন।'),
                    t('Job tab : pick the Branch, Department, Designation and Shift, and give the Joining Date.', 'Job ট্যাব : Branch, Department, Designation ও Shift বাছুন এবং Joining Date দিন।'),
                    t('Salary Structure tab : type the Gross Salary (Tk) and pick the Salary Structure. The split shows by itself.', 'Salary Structure ট্যাব : Gross Salary (Tk) লিখে Salary Structure বাছুন। ভাগ নিজে থেকে দেখায়।'),
                    t('For overtime tick Overtime allowed and pick the Overtime Structure. Press Save.', 'ওভারটাইমের জন্য Overtime allowed টিক দিয়ে Overtime Structure বাছুন। Save চাপুন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filters All Branches, All Departments, All Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Branches, All Departments, All Status; সারি View, Edit, Delete।'),
                    t('Needs HR details : the filter and the Show them button list active employees with no shift or no salary.', 'Needs HR details : ফিল্টার ও Show them বোতাম শিফট বা বেতন ছাড়া সক্রিয় কর্মীদের দেখায়।'),
                    t('Form : Profile Summary on the left; tabs Personal, Contact, Job, Salary Structure; Save or Update, Clear.', 'ফর্ম : বামে Profile Summary; ট্যাব Personal, Contact, Job, Salary Structure; Save বা Update, Clear।'),
                    t('Employment Type : Permanent, Probation, Contract, Part Time or Intern.', 'Employment Type : Permanent, Probation, Contract, Part Time বা Intern।'),
                    t('Login (user) : links the employee to a user of the program, or No login.', 'Login (user) : কর্মীকে প্রোগ্রামের একজন ইউজারের সাথে যুক্ত করে, অথবা No login।'),
                    t('Weekly Holiday : the own weekly holiday of the employee; empty means the company one.', 'Weekly Holiday : কর্মীর নিজের সাপ্তাহিক ছুটি; খালি থাকলে কোম্পানিরটি চলে।'),
                    t('Bonus Structure, Leave Encashment Policy : the own one of the employee; empty means the Default.', 'Bonus Structure, Leave Encashment Policy : কর্মীর নিজেরটি; খালি থাকলে Default চলে।'),
                    t('Permissions : Add needs Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Add-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('Required : Full Name, Branch, Department, Designation, Shift and Joining Date.', 'আবশ্যক : Full Name, Branch, Department, Designation, Shift ও Joining Date।'),
                    t('A Mobile No, a National ID and a login belong to one employee only.', 'একটি Mobile No, একটি National ID ও একটি লগইন শুধু একজন কর্মীর হতে পারে।'),
                    t('Joining Date must be after the Date of Birth. Confirmation Date cannot be before the Joining Date.', 'Joining Date অবশ্যই Date of Birth-এর পরে হবে। Confirmation Date, Joining Date-এর আগে হতে পারে না।'),
                    t('Changing the department takes off a designation that belongs to another department.', 'ডিপার্টমেন্ট বদলালে অন্য ডিপার্টমেন্টের পদবি সরে যায়।'),
                    t('A gross salary needs a salary structure. The amount of each head is worked out from the two; the rounding goes to Basic.', 'গ্রস বেতনে স্যালারি স্ট্রাকচার লাগবে। প্রতি হেডের অঙ্ক এই দুই থেকে হিসাব হয়; ভগ্নাংশ Basic-এ যায়।'),
                    t('Overtime allowed needs an Overtime Structure.', 'Overtime allowed দিলে Overtime Structure লাগবে।'),
                    t('An employee with no salary structure is left off the salary sheet.', 'স্যালারি স্ট্রাকচার ছাড়া কর্মী স্যালারি শিটে আসে না।'),
                    t('Later changes of salary, designation, branch, department or shift are better saved on Employee Movements : it keeps what was before.', 'পরে বেতন, পদবি, শাখা, ডিপার্টমেন্ট বা শিফটের পরিবর্তন Employee Movements-এ করা ভালো : আগের তথ্য রাখা থাকে।'),
                    t('When Human Resource Management is switched off for the company, only Department, Designation and Employee Profiles stay, and the profile keeps only the general part (no shift, no salary).', 'কোম্পানির জন্য Human Resource Management বন্ধ থাকলে শুধু Department, Designation ও Employee Profiles থাকে, এবং প্রোফাইলে শুধু সাধারণ অংশ থাকে (শিফট ও বেতন নয়)।')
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
            // 5. Daily Attendance
            //===================================================
            {
                key:'daily-attendance',

                icon:'fas fa-calendar-check',

                art:'workspace',

                title:t('Daily Attendance', 'দৈনিক হাজিরা (Daily Attendance)'),

                where:'Human Resource Management > Attendance Management > Daily Attendance / Monthly Attendance',

                summary:t(
                    'The attendance of every employee : present, late, half day, absent, leave or off. It is marked by hand, for one day of a branch or for the month of one employee.',
                    'প্রতি কর্মীর হাজিরা : উপস্থিত, দেরি, অর্ধদিবস, অনুপস্থিত, ছুটি বা বন্ধ। হাতে চিহ্নিত হয়, শাখার এক দিনের জন্য অথবা একজন কর্মীর মাসের জন্য।'),

                steps:
                [
                    t('Open Daily Attendance and press Add.', 'Daily Attendance খুলে Add চাপুন।'),
                    t('By Day : pick the day and the branch. By Month : pick the Month and the Employee.', 'By Day : দিন ও শাখা বাছুন। By Month : Month ও Employee বাছুন।'),
                    t('Mark each row : Present, Half Day, Absent or Off. All Present marks everyone who has no mark yet.', 'প্রতি সারি চিহ্নিত করুন : Present, Half Day, Absent বা Off। All Present চিহ্ন না থাকা সবাইকে Present করে।'),
                    t('Type the In and Out time, the overtime hours and Remarks where needed.', 'প্রয়োজন হলে In ও Out সময়, ওভারটাইম ঘণ্টা ও Remarks লিখুন।'),
                    t('Press Save.', 'Save চাপুন।'),
                    t('See the whole month of everyone on Monthly Attendance.', 'সবার পুরো মাস Monthly Attendance-এ দেখুন।')
                ],

                controls:
                [
                    t('List : tabs All Attendance Sheets, This Month, Last Month; filters All Months, All Branches; Add, Refresh, History.', 'তালিকা : ট্যাব All Attendance Sheets, This Month, Last Month; ফিল্টার All Months, All Branches; Add, Refresh, History।'),
                    t('List rows (one employee, one month) : View, Edit, Delete and Print the attendance sheet.', 'তালিকার সারি (একজন কর্মী, এক মাস) : View, Edit, Delete এবং হাজিরা শিট Print।'),
                    t('Sheet : tabs By Month and By Day; Save or Update, All Present, Clear; Previous day, Next day.', 'শিট : ট্যাব By Month ও By Day; Save বা Update, All Present, Clear; Previous day, Next day।'),
                    t('In and Out ticks on the header : fill the time of every worked row that has none from the shift.', 'হেডারের In ও Out টিক : সময় না থাকা প্রতি কাজের সারিতে শিফট থেকে সময় বসায়।'),
                    t('OT Day : shows a day worked on a weekly holiday or a public holiday (present 1, half day 0.5).', 'OT Day : সাপ্তাহিক বা সরকারি ছুটির দিনে কাজ দেখায় (উপস্থিত ১, অর্ধদিবস ০.৫)।'),
                    t('Monthly Attendance (read only) : P, L, H, A, PL, UL, WO, HD, NM, OT and Pay Days for every employee.', 'Monthly Attendance (শুধু দেখার) : প্রতি কর্মীর P, L, H, A, PL, UL, WO, HD, NM, OT ও Pay Days।'),
                    t('Permissions : Save needs Add or Update; Delete needs Delete.', 'অনুমতি : Save-এ Add বা Update; Delete-এ Delete লাগে।')
                ],

                rules:
                [
                    t('A day that has not come yet cannot be marked, nor a day before the Joining Date.', 'যে দিন এখনো আসেনি বা Joining Date-এর আগের দিন চিহ্নিত করা যায় না।'),
                    t('Present with an In time after the shift start plus the Grace Time is saved as Late.', 'শিফট শুরুর সময় ও Grace Time-এর পরে In সময় হলে Present-টি Late হিসেবে Save হয়।'),
                    t('In and Out are in 24 hours (e.g. 09:05). Overtime is 0 to 24 hours and kept only for an employee with Overtime allowed.', 'In ও Out ২৪ ঘণ্টার হিসেবে (যেমন 09:05)। ওভারটাইম ০ থেকে ২৪ ঘণ্টা এবং শুধু Overtime allowed থাকা কর্মীর জন্য রাখা হয়।'),
                    t('A leave day written by an approved leave application is fixed here : change it on Leave Applications.', 'অনুমোদিত ছুটির আবেদনে লেখা ছুটির দিন এখানে বদলায় না : Leave Applications-এ বদলান।'),
                    t('Delete takes off the marks of the employee for the month, except the leave days of an application.', 'Delete কর্মীর ওই মাসের চিহ্নগুলো মুছে দেয়, আবেদনের ছুটির দিন ছাড়া।'),
                    t('A day with no mark is a holiday, a weekly off day or Not Marked. A Not Marked day is unpaid on the salary sheet.', 'চিহ্ন ছাড়া দিন হলো ছুটির দিন, সাপ্তাহিক বন্ধ বা Not Marked। Not Marked দিন স্যালারি শিটে বেতন পায় না।'),
                    t('Pay Days : present, late, half day (0.5), paid leave, weekly off and holiday.', 'Pay Days : উপস্থিত, দেরি, অর্ধদিবস (০.৫), বেতনসহ ছুটি, সাপ্তাহিক বন্ধ ও ছুটির দিন।')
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
            // 6. Leave Applications
            //===================================================
            {
                key:'leave-applications',

                icon:'fas fa-plane-departure',

                art:'terms',

                title:t('Leave Applications', 'ছুটির আবেদন (Leave Applications)'),

                where:'Human Resource Management > Attendance Management > Leave Applications',

                summary:t(
                    'The leave of an employee with approval. The approved days go into the attendance. Its code starts with LVA.',
                    'অনুমোদনসহ কর্মীর ছুটি। অনুমোদিত দিনগুলো হাজিরায় চলে যায়। কোড শুরু হয় LVA দিয়ে।'),

                steps:
                [
                    t('Open Leave Applications and press Add.', 'Leave Applications খুলে Add চাপুন।'),
                    t('Pick the Employee and the Leave Type. The leave balance shows on the right.', 'Employee ও Leave Type বাছুন। ডানে ছুটির ব্যালেন্স দেখায়।'),
                    t('Give the From Date, the To Date and the Reason, then press Save. The application is Pending.', 'From Date, To Date ও Reason দিয়ে Save চাপুন। আবেদন Pending হয়।'),
                    t('Open it in View and press Approve, or Reject with a note.', 'View-তে খুলে Approve চাপুন, অথবা নোটসহ Reject করুন।'),
                    t('To take an approved leave back, open it and press Cancel Leave with a note.', 'অনুমোদিত ছুটি ফেরাতে এটি খুলে নোটসহ Cancel Leave চাপুন।')
                ],

                controls:
                [
                    t('Tabs : All, Pending, Approved, Rejected, Cancelled. Filter All Leave Types.', 'ট্যাব : All, Pending, Approved, Rejected, Cancelled। ফিল্টার All Leave Types।'),
                    t('List : Add, Refresh, Restore, History; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete।'),
                    t('Approve, Reject : in View on a Pending application. Need Approve.', 'Approve, Reject : View-তে Pending আবেদনে। Approve অনুমতি লাগে।'),
                    t('Cancel Leave : in View on an Approved application. Needs Approve.', 'Cancel Leave : View-তে Approved আবেদনে। Approve অনুমতি লাগে।'),
                    t('Leave balance table : Per Year, Taken, Pending, Left for each leave type.', 'ছুটির ব্যালেন্স টেবিল : প্রতি ছুটির ধরনে Per Year, Taken, Pending, Left।'),
                    t('Permissions : Save needs Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('Required : Employee, Leave Type, From Date and Reason.', 'আবশ্যক : Employee, Leave Type, From Date ও Reason।'),
                    t('The leave days are the working days of the range : weekly off days and holidays are not counted.', 'ছুটির দিন হলো পরিসরের কর্মদিবস : সাপ্তাহিক বন্ধ ও ছুটির দিন গোনা হয় না।'),
                    t('At most 120 days in one application, and inside one leave year : make one for each year.', 'এক আবেদনে সর্বোচ্চ ১২০ দিন, এবং এক ছুটির বছরের ভেতরে : প্রতি বছরের জন্য আলাদা করুন।'),
                    t('The dates cannot overlap another application of the employee, and cannot start before the Joining Date.', 'তারিখ কর্মীর অন্য আবেদনের সাথে মিলতে পারে না, এবং Joining Date-এর আগে শুরু হতে পারে না।'),
                    t('The days cannot be more than what is left of the leave type in the year (Days per Year less taken less pending).', 'দিন ওই বছরে ছুটির ধরনের বাকি দিনের বেশি হতে পারে না (Days per Year বাদ নেওয়া বাদ অপেক্ষমাণ)।'),
                    t('A leave type for Male Only or Female Only is for those employees only.', 'Male Only বা Female Only ছুটির ধরন শুধু সেই কর্মীদের জন্য।'),
                    t('Only a Pending application is changed.', 'শুধু Pending আবেদন বদলানো যায়।'),
                    t('Approve : each working day becomes a Leave day on the attendance; a mark already on the day is replaced.', 'Approve : প্রতি কর্মদিবস হাজিরায় Leave দিন হয়; ওই দিনের আগের চিহ্ন বদলে যায়।'),
                    t('Cancel Leave takes those days out of the attendance again.', 'Cancel Leave ওই দিনগুলো হাজিরা থেকে আবার তুলে নেয়।'),
                    t('An Approved application is not deleted : cancel the leave first.', 'Approved আবেদন মোছা যায় না : আগে ছুটি Cancel করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts. Unpaid leave is cut on the salary sheet.', 'হিসাবে কিছু নয়। বিনা বেতনের ছুটি স্যালারি শিটে কাটা হয়।')
                ]
            },

            //===================================================
            // 7. Salary Sheets
            //===================================================
            {
                key:'salary-sheets',

                icon:'fas fa-file-invoice-dollar',

                art:'ledger',

                title:t('Salary Sheets', 'স্যালারি শিট (Salary Sheets)'),

                where:'Human Resource Management > Payroll Management > Salary Sheets / Overtime Sheets',

                summary:t(
                    'The salary of one branch for one month, worked out from the attendance, the salary structures and the advances. Draft, then Approved, then Posted. Its code starts with SAL.',
                    'এক শাখার এক মাসের বেতন, হাজিরা, স্যালারি স্ট্রাকচার ও অগ্রিম থেকে হিসাব হয়। Draft, তারপর Approved, তারপর Posted। কোড শুরু হয় SAL দিয়ে।'),

                steps:
                [
                    t('Open Salary Sheets and press Generate.', 'Salary Sheets খুলে Generate চাপুন।'),
                    t('Pick the Salary Month and the Branch. Give the late days that cut one day of Basic (0 = no cut). Press Generate.', 'Salary Month ও Branch বাছুন। কত দেরির দিনে Basic-এর এক দিন কাটবে তা দিন (০ = কাটা নয়)। Generate চাপুন।'),
                    t('On the Draft sheet type Other + or Other - for anyone if needed, and press Save.', 'Draft শিটে প্রয়োজনে যে কারো Other + বা Other - লিখে Save চাপুন।'),
                    t('Press Approve.', 'Approve চাপুন।'),
                    t('Press Post. The Journal Voucher is made.', 'Post চাপুন। Journal Voucher তৈরি হয়।'),
                    t('Print the sheet and the payslips, then pay on Payroll Payments.', 'শিট ও পে-স্লিপ প্রিন্ট করুন, তারপর Payroll Payments-এ পরিশোধ করুন।')
                ],

                controls:
                [
                    t('List : tabs All, Draft, Approved, Posted; filter All Branches; Generate, Refresh, Restore, History.', 'তালিকা : ট্যাব All, Draft, Approved, Posted; ফিল্টার All Branches; Generate, Refresh, Restore, History।'),
                    t('Save, Recalculate : on a Draft sheet. Need Update. Recalculate works the sheet out again from the attendance, structures and advances.', 'Save, Recalculate : Draft শিটে। Update অনুমতি লাগে। Recalculate হাজিরা, স্ট্রাকচার ও অগ্রিম থেকে শিট আবার হিসাব করে।'),
                    t('Approve : on a Draft sheet. Return to Draft, Post : on an Approved sheet. Unpost : on a Posted sheet. All need Approve.', 'Approve : Draft শিটে। Return to Draft, Post : Approved শিটে। Unpost : Posted শিটে। সবগুলোতে Approve অনুমতি লাগে।'),
                    t('Print Sheet, Payslips, and the payslip icon on a row : when the sheet has employees.', 'Print Sheet, Payslips এবং সারির পে-স্লিপ আইকন : শিটে কর্মী থাকলে।'),
                    t('Paid column : on a Posted sheet, shows what is paid on Payroll Payments.', 'Paid কলাম : Posted শিটে, Payroll Payments-এ কত পরিশোধ হয়েছে দেখায়।'),
                    t('Notes on the sheet : employees left off for no salary structure; advances not paid out and not recovered.', 'শিটের নোট : স্যালারি স্ট্রাকচার না থাকায় বাদ পড়া কর্মী; পরিশোধ না হওয়া ও আদায় না হওয়া অগ্রিম।'),
                    t('Overtime Sheets (read only) : the overtime of every posted salary sheet; view and Print.', 'Overtime Sheets (শুধু দেখার) : প্রতি পোস্ট হওয়া স্যালারি শিটের ওভারটাইম; দেখা ও Print।'),
                    t('Permissions : Generate needs Add; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Generate-এ Add; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('One sheet per branch per month. A month that has not started cannot be generated.', 'প্রতি শাখায় প্রতি মাসে একটি শিট। যে মাস শুরু হয়নি তার শিট হয় না।'),
                    t('Every employee of the branch with a salary structure gets a line.', 'শাখার স্যালারি স্ট্রাকচার থাকা প্রতি কর্মী একটি লাইন পায়।'),
                    t('Unpaid days : absent, unpaid leave, not marked, half of each half day and the days before joining. Their share of the salary is cut.', 'বেতনহীন দিন : অনুপস্থিত, বিনা বেতনের ছুটি, চিহ্ন না থাকা, প্রতি অর্ধদিবসের অর্ধেক ও যোগদানের আগের দিন। এগুলোর অংশ বেতন থেকে কাটা হয়।'),
                    t('Late cut : every so many late days cut one day of Basic, as given on Generate.', 'দেরির কর্তন : Generate-এ দেওয়া সংখ্যক দেরির দিনে Basic-এর এক দিন কাটা হয়।'),
                    t('Earned = Gross less absence less late plus Other +. Net Pay = Earned less the deductions. Whole taka.', 'Earned = Gross বাদ অনুপস্থিতি বাদ দেরি যোগ Other +। Net Pay = Earned বাদ কর্তন। পূর্ণ টাকা।'),
                    t('Deductions : those of the salary structure, the provident fund, Other -, the PF loan instalment and the salary advance instalment. None is more than what is left of Earned.', 'কর্তন : স্যালারি স্ট্রাকচারের কর্তন, প্রভিডেন্ট ফান্ড, Other -, PF লোনের কিস্তি ও স্যালারি অগ্রিমের কিস্তি। কোনোটিই Earned-এর বাকির বেশি নয়।'),
                    t('Only an advance paid out on Payroll Payments by the month end is recovered. A sheet that recovers an advance not paid out is not approved.', 'শুধু মাস শেষের মধ্যে Payroll Payments-এ পরিশোধ হওয়া অগ্রিম আদায় হয়। পরিশোধ না হওয়া অগ্রিম আদায় করা শিট Approve হয় না।'),
                    t('Overtime is not part of the Net Pay : it is worked out with the sheet, shown on Overtime Sheets and paid on its own.', 'ওভারটাইম Net Pay-এর অংশ নয় : শিটের সাথে হিসাব হয়, Overtime Sheets-এ দেখায় এবং আলাদা পরিশোধ হয়।'),
                    t('The steps go one at a time : Draft, Approved, Posted, and back the same way.', 'ধাপ একটি করে চলে : Draft, Approved, Posted, এবং একইভাবে ফেরে।'),
                    t('Unpost needs a reason. It is refused while the sheet has payments : cancel them first. The sheet goes back to Approved.', 'Unpost-এ কারণ লাগে। শিটে পেমেন্ট থাকলে হয় না : আগে সেগুলো বাতিল করুন। শিট Approved-এ ফেরে।'),
                    t('Only a Draft sheet is deleted. A restored sheet comes back as Draft.', 'শুধু Draft শিট মোছা যায়। Restore করা শিট Draft হিসেবে ফেরে।'),
                    t('The attendance of the month is not locked by the sheet : after a change press Recalculate on the Draft.', 'শিট মাসের হাজিরা লক করে না : পরিবর্তনের পরে Draft-এ Recalculate চাপুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Post : one Journal Voucher, dated the last day of the month (today when that is still to come).', 'Post : একটি Journal Voucher, মাসের শেষ দিনের তারিখে (সে দিন না এলে আজকের তারিখে)।'),
                    t('Debit Payroll - Salary Expense (the total Earned); Debit Payroll - Overtime Expense (the overtime); Debit Provident Fund - Company Contribution (the company part).', 'Payroll - Salary Expense ডেবিট (মোট Earned); Payroll - Overtime Expense ডেবিট (ওভারটাইম); Provident Fund - Company Contribution ডেবিট (কোম্পানির অংশ)।'),
                    t('Credit Payroll - Overtime Payable; Credit Payroll - Staff Advance (advances recovered); Credit the Payable Ledger of each deduction head; Credit Payroll - Other Deductions Payable.', 'Payroll - Overtime Payable ক্রেডিট; Payroll - Staff Advance ক্রেডিট (আদায় হওয়া অগ্রিম); প্রতি কর্তন হেডের Payable Ledger ক্রেডিট; Payroll - Other Deductions Payable ক্রেডিট।'),
                    t('Credit Provident Fund - Members Fund (own and company part); Credit Provident Fund - Loan Receivable and Loan Interest Income (PF loan instalments); Credit Payroll - Salary Payable (the Net Pay).', 'Provident Fund - Members Fund ক্রেডিট (নিজের ও কোম্পানির অংশ); Provident Fund - Loan Receivable ও Loan Interest Income ক্রেডিট (PF লোনের কিস্তি); Payroll - Salary Payable ক্রেডিট (Net Pay)।'),
                    t('With no ledger for the overtime, it goes to the salary expense and salary payable ledgers.', 'ওভারটাইমের লেজার না থাকলে তা স্যালারি এক্সপেন্স ও স্যালারি পেয়েবল লেজারে যায়।'),
                    t('Unpost : the Journal Voucher is cancelled and the provident fund contributions of the sheet are taken out of the fund.', 'Unpost : Journal Voucher বাতিল হয় এবং শিটের প্রভিডেন্ট ফান্ড চাঁদা ফান্ড থেকে তুলে নেওয়া হয়।')
                ]
            },

            //===================================================
            // 8. Payroll Payments
            //===================================================
            {
                key:'payroll-payments',

                icon:'fas fa-hand-holding-dollar',

                art:'cash',

                title:t('Payroll Payments', 'পেরোল পেমেন্ট (Payroll Payments)'),

                where:'Human Resource Management > Payroll Management > Payroll Payments',

                summary:t(
                    'Paying out the salary, the overtime, the festival bonus, a leave encashment or a salary advance, in full or in part. Its number starts with PPY.',
                    'বেতন, ওভারটাইম, উৎসব বোনাস, ছুটি নগদায়ন বা স্যালারি অগ্রিম পরিশোধ, পুরো বা আংশিক। নম্বর শুরু হয় PPY দিয়ে।'),

                steps:
                [
                    t('Open Payroll Payments and press Add Payment.', 'Payroll Payments খুলে Add Payment চাপুন।'),
                    t('Give the Payment Date, pick Paid For and the sheet or record to pay.', 'Payment Date দিন, Paid For এবং যে শিট বা রেকর্ড পরিশোধ হবে তা বাছুন।'),
                    t('Type what each employee gets now, or press Pay all that is due. Press Next.', 'প্রতি কর্মী এখন কত পাবে তা লিখুন, অথবা Pay all that is due চাপুন। Next চাপুন।'),
                    t('Add the Payment Mode : Mode, Paid From and Amount. Several modes can share one payment.', 'Payment Mode যোগ করুন : Mode, Paid From ও Amount। এক পেমেন্টে একাধিক মোড থাকতে পারে।'),
                    t('Press Pay. The Payment Voucher is posted at once.', 'Pay চাপুন। Payment Voucher সাথে সাথে পোস্ট হয়।')
                ],

                controls:
                [
                    t('List : tabs All Payments, This Month, Last Month; filters All Types, All Status (Paid, Cancelled); Add Payment, Refresh; row Print.', 'তালিকা : ট্যাব All Payments, This Month, Last Month; ফিল্টার All Types, All Status (Paid, Cancelled); Add Payment, Refresh; সারিতে Print।'),
                    t('Paid For : Salary, Overtime, Festival Bonus, Leave Encashment, Salary Advance.', 'Paid For : Salary, Overtime, Festival Bonus, Leave Encashment, Salary Advance।'),
                    t('Step 1 Select : Next, Clear, Pay all that is due, Clear the amounts. Step 2 Payment : Pay, Back.', 'ধাপ ১ Select : Next, Clear, Pay all that is due, Clear the amounts। ধাপ ২ Payment : Pay, Back।'),
                    t('Mode : Cash, Bank, Check or MFS. Open the Payment Desk : the details of the cheque and MFS rows.', 'Mode : Cash, Bank, Check বা MFS। Open the Payment Desk : চেক ও MFS সারির বিস্তারিত।'),
                    t('View : Print (the Payment Voucher), Payment Sheet (with a signature column), Bank Advice.', 'View : Print (Payment Voucher), Payment Sheet (স্বাক্ষরের কলামসহ), Bank Advice।'),
                    t('Cancel Payment : on a payment not cancelled, with a reason. Needs Delete or Update.', 'Cancel Payment : বাতিল না হওয়া পেমেন্টে, কারণসহ। Delete বা Update অনুমতি লাগে।'),
                    t('Permissions : Pay needs Add.', 'অনুমতি : Pay-এ Add লাগে।')
                ],

                rules:
                [
                    t('Only a Posted salary sheet or bonus sheet is paid, and only an Approved leave encashment.', 'শুধু Posted স্যালারি শিট বা বোনাস শিট পরিশোধ হয়, এবং শুধু Approved ছুটি নগদায়ন।'),
                    t('One payment pays one source. Any number of part payments, never more than what is still due of an employee.', 'এক পেমেন্ট একটি উৎস পরিশোধ করে। যত খুশি আংশিক পেমেন্ট, কিন্তু কর্মীর বাকির বেশি কখনো নয়।'),
                    t('The payment date cannot be in the future. The payment modes must add up to the payment.', 'পেমেন্টের তারিখ ভবিষ্যতের হতে পারে না। পেমেন্ট মোডের যোগফল পেমেন্টের সমান হতে হবে।'),
                    t('The paid status is worked out from the payments, never typed.', 'পরিশোধের অবস্থা পেমেন্ট থেকে হিসাব হয়, লিখতে হয় না।'),
                    t('A payment is never edited : cancel it and pay again.', 'পেমেন্ট কখনো সম্পাদনা হয় না : বাতিল করে আবার পরিশোধ করুন।'),
                    t('An advance payment is not cancelled while salary sheets have recovered that money : delete or recalculate those sheets first.', 'স্যালারি শিট ওই টাকা আদায় করে থাকলে অগ্রিমের পেমেন্ট বাতিল হয় না : আগে ওই শিট মুছুন বা Recalculate করুন।'),
                    t('The voucher of a payment is read only on the Payment Voucher page.', 'পেমেন্টের ভাউচার Payment Voucher পেজে শুধু দেখা যায়।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Pay : one Payment Voucher. Debit the payable of what is paid; Credit the cash, bank or MFS accounts.', 'Pay : একটি Payment Voucher। যা পরিশোধ হচ্ছে তার পেয়েবল ডেবিট; ক্যাশ, ব্যাংক বা MFS হিসাব ক্রেডিট।'),
                    t('Debit side : Salary = Payroll - Salary Payable; Overtime = Payroll - Overtime Payable; Festival Bonus = Payroll - Bonus Payable; Leave Encashment = Payroll - Leave Encashment Payable; Salary Advance = Payroll - Staff Advance.', 'ডেবিট দিক : Salary = Payroll - Salary Payable; Overtime = Payroll - Overtime Payable; Festival Bonus = Payroll - Bonus Payable; Leave Encashment = Payroll - Leave Encashment Payable; Salary Advance = Payroll - Staff Advance।'),
                    t('Cancel Payment : the Payment Voucher is cancelled and the amount is due again.', 'Cancel Payment : Payment Voucher বাতিল হয় এবং অঙ্কটি আবার বকেয়া হয়।')
                ]
            },

            //===================================================
            // 9. Salary Advances
            //===================================================
            {
                key:'salary-advances',

                icon:'fas fa-money-bill-transfer',

                art:'accounts',

                title:t('Salary Advances', 'স্যালারি অগ্রিম (Salary Advances)'),

                where:'Human Resource Management > Payroll Management > Salary Advances',

                inFlow:false,

                summary:t(
                    'An advance or a loan to an employee, recovered by an installment from each salary. Its code starts with ADV.',
                    'কর্মীকে দেওয়া অগ্রিম বা ঋণ, প্রতি বেতন থেকে কিস্তিতে আদায় হয়। কোড শুরু হয় ADV দিয়ে।'),

                steps:
                [
                    t('Open Salary Advances and press Add.', 'Salary Advances খুলে Add চাপুন।'),
                    t('Pick the Type (Advance or Loan) and the Employee, and give the Date Given.', 'Type (Advance বা Loan) ও Employee বাছুন এবং Date Given দিন।'),
                    t('Give the Amount (Tk), the Monthly Installment (Tk) and the Recover From salary month. Press Save.', 'Amount (Tk), Monthly Installment (Tk) ও Recover From বেতনের মাস দিন। Save চাপুন।'),
                    t('Pay the money out on Payroll Payments (Paid For : Salary Advance).', 'টাকা Payroll Payments-এ পরিশোধ করুন (Paid For : Salary Advance)।'),
                    t('The installment is taken when the salary sheet of each month is made.', 'প্রতি মাসের স্যালারি শিট তৈরির সময় কিস্তি কাটা হয়।')
                ],

                controls:
                [
                    t('Tabs : All, Running, Recovered, Closed.', 'ট্যাব : All, Running, Recovered, Closed।'),
                    t('List : Add, Refresh, Restore, History; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; সারি View, Edit, Delete।'),
                    t('Closed : the tick that stops the recovery; the balance stays as it is.', 'Closed : যে টিক আদায় বন্ধ করে; ব্যালেন্স যেমন আছে তেমন থাকে।'),
                    t('Payment Voucher No : only for an advance paid outside Payroll Payments.', 'Payment Voucher No : শুধু Payroll Payments-এর বাইরে পরিশোধ হওয়া অগ্রিমের জন্য।'),
                    t('Recovery card : Amount, Recovered from salary, Balance.', 'Recovery কার্ড : Amount, Recovered from salary, Balance।'),
                    t('Permissions : Save needs Add; Update needs Update; Delete needs Delete; Restore needs Restore.', 'অনুমতি : Save-এ Add; Update-এ Update; Delete-এ Delete; Restore-এ Restore লাগে।')
                ],

                rules:
                [
                    t('The date cannot be in the future nor before the Joining Date.', 'তারিখ ভবিষ্যতের বা Joining Date-এর আগের হতে পারে না।'),
                    t('Amount and Monthly Installment are more than 0; the installment is not more than the amount.', 'Amount ও Monthly Installment ০-র বেশি; কিস্তি অঙ্কের বেশি নয়।'),
                    t('Recovery cannot start before the month the advance was given.', 'যে মাসে অগ্রিম দেওয়া হয়েছে তার আগে আদায় শুরু হতে পারে না।'),
                    t('Only what is paid out is recovered : an advance not paid out yet is never deducted.', 'যা পরিশোধ হয়েছে শুধু তা-ই আদায় হয় : পরিশোধ না হওয়া অগ্রিম কখনো কাটা হয় না।'),
                    t('The last installment is the balance. Then the advance is Recovered.', 'শেষ কিস্তি হলো বাকি ব্যালেন্স। তারপর অগ্রিম Recovered হয়।'),
                    t('Once a salary sheet has taken from it : the employee cannot change, the amount cannot go below what was recovered, and it is not deleted. Close it to stop.', 'স্যালারি শিট একবার কেটে নিলে : কর্মী বদলায় না, অঙ্ক আদায়ের নিচে নামে না, এবং মোছা যায় না। বন্ধ করতে Closed দিন।'),
                    t('An advance paid out on Payroll Payments is not deleted : cancel the payment first.', 'Payroll Payments-এ পরিশোধ হওয়া অগ্রিম মোছা যায় না : আগে পেমেন্ট বাতিল করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts on this page : it keeps the record.', 'এই পেজে হিসাবে কিছু নয় : এটি রেকর্ড রাখে।'),
                    t('Paid out on Payroll Payments : Debit Payroll - Staff Advance; Credit the cash, bank or MFS account.', 'Payroll Payments-এ পরিশোধ : Payroll - Staff Advance ডেবিট; ক্যাশ, ব্যাংক বা MFS হিসাব ক্রেডিট।'),
                    t('Recovered on the salary sheet : Credit Payroll - Staff Advance.', 'স্যালারি শিটে আদায় : Payroll - Staff Advance ক্রেডিট।')
                ]
            },

            //===================================================
            // 10. Employee Movements
            //===================================================
            {
                key:'employee-movements',

                icon:'fas fa-people-arrows',

                art:'branches',

                title:t('Employee Movements', 'কর্মীর মুভমেন্ট (Employee Movements)'),

                where:'Human Resource Management > Employee Management > Employee Movements',

                inFlow:false,

                summary:t(
                    'Increment, promotion, transfer, confirmation or separation of one employee. Saving it changes the employee at once and keeps what was before. Its code starts with MOV.',
                    'একজন কর্মীর ইনক্রিমেন্ট, পদোন্নতি, বদলি, স্থায়ীকরণ বা বিচ্ছেদ। Save করলে কর্মীর তথ্য সাথে সাথে বদলায় এবং আগের তথ্য রাখা থাকে। কোড শুরু হয় MOV দিয়ে।'),

                steps:
                [
                    t('Open Employee Movements and press Add.', 'Employee Movements খুলে Add চাপুন।'),
                    t('Pick the Employee, the movement type and the Effective Date.', 'Employee, মুভমেন্টের ধরন ও Effective Date বাছুন।'),
                    t('Increment : type the New Gross Salary (Tk) or pick a New Salary Structure.', 'Increment : New Gross Salary (Tk) লিখুন অথবা New Salary Structure বাছুন।'),
                    t('Promotion : pick the New Designation; tick Change the salary too when the salary changes.', 'Promotion : New Designation বাছুন; বেতনও বদলালে Change the salary too টিক দিন।'),
                    t('Transfer : pick the New Branch, New Department or New Shift. Confirmation : the employee becomes Permanent.', 'Transfer : New Branch, New Department বা New Shift বাছুন। Confirmation : কর্মী Permanent হয়।'),
                    t('Separation : pick the Kind of Separation and give the Final Settlement (Tk) and the Settlement Note. Press Save.', 'Separation : Kind of Separation বাছুন এবং Final Settlement (Tk) ও Settlement Note দিন। Save চাপুন।')
                ],

                controls:
                [
                    t('Tabs : All, Increment, Promotion, Transfer, Confirmation, Separation.', 'ট্যাব : All, Increment, Promotion, Transfer, Confirmation, Separation।'),
                    t('List : Add, Refresh, History; rows View, Delete. There is no Edit.', 'তালিকা : Add, Refresh, History; সারি View, Delete। Edit নেই।'),
                    t('Form : cards What Changed and The Employee Now; Save.', 'ফর্ম : কার্ড What Changed ও The Employee Now; Save।'),
                    t('Kind of Separation : Resignation, Termination, Retirement, Contract End or Other.', 'Kind of Separation : Resignation, Termination, Retirement, Contract End বা Other।'),
                    t('Permissions : Save needs Add; Delete needs Delete.', 'অনুমতি : Save-এ Add; Delete-এ Delete লাগে।')
                ],

                rules:
                [
                    t('A movement is for an active employee.', 'মুভমেন্ট সক্রিয় কর্মীর জন্য।'),
                    t('The Effective Date is not before the Joining Date, not before the latest movement of the employee, and not after this month.', 'Effective Date, Joining Date-এর আগে নয়, কর্মীর সর্বশেষ মুভমেন্টের আগে নয়, এবং এই মাসের পরে নয়।'),
                    t('Increment : the gross salary or the salary structure must change.', 'Increment : গ্রস বেতন বা স্যালারি স্ট্রাকচার বদলাতে হবে।'),
                    t('Transfer : the branch, the department or the shift must change.', 'Transfer : শাখা, ডিপার্টমেন্ট বা শিফট বদলাতে হবে।'),
                    t('Confirmation is refused for an employee who is already Permanent.', 'আগে থেকেই Permanent কর্মীর Confirmation হয় না।'),
                    t('Separation : the last working day cannot be in the future. The employee becomes Inactive.', 'Separation : শেষ কর্মদিবস ভবিষ্যতের হতে পারে না। কর্মী Inactive হয়।'),
                    t('The change applies from the day it is saved : a salary sheet made afterwards uses the new salary for its whole month.', 'পরিবর্তন Save-এর দিন থেকে চলে : পরে তৈরি স্যালারি শিট পুরো মাসে নতুন বেতন ধরে।'),
                    t('A movement is never edited. Only the latest movement of the employee is deleted : the employee goes back to what was before.', 'মুভমেন্ট কখনো সম্পাদনা হয় না। শুধু কর্মীর সর্বশেষ মুভমেন্ট মোছা যায় : কর্মী আগের অবস্থায় ফেরে।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Nothing in accounts. The Final Settlement is a note : pay it with a Payment Voucher.', 'হিসাবে কিছু নয়। Final Settlement একটি নোট : Payment Voucher দিয়ে পরিশোধ করুন।')
                ]
            },

            //===================================================
            // 11. Festival Bonus and Leave Encashments
            //===================================================
            {
                key:'bonus-and-encashment',

                icon:'fas fa-gift',

                art:'card',

                title:t('Festival Bonus and Leave Encashments', 'উৎসব বোনাস ও ছুটি নগদায়ন (Festival Bonus, Leave Encashments)'),

                where:'Human Resource Management > Payroll Management > Festival Bonus / Leave Encashments',

                inFlow:false,

                summary:t(
                    'The festival bonus sheet of a branch (BON), and the unused leave days of an employee paid as money (LEN). Both are posted to the accounts and paid on Payroll Payments.',
                    'শাখার উৎসব বোনাস শিট (BON), এবং কর্মীর অব্যবহৃত ছুটির দিন টাকায় পরিশোধ (LEN)। দুটিই হিসাবে পোস্ট হয় এবং Payroll Payments-এ পরিশোধ হয়।'),

                steps:
                [
                    t('Festival Bonus : press Generate, give the Bonus Name, the Branch and the Bonus Date, and press Generate.', 'Festival Bonus : Generate চেপে Bonus Name, Branch ও Bonus Date দিন এবং Generate চাপুন।'),
                    t('Open the Draft sheet, change the amount of anyone if needed (0 = no bonus), press Save, then Post.', 'Draft শিট খুলে প্রয়োজনে যে কারো অঙ্ক বদলান (০ = বোনাস নেই), Save চাপুন, তারপর Post।'),
                    t('Leave Encashments : press Add Encashment, give the Date, pick the Employee and the Leave Year, and press Save. It is Pending.', 'Leave Encashments : Add Encashment চেপে Date দিন, Employee ও Leave Year বাছুন এবং Save চাপুন। এটি Pending হয়।'),
                    t('Open the encashment and press Approve, or Reject with a reason.', 'এনক্যাশমেন্ট খুলে Approve চাপুন, অথবা কারণসহ Reject করুন।'),
                    t('Pay both on Payroll Payments (Paid For : Festival Bonus or Leave Encashment).', 'দুটিই Payroll Payments-এ পরিশোধ করুন (Paid For : Festival Bonus বা Leave Encashment)।')
                ],

                controls:
                [
                    t('Festival Bonus list : tabs All Bonus Sheets, Draft, Posted; filter All Branches; Generate, Refresh.', 'Festival Bonus তালিকা : ট্যাব All Bonus Sheets, Draft, Posted; ফিল্টার All Branches; Generate, Refresh।'),
                    t('Bonus sheet : Save and Post on a Draft; Payroll Payments and Unpost on a Posted sheet; Print.', 'বোনাস শিট : Draft-এ Save ও Post; Posted শিটে Payroll Payments ও Unpost; Print।'),
                    t('Leave Encashments list : tabs All Encashments, To Approve, To Pay, Paid; filter All Years; Add Encashment, Refresh, Print.', 'Leave Encashments তালিকা : ট্যাব All Encashments, To Approve, To Pay, Paid; ফিল্টার All Years; Add Encashment, Refresh, Print।'),
                    t('Encashment : Approve and Reject on a Pending one; Payroll Payments on an Approved one; Delete, Print.', 'এনক্যাশমেন্ট : Pending-এ Approve ও Reject; Approved-এ Payroll Payments; Delete, Print।'),
                    t('Permissions, bonus : Generate needs Add; Save and Post need Update or Add; Unpost needs Update or Delete; Delete needs Delete.', 'অনুমতি, বোনাস : Generate-এ Add; Save ও Post-এ Update বা Add; Unpost-এ Update বা Delete; Delete-এ Delete লাগে।'),
                    t('Permissions, encashment : Save needs Add; Approve and Reject need Approve; Delete needs Delete.', 'অনুমতি, এনক্যাশমেন্ট : Save-এ Add; Approve ও Reject-এ Approve; Delete-এ Delete লাগে।')
                ],

                rules:
                [
                    t('Bonus = Basic or Gross x the percent of the service slab of the employee, by the bonus structure. Whole taka.', 'বোনাস = Basic বা Gross x কর্মীর সার্ভিস স্ল্যাবের শতাংশ, বোনাস স্ট্রাকচার অনুযায়ী। পূর্ণ টাকা।'),
                    t('Every active employee of the branch who joined on or before the Bonus Date and falls in a slab gets a line.', 'শাখার যে সক্রিয় কর্মী Bonus Date-এ বা তার আগে যোগ দিয়েছে এবং কোনো স্ল্যাবে পড়ে সে একটি লাইন পায়।'),
                    t('One bonus sheet for a Bonus Name and a branch. A Default bonus structure is needed when a profile names none.', 'এক Bonus Name ও এক শাখায় একটি বোনাস শিট। প্রোফাইলে স্ট্রাকচার না থাকলে একটি Default বোনাস স্ট্রাকচার লাগবে।'),
                    t('The sheet keeps what the structures said that day : a later change of a structure does not change it.', 'শিট সেদিনের স্ট্রাকচারের নিয়ম রাখে : পরে স্ট্রাকচার বদলালে শিট বদলায় না।'),
                    t('Only a Draft bonus sheet is changed or deleted. Unpost needs a reason and is refused while the sheet has payments.', 'শুধু Draft বোনাস শিট বদলানো বা মোছা যায়। Unpost-এ কারণ লাগে এবং শিটে পেমেন্ট থাকলে হয় না।'),
                    t('Encashment : one for an employee for a leave year, on the whole balance. The days are never typed.', 'এনক্যাশমেন্ট : এক কর্মীর এক ছুটির বছরে একটি, পুরো ব্যালেন্সের ওপর। দিন কখনো লিখতে হয় না।'),
                    t('Days to encash = the days left of each leave type of the policy, less the days the policy keeps, within its yearly limit.', 'নগদায়নের দিন = পলিসির প্রতি ছুটির ধরনের বাকি দিন, বাদ পলিসিতে রেখে দেওয়া দিন, বছরের সীমার মধ্যে।'),
                    t('Amount = days x day rate; day rate = Basic or Gross / the days of the month of the policy. Whole taka.', 'অঙ্ক = দিন x দৈনিক হার; দৈনিক হার = Basic বা Gross / পলিসির মাসের দিন। পূর্ণ টাকা।'),
                    t('Pending holds the days off the leave balance. Rejected gives them back; a reason is required.', 'Pending অবস্থায় দিনগুলো ছুটির ব্যালেন্স থেকে ধরে রাখা হয়। Rejected হলে ফেরত যায়; কারণ লাগবে।'),
                    t('An encashment is never edited. Delete gives the days back and cancels the voucher; refused once it is paid.', 'এনক্যাশমেন্ট কখনো সম্পাদনা হয় না। Delete দিন ফেরত দেয় ও ভাউচার বাতিল করে; পরিশোধ হলে হয় না।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Bonus Post : a Journal Voucher. Debit Payroll - Bonus Expense; Credit Payroll - Bonus Payable.', 'বোনাস Post : একটি Journal Voucher। Payroll - Bonus Expense ডেবিট; Payroll - Bonus Payable ক্রেডিট।'),
                    t('Bonus Unpost : the Journal Voucher is cancelled and the sheet goes back to Draft.', 'বোনাস Unpost : Journal Voucher বাতিল হয় এবং শিট Draft-এ ফেরে।'),
                    t('Encashment Approve : a Journal Voucher. Debit Payroll - Leave Encashment Expense; Credit Payroll - Leave Encashment Payable.', 'এনক্যাশমেন্ট Approve : একটি Journal Voucher। Payroll - Leave Encashment Expense ডেবিট; Payroll - Leave Encashment Payable ক্রেডিট।'),
                    t('Saving or rejecting an encashment posts nothing.', 'এনক্যাশমেন্ট Save বা Reject করলে কিছু পোস্ট হয় না।')
                ]
            },

            //===================================================
            // 12. Provident Fund
            //===================================================
            {
                key:'provident-fund',

                icon:'fas fa-piggy-bank',

                art:'bank',

                title:t('Provident Fund', 'প্রভিডেন্ট ফান্ড (Provident Fund)'),

                where:'Human Resource Management > Provident Fund > Provident Fund Policy / PF Members / PF Loans / PF Settlements / PF Interest / PF Payments',

                inFlow:false,

                summary:t(
                    'The fund of the staff : one policy, the members (PFM), loans from the fund (PFL), settlements on leaving (PFS), the yearly interest and the payments (PFP).',
                    'কর্মীদের ফান্ড : একটি পলিসি, সদস্য (PFM), ফান্ড থেকে ঋণ (PFL), ছেড়ে যাওয়ার সময় নিষ্পত্তি (PFS), বার্ষিক সুদ ও পেমেন্ট (PFP)।'),

                steps:
                [
                    t('Provident Fund Policy : set the contribution, who can join, the interest, the loans and the forfeiture, and press Update.', 'Provident Fund Policy : চাঁদা, কে যোগ দিতে পারে, সুদ, ঋণ ও বাজেয়াপ্তির নিয়ম ঠিক করে Update চাপুন।'),
                    t('PF Members : press Add, pick the Employee and Member Since, give the opening balances and the nominee, and Save.', 'PF Members : Add চেপে Employee ও Member Since বাছুন, ওপেনিং ব্যালেন্স ও নমিনি দিন এবং Save করুন।'),
                    t('The contribution is kept back on the salary sheet of every month from the membership date.', 'সদস্য হওয়ার তারিখ থেকে প্রতি মাসের স্যালারি শিটে চাঁদা কাটা হয়।'),
                    t('PF Loans : press Add, pick the Member, give the Loan Date, Amount, Instalments and Recovery Starts, and Save.', 'PF Loans : Add চেপে Member বাছুন, Loan Date, Amount, Instalments ও Recovery Starts দিন এবং Save করুন।'),
                    t('PF Settlements : press Add, pick the Member, the Settlement Date and the Reason, and Save.', 'PF Settlements : Add চেপে Member, Settlement Date ও Reason বাছুন এবং Save করুন।'),
                    t('PF Payments : pay a loan out or pay a settlement (Paid For : PF Loan or PF Settlement).', 'PF Payments : ঋণ বা নিষ্পত্তি পরিশোধ করুন (Paid For : PF Loan বা PF Settlement)।'),
                    t('PF Interest : after the financial year is over, pick it and press Credit Interest.', 'PF Interest : অর্থবছর শেষ হলে সেটি বেছে Credit Interest চাপুন।')
                ],

                controls:
                [
                    t('Provident Fund Policy : one record; tabs Contribution, Membership, Interest & Loans, Forfeiture, Remarks; Update, Undo.', 'Provident Fund Policy : একটিই রেকর্ড; ট্যাব Contribution, Membership, Interest & Loans, Forfeiture, Remarks; Update, Undo।'),
                    t('Policy ticks : Company contributes, Yearly interest, Loans from the fund, Interest on loans.', 'পলিসির টিক : Company contributes, Yearly interest, Loans from the fund, Interest on loans।'),
                    t('Forfeiture ticks : Misconduct forfeits the company part; Death or retirement pays the whole company part; Forfeited company part goes back to the company.', 'বাজেয়াপ্তির টিক : Misconduct forfeits the company part; Death or retirement pays the whole company part; Forfeited company part goes back to the company।'),
                    t('PF Members, PF Loans, PF Settlements : lists with Add and Refresh; a loan and a settlement have no Edit.', 'PF Members, PF Loans, PF Settlements : Add ও Refresh-সহ তালিকা; ঋণ ও নিষ্পত্তিতে Edit নেই।'),
                    t('Settlement Reason : Resignation, Retirement, Termination, Misconduct, Death, Membership Cancelled or Other.', 'Settlement Reason : Resignation, Retirement, Termination, Misconduct, Death, Membership Cancelled বা Other।'),
                    t('PF Interest : Credit Interest, Delete, Refresh, with the financial year.', 'PF Interest : Credit Interest, Delete, Refresh, অর্থবছরসহ।'),
                    t('Permissions : the policy and Credit Interest need Add or Update; Save needs Add; a member Update needs Update; Delete needs Delete.', 'অনুমতি : পলিসি ও Credit Interest-এ Add বা Update; Save-এ Add; সদস্যের Update-এ Update; Delete-এ Delete লাগে।')
                ],

                rules:
                [
                    t('One live membership for an employee. Member Since cannot be before the date the policy lets the employee join.', 'এক কর্মীর একটি চালু সদস্যপদ। Member Since পলিসিতে যোগদানের অনুমোদিত তারিখের আগে হতে পারে না।'),
                    t('A member with contributions is not deleted : settle the member. A member with a loan : delete the loan first.', 'চাঁদা থাকা সদস্য মোছা যায় না : সদস্যকে নিষ্পত্তি করুন। ঋণ থাকা সদস্য : আগে ঋণ মুছুন।'),
                    t('Loans must be on in the policy. A loan is not more than the policy percent of the own balance of the member, less what is still on loan.', 'পলিসিতে ঋণ চালু থাকতে হবে। ঋণ সদস্যের নিজ ব্যালেন্সের পলিসি-শতাংশের বেশি নয়, বাদ চলতি ঋণ।'),
                    t('The instalments are not more than the policy allows. The recovery cannot start before the month of the loan.', 'কিস্তির সংখ্যা পলিসির সীমার বেশি নয়। ঋণের মাসের আগে আদায় শুরু হতে পারে না।'),
                    t('A loan keeps the interest terms of the day it was given. The interest is income of the fund, not money of the member.', 'ঋণ যেদিন দেওয়া হয়েছে সেদিনের সুদের শর্ত রাখে। সুদ ফান্ডের আয়, সদস্যের টাকা নয়।'),
                    t('A loan with something recovered is not deleted. A loan paid out : cancel the payment first.', 'কিছু আদায় হওয়া ঋণ মোছা যায় না। পরিশোধ হওয়া ঋণ : আগে পেমেন্ট বাতিল করুন।'),
                    t('Settlement : the member always gets the own part. The company part is decided by the policy from the reason and the years; nothing is typed.', 'নিষ্পত্তি : সদস্য নিজের অংশ সবসময় পায়। কোম্পানির অংশ পলিসি কারণ ও বছর দেখে ঠিক করে; কিছু লিখতে হয় না।'),
                    t('The loan still out is taken off the settlement. If it is more than what the member gets, recover the loan first.', 'বাকি ঋণ নিষ্পত্তি থেকে কাটা হয়। তা সদস্যের প্রাপ্যের বেশি হলে আগে ঋণ আদায় করুন।'),
                    t('Saving a settlement makes the member Settled : no more fund deduction from the salary. Deleting it makes the member Active again; a paid one needs its payment cancelled first.', 'নিষ্পত্তি Save করলে সদস্য Settled হয় : বেতন থেকে আর ফান্ড কাটা হয় না। মুছলে সদস্য আবার Active হয়; পরিশোধ হলে আগে পেমেন্ট বাতিল করতে হবে।'),
                    t('Interest : once a financial year, only after the year is over, and only when Yearly interest is on. Delete it to work it out again.', 'সুদ : অর্থবছরে একবার, বছর শেষ হওয়ার পরে, এবং Yearly interest চালু থাকলে। আবার হিসাব করতে Delete করুন।')
                ],

                switches:
                [
                ],

                posts:
                [
                    t('Salary sheet posted : Debit Provident Fund - Company Contribution; Credit Provident Fund - Members Fund (own and company part).', 'স্যালারি শিট পোস্ট : Provident Fund - Company Contribution ডেবিট; Provident Fund - Members Fund ক্রেডিট (নিজের ও কোম্পানির অংশ)।'),
                    t('Loan instalment on the salary sheet : Credit Provident Fund - Loan Receivable (principal) and Provident Fund - Loan Interest Income (interest).', 'স্যালারি শিটে ঋণের কিস্তি : Provident Fund - Loan Receivable ক্রেডিট (আসল) ও Provident Fund - Loan Interest Income ক্রেডিট (সুদ)।'),
                    t('Settlement : a Journal Voucher. Debit Provident Fund - Members Fund; Credit Forfeiture Income or Forfeiture to Company, Loan Receivable, Loan Interest Income and Provident Fund - Settlement Payable (net payable).', 'নিষ্পত্তি : একটি Journal Voucher। Provident Fund - Members Fund ডেবিট; Forfeiture Income বা Forfeiture to Company, Loan Receivable, Loan Interest Income ও Provident Fund - Settlement Payable (নিট প্রদেয়) ক্রেডিট।'),
                    t('Credit Interest : a Journal Voucher. Debit Provident Fund - Interest Expense; Credit Provident Fund - Members Fund.', 'Credit Interest : একটি Journal Voucher। Provident Fund - Interest Expense ডেবিট; Provident Fund - Members Fund ক্রেডিট।'),
                    t('PF Payments : a Payment Voucher. Debit Provident Fund - Settlement Payable or Provident Fund - Loan Receivable; Credit the cash, bank or MFS account.', 'PF Payments : একটি Payment Voucher। Provident Fund - Settlement Payable বা Provident Fund - Loan Receivable ডেবিট; ক্যাশ, ব্যাংক বা MFS হিসাব ক্রেডিট।'),
                    t('Opening balances of a member post nothing. Deleting the interest or a settlement cancels its voucher.', 'সদস্যের ওপেনিং ব্যালেন্সে কিছু পোস্ট হয় না। সুদ বা নিষ্পত্তি মুছলে তার ভাউচার বাতিল হয়।')
                ]
            },

            //===================================================
            // 13. Reports
            //===================================================
            {
                key:'hr-reports',

                icon:'fas fa-chart-column',

                art:'catalog',

                title:t('HR Reports', 'এইচআর রিপোর্ট (HR Reports)'),

                where:'Human Resource Management > HR Reports > Staff & Payroll Reports / PF Reports',

                inFlow:false,

                summary:t(
                    'Read-only reports : the staff list, the leave balance, the salary register and the provident fund reports.',
                    'শুধু দেখার রিপোর্ট : কর্মীর তালিকা, ছুটির ব্যালেন্স, স্যালারি রেজিস্টার ও প্রভিডেন্ট ফান্ডের রিপোর্ট।'),

                steps:
                [
                    t('Open Staff & Payroll Reports and pick the tab : Staff List, Leave Balance or Salary Register.', 'Staff & Payroll Reports খুলে ট্যাব বাছুন : Staff List, Leave Balance বা Salary Register।'),
                    t('Set the filters : Year, All Branches, All Departments, Status or Sheets.', 'ফিল্টার ঠিক করুন : Year, All Branches, All Departments, Status বা Sheets।'),
                    t('Press Excel or Print for what is on the screen.', 'স্ক্রিনে যা আছে তার জন্য Excel বা Print চাপুন।'),
                    t('Open PF Reports and pick the tab : Fund Summary, Member Statement or Contribution Register.', 'PF Reports খুলে ট্যাব বাছুন : Fund Summary, Member Statement বা Contribution Register।')
                ],

                controls:
                [
                    t('Staff & Payroll Reports : Excel, Print (A4 landscape), Refresh; search.', 'Staff & Payroll Reports : Excel, Print (A4 landscape), Refresh; সার্চ।'),
                    t('Status : Active, Inactive, All Employees. Sheets : All Sheets, Posted Only.', 'Status : Active, Inactive, All Employees। Sheets : All Sheets, Posted Only।'),
                    t('PF Reports : Print, Refresh; pick the member for Member Statement and the month for Contribution Register.', 'PF Reports : Print, Refresh; Member Statement-এ সদস্য এবং Contribution Register-এ মাস বাছুন।'),
                    t('Permissions : Staff & Payroll Reports needs View.', 'অনুমতি : Staff & Payroll Reports-এ View লাগে।')
                ],

                rules:
                [
                    t('The reports change nothing.', 'রিপোর্ট কিছুই বদলায় না।'),
                    t('Leave Balance is for a leave year, which is the financial year.', 'Leave Balance একটি ছুটির বছরের জন্য, যা অর্থবছর।'),
                    t('The attendance register is the Monthly Attendance page; the attendance sheet of an employee prints from the Daily Attendance list.', 'হাজিরা রেজিস্টার হলো Monthly Attendance পেজ; কর্মীর হাজিরা শিট Daily Attendance তালিকা থেকে প্রিন্ট হয়।')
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
