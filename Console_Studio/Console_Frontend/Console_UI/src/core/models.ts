//===============================================================
// Console API shapes
//===============================================================

export interface StaffMe
{
    PublicId: string;
    LoginId: string;
    FullName: string;
    Email: string | null;
    RoleCode: string;
    RoleName: string;
    MustChangePassword: boolean;
    LastLoginDate: string | null;
}

export interface LoginResult
{
    token: string;
    expiresUtc: string;
    user: StaffMe;
}

export interface ProductRow
{
    PublicId: string;
    ProductCode: string;
    ProductName: string;
    Industry: string;
    Description: string | null;
    Status: 'Planned' | 'Active' | 'Retired';
    Tenants: number;
    Modules: number;
}

export interface CustomerRow
{
    PublicId: string;
    CustomerCode: string;
    LegalName: string;
    DisplayName: string;
    Phone: string | null;
    Email: string | null;
    Status: string;
    Tenants: number;
}

export interface Customer
{
    PublicId: string;
    CustomerCode: string;
    LegalName: string;
    DisplayName: string;
    Phone: string | null;
    Email: string | null;
    Address: string | null;
    Country: string;
    BinNo: string | null;
    TinNo: string | null;
    Remarks: string | null;
    Status: string;
}

export interface CustomerSave
{
    LegalName: string;
    DisplayName: string | null;
    Phone: string | null;
    Email: string | null;
    Address: string | null;
    Country: string | null;
    BinNo: string | null;
    TinNo: string | null;
    Remarks: string | null;
    Status: string | null;
}

export const TENANT_STATUSES =
    ['Provisioning', 'Trial', 'Active', 'Grace', 'ReadOnly', 'Suspended', 'Cancelled'] as const;

export interface TenantRow
{
    PublicId: string;
    TenantCode: string;
    DisplayName: string;
    Status: string;
    TrialEndsOn: string | null;
    DatabaseName: string | null;
    AppVersion: string | null;
    CustomerPublicId: string;
    CustomerName: string;
    ProductCode: string;
    ProductName: string;
    PrimaryHost: string | null;
    CreatedDate: string;
}

export interface TenantDetail
{
    PublicId: string;
    TenantCode: string;
    DisplayName: string;
    Status: string;
    TrialEndsOn: string | null;
    DatabaseServerId: number | null;
    DatabaseName: string | null;

    // the Console created the database : code, product, server and
    // database name are fixed
    DatabaseLocked?: boolean;
    MaxCompanies: number;
    MaxBranches: number | null;
    TimeZone: string;
    Currency: string;
    AppVersion: string | null;
    SchemaVersion: string | null;
    Remarks: string | null;
    CreatedDate: string;
    CustomerPublicId: string;
    CustomerName: string;
    ProductCode: string;
    ProductName: string;
    Domains: { HostName: string; DomainType: string; IsPrimary: boolean }[];
    History: { FromStatus: string | null; ToStatus: string; Reason: string | null; ChangedDate: string }[];
}

// Create database (api/tenants/{id}/database, 2026-11-19)
export interface TenantDatabasePlan
{
    DatabaseName: string | null;
    LoginName: string | null;
    CredentialKey: string | null;
    Server: string | null;
    Template: string | null;
    TemplateVersion: string | null;
    Problems: string[];

    // a database with this name is on the server, left by a Create
    // database that failed (2026-11-20) : removed before a new try
    Leftover?: boolean;

    // the name is taken by another tenant's database
    LeftoverNote?: string | null;
    CanCreate: boolean;
}

// Remove leftover (api/tenants/{id}/database/leftover/remove)
export interface TenantLeftoverResult
{
    DatabaseName: string;
    DatabaseRemoved: boolean;
    LoginName: string;
    LoginRemoved: boolean;
    Note: string | null;
}

// shown ONCE : nothing of the passwords is kept
export interface TenantDatabaseResult
{
    DatabaseName: string;
    Server: string;
    LoginName: string;
    CredentialKey: string;
    LoginPassword: string | null;
    AdminUser: string;
    AdminPassword: string;
    FinancialYear: string;
    // null when the login was sealed into AppCore_Control (2026-11-20)
    SettingsSnippet: string | null;
    Sealed?: boolean;
    // the first admin password was added to the owner's Password_Book.md
    PasswordBookSaved?: boolean;
    PasswordBook?: string | null;
}

