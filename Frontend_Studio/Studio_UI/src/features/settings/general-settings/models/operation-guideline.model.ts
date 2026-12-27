//===============================================================
// Operation Guideline (owner 2026-12-24)
//
// A read-only guideline per operational module : how each
// operation is done, its rules, the switches that change it and
// what it posts. English and Bangla, side by side.
//
// The text ships with the application (one file per module under
// ../guidelines) : nothing is kept in the database, nothing can be
// added, edited or deleted on the screen.
//===============================================================

// One sentence in both languages
export interface GuideText
{
    en: string;

    bn: string;
}

// One operation of a module (a page or a step of the work)
export interface GuideOperation
{
    key: string;

    title: GuideText;

    // Where it is in the sidebar : "Procurement > Spare Parts &
    // Lubricant Purchase > Purchase Orders"
    where: string;

    // The page to open (the application's own route), when one
    // page stands for the operation
    route?: string;

    // The tile of the operation : a Font Awesome class
    icon?: string;

    // Its drawing on the summary card : a theme of the shared
    // app-workspace-art (terms, ledger, warehouses, truck ...)
    art?: string;

    // false : not a step of the flow strip (a report, a setup page)
    inFlow?: boolean;

    // The two-word note under the name on the flow strip
    flowNote?: GuideText;

    summary: GuideText;

    steps: GuideText[];

    // The buttons and controls of the page : when each is there
    // (status) and what it does
    controls: GuideText[];

    rules: GuideText[];

    switches: GuideText[];

    posts: GuideText[];
}

export interface ModuleGuideline
{
    // The module's code : MOD-007
    moduleCode: string;

    title: GuideText;

    intro: GuideText;

    operations: GuideOperation[];
}

export type GuideLanguage =
    | 'en'
    | 'bn'
    | 'both';
