/* ============================================================
   Warranty Configuration (hand-written page, no Code Sync)

   Three tabs, three tables :
     Parts      Warranty Parts      WPT-001  Battery, Motor ...
     Policies   Warranty Policies   WPO-001  per brand (optional
                                             model) : From / To, the
                                             whole-bike period + km,
                                             terms, exclusions
     Coverages  Warranty Coverages  WCV-001  part-level warranty of
                                             a policy
   A period is a number + Days / Months / Years, with an optional
   km limit : the warranty ends at whichever comes first.

   Rework (owner 2026-12-01, WarrantyConfiguration_Rework.sql) :
     one policy per brand; the whole-bike period is optional;
     the warranty contact (phone + hours) is on the policy;
     a coverage row is for all models or for the models chosen
       (a row for a model wins over the all-models row);
     Benefits    Warranty Benefits   WBN-001  free services, home
                                             service, post-repair ...
     Conditions  Warranty Conditions WCN-001  eligibility / exclusion,
                                             voids the parts chosen
============================================================ */

export type WarrantyConfigTab =
    | 'Parts'
    | 'Policies'
    | 'Coverages'
    | 'Benefits'
    | 'Conditions';


export type WarrantyPeriodUnit =
    | 'Days'
    | 'Months'
    | 'Years';


// A policy's dates against today
export type WarrantyPolicyState =
    | 'Current'
    | 'Upcoming'
    | 'Ended'
    | 'Inactive';


// Benefits may also run in hours (post-repair warranty)
export type WarrantyBenefitUnit =
    | 'Hours'
    | 'Days'
    | 'Months'
    | 'Years';


export const WARRANTY_BENEFIT_TYPES:
    string[] =
[
    'Free Services',
    'Home Service',
    'Post-Repair Warranty',
    'Roadside Help',
    'Other'
];


export const WARRANTY_BENEFIT_UNITS:
    { label:string; value:WarrantyBenefitUnit }[] =
[
    { label:'Hours',  value:'Hours' },
    { label:'Days',   value:'Days' },
    { label:'Months', value:'Months' },
    { label:'Years',  value:'Years' }
];


export const WARRANTY_CONDITION_KINDS:
    string[] =
[
    'Eligibility',
    'Exclusion'
];


export const WARRANTY_UNITS:
    { label:string; value:WarrantyPeriodUnit }[] =
[
    { label:'Days',   value:'Days' },
    { label:'Months', value:'Months' },
    { label:'Years',  value:'Years' }
];


/* ============================================================
   Rows
============================================================ */

export interface WarrantyPart
{
    WarrantyPartId:number;
    PublicId:string;
    Code:string;
    Name:string;
    DisplayOrder:number;
    Remarks:string;
    IsActive:boolean;
    // Live coverages naming the part
    CoverageCount:number;
}


export interface WarrantyPolicy
{
    WarrantyPolicyId:number;
    PublicId:string;
    Code:string;
    Name:string;
    BrandPublicId:string;
    BrandName:string;
    // '' = all models of the brand
    BikeModelPublicId:string;
    ModelName:string;
    // yyyy-MM-dd
    EffectiveFrom:string;
    // yyyy-MM-dd, '' = open-ended
    EffectiveTo:string;
    // The whole-bike warranty
    PeriodValue:number;
    PeriodUnit:WarrantyPeriodUnit;
    KmLimit:number | null;
    Terms:string;
    Exclusions:string;
    Remarks:string;
    IsActive:boolean;
    PolicyState:WarrantyPolicyState;
    // Part coverages
    CoverageCount:number;
    // Rework
    ContactPhone:string;
    ContactHours:string;
    BenefitCount:number;
    ConditionCount:number;
    // From the brand's Service Policy
    FreeServiceCount:number;
    // Sales warranty records made with the policy
    RecordCount:number;
}


export interface WarrantyCoverage
{
    WarrantyCoverageId:number;
    PublicId:string;
    Code:string;
    PolicyPublicId:string;
    PolicyCode:string;
    PolicyName:string;
    ScopeText:string;
    PolicyState:WarrantyPolicyState;
    PartPublicId:string;
    PartName:string;
    PeriodValue:number;
    PeriodUnit:WarrantyPeriodUnit;
    KmLimit:number | null;
    Notes:string;
    IsActive:boolean;
    // [] = all models of the policy
    ModelPublicIds:string[];
    // "All models" / "C32Y, C35"
    ModelsText:string;
}


export interface WarrantyBenefit
{
    WarrantyBenefitId:number;
    PublicId:string;
    Code:string;
    PolicyPublicId:string;
    BenefitType:string;
    Title:string;
    // 0 = not timed
    PeriodValue:number;
    PeriodUnit:string;
    Notes:string;
    DisplayOrder:number;
    IsActive:boolean;
    // "6 Months" / "4 free services"
    ValueText:string;
}