// Reset first admin password / Reset database login (2026-11-20)
export interface TenantResetResult
{
    Kind: 'admin' | 'login';
    AdminUser?: string;
    AdminPassword?: string;
    LoginName?: string;
    PasswordBookSaved?: boolean;
    PasswordBook?: string | null;
}

export interface TenantSave
{
    TenantCode: string;
    CustomerPublicId: string;
    ProductCode: string;
    DisplayName: string;
    DatabaseServerId: number | null;
    DatabaseName: string | null;
    Status: string | null;
    TrialEndsOn: string | null;
    Remarks: string | null;
    HostNames: string[];

    // limits the ERP enforces (MaxBranches null = no limit)
    MaxCompanies: number | null;
    MaxBranches: number | null;

    // Register only (2026-11-20) : the package and the user limit.
    // Changed later on the tenant page.
    PackageCode?: string | null;
    MaxUsers?: number | null;
}

// a package of a product (api/tenants/packages?product=...)
export interface PackageRow
{
    PackageCode: string;
    PackageName: string;
    Description: string | null;
}

export interface ServerRow
{
    DatabaseServerId: number;
    ServerCode: string;
    ServerName: string;
    Host: string;
    Port: number;
    Status: string;
}

// Font Awesome icon for a product
export function productIcon(code: string): string
{
    switch (code)
    {
        case 'TWO-WHEELER': return 'fa-motorcycle';
        case 'AUTOMOBILE': return 'fa-car';
        case 'REAL-ESTATE': return 'fa-building';
        case 'CONSULTANCY': return 'fa-briefcase';
        default: return 'fa-cube';
    }
}

//===============================================================
// Website requests (api/requests)
//===============================================================

export const REQUEST_STATUSES = ['New', 'Contacted', 'DemoBooked', 'Converted', 'Closed'] as const;

export const REQUEST_STATUS_LABEL: Record<string, string> =
{
    New: 'New',
    Contacted: 'Contacted',
    DemoBooked: 'Demo booked',
    Converted: 'Converted',
    Closed: 'Closed'
};

export interface SiteRequestRow
{
    PublicId: string;
    RequestNo: string;
    RequestType: 'Demo' | 'Purchase';
    ProductCode: string;
    ProductName: string;
    LegalName: string;
    ContactName: string;
    Phone: string;
    Email: string;
    City: string | null;
    Country: string | null;
    PreferredDate: string | null;
    Status: string;
    CreatedDate: string;
}

export interface SiteRequest extends SiteRequestRow
{
    DisplayName: string | null;
    BinNo: string | null;
    TinNo: string | null;
    Address: string | null;
    Designation: string | null;
    Branches: number | null;
    Users: number | null;
    PreferredSubdomain: string | null;
    PreferredHost: string | null;
    PreferredTime: string | null;
    Message: string | null;
    HeardFrom: string | null;
    StaffNotes: string | null;
    IpAddress: string | null;
    ModifiedDate: string | null;
    CustomerPublicId: string | null;
    CustomerCode: string | null;
    CustomerName: string | null;
}

// A customer that looks like the request (same phone, email or
// VAT no.) : api/requests/{id}/customer-matches
export interface CustomerMatch
{
    PublicId: string;
    CustomerCode: string;
    DisplayName: string;
    Same: string;
}

// What Convert returns : fills the Register tenant form
export interface TenantPrefill
{
    CustomerPublicId: string;
    CustomerCode: string;
    CustomerName: string;
    ProductCode: string;
    TenantCode: string;
    DisplayName: string;
    HostName: string;
    Status: string;

    // asked for on the website request
    MaxBranches?: number | null;
    MaxUsers?: number | null;
}

//===============================================================
// Website settings (api/settings/website)
//===============================================================

export interface WebsitePlan
{
    Code: string;
    Name: string;
    Tagline: string | null;
    MonthlyPrice: number | null;
    SetupFee: number | null;
    Branches: string | null;
    Users: string | null;
    Highlight: boolean;
    Features: string[];
}

export interface WebsiteStat
{
    Value: string;
    Label: string;
}

