//===============================================================
// Operation Guideline : Security & Permission (MOD-006)
//
// Written from the rules of Role Profile, Activity Assignment,
// Access Requests, User Profile, Role Assignment, Branch
// Assignment, Special Assignment, the sign-in page, the user menu
// (Change Password, Switch Branch) and Security Configuration, as
// they stood on 2026-12-25. When a rule or a switch of these pages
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


export const SECURITY_PERMISSION_GUIDELINE:
    ModuleGuideline =
    {
        moduleCode:'MOD-006',

        title:t('Security & Permission', 'সিকিউরিটি ও পারমিশন'),

        intro:t(
            'Who may sign in and what each person may do : a role is made, the role gets its pages and activities, the person gets a user, the user gets roles and branches. After the flow come the extra access of one user, the sign-in and password rules and the module\'s switch.',
            'কে সাইন ইন করতে পারবে এবং কে কী করতে পারবে : একটি রোল তৈরি হয়, রোল তার পেজ ও অ্যাক্টিভিটি পায়, ব্যক্তি একটি ইউজার পান, ইউজার রোল ও শাখা পান। ধারার পরে আছে একজন ইউজারের বাড়তি অ্যাক্সেস, সাইন ইন ও পাসওয়ার্ডের নিয়ম এবং মডিউলের সুইচ।'),

        operations:
        [
            //===================================================
            // 1. Role Profile
            //===================================================
            {
                key:'role-profile',

                icon:'fas fa-user-shield',

                art:'people',

                title:t('Role Profile', 'রোল প্রোফাইল (Role Profile)'),

                where:'Security & Permission > Role Management > Role Profile',

                summary:t(
                    'A role is a named group of permissions (Accountant, Salesman, Store Keeper ...). The role itself holds nothing : its pages and activities are given on Activity Assignment, and it is given to users on Role Assignment.',
                    'রোল হলো অনুমতির একটি নামযুক্ত দল (Accountant, Salesman, Store Keeper ...)। রোলের নিজের কিছু নেই : তার পেজ ও অ্যাক্টিভিটি Activity Assignment-এ দেওয়া হয়, এবং Role Assignment-এ ইউজারকে রোল দেওয়া হয়।'),

                steps:
                [
                    t('Open Role Profile and press Add.', 'Role Profile খুলে Add চাপুন।'),
                    t('Give the Profile Name. The Profile Code and the Display Order are filled in for you.', 'Profile Name দিন। Profile Code ও Display Order নিজে থেকে বসে যায়।'),
                    t('Keep the Status Active and press Save.', 'Status Active রেখে Save চাপুন।'),
                    t('Next give the role its pages and activities (the next step).', 'এরপর রোলকে তার পেজ ও অ্যাক্টিভিটি দিন (পরের ধাপ)।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filter All Status; search; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status; সার্চ; সারি View, Edit, Delete।'),
                    t('Form : Profile Code (read only), Profile Name, Display Order, Remarks, Status; Save or Update, Clear, back arrow.', 'ফর্ম : Profile Code (শুধু দেখার), Profile Name, Display Order, Remarks, Status; Save বা Update, Clear, ফেরার তীর।'),
                    t('Permissions : Add and Save show with Add; Update and the row Edit with Update; the row Delete with Delete; Restore with Restore; the row View with View.', 'অনুমতি : Add ও Save দেখায় Add থাকলে; Update ও সারির Edit দেখায় Update থাকলে; সারির Delete দেখায় Delete থাকলে; Restore দেখায় Restore থাকলে; সারির View দেখায় View থাকলে।')
                ],

                rules:
                [
                    t('The code is made by the system (e.g. RP-002) and cannot be typed.', 'কোড সিস্টেম তৈরি করে (যেমন RP-002), হাতে লেখা যায় না।'),
                    t('Profile Code, Profile Name and Display Order are required.', 'Profile Code, Profile Name ও Display Order আবশ্যক।'),
                    t('A role that has an Activity Assignment is not deleted : the page says "Delete Not Allowed".', 'Activity Assignment থাকা রোল মোছা যায় না : পেজ "Delete Not Allowed" দেখায়।'),
                    t('An Inactive role gives no access : its users lose the pages they had only through that role.', 'Inactive রোল কোনো অ্যাক্সেস দেয় না : শুধু ওই রোলের মাধ্যমে পাওয়া পেজগুলো ইউজাররা হারান।'),
                    t('Restore brings back the role that was deleted last.', 'Restore সর্বশেষ মোছা রোলটি ফিরিয়ে আনে।'),
                    t('History (the clock icon) shows who created, updated, deleted and restored the roles.', 'History (ঘড়ির আইকন) দেখায় কে রোল তৈরি, আপডেট, ডিলিট ও রিস্টোর করেছেন।')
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
            // 2. Activity Assignment
            //===================================================
            {
                key:'activity-assignment',

                icon:'fas fa-list-check',

                art:'terms',

                title:t('Activity Assignment', 'অ্যাক্টিভিটি অ্যাসাইনমেন্ট (Activity Assignment)'),

                where:'Security & Permission > Role Management > Activity Assignment',

                summary:t(
                    'What a role may open and do : its pages (module, menu, sub menu) and, on each page, the ticked activities. One Activity Assignment per role.',
                    'একটি রোল কী খুলতে ও করতে পারবে : তার পেজ (মডিউল, মেনু, সাব মেনু) এবং প্রতি পেজে টিক দেওয়া অ্যাক্টিভিটি। প্রতি রোলে একটি Activity Assignment।'),

                steps:
                [
                    t('Open Activity Assignment and press Add. Pick the Role Profile.', 'Activity Assignment খুলে Add চাপুন। Role Profile বাছুন।'),
                    t('Pick the Module, the Menu and the Sub Menu (each list also has All) and press Add. The pages come into the table.', 'Module, Menu ও Sub Menu বাছুন (প্রতি তালিকায় All-ও আছে) এবং Add চাপুন। পেজগুলো টেবিলে আসে।'),
                    t('On each page row tick the activities the role may do. The box in the column header ticks that activity on every row.', 'প্রতি পেজের সারিতে রোল যে অ্যাক্টিভিটি করতে পারবে তাতে টিক দিন। কলামের হেডারের বক্স সব সারিতে ওই অ্যাক্টিভিটিতে টিক দেয়।'),
                    t('Add the pages of the other modules the same way, then press Save.', 'একইভাবে অন্য মডিউলের পেজ যোগ করুন, তারপর Save চাপুন।'),
                    t('Ask the users of the role to log in again : the new access shows after the next login.', 'রোলের ইউজারদের আবার লগ ইন করতে বলুন : নতুন অ্যাক্সেস পরের লগ ইনের পরে দেখায়।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filter All Status; columns Role Profile, Pages, Activities, Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status; কলাম Role Profile, Pages, Activities, Status; সারি View, Edit, Delete।'),
                    t('Form : Select Role Profile, Select Module, Select Menu, Select Sub Menu, Add, Reset; search "Search menu or sub menu..."; the counter shows Submenus and Activity.', 'ফর্ম : Select Role Profile, Select Module, Select Menu, Select Sub Menu, Add, Reset; সার্চ "Search menu or sub menu..."; কাউন্টারে Submenus ও Activity দেখায়।'),
                    t('Table : Sub Menu, the activity tick boxes, and the row Action that removes the page from the role.', 'টেবিল : Sub Menu, অ্যাক্টিভিটির টিক বক্স, এবং সারির Action যা পেজটি রোল থেকে সরায়।'),
                    t('View : opens the page and shows its rows. Tick it on every page the role uses.', 'View : পেজ খোলে ও তার সারি দেখায়। রোল যে পেজ ব্যবহার করে তার প্রতিটিতে টিক দিন।'),
                    t('Add : the Add button and Save on a new record.', 'Add : Add বাটন এবং নতুন রেকর্ডে Save।'),
                    t('Update : the row Edit and the Update button.', 'Update : সারির Edit এবং Update বাটন।'),
                    t('Delete : the row Delete.', 'Delete : সারির Delete।'),
                    t('Restore : the Restore button that brings back a deleted record.', 'Restore : মোছা রেকর্ড ফিরিয়ে আনার Restore বাটন।'),
                    t('Print : the Print button of the page (documents, lists, Excel).', 'Print : পেজের Print বাটন (ডকুমেন্ট, তালিকা, Excel)।'),
                    t('Page activities (Approve, Post, Cancel, Refund, Return, Place Order ...) : shown only on the rows of the pages that have that action. Tick each one for the role that may do it.', 'পেজ অ্যাক্টিভিটি (Approve, Post, Cancel, Refund, Return, Place Order ...) : শুধু যে পেজে ওই কাজ আছে তার সারিতে দেখায়। যে রোল কাজটি করতে পারবে তার জন্য প্রতিটিতে টিক দিন।'),
                    t('Change Configuration and Manage Configurations : let a role change the switches of its pages, or every switch of the module (see Security Configuration below).', 'Change Configuration ও Manage Configurations : রোলকে তার পেজের সুইচ, বা মডিউলের সব সুইচ বদলাতে দেয় (নিচে Security Configuration দেখুন)।')
                ],

                rules:
                [
                    t('A page shows in the user\'s sidebar when at least one activity is ticked on it for one of the user\'s roles.', 'ইউজারের কোনো রোলে পেজটিতে অন্তত একটি অ্যাক্টিভিটিতে টিক থাকলে পেজ সাইডবারে দেখায়।'),
                    t('Without an activity its button or row icon is hidden. Many pages also check again on saving and refuse with "You do not have the ... permission".', 'অ্যাক্টিভিটি না থাকলে তার বাটন বা সারির আইকন লুকানো থাকে। অনেক পেজ Save-এর সময় আবার পরীক্ষা করে এবং "You do not have the ... permission" বলে ফিরিয়ে দেয়।'),
                    t('One assignment per role : on Add only the roles with no assignment are offered, and the role is locked on Edit.', 'প্রতি রোলে একটি অ্যাসাইনমেন্ট : Add-এ শুধু অ্যাসাইনমেন্ট ছাড়া রোল দেখায়, এবং Edit-এ রোল বদলানো যায় না।'),
                    t('A new assignment needs the Role Profile and at least one page. The same page cannot be added twice ("Already Added").', 'নতুন অ্যাসাইনমেন্টে Role Profile ও অন্তত একটি পেজ লাগে। একই পেজ দুবার যোগ হয় না ("Already Added")।'),
                    t('On Edit, removing every page and pressing Update deletes the whole assignment of the role.', 'Edit-এ সব পেজ সরিয়ে Update চাপলে রোলের পুরো অ্যাসাইনমেন্ট মুছে যায়।'),
                    t('The Infrastructure Control module is reserved for the first role (RP-001) : it cannot be given to another role.', 'Infrastructure Control মডিউল প্রথম রোলের (RP-001) জন্য সংরক্ষিত : অন্য রোলকে দেওয়া যায় না।'),
                    t('After a new page or a new page activity is added to the software, tick it here for the roles that may use it, then log in again.', 'সফটওয়্যারে নতুন পেজ বা নতুন পেজ অ্যাক্টিভিটি যোগ হলে, যে রোল তা ব্যবহার করবে তার জন্য এখানে টিক দিন, তারপর আবার লগ ইন করুন।'),
                    t('A module that is not in the company\'s package gives no access, even when it is ticked.', 'কোম্পানির প্যাকেজে না থাকা মডিউলে টিক থাকলেও কোনো অ্যাক্সেস দেয় না।'),
                    t('Save and Update on this form show only when you have Add or Update on Activity Assignment.', 'এই ফর্মের Save ও Update শুধু তখন দেখায় যখন আপনার Activity Assignment-এ Add বা Update আছে।')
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
            // 3. Access Requests
            //===================================================
            {
                key:'access-requests',

                icon:'fas fa-user-clock',

                art:'workspace',

                title:t('Access Requests', 'অ্যাক্সেস রিকোয়েস্ট (Access Requests)'),

                where:'Security & Permission > User Management > Access Requests',

                summary:t(
                    'A new person asks for an account on the sign-in page with a Login ID and a password of their own. The administrator approves it here with a role and the branches : only then is the user made.',
                    'নতুন ব্যক্তি সাইন ইন পেজে নিজের Login ID ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট চান। অ্যাডমিনিস্ট্রেটর এখানে রোল ও শাখা দিয়ে অনুমোদন করেন : তখনই ইউজার তৈরি হয়।'),

                steps:
                [
                    t('The person fills in the request on the sign-in page. Until it is decided, signing in answers that the request is waiting for approval.', 'ব্যক্তি সাইন ইন পেজে রিকোয়েস্ট পূরণ করেন। সিদ্ধান্ত না হওয়া পর্যন্ত সাইন ইন করলে জানায় রিকোয়েস্ট অনুমোদনের অপেক্ষায়।'),
                    t('Open Access Requests. The waiting requests are on the Pending tab.', 'Access Requests খুলুন। অপেক্ষমাণ রিকোয়েস্ট Pending ট্যাবে থাকে।'),
                    t('Press Approve, choose the Role and tick the Branches, then press "Approve and make the user".', 'Approve চাপুন, Role বাছুন ও Branches-এ টিক দিন, তারপর "Approve and make the user" চাপুন।'),
                    t('The person can sign in at once with the Login ID and the password they chose.', 'ব্যক্তি সাথে সাথে নিজের Login ID ও বেছে নেওয়া পাসওয়ার্ড দিয়ে সাইন ইন করতে পারেন।'),
                    t('Not one of your staff : press Reject and give a reason if you wish.', 'আপনার কর্মী না হলে : Reject চাপুন এবং চাইলে কারণ লিখুন।')
                ],

                controls:
                [
                    t('Tabs : Pending, Approved, Rejected, All, each with its count. Tool : Refresh.', 'ট্যাব : Pending, Approved, Rejected, All, প্রতিটির সংখ্যাসহ। টুল : Refresh।'),
                    t('Columns : Person, Login ID, Contact, Requested, Status (with who decided and when), Actions.', 'কলাম : Person, Login ID, Contact, Requested, Status (কে ও কখন সিদ্ধান্ত নিয়েছেন সহ), Actions।'),
                    t('Approve and Reject : on a Pending request. They need Update on Access Requests; without it the page is "View only".', 'Approve ও Reject : Pending রিকোয়েস্টে। Access Requests-এ Update লাগে; না থাকলে পেজ "View only"।'),
                    t('Approve pop-up : Role, Branches with Select all / Clear all, Cancel, "Approve and make the user".', 'Approve পপ-আপ : Role, Select all / Clear all-সহ Branches, Cancel, "Approve and make the user"।'),
                    t('Reject pop-up : Reason (optional), Cancel, Reject.', 'Reject পপ-আপ : Reason (ঐচ্ছিক), Cancel, Reject।')
                ],

                rules:
                [
                    t('Opening the page needs View; deciding needs Update. The server refuses a decision without it.', 'পেজ খুলতে View লাগে; সিদ্ধান্ত নিতে Update লাগে। এটি ছাড়া সার্ভার সিদ্ধান্ত ফিরিয়ে দেয়।'),
                    t('Approve needs one role and at least one branch.', 'Approve-এ একটি রোল ও অন্তত একটি শাখা লাগে।'),
                    t('Approving makes the User Profile (Active), its Role Assignment and its Branch Assignment in one go.', 'Approve করলে একসাথে User Profile (Active), তার Role Assignment ও Branch Assignment তৈরি হয়।'),
                    t('When the Login ID is already in use the request is not approved : reject it and ask for a new one.', 'Login ID আগে থেকে ব্যবহৃত হলে রিকোয়েস্ট অনুমোদন হয় না : Reject করে নতুন রিকোয়েস্ট চান।'),
                    t('The package of the company allows a fixed number of active users. When it is full, make a user Inactive first or ask AppCore to raise the limit.', 'কোম্পানির প্যাকেজে নির্দিষ্ট সংখ্যক সক্রিয় ইউজার থাকতে পারে। পূর্ণ হলে আগে একজন ইউজার Inactive করুন বা AppCore-কে সীমা বাড়াতে বলুন।'),
                    t('A request is decided once : an Approved or Rejected request cannot be decided again.', 'রিকোয়েস্টে একবারই সিদ্ধান্ত হয় : Approved বা Rejected রিকোয়েস্টে আবার সিদ্ধান্ত নেওয়া যায় না।'),
                    t('Reject makes no user. A rejected request is kept 30 days as a record, then removed.', 'Reject করলে ইউজার তৈরি হয় না। Rejected রিকোয়েস্ট ৩০ দিন রেকর্ড হিসেবে থাকে, তারপর সরে যায়।'),
                    t('The password in a request must be at least 8 characters long. Nobody else sees it.', 'রিকোয়েস্টের পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে। অন্য কেউ তা দেখতে পান না।')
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
            // 4. User Profile
            //===================================================
            {
                key:'user-profile',

                icon:'fas fa-user',

                art:'people',

                title:t('User Profile', 'ইউজার প্রোফাইল (User Profile)'),

                where:'Security & Permission > User Management > User Profile',

                summary:t(
                    'The register of the users : Login ID, names, designation, contact, photo and status. A user is made Inactive here when the person must no longer sign in.',
                    'ইউজারদের রেজিস্টার : Login ID, নাম, পদবি, যোগাযোগ, ছবি ও অবস্থা। ব্যক্তি আর সাইন ইন করবেন না হলে এখানে ইউজার Inactive করা হয়।'),

                steps:
                [
                    t('Open User Profile. Press Edit on a user to change the details, or Add for a new one.', 'User Profile খুলুন। তথ্য বদলাতে ইউজারের Edit চাপুন, বা নতুনের জন্য Add।'),
                    t('Give the User Name / Login ID, Display Name, Full Name, Email and Mobile No.; pick the Designation.', 'User Name / Login ID, Display Name, Full Name, Email ও Mobile No. দিন; Designation বাছুন।'),
                    t('On the Photo step add the photo if you wish.', 'চাইলে Photo ধাপে ছবি যোগ করুন।'),
                    t('Set the Status, and Document Signing Authority to Yes when the person signs printed documents. Press Save.', 'Status দিন, এবং ব্যক্তি প্রিন্ট করা ডকুমেন্টে সই করলে Document Signing Authority Yes করুন। Save চাপুন।'),
                    t('Then give the user roles (Role Assignment) and branches (Branch Assignment).', 'এরপর ইউজারকে রোল (Role Assignment) ও শাখা (Branch Assignment) দিন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; search; columns User Name / Login ID, Display Name, Full Name, Primary Role, Email, Mobile No., Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; সার্চ; কলাম User Name / Login ID, Display Name, Full Name, Primary Role, Email, Mobile No., Status; সারি View, Edit, Delete।'),
                    t('Form : steps User Profile Identification and Photo; Save or Update, Clear, back arrow.', 'ফর্ম : ধাপ User Profile Identification ও Photo; Save বা Update, Clear, ফেরার তীর।'),
                    t('Status : Active = the person may sign in. Inactive = signing in answers "Your Login ID is inactive".', 'Status : Active = ব্যক্তি সাইন ইন করতে পারেন। Inactive = সাইন ইন করলে "Your Login ID is inactive" জানায়।'),
                    t('Document Signing Authority : Yes = the user may sign printed documents. Several users may have it.', 'Document Signing Authority : Yes = ইউজার প্রিন্ট করা ডকুমেন্টে সই করতে পারেন। একাধিক ইউজারের থাকতে পারে।'),
                    t('Permissions : Add and Save show with Add; Update and the row Edit with Update; the row Delete with Delete; Restore with Restore.', 'অনুমতি : Add ও Save দেখায় Add থাকলে; Update ও সারির Edit দেখায় Update থাকলে; সারির Delete দেখায় Delete থাকলে; Restore দেখায় Restore থাকলে।')
                ],

                rules:
                [
                    t('The User Profile Code is made by the system (e.g. CUP-001).', 'User Profile Code সিস্টেম তৈরি করে (যেমন CUP-001)।'),
                    t('User Name / Login ID, Display Name, Full Name, Email and Mobile No. are required.', 'User Name / Login ID, Display Name, Full Name, Email ও Mobile No. আবশ্যক।'),
                    t('The Login ID must be unique. A Login ID of a deleted user is also taken : use another one.', 'Login ID অবশ্যই আলাদা হতে হবে। মোছা ইউজারের Login ID-ও ব্যবহৃত ধরা হয় : অন্যটি দিন।'),
                    t('No password is typed on this page. A new person gets a password by asking for an account on the sign-in page (Access Requests) : they choose it themselves.', 'এই পেজে পাসওয়ার্ড লেখা হয় না। নতুন ব্যক্তি সাইন ইন পেজে অ্যাকাউন্ট চেয়ে (Access Requests) পাসওয়ার্ড পান : তিনি নিজেই তা বেছে নেন।'),
                    t('The package of the company allows a fixed number of active users : saving a new Active user, making an Inactive user Active, or Restore is refused when it is full.', 'কোম্পানির প্যাকেজে নির্দিষ্ট সংখ্যক সক্রিয় ইউজার থাকতে পারে : পূর্ণ হলে নতুন Active ইউজার Save, Inactive ইউজারকে Active করা বা Restore হয় না।'),
                    t('A user who has a Role Assignment or a Special Assignment is not deleted ("Delete Blocked") : make the user Inactive, or delete those assignments first.', 'Role Assignment বা Special Assignment থাকা ইউজার মোছা যায় না ("Delete Blocked") : ইউজার Inactive করুন, বা আগে ওই অ্যাসাইনমেন্ট মুছুন।'),
                    t('Photo : JPG, JPEG, PNG or WEBP, up to 5 MB.', 'ছবি : JPG, JPEG, PNG বা WEBP, সর্বোচ্চ ৫ MB।'),
                    t('When someone leaves, make the user Inactive : the history of the work stays under that user.', 'কেউ চলে গেলে ইউজার Inactive করুন : কাজের ইতিহাস ওই ইউজারের নামেই থাকে।')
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
            // 5. Role Assignment
            //===================================================
            {
                key:'role-assignment',

                icon:'fas fa-user-tag',

                art:'catalog',

                title:t('Role Assignment', 'রোল অ্যাসাইনমেন্ট (Role Assignment)'),

                where:'Security & Permission > User Management > Role Assignment',

                summary:t(
                    'The roles of a user. A user may have several roles : the access is everything the roles give together. One Role Assignment per user.',
                    'একজন ইউজারের রোল। ইউজারের একাধিক রোল থাকতে পারে : সব রোল মিলে যা দেয় সেটাই তার অ্যাক্সেস। প্রতি ইউজারে একটি Role Assignment।'),

                steps:
                [
                    t('Open Role Assignment and press Add (for a user with no roles yet), or Edit on the user\'s row.', 'Role Assignment খুলে Add চাপুন (যে ইউজারের এখনো রোল নেই), বা ইউজারের সারিতে Edit।'),
                    t('Pick the User Profile, pick a Role Profile and press Add. Repeat for each role.', 'User Profile বাছুন, একটি Role Profile বেছে Add চাপুন। প্রতি রোলের জন্য আবার করুন।'),
                    t('Remove a role with the bin icon on its row.', 'সারির বিন আইকন দিয়ে রোল সরান।'),
                    t('Press Save or Update. The user logs in again to get the change.', 'Save বা Update চাপুন। পরিবর্তন পেতে ইউজার আবার লগ ইন করেন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filter All Status; columns User Profile Code, Display Name, Full Name, Primary Role, Role Profiles, Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status; কলাম User Profile Code, Display Name, Full Name, Primary Role, Role Profiles, Status; সারি View, Edit, Delete।'),
                    t('Form : Select User Profile, Select Role Profile, Add, Reset; table Role Profile Code, Role Profile, Actions; Save or Update, Clear.', 'ফর্ম : Select User Profile, Select Role Profile, Add, Reset; টেবিল Role Profile Code, Role Profile, Actions; Save বা Update, Clear।'),
                    t('Primary Role : the role that was added first. It is the one shown on the User Profile list.', 'Primary Role : যে রোল প্রথমে যোগ হয়েছে। User Profile তালিকায় এটিই দেখায়।')
                ],

                rules:
                [
                    t('One assignment per user : on Add only the users with no assignment are offered, and the user is locked on Edit.', 'প্রতি ইউজারে একটি অ্যাসাইনমেন্ট : Add-এ শুধু অ্যাসাইনমেন্ট ছাড়া ইউজার দেখায়, এবং Edit-এ ইউজার বদলানো যায় না।'),
                    t('A new assignment needs the User Profile and at least one role. The same role cannot be added twice.', 'নতুন অ্যাসাইনমেন্টে User Profile ও অন্তত একটি রোল লাগে। একই রোল দুবার যোগ হয় না।'),
                    t('On Edit, removing every role and pressing Update deletes the assignment : the user then has no role.', 'Edit-এ সব রোল সরিয়ে Update চাপলে অ্যাসাইনমেন্ট মুছে যায় : তখন ইউজারের কোনো রোল থাকে না।'),
                    t('A user with no role sees no page, unless a Special Assignment gives some.', 'রোল ছাড়া ইউজার কোনো পেজ দেখেন না, যদি না Special Assignment কিছু দেয়।'),
                    t('An Inactive role in the list gives nothing until it is Active again.', 'তালিকার Inactive রোল আবার Active না হওয়া পর্যন্ত কিছু দেয় না।'),
                    t('Restore brings back the assignment that was deleted last.', 'Restore সর্বশেষ মোছা অ্যাসাইনমেন্টটি ফিরিয়ে আনে।')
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
            // 6. Branch Assignment
            //===================================================
            {
                key:'branch-assignment',

                icon:'fas fa-code-branch',

                art:'branches',

                title:t('Branch Assignment', 'ব্রাঞ্চ অ্যাসাইনমেন্ট (Branch Assignment)'),

                where:'Security & Permission > User Management > Branch Assignment',

                summary:t(
                    'The branches a user may work in. Without an active branch the person cannot sign in. One Branch Assignment per user.',
                    'ইউজার যে শাখাগুলোতে কাজ করতে পারেন। সক্রিয় শাখা ছাড়া ব্যক্তি সাইন ইন করতে পারেন না। প্রতি ইউজারে একটি Branch Assignment।'),

                steps:
                [
                    t('Open Branch Assignment and press Add (for a user with no branches yet), or Edit on the user\'s row.', 'Branch Assignment খুলে Add চাপুন (যে ইউজারের এখনো শাখা নেই), বা ইউজারের সারিতে Edit।'),
                    t('Pick the User Profile, pick a Branch and press Add. Repeat for each branch of the user.', 'User Profile বাছুন, একটি Branch বেছে Add চাপুন। ইউজারের প্রতি শাখার জন্য আবার করুন।'),
                    t('Press Save or Update.', 'Save বা Update চাপুন।'),
                    t('With one branch the user signs in straight into it. With two or more the sign-in page asks "Please select a branch to continue".', 'একটি শাখা থাকলে ইউজার সরাসরি তাতে সাইন ইন করেন। দুই বা বেশি থাকলে সাইন ইন পেজ "Please select a branch to continue" বলে শাখা চায়।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filter All Status; columns User Profile Code, Display Name, Full Name, Default Branch, Branches, Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status; কলাম User Profile Code, Display Name, Full Name, Default Branch, Branches, Status; সারি View, Edit, Delete।'),
                    t('Form : Select User Profile, the branch list, Add, Reset; table Branch Code, Branch, Actions; Save or Update, Clear.', 'ফর্ম : Select User Profile, শাখার তালিকা, Add, Reset; টেবিল Branch Code, Branch, Actions; Save বা Update, Clear।'),
                    t('Default Branch : the branch that was added first.', 'Default Branch : যে শাখা প্রথমে যোগ হয়েছে।'),
                    t('Switch Branch (user menu and the Branch chip of the top bar) : shown to a user with two or more active branches.', 'Switch Branch (ইউজার মেনু ও টপ বারের Branch চিপ) : দুই বা বেশি সক্রিয় শাখার ইউজারকে দেখায়।')
                ],

                rules:
                [
                    t('One assignment per user : on Add only the users with no assignment are offered, and the user is locked on Edit.', 'প্রতি ইউজারে একটি অ্যাসাইনমেন্ট : Add-এ শুধু অ্যাসাইনমেন্ট ছাড়া ইউজার দেখায়, এবং Edit-এ ইউজার বদলানো যায় না।'),
                    t('The assignment always keeps at least one branch, on Save and on Update. The same branch cannot be added twice.', 'অ্যাসাইনমেন্টে সবসময় অন্তত একটি শাখা থাকে, Save ও Update-এ। একই শাখা দুবার যোগ হয় না।'),
                    t('Only Active branches count. With no active branch signing in answers "No active branch is assigned to your Login ID".', 'শুধু Active শাখা গণ্য হয়। সক্রিয় শাখা না থাকলে সাইন ইন করলে "No active branch is assigned to your Login ID" জানায়।'),
                    t('Give a branch only to the people who work there.', 'শাখা শুধু সেখানে কাজ করা ব্যক্তিদের দিন।'),
                    t('A user of several branches works, on a Motor Bikes, Spare Parts or Accessories page, in one of his branches that runs that business line. The Branch chip of the top bar lists them.', 'একাধিক শাখার ইউজার Motor Bikes, Spare Parts বা Accessories পেজে তার যে শাখা ওই বিজনেস লাইন চালায় তাতে কাজ করেন। টপ বারের Branch চিপ সেগুলোর তালিকা দেখায়।'),
                    t('A switch is only to a branch of this list : another branch answers "That branch is not assigned to your Login ID".', 'শুধু এই তালিকার শাখায় বদল করা যায় : অন্য শাখায় "That branch is not assigned to your Login ID" জানায়।')
                ],

                switches:
                [
                    t('Security Configuration > Allow Branch Switch Without Re-login : ON = a user with two or more active branches moves to another of them with Switch Branch, without logging out. OFF = the user logs out and logs in to the other branch.', 'Security Configuration > Allow Branch Switch Without Re-login : ON = দুই বা বেশি সক্রিয় শাখার ইউজার লগ আউট না করে Switch Branch দিয়ে অন্য শাখায় যান। OFF = ইউজার লগ আউট করে অন্য শাখায় লগ ইন করেন।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            },

            //===================================================
            // 7. Special Assignment
            //===================================================
            {
                key:'special-assignment',

                icon:'fas fa-user-plus',

                art:'palette',

                title:t('Special Assignment', 'স্পেশাল অ্যাসাইনমেন্ট (Special Assignment)'),

                where:'Security & Permission > User Management > Special Assignment',

                inFlow:false,

                summary:t(
                    'Extra pages and activities for one user, on top of the roles. Use it for the one person who needs a little more than the role gives, instead of making a new role.',
                    'রোলের ওপরে একজন ইউজারের জন্য বাড়তি পেজ ও অ্যাক্টিভিটি। নতুন রোল না বানিয়ে, যে একজনের রোলের চেয়ে একটু বেশি দরকার তার জন্য ব্যবহার করুন।'),

                steps:
                [
                    t('Open Special Assignment and press Add. Pick the User Profile.', 'Special Assignment খুলে Add চাপুন। User Profile বাছুন।'),
                    t('Pick the Module, the Menu and the Sub Menu and press Add.', 'Module, Menu ও Sub Menu বেছে Add চাপুন।'),
                    t('Tick the extra activities on each page row and press Save.', 'প্রতি পেজের সারিতে বাড়তি অ্যাক্টিভিটিতে টিক দিয়ে Save চাপুন।'),
                    t('The user logs in again to get the extra access.', 'বাড়তি অ্যাক্সেস পেতে ইউজার আবার লগ ইন করেন।')
                ],

                controls:
                [
                    t('List : Add, Refresh, Restore, History; filter All Status; columns User Profile Code, Display Name, Full Name, Submenus, Activities, Status; rows View, Edit, Delete.', 'তালিকা : Add, Refresh, Restore, History; ফিল্টার All Status; কলাম User Profile Code, Display Name, Full Name, Submenus, Activities, Status; সারি View, Edit, Delete।'),
                    t('Form : Select User Profile, Select Module, Select Menu, Select Sub Menu, Add, Reset; search "Search menu or sub menu..."; Save or Update, Clear.', 'ফর্ম : Select User Profile, Select Module, Select Menu, Select Sub Menu, Add, Reset; সার্চ "Search menu or sub menu..."; Save বা Update, Clear।'),
                    t('The activity tick boxes work as on Activity Assignment.', 'অ্যাক্টিভিটির টিক বক্স Activity Assignment-এর মতোই কাজ করে।')
                ],

                rules:
                [
                    t('It only adds : the user keeps everything the roles give, and gets these pages and activities as well. It never takes access away.', 'এটি শুধু যোগ করে : রোল যা দেয় তা ইউজারের থাকে, এর সাথে এই পেজ ও অ্যাক্টিভিটিও পান। এটি কখনো অ্যাক্সেস কমায় না।'),
                    t('One Special Assignment per user. A new one needs the User Profile and at least one page.', 'প্রতি ইউজারে একটি Special Assignment। নতুনটিতে User Profile ও অন্তত একটি পেজ লাগে।'),
                    t('The same page cannot be added twice ("Already Added").', 'একই পেজ দুবার যোগ হয় না ("Already Added")।'),
                    t('On Edit, removing every page and pressing Update deletes the Special Assignment.', 'Edit-এ সব পেজ সরিয়ে Update চাপলে Special Assignment মুছে যায়।'),
                    t('The Infrastructure Control module is reserved and cannot be given here ("Access Restricted").', 'Infrastructure Control মডিউল সংরক্ষিত, এখানে দেওয়া যায় না ("Access Restricted")।'),
                    t('A user who has a Special Assignment is not deleted on User Profile until it is deleted.', 'Special Assignment থাকা ইউজার তা না মোছা পর্যন্ত User Profile-এ মোছা যায় না।'),
                    t('When the same extra is needed by several people, put it on a role instead.', 'একই বাড়তি অ্যাক্সেস কয়েকজনের দরকার হলে সেটি রোলে দিন।')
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
            // 8. Sign-in, password and session
            //===================================================
            {
                key:'sign-in-password-session',

                icon:'fas fa-right-to-bracket',

                art:'company',

                title:t('Sign-in, Password and Session', 'সাইন ইন, পাসওয়ার্ড ও সেশন'),

                where:'Sign-in page, and the user menu of the top bar (Change Password, Switch Branch, Logout)',

                inFlow:false,

                summary:t(
                    'What the administrator should know about signing in : what a person needs before the first login, how long a login lasts, and how a password is changed.',
                    'সাইন ইন সম্পর্কে অ্যাডমিনিস্ট্রেটরের যা জানা দরকার : প্রথম লগ ইনের আগে ব্যক্তির কী লাগে, একটি লগ ইন কতক্ষণ থাকে, এবং পাসওয়ার্ড কীভাবে বদলায়।'),

                steps:
                [
                    t('Before the first login the person needs : an Active user, a role with pages, and at least one active branch.', 'প্রথম লগ ইনের আগে ব্যক্তির লাগে : একটি Active ইউজার, পেজসহ একটি রোল, এবং অন্তত একটি সক্রিয় শাখা।'),
                    t('The person signs in with the Login ID and the password, and picks the branch when there are several.', 'ব্যক্তি Login ID ও পাসওয়ার্ড দিয়ে সাইন ইন করেন, এবং একাধিক শাখা থাকলে শাখা বাছেন।'),
                    t('To change the password : user menu > Change Password. Give the current password, the new one and the new one again.', 'পাসওয়ার্ড বদলাতে : ইউজার মেনু > Change Password। বর্তমান পাসওয়ার্ড, নতুন পাসওয়ার্ড ও আবার নতুন পাসওয়ার্ড দিন।'),
                    t('After a change of roles, activities or branches, the user presses Logout and signs in again.', 'রোল, অ্যাক্টিভিটি বা শাখা বদলের পরে ইউজার Logout চেপে আবার সাইন ইন করেন।')
                ],

                controls:
                [
                    t('Sign-in page : Login ID, password, Remember me, the forgot password link and the request for an account.', 'সাইন ইন পেজ : Login ID, পাসওয়ার্ড, Remember me, পাসওয়ার্ড ভুলে যাওয়ার লিংক এবং অ্যাকাউন্টের রিকোয়েস্ট।'),
                    t('User menu : Change Password, Switch Branch (two or more active branches), Logout.', 'ইউজার মেনু : Change Password, Switch Branch (দুই বা বেশি সক্রিয় শাখা), Logout।'),
                    t('Change Password : the information icon beside the new password lists the Password Requirements.', 'Change Password : নতুন পাসওয়ার্ডের পাশের তথ্য আইকন Password Requirements দেখায়।')
                ],

                rules:
                [
                    t('A login lasts 8 hours. With Remember me ticked it lasts 30 days. After that the person signs in again.', 'একটি লগ ইন ৮ ঘণ্টা থাকে। Remember me-তে টিক থাকলে ৩০ দিন থাকে। এরপর ব্যক্তি আবার সাইন ইন করেন।'),
                    t('On a shared computer do not tick Remember me, and press Logout when leaving.', 'একাধিক জনের ব্যবহৃত কম্পিউটারে Remember me-তে টিক দেবেন না, এবং যাওয়ার সময় Logout চাপুন।'),
                    t('New password on Change Password : 8 to 32 characters, with at least one uppercase letter, one lowercase letter, one number and one special character, and no spaces.', 'Change Password-এ নতুন পাসওয়ার্ড : ৮ থেকে ৩২ অক্ষর, অন্তত একটি বড় হাতের অক্ষর, একটি ছোট হাতের অক্ষর, একটি সংখ্যা ও একটি বিশেষ চিহ্নসহ, এবং কোনো স্পেস নয়।'),
                    t('The new password must be different from the current one. After the change the person signs in again.', 'নতুন পাসওয়ার্ড বর্তমানটি থেকে আলাদা হতে হবে। বদলের পরে ব্যক্তি আবার সাইন ইন করেন।'),
                    t('Several wrong passwords in a short time : the sign-in page asks to wait before the next try.', 'অল্প সময়ে কয়েকবার ভুল পাসওয়ার্ড দিলে : সাইন ইন পেজ পরের চেষ্টার আগে অপেক্ষা করতে বলে।'),
                    t('An Inactive user cannot sign in and cannot reset the password : the administrator makes the user Active first.', 'Inactive ইউজার সাইন ইন করতে বা পাসওয়ার্ড রিসেট করতে পারেন না : অ্যাডমিনিস্ট্রেটর আগে ইউজার Active করেন।'),
                    t('Nobody, not even the administrator, can see a user\'s password. Never share a Login ID : every action is kept in History under the user who did it.', 'কেউ, এমনকি অ্যাডমিনিস্ট্রেটরও, ইউজারের পাসওয়ার্ড দেখতে পান না। Login ID কখনো ভাগ করবেন না : প্রতিটি কাজ যিনি করেছেন তার নামে History-তে থাকে।')
                ],

                switches:
                [
                    t('Security Configuration > Allow Branch Switch Without Re-login : ON = Switch Branch is in the user menu. OFF = it answers "Branch switching is turned off. Log out and log in to the other branch."', 'Security Configuration > Allow Branch Switch Without Re-login : ON = ইউজার মেনুতে Switch Branch থাকে। OFF = "Branch switching is turned off. Log out and log in to the other branch." জানায়।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            },

            //===================================================
            // 9. Security Configuration
            //===================================================
            {
                key:'security-configuration',

                icon:'fas fa-sliders',

                art:'workspace',

                title:t('Security Configuration', 'সিকিউরিটি কনফিগারেশন (Security Configuration)'),

                where:'Security & Permission > Security Setup > Security Configuration',

                inFlow:false,

                summary:t(
                    'The switches of this module, on one page. Today it holds one switch, on the Branch Assignment page.',
                    'এই মডিউলের সুইচগুলো, এক পেজে। এখন এতে একটি সুইচ আছে, Branch Assignment পেজের।'),

                steps:
                [
                    t('Open Security Configuration. The switches are shown as cards, grouped by page.', 'Security Configuration খুলুন। সুইচগুলো পেজ অনুযায়ী দলে, কার্ড হিসেবে দেখায়।'),
                    t('Turn the switch ON or OFF. The change is kept aside until you review and apply it.', 'সুইচ ON বা OFF করুন। আপনি দেখে প্রয়োগ না করা পর্যন্ত পরিবর্তন আলাদা থাকে।'),
                    t('Review the changes and apply them.', 'পরিবর্তনগুলো দেখে প্রয়োগ করুন।')
                ],

                controls:
                [
                    t('Tools : Refresh, History, search. Add and Restore show only to a user who manages the switches.', 'টুল : Refresh, History, সার্চ। Add ও Restore শুধু সুইচ পরিচালনাকারী ইউজারকে দেখায়।'),
                    t('"No Configuration Access" : you have neither Change Configuration on your pages nor Manage Configurations. Ask the administrator.', '"No Configuration Access" : আপনার পেজে Change Configuration বা Manage Configurations কোনোটিই নেই। অ্যাডমিনিস্ট্রেটরকে বলুন।')
                ],

                rules:
                [
                    t('Tick View on Security Configuration (Activity Assignment) for the roles that may open it.', 'যে রোল এটি খুলতে পারবে তার জন্য Security Configuration-এ View টিক দিন (Activity Assignment)।'),
                    t('Change Configuration on a page : the user changes the switches of that page.', 'কোনো পেজে Change Configuration : ইউজার ওই পেজের সুইচ বদলান।'),
                    t('Manage Configurations : the user manages every switch and the approvals.', 'Manage Configurations : ইউজার সব সুইচ ও অনুমোদন পরিচালনা করেন।'),
                    t('A switch marked Critical needs a reason. A Critical change by a user with only Change Configuration waits on the Pending Approval tab until a manager approves it.', 'Critical চিহ্নিত সুইচে কারণ লাগে। শুধু Change Configuration থাকা ইউজারের Critical পরিবর্তন Pending Approval ট্যাবে থাকে, যতক্ষণ না পরিচালনাকারী অনুমোদন করেন।')
                ],

                switches:
                [
                    t('Allow Branch Switch Without Re-login (Branch Assignment page, ON at the start) : ON = a user assigned to two or more active branches can move to another of them from the user menu (Switch Branch); the login ends at the same time as before and every switch is kept in history. OFF = no switching : the user logs out and logs in to the other branch.', 'Allow Branch Switch Without Re-login (Branch Assignment পেজ, শুরুতে ON) : ON = দুই বা বেশি সক্রিয় শাখার ইউজার ইউজার মেনু (Switch Branch) থেকে অন্য শাখায় যেতে পারেন; লগ ইন আগের সময়েই শেষ হয় এবং প্রতিটি বদল হিস্ট্রিতে থাকে। OFF = বদল নেই : ইউজার লগ আউট করে অন্য শাখায় লগ ইন করেন।')
                ],

                posts:
                [
                    t('Nothing in accounts.', 'হিসাবে কিছু নয়।')
                ]
            }
        ]
    };
