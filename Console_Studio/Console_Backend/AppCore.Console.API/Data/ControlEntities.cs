//===============================================================
// AppCore_Control entities (tables made by 02_Control_Schema.sql)
//===============================================================

namespace AppCore.Console.API.Data;


public class Product
{
    public long ProductId { get; set; }
    public Guid PublicId { get; set; }
    public string ProductCode { get; set; } = string.Empty;
    public string ProductName { get; set; } = string.Empty;

    // TW / AU / RE / CO : part of the database names
    // (06_Multi_Product_Databases.sql)
    public string? ShortCode { get; set; }
    public string Industry { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Status { get; set; } = "Planned";
    public int DisplayOrder { get; set; }
    public DateTime CreatedDate { get; set; }
    public DateTime? ModifiedDate { get; set; }
}

public class ProductModule
{
    public long ProductModuleId { get; set; }
    public long ProductId { get; set; }
    public string ModuleCode { get; set; } = string.Empty;
    public string ModuleName { get; set; } = string.Empty;
    public bool IsCore { get; set; }
    public int DisplayOrder { get; set; }
    // (17_Packages_Basic_Modules.sql, 2026-11-28) the module has a
    // Basic part (VAT, HR, EMI); NeverOff : Basic is its lowest
    // state (VAT, HR)
    public bool HasBasic { get; set; }
    public bool NeverOff { get; set; }
}

public class ProductTemplate
{
    public long ProductTemplateId { get; set; }
    public long ProductId { get; set; }
    public string TemplateName { get; set; } = string.Empty;
    public string DatabaseName { get; set; } = string.Empty;
    public string? SchemaVersion { get; set; }
    public bool IsCurrent { get; set; }
    public DateTime CreatedDate { get; set; }

    // where the template database is (06_Multi_Product_Databases.sql)
    public long? DatabaseServerId { get; set; }
}

public class DatabaseServer
{
    public long DatabaseServerId { get; set; }
    public string ServerCode { get; set; } = string.Empty;
    public string ServerName { get; set; } = string.Empty;
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 5432;
    public string CredentialKey { get; set; } = string.Empty;
    public string Status { get; set; } = "Active";

    // the product whose databases live here (empty = any)
    public long? ProductId { get; set; }
    public DateTime CreatedDate { get; set; }
}

public class Customer
{
    public long CustomerId { get; set; }
    public Guid PublicId { get; set; }
    public string CustomerCode { get; set; } = string.Empty;
    public string LegalName { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string Country { get; set; } = "Bangladesh";
    public string? BinNo { get; set; }
    public string? TinNo { get; set; }
    public string? Remarks { get; set; }
    public string Status { get; set; } = "Active";
    public DateTime CreatedDate { get; set; }
    public long? CreatedBy { get; set; }
    public DateTime? ModifiedDate { get; set; }
    public long? ModifiedBy { get; set; }
}

public class Tenant
{
    public long TenantId { get; set; }
    public Guid PublicId { get; set; }
    public string TenantCode { get; set; } = string.Empty;
    public long CustomerId { get; set; }
    public long ProductId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public long? DatabaseServerId { get; set; }
    public string? DatabaseName { get; set; }
    public string TimeZone { get; set; } = "Asia/Dhaka";
    public string Currency { get; set; } = "BDT";
    public string Status { get; set; } = "Provisioning";
    public DateOnly? TrialEndsOn { get; set; }

    // limits the ERP enforces (05_Tenant_Limits.sql) : the client
    // makes his own company and branches, up to these numbers
    public int MaxCompanies { get; set; } = 1;
    public int? MaxBranches { get; set; }
    // modules, package and users (10_Modules_Packages_Users.sql) :
    // DisabledModules = the module route keys that are OFF, comma
    // separated, written on Save; the ERP reads only this
    public string? PackageCode { get; set; }
    public int? MaxUsers { get; set; }
    public string DisabledModules { get; set; } = string.Empty;
    // (16_Module_Read_Only.sql, 2026-11-27) the module route keys
    // that are READ-ONLY (used, then given up : seen, not saved),
    // comma separated; never also in DisabledModules
    public string ReadOnlyModules { get; set; } = string.Empty;
    // (17_Packages_Basic_Modules.sql, 2026-11-28) the module route
    // keys set BASIC (only their basic pages), comma separated;
    // never also off or read-only
    public string BasicModules { get; set; } = string.Empty;

    public string? AppVersion { get; set; }
    public string? SchemaVersion { get; set; }