export interface WarrantyCondition
{
    WarrantyConditionId:number;
    PublicId:string;
    Code:string;
    PolicyPublicId:string;
    Kind:string;
    RuleText:string;
    Impact:string;
    VoidsAllParts:boolean;
    PartPublicIds:string[];
    // "Whole warranty" / "Battery, Charger"
    VoidsText:string;
    DisplayOrder:number;
    IsActive:boolean;
}


export interface WarrantyLookup
{
    PublicId:string;
    Code:string;
    Name:string;
    // Models : the brand
    ParentPublicId:string;
    IsActive:boolean;
}


export interface WarrantyConfiguration
{
    Parts:WarrantyPart[];
    Policies:WarrantyPolicy[];
    Coverages:WarrantyCoverage[];
    Benefits:WarrantyBenefit[];
    Conditions:WarrantyCondition[];
    Brands:WarrantyLookup[];
    Models:WarrantyLookup[];
    // yyyy-MM-dd (server)
    Today:string;
}


export interface WarrantyConfigurationDefaults
{
    PartCode:string;
    NextPartOrder:number;
    PolicyCode:string;
    CoverageCode:string;
    BenefitCode:string;
    ConditionCode:string;
}


/* ============================================================
   Save bodies
============================================================ */

export interface SaveWarrantyPart
{
    Name:string;
    DisplayOrder:number;
    Remarks:string;
    IsActive:boolean;
}


export interface SaveWarrantyPolicy
{
    Name:string;
    BrandPublicId:string;
    BikeModelPublicId:string | null;
    EffectiveFrom:string;
    // '' = open-ended
    EffectiveTo:string;
    // 0 + '' = not given (parts only)
    PeriodValue:number;
    PeriodUnit:string;
    KmLimit:number | null;
    ContactPhone:string;
    ContactHours:string;
    Terms:string;
    Exclusions:string;
    Remarks:string;
    IsActive:boolean;
}


export interface SaveWarrantyCoverage
{
    PolicyPublicId:string;
    PartPublicId:string;
    PeriodValue:number;
    PeriodUnit:string;
    KmLimit:number | null;
    Notes:string;
    IsActive:boolean;
    // [] = all models
    ModelPublicIds:string[];
}


export interface SaveWarrantyBenefit
{
    PolicyPublicId:string;
    BenefitType:string;
    Title:string;
    PeriodValue:number;
    PeriodUnit:string;
    Notes:string;
    DisplayOrder:number;
    IsActive:boolean;
}


export interface SaveWarrantyCondition
{
    PolicyPublicId:string;
    Kind:string;
    RuleText:string;
    Impact:string;
    VoidsAllParts:boolean;
    PartPublicIds:string[];
    DisplayOrder:number;
    IsActive:boolean;
}


export type SaveWarrantyBody =
    | SaveWarrantyPart
    | SaveWarrantyPolicy
    | SaveWarrantyCoverage
    | SaveWarrantyBenefit
    | SaveWarrantyCondition;


/* ============================================================
   Tabs : label, singular noun, icon, hint, API path
============================================================ */

export interface WarrantyTabInfo
{
    tab:WarrantyConfigTab;
    tabLabel:string;
    noun:string;
    icon:string;
    hint:string;
    // parts / policies / coverages
    path:string;
}


export const WARRANTY_TABS:
    WarrantyTabInfo[] =
[
    {
        tab:'Policies',
        tabLabel:'Brand Policies',
        noun:'Warranty Policy',
        icon:'fas fa-shield-halved',
        hint:'One warranty policy per brand (or one model) : dates, the optional whole-bike period, the warranty contact, terms.',
        path:'policies'
    },
    {
        tab:'Coverages',
        tabLabel:'Part Coverages',
        noun:'Warranty Coverage',
        icon:'fas fa-clipboard-check',
        hint:'Part-level warranty under a policy, for all models or the models chosen : a row for a model wins over the all-models row.',
        path:'coverages'
    },
    {
        tab:'Benefits',
        tabLabel:'After-Sales Benefits',
        noun:'Warranty Benefit',
        icon:'fas fa-gift',
        hint:'What the buyer gets after the sale : free services, home service, post-repair warranty, roadside help.',
        path:'benefits'
    },
    {
        tab:'Conditions',
        tabLabel:'Conditions',
        noun:'Warranty Condition',
        icon:'fas fa-scale-balanced',
        hint:'Eligibility : must be met for any claim. Exclusion : voids the parts chosen (or the whole warranty).',
        path:'conditions'
    },
    {
        tab:'Parts',
        tabLabel:'Warranty Parts',
        noun:'Warranty Part',
        icon:'fas fa-puzzle-piece',
        hint:'The parts a coverage or condition can name : battery, motor, controller, charger ...',
        path:'parts'
    }
];