export interface WebsiteSettings
{
    CompanyName: string;
    Tagline: string;
    Phone: string | null;
    WhatsApp: string | null;
    Email: string | null;
    Address: string | null;
    OfficeHours: string | null;
    MapUrl: string | null;
    Facebook: string | null;
    LinkedIn: string | null;
    YouTube: string | null;
    HeroEyebrow: string;
    HeroTitle: string;
    HeroText: string;
    AnnouncementOn: boolean;
    AnnouncementText: string | null;
    Stats: WebsiteStat[];
    AcceptRequests: boolean;
    DemoEnabled: boolean;
    PurchaseEnabled: boolean;
    RequestThanks: string;
    ShowPricing: boolean;
    Currency: string;
    PricingNote: string | null;
    Plans: WebsitePlan[];
    AboutTitle: string;
    AboutText: string;
}

// Modules, package and users of a tenant (api/tenants/{id}/modules, 2026-11-20)
export interface TenantModules
{
    PackageCode: string | null;
    MaxUsers: number | null;
    // (2026-11-28) branches allowed (null = no limit)
    MaxBranches?: number | null;
    // Basic : the package's modules given Basic only; MaxUsers /
    // MaxBranches : the package's (null = no limit)
    Packages: { PackageCode: string; PackageName: string; Description: string | null; Modules: string[]; Basic?: string[]; MaxUsers?: number | null; MaxBranches?: number | null }[];
    // HasBasic : VAT, HR, EMI (Full / Basic); NeverOff : VAT, HR
    Modules: { ModuleCode: string; ModuleName: string; IsCore: boolean; Enabled: boolean; State?: ModuleState; HasBasic?: boolean; NeverOff?: boolean }[];
}

// A product's packages side by side (api/products/{code}/packages,
// 2026-11-28). Levels : package code -> 'Full' | 'Basic' | ''
export interface ProductPackages
{
    ProductCode: string;
    ProductName: string;
    Packages: { PackageCode: string; PackageName: string; Description: string | null; MaxUsers: number | null; MaxBranches: number | null }[];
    Modules: { ModuleCode: string; ModuleName: string; IsCore: boolean; HasBasic: boolean; NeverOff: boolean; Levels: Record<string, string> }[];
}

// (2026-11-27) On / Read-only (used, then given up : seen, not
// saved) / Off (never bought)
// (2026-11-28) Basic : only the module's basic pages (VAT, HR, EMI);
// On is shown as "Full" for those
export type ModuleState = 'On' | 'Basic' | 'ReadOnly' | 'Off';

// what is still open in a module (the client database's
// vw_ModuleOpenItems), sent back when a used module goes
// Read-only / Off
export interface ModuleOpenItem
{
    Module: string;
    ModuleName: string;
    Item: string;
    Count: number;
    Amount: number;
    Advice: string;
}

export interface TenantModulesSave
{
    PackageCode: string | null;
    EnabledModules: string[];
    MaxUsers: number | null;

    // "switch every optional module off" was confirmed
    ConfirmAllOff?: boolean;

    // (2026-11-27) the modules set Read-only, and why a used module
    // goes Read-only / Off while something is still open in it
    ReadOnlyModules?: string[];
    Reason?: string | null;

    // (2026-11-28) the modules set Basic, and the branches allowed
    BasicModules?: string[];
    MaxBranches?: number | null;
}

// Backup Center (2026-12-30) : the nightly standby copy, as the
// standby server reported it (api/standby-copies)
export interface StandbyHistoryLine
{
    FinishedDate: string;
    Result: 'Copied' | 'Failed';
    SizeBytes: number | null;
    Message: string;
    FileName: string | null;
    Seconds: number;
}

export interface StandbyDatabase
{
    DatabaseName: string;
    Kind: 'Client' | 'Console' | 'Template' | 'Other';
    Label: string;
    TenantCode: string | null;
    TenantStatus: string | null;
    Result: 'Copied' | 'Failed' | 'Never';
    LastDate: string | null;
    LastGoodDate: string | null;
    SizeBytes: number | null;
    Message: string;
    StandbyHost: string;
    History: StandbyHistoryLine[];
}

export interface StandbySummary
{
    TableMissing: boolean;
    State: 'Ok' | 'Late' | 'Attention' | 'Never';
    LastRunStarted: string | null;
    LastRunFinished: string | null;
    HoursSince: number | null;
    LateAfterHours: number;
    Copied: number;
    Failed: number;
    Never: number;
    StandbyHost: string;
    Databases: StandbyDatabase[];
}