    // the client database's own login : key into the ERP server's
    // Tenancy:Credentials (06_Multi_Product_Databases.sql)
    public string? CredentialKey { get; set; }
    // sealed login (11_Sealed_Tenant_Logins.sql, 2026-11-20) : the
    // password encrypted with the ERP server's public key; only the
    // ERP server can open it
    public string? DbUsername { get; set; }
    public string? DbPasswordSealed { get; set; }
    public string? Remarks { get; set; }
    public DateTime CreatedDate { get; set; }
    public long? CreatedBy { get; set; }
    public DateTime? ModifiedDate { get; set; }
    public long? ModifiedBy { get; set; }
}

public class TenantDomain
{
    public long TenantDomainId { get; set; }
    public long TenantId { get; set; }
    public string HostName { get; set; } = string.Empty;
    public string DomainType { get; set; } = "Subdomain";
    public bool IsPrimary { get; set; }
    public DateTime CreatedDate { get; set; }
}

public class TenantStatusHistory
{
    public long TenantStatusHistoryId { get; set; }
    public long TenantId { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public DateTime ChangedDate { get; set; }
    public long? ChangedBy { get; set; }
}

public class StaffRole
{
    public long StaffRoleId { get; set; }
    public string RoleCode { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class StaffUser
{
    public long StaffUserId { get; set; }
    public Guid PublicId { get; set; }
    public string LoginId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public long StaffRoleId { get; set; }
    public string PasswordHash { get; set; } = string.Empty;
    public bool MustChangePassword { get; set; } = true;
    public string? TwoFactorSecret { get; set; }
    public int FailedLogins { get; set; }
    public DateTime? LockedUntil { get; set; }
    public DateTime? LastLoginDate { get; set; }
    public string Status { get; set; } = "Active";
    public DateTime CreatedDate { get; set; }
    public DateTime? ModifiedDate { get; set; }
}

public class AuditLogEntry
{
    public long AuditLogId { get; set; }
    public long? StaffUserId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? EntityName { get; set; }
    public string? EntityId { get; set; }
    public long? TenantId { get; set; }
    public string? Details { get; set; }
    public string? IpAddress { get; set; }
    public DateTime CreatedDate { get; set; }
}

// A demo / purchase request from the public website (03_Site_Requests.sql)
public class SiteRequest
{
    public long SiteRequestId { get; set; }
    public Guid PublicId { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public string RequestType { get; set; } = "Demo";
    public string ProductCode { get; set; } = string.Empty;
    public string LegalName { get; set; } = string.Empty;
    public string? DisplayName { get; set; }
    public string? BinNo { get; set; }
    public string? TinNo { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? Country { get; set; }
    public string ContactName { get; set; } = string.Empty;
    public string? Designation { get; set; }
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public int? Branches { get; set; }
    public int? Users { get; set; }
    public string? PreferredSubdomain { get; set; }
    public DateOnly? PreferredDate { get; set; }
    public string? PreferredTime { get; set; }
    public string? Message { get; set; }
    public string? HeardFrom { get; set; }
    public string Status { get; set; } = "New";
    public string? StaffNotes { get; set; }
    public long? CustomerId { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
    public DateTime CreatedDate { get; set; }
    public DateTime? ModifiedDate { get; set; }
    public long? ModifiedBy { get; set; }
}

// Website content and switches (03_Website.sql) : one JSON value per key
public class SiteSetting
{
    public string SettingKey { get; set; } = string.Empty;
    public string SettingValue { get; set; } = "{}";
    public DateTime ModifiedDate { get; set; }
    public long? ModifiedBy { get; set; }
}

// Packages of a product (10_Modules_Packages_Users.sql)
public class ProductPackage
{
    public long ProductPackageId { get; set; }
    public long ProductId { get; set; }
    public string PackageCode { get; set; } = string.Empty;
    public string PackageName { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DisplayOrder { get; set; }
    // (2026-11-28) the package's users and branches (null = no limit)
    public int? MaxUsers { get; set; }
    public int? MaxBranches { get; set; }
}

public class ProductPackageModule
{
    public long ProductPackageId { get; set; }
    public long ProductModuleId { get; set; }
    // (2026-11-28) Full or Basic
    public string Level { get; set; } = "Full";
}

// Brands a tenant carries (brand packs, filled later)
public class TenantBrand
{
    public long TenantBrandId { get; set; }
    public long TenantId { get; set; }
    public string BrandCode { get; set; } = string.Empty;
    public string BrandName { get; set; } = string.Empty;
    public bool IsEnabled { get; set; } = true;
    public string? PackVersion { get; set; }
    public DateTime? InstalledDate { get; set; }
    public DateTime CreatedDate { get; set; }
}


// public keys only (11_Sealed_Tenant_Logins.sql)
public class PlatformKey
{
    public string KeyName { get; set; } = string.Empty;
    public string PublicKeyPem { get; set; } = string.Empty;
    public string Remarks { get; set; } = string.Empty;
    public DateTime CreatedDate { get; set; }
}

// One line per database per night : written by the standby server
// (Deploy_Agent\Standby\Standby_Pull.ps1), read by the Backup Center
// (18_Standby_Copies.sql, 2026-12-30)
public class StandbyCopy
{
    public long StandbyCopyId { get; set; }
    public Guid RunId { get; set; }
    public DateTime RunStartedDate { get; set; }
    public string DatabaseName { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public long? SizeBytes { get; set; }
    public string? FileName { get; set; }
    public DateTime StartedDate { get; set; }
    public DateTime FinishedDate { get; set; }
    public string StandbyHost { get; set; } = string.Empty;
}
