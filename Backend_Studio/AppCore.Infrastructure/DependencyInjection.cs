//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

using AppCore.Infrastructure.Persistence;


//===============================================================
// Activity History
//===============================================================

using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Infrastructure.Repositories.Common;


//===============================================================
// Navigation Management
//===============================================================

using AppCore.Application.InfrastructureControl.NavigationManagement.Module.Interfaces;
using AppCore.Application.InfrastructureControl.NavigationManagement.Menu.Interfaces;
using AppCore.Application.InfrastructureControl.NavigationManagement.Submenu.Interfaces;
using AppCore.Application.InfrastructureControl.NavigationManagement.MasterActivity.Interfaces;
using AppCore.Application.InfrastructureControl.NavigationManagement.Sidebar.Interfaces;

using AppCore.Infrastructure.Repositories.InfrastructureControl.NavigationManagement.Module;
using AppCore.Infrastructure.Repositories.InfrastructureControl.NavigationManagement.Menu;
using AppCore.Infrastructure.Repositories.InfrastructureControl.NavigationManagement.Submenu;
using AppCore.Infrastructure.Repositories.InfrastructureControl.NavigationManagement.MasterActivity;

using AppCore.Infrastructure.Repositories.InfrastructureControl.NavigationManagement;


//===============================================================
// Development Management
//===============================================================

using AppCore.Application.Contracts.Persistence.InfrastructureControl.DevelopmentManagement;

using AppCore.Application.InfrastructureControl.DevelopmentManagement.ProjectSynchronization.Interfaces;
using AppCore.Application.InfrastructureControl.DevelopmentManagement.ModuleSynchronization.Interfaces;
using AppCore.Application.InfrastructureControl.DevelopmentManagement.MenuSynchronization.Interfaces;
using AppCore.Application.InfrastructureControl.DevelopmentManagement.SubmenuSynchronization.Interfaces;
using AppCore.Application.InfrastructureControl.DevelopmentManagement.CodeSynchronization.Interfaces;

using AppCore.Infrastructure.Repositories.InfrastructureControl.DevelopmentManagement;
using AppCore.Infrastructure.Repositories.InfrastructureControl.DevelopmentManagement.ProjectSynchronization;
using AppCore.Infrastructure.Repositories.InfrastructureControl.DevelopmentManagement.MenuSynchronization;
using AppCore.Infrastructure.Repositories.InfrastructureControl.DevelopmentManagement.SubmenuSynchronization;
using AppCore.Infrastructure.Repositories.InfrastructureControl.DevelopmentManagement.CodeSynchronization;


//===============================================================
// Platform Common
//===============================================================

using AppCore.Application.Platform.CommonInterfaces;

using AppCore.Infrastructure.Platform.Common;


//===============================================================
// Platform Authentication
//===============================================================

using AppCore.Application.Platform.Authentication.Interfaces;

using AppCore.Infrastructure.Platform.Authentication;


//===============================================================
// Platform Accounting (voucher foundation)
//===============================================================

using AppCore.Application.Platform.Accounting;

using AppCore.Infrastructure.Platform.Accounting;


//===============================================================
// Platform Effective Access
//===============================================================

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Infrastructure.Platform.EffectiveAccess;


//===============================================================
// Module Synchronization Engines
//===============================================================

using AppCore.Application.Platform.BackendSynchronizationEngine.Interfaces;
using AppCore.Application.Platform.FrontendSynchronizationEngine.Interfaces;


//===============================================================
// Menu Synchronization Engines
//===============================================================

using AppCore.Application.Platform.MenuBackendSynchronizationEngine.Interfaces;
using AppCore.Application.Platform.MenuFrontendSynchronizationEngine.Interfaces;


//===============================================================
// Submenu Synchronization Engines
//===============================================================

using AppCore.Application.Platform.SubmenuFrontendSynchronizationEngine.Interfaces;
using AppCore.Application.Platform.SubmenuBackendSynchronizationEngine.Interfaces;


//===============================================================
// Code Synchronization Engines
//===============================================================

using AppCore.Application.Platform.SynchronizationEngineInterfaces.CodeSynchronizationEngine;

using AppCore.Application.Platform.SynchronizationEngineInterfaces.BackendRegistrationEngine;


//===============================================================
// Database Creation Engine Interface
//===============================================================

using AppCore.Application.Platform.SynchronizationEngineInterfaces.DatabaseEngine;


//===============================================================
// Backend Project Builder
//===============================================================

using AppCore.Application.Platform.ProjectBuilderInterfaces;

using AppCore.Infrastructure.Platform.ProjectBuilder.BackendProjectBuilder;
using AppCore.Infrastructure.Platform.ProjectBuilder.Shared;


//===============================================================
// Platform Synchronization Implementations
//===============================================================

using AppCore.Infrastructure.Platform.Synchronization;

using AppCore.Infrastructure.Platform.Synchronization.CodeSynchronizationEngine;

using AppCore.Infrastructure.Platform.Synchronization.BackendRegistrationEngine;


//===============================================================
// Database Creation Engine
//===============================================================

using AppCore.Infrastructure.Platform.Synchronization.DatabaseEngine.DatabaseEngine;


//===============================================================
// AUTO REGISTER NAMESPACES
//===============================================================

// AUTO-BEGIN : AUTO REGISTER NAMESPACES

// AUTO-BEGIN : BikeDeliveries

using AppCore.Application.SalesOperations.MotorBikeSales;
using AppCore.Infrastructure.Configurations.SalesOperations.MotorBikeSales;

// AUTO-END : BikeDeliveries

// AUTO-BEGIN : SalesInvoicesAc

using AppCore.Application.SalesOperations.AccessoriesSales;
using AppCore.Infrastructure.Configurations.SalesOperations.AccessoriesSales;

// AUTO-END : SalesInvoicesAc

// AUTO-BEGIN : ServiceAppointments

using AppCore.Application.EnquiryManagement.FollowUpsAppointments;
using AppCore.Infrastructure.Configurations.EnquiryManagement.FollowUpsAppointments;

// AUTO-END : ServiceAppointments

// AUTO-BEGIN : SalesInvoicesSp

using AppCore.Application.SalesOperations.SparePartsLubricantSales;
using AppCore.Infrastructure.Configurations.SalesOperations.SparePartsLubricantSales;

// AUTO-END : SalesInvoicesSp

// AUTO-BEGIN : SalesEnquiries

using AppCore.Application.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;

// AUTO-END : SalesEnquiries

// AUTO-BEGIN : ProductTransfer

using AppCore.Application.InventoryManagement.StockMovement;
using AppCore.Infrastructure.Configurations.InventoryManagement.StockMovement;

// AUTO-END : ProductTransfer

// AUTO-BEGIN : OpeningStock

using AppCore.Application.InventoryManagement.StoreSetup;
using AppCore.Infrastructure.Configurations.InventoryManagement.StoreSetup;

// AUTO-END : OpeningStock

// AUTO-BEGIN : AccessoriesReceiving

using AppCore.Application.InventoryManagement.ProductReceiving;
using AppCore.Infrastructure.Configurations.InventoryManagement.ProductReceiving;

// AUTO-END : AccessoriesReceiving

// AUTO-BEGIN : ProductPricing

using AppCore.Application.InventoryManagement.PricingLabels;
using AppCore.Infrastructure.Configurations.InventoryManagement.PricingLabels;

// AUTO-END : ProductPricing

// AUTO-BEGIN : PurchaseOrdersSp

using AppCore.Application.Procurement.SparePartsLubricantPurchase;
using AppCore.Infrastructure.Configurations.Procurement.SparePartsLubricantPurchase;

// AUTO-END : PurchaseOrdersSp

// AUTO-BEGIN : PurchaseOrdersAc

using AppCore.Application.Procurement.AccessoriesPurchase;
using AppCore.Infrastructure.Configurations.Procurement.AccessoriesPurchase;

// AUTO-END : PurchaseOrdersAc

// AUTO-BEGIN : PurchaseOrdersMb

using AppCore.Application.Procurement.MotorBikePurchase;
using AppCore.Infrastructure.Configurations.Procurement.MotorBikePurchase;

// AUTO-END : PurchaseOrdersMb

// AUTO-BEGIN : PurchaseVat

using AppCore.Application.VatManagement.VatSetup;
using AppCore.Infrastructure.Configurations.VatManagement.VatSetup;

// AUTO-END : PurchaseVat

// AUTO-BEGIN : CheckReconciliations

using AppCore.Application.AccountsFinance.AccountsReconciliation;
using AppCore.Infrastructure.Configurations.AccountsFinance.AccountsReconciliation;

// AUTO-END : CheckReconciliations

// AUTO-BEGIN : MembershipStatus

using AppCore.Application.MembershipManagement.MembershipAssignment;
using AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment;

// AUTO-END : MembershipStatus

// AUTO-BEGIN : MembershipCards

using AppCore.Application.MembershipManagement.MembershipSetup;
using AppCore.Infrastructure.Configurations.MembershipManagement.MembershipSetup;

// AUTO-END : MembershipCards

// AUTO-BEGIN : CustomerProfiles

using AppCore.Application.Settings.ClientSettings;
using AppCore.Infrastructure.Configurations.Settings.ClientSettings;

// AUTO-END : CustomerProfiles

// AUTO-BEGIN : ServiceCategory

using AppCore.Application.Settings.ServiceSettings;
using AppCore.Infrastructure.Configurations.Settings.ServiceSettings;

// AUTO-END : ServiceCategory

// AUTO-BEGIN : BusinessConfiguration

using AppCore.Infrastructure.Configurations.Settings.GeneralSettings;

// AUTO-END : BusinessConfiguration

// AUTO-BEGIN : ProductCategory

using AppCore.Application.Settings.ProductSettings;
using AppCore.Infrastructure.Configurations.Settings.ProductSettings;

// AUTO-END : ProductCategory

// AUTO-BEGIN : ColorManagement

using AppCore.Infrastructure.Repositories.Settings.ProductSettings;

// AUTO-END : ColorManagement

// AUTO-BEGIN : FinancialYears

using AppCore.Application.Settings.GeneralSettings;
using AppCore.Infrastructure.Repositories.Settings.GeneralSettings;

// AUTO-END : FinancialYears

// AUTO-BEGIN : SystemConfigurations

using AppCore.Application.Settings.GeneralSettings;
using AppCore.Infrastructure.Repositories.Settings.GeneralSettings;

// AUTO-END : SystemConfigurations
// AUTO-BEGIN : CashAccounts

using AppCore.Application.Settings.AccountSettings;
using AppCore.Infrastructure.Repositories.Settings.AccountSettings;

// AUTO-END : CashAccounts
// AUTO-BEGIN : AccountSubGroup

using AppCore.Application.Settings.AccountSettings;
using AppCore.Infrastructure.Configurations.Settings.AccountSettings;

// AUTO-END : AccountSubGroup

// AUTO-BEGIN : AccountGroup

using AppCore.Application.Settings.AccountSettings;
using AppCore.Infrastructure.Configurations.Settings.AccountSettings;

// AUTO-END : AccountGroup

// AUTO-BEGIN : AccountClass

using AppCore.Application.Settings.AccountSettings;
using AppCore.Infrastructure.Configurations.Settings.AccountSettings;

// AUTO-END : AccountClass

// AUTO-BEGIN : BranchAssignment

using AppCore.Application.SecurityPermission.UserManagement;
using AppCore.Infrastructure.Repositories.SecurityPermission.UserManagement;

// AUTO-END : BranchAssignment

// AUTO-BEGIN : Warehouses

using AppCore.Application.Settings.GeneralSettings;
using AppCore.Infrastructure.Repositories.Settings.GeneralSettings;

// AUTO-END : Warehouses

// AUTO-BEGIN : Branches

using AppCore.Application.Settings.GeneralSettings;
using AppCore.Infrastructure.Repositories.Settings.GeneralSettings;

// AUTO-END : Branches

// AUTO-BEGIN : Wings

using AppCore.Application.Settings.GeneralSettings;
using AppCore.Infrastructure.Repositories.Settings.GeneralSettings;

// AUTO-END : Wings

// AUTO-BEGIN : SubOrdinateComponents

using AppCore.Application.InfrastructureControl.LoginComponents;
using AppCore.Infrastructure.Repositories.InfrastructureControl.LoginComponents;

// AUTO-END : SubOrdinateComponents

// AUTO-BEGIN : CoreComponents

using AppCore.Application.InfrastructureControl.LoginComponents;
using AppCore.Infrastructure.Repositories.InfrastructureControl.LoginComponents;

// AUTO-END : CoreComponents

// AUTO-BEGIN : Company

using AppCore.Application.Settings.GeneralSettings;
using AppCore.Infrastructure.Repositories.Settings.GeneralSettings;

// AUTO-END : Company

// AUTO-BEGIN : WidgetConfiguration

using AppCore.Application.InfrastructureControl.ApplicationConfiguration;
using AppCore.Infrastructure.Repositories.InfrastructureControl.ApplicationConfiguration;

// AUTO-END : WidgetConfiguration

// AUTO-BEGIN : RoleBasedDBComponents

using AppCore.Application.InfrastructureControl.DashboardComponents;
using AppCore.Infrastructure.Repositories.InfrastructureControl.DashboardComponents;

// AUTO-END : RoleBasedDBComponents

// AUTO-BEGIN : DefaultDBComponents

using AppCore.Application.InfrastructureControl.DashboardComponents;
using AppCore.Infrastructure.Repositories.InfrastructureControl.DashboardComponents;

// AUTO-END : DefaultDBComponents

// AUTO-BEGIN : Dashboards

using AppCore.Application.InfrastructureControl.ApplicationConfiguration;
using AppCore.Infrastructure.Repositories.InfrastructureControl.ApplicationConfiguration;

// AUTO-END : Dashboards

// AUTO-BEGIN : LoginPages

using AppCore.Application.InfrastructureControl.ApplicationConfiguration;
using AppCore.Infrastructure.Repositories.InfrastructureControl.ApplicationConfiguration;

// AUTO-END : LoginPages

// AUTO-BEGIN : ApplicationComponents

using AppCore.Application.InfrastructureControl.ComponentManagement;
using AppCore.Infrastructure.Repositories.InfrastructureControl.ComponentManagement;

// AUTO-END : ApplicationComponents

// AUTO-BEGIN : SpecialAssignment

using AppCore.Application.SecurityPermission.UserManagement;
using AppCore.Infrastructure.Repositories.SecurityPermission.UserManagement;

// AUTO-END : SpecialAssignment

// AUTO-BEGIN : RoleAssignment

using AppCore.Application.SecurityPermission.UserManagement;
using AppCore.Infrastructure.Repositories.SecurityPermission.UserManagement;

// AUTO-END : RoleAssignment

// AUTO-BEGIN : UserProfile

using AppCore.Application.SecurityPermission.UserManagement;
using AppCore.Infrastructure.Repositories.SecurityPermission.UserManagement;

// AUTO-END : UserProfile

// AUTO-BEGIN : ActivityAssignment

using AppCore.Application.SecurityPermission.RoleManagement;
using AppCore.Infrastructure.Repositories.SecurityPermission.RoleManagement;

// AUTO-END : ActivityAssignment

// AUTO-BEGIN : RoleProfile

using AppCore.Application.SecurityPermission.RoleManagement;
using AppCore.Infrastructure.Repositories.SecurityPermission.RoleManagement;

// AUTO-END : RoleProfile

// AUTO-BEGIN : PaymentVoucher

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Infrastructure.Configurations.AccountsFinance.VoucherManagement;

// AUTO-END : PaymentVoucher

// AUTO-BEGIN : ReceiptVoucher

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Infrastructure.Configurations.AccountsFinance.VoucherManagement;

// AUTO-END : ReceiptVoucher

// AUTO-BEGIN : Designation

using AppCore.Application.HumanResourceManangement.HumanResourceSetup;
using AppCore.Infrastructure.Configurations.HumanResourceManangement.HumanResourceSetup;

// AUTO-END : Designation

// AUTO-BEGIN : Department

using AppCore.Application.HumanResourceManangement.HumanResourceSetup;
using AppCore.Infrastructure.Configurations.HumanResourceManangement.HumanResourceSetup;

// AUTO-END : Department

// AUTO-BEGIN : DeploymentCenter

using AppCore.Application.InfrastructureControl.CodeManagement;
using AppCore.Infrastructure.Configurations.InfrastructureControl.CodeManagement;

// AUTO-END : DeploymentCenter

// AUTO-BEGIN : ServerManagement

using AppCore.Application.InfrastructureControl.CodeManagement;
using AppCore.Infrastructure.Configurations.InfrastructureControl.CodeManagement;

// AUTO-END : ServerManagement

// AUTO-BEGIN : SourceControl

using AppCore.Application.InfrastructureControl.CodeManagement;
using AppCore.Infrastructure.Configurations.InfrastructureControl.CodeManagement;

// AUTO-END : SourceControl

// AUTO-BEGIN : UtilityComponents

using AppCore.Application.InfrastructureControl.ComponentManagement;
using AppCore.Infrastructure.Configurations.InfrastructureControl.ComponentManagement;

// AUTO-END : UtilityComponents

// AUTO-BEGIN : LayoutComponents

using AppCore.Application.InfrastructureControl.ComponentManagement;
using AppCore.Infrastructure.Configurations.InfrastructureControl.ComponentManagement;

// AUTO-END : LayoutComponents

// AUTO-BEGIN : ControlComponents

using AppCore.Application.InfrastructureControl.ComponentManagement;
using AppCore.Infrastructure.Configurations.InfrastructureControl.ComponentManagement;

// AUTO-END : ControlComponents

// AUTO-END : AUTO REGISTER NAMESPACES


//===============================================================
// Dependency Injection
//===============================================================

public static class DependencyInjection
{
    //===========================================================
    // Register Infrastructure Services
    //===========================================================

    public static IServiceCollection AddInfrastructure
    (
        this IServiceCollection services,

        IConfiguration configuration
    )
    {
        //=======================================================
        // Current User Stamp Interceptor
        //
        // Before every save, new rows with PerformedBy = 1 /
        // PerformedByName = "System" get the logged-in user.
        // Background jobs (no user) stay "System".
        //=======================================================

        services.AddScoped
        <
            CurrentUserStampInterceptor
        >();


        //=======================================================
        // Database Context
        //=======================================================

        //-------------------------------------------------------
        // Connection health (added on top of appsettings, values
        // set there win):
        //  - Keepalive 30 s : a dropped connection is noticed and
        //    replaced, instead of a request hanging on it until
        //    Windows gives up ("Exception while reading from
        //    stream" / pages stuck on Loading).
        //  - Idle connections closed after 60 s (default 300 s)
        //    so stale ones are not reused.
        //-------------------------------------------------------
        var connectionBuilder =
            new Npgsql.NpgsqlConnectionStringBuilder
            (
                configuration.GetConnectionString
                (
                    "DefaultConnection"
                )
            );

        if (connectionBuilder.KeepAlive == 0)
        {
            connectionBuilder.KeepAlive = 30;
        }

        if (connectionBuilder.ConnectionIdleLifetime == 300)
        {
            connectionBuilder.ConnectionIdleLifetime = 60;
        }

        string connectionString =
            connectionBuilder.ConnectionString;


        //-------------------------------------------------------
        // Tenancy (AppCore.API\Platform\Tenancy) : in Tenancy:Mode
        // = Host the request's company brings its own connection
        // string; otherwise (Mode Off, or a background job) the
        // one database above. The options are built per scope, so
        // every request opens the right company's database.
        //
        // Mode Host with no company (2026-11-20, review B9) :
        // NoCompanyGuard writes a warning, or refuses
        // (Tenancy:NoCompany).
        //-------------------------------------------------------
        services.AddDbContext<AppDbContext>
        (
            (serviceProvider, options) =>
            {
                AppCore.Infrastructure.Platform.Tenancy.NoCompanyGuard.Check(serviceProvider);

                options
                    .UseNpgsql
                    (
                        serviceProvider.GetService<AppCore.Application.Platform.Tenancy.ITenantContext>()?.Tenant?.ConnectionString
                        ??
                        connectionString
                    )
                    .AddInterceptors
                    (
                        serviceProvider.GetRequiredService<CurrentUserStampInterceptor>()
                    );
            }
        );


        //=======================================================
        // Activity History Repository
        //=======================================================

        services.AddScoped
        <
            IActivityHistoryRepository,
            ActivityHistoryRepository
        >();


        //=======================================================
        // Authentication Repository
        //=======================================================

        services.AddScoped
        <
            IAuthenticationRepository,
            AuthenticationRepository
        >();


        //=======================================================
        // Effective Access Repository
        //=======================================================

        services.AddScoped
        <
            IEffectiveAccessRepository,
            EffectiveAccessRepository
        >();


        //=======================================================
        // Navigation Management Repositories
        //=======================================================

        services.AddScoped
        <
            INavigationModuleRepository,
            NavigationModuleRepository
        >();

        services.AddScoped
        <
            INavigationMenuRepository,
            NavigationMenuRepository
        >();

        services.AddScoped
        <
            INavigationSubmenuRepository,
            NavigationSubmenuRepository
        >();

        services.AddScoped
        <
            IMasterActivityRepository,
            MasterActivityRepository
        >();

        services.AddScoped
        <
            ISidebarRepository,
            SidebarRepository
        >();


        //=======================================================
        // Development Management Repositories
        //=======================================================

        services.AddScoped
        <
            IProjectSynchronizationRepository,
            ProjectSynchronizationRepository
        >();

        services.AddScoped
        <
            IModuleSynchronizationRepository,
            ModuleSynchronizationRepository
        >();

        services.AddScoped
        <
            IMenuSynchronizationRepository,
            MenuSynchronizationRepository
        >();

        services.AddScoped
        <
            ISubmenuSynchronizationRepository,
            SubmenuSynchronizationRepository
        >();

        services.AddScoped
        <
            ICodeSynchronizationRepository,
            CodeSynchronizationRepository
        >();

        //=======================================================
        // Page Cloning Repository
        //=======================================================

        services.AddScoped
        <
            IPageCloningRepository,
            PageCloningRepository
        >();

        //=======================================================
        // Chart of Accounts Repository (manual, read-only page)
        //=======================================================

        services.AddScoped
        <
            IChartOfAccountsRepository,
            ChartOfAccountsRepository
        >();

        //=======================================================
        // Chart of Inventory Repository (manual, read-only page)
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Settings.ProductSettings.IChartOfInventoryRepository,
            AppCore.Infrastructure.Repositories.Settings.ProductSettings.ChartOfInventoryRepository
        >();

        //=======================================================
        // Chart of Services Repository (manual, read-only page)
        //
        // Fully qualified, outside the AUTO blocks : its classes
        // were renamed from the generated ChartofServices… names,
        // so Code Synchronization must not own this line.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Settings.ServiceSettings.IChartOfServicesRepository,
            AppCore.Infrastructure.Configurations.Settings.ServiceSettings.ChartOfServicesRepository
        >();

        //=======================================================
        // Auto Accounts Repository (manual, read-only)
        //
        // Tells the Account Group / Sub Group / General Ledger
        // lists which records other pages created.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Settings.AccountSettings.IAutoAccountsRepository,
            AppCore.Infrastructure.Configurations.Settings.AccountSettings.AutoAccountsRepository
        >();

        //=======================================================
        // Posting Setup Repository (manual, custom page)
        //
        // Settings › Account Settings › Posting Setup : the
        // ledger of each posting purpose (VAT, Inter-Branch ...).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Settings.AccountSettings.IPostingSetupRepository,
            AppCore.Infrastructure.Configurations.Settings.AccountSettings.PostingSetupRepository
        >();

        //=======================================================
        // Inventory Status Repository (manual, read-only pages)
        //
        // Inventory Management › Inventory Status : Motor Bike
        // Stock, Spare Parts & Lubricants Stock, Accessories
        // Stock (stock from the movements, stock card, bikes).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.InventoryManagement.InventoryStatus.IInventoryStatusRepository,
            AppCore.Infrastructure.Repositories.InventoryManagement.InventoryStatus.InventoryStatusRepository
        >();

        //=======================================================
        // Auto Journal Registers Repository (manual, read-only page)
        //
        // Accounts & Finance › Accounting Registers : journals
        // posted by pages, by Module › Menu › Submenu
        // (AutoJournalSources links a voucher type to its page).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.AccountsFinance.AccountingRegisters.IAutoJournalRegistersRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.AccountingRegisters.AutoJournalRegistersRepository
        >();

        //=======================================================
        // Ledger Statements and Registers Repository (manual,
        // read-only pages)
        //
        // Accounts & Finance › Accounting Registers : Ledger
        // Statements and Cash / Bank / MFS / POS / EMI Registers.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.AccountsFinance.AccountingRegisters.ILedgerRegistersRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.AccountingRegisters.LedgerRegistersRepository
        >();

        //=======================================================
        // Trial Balance Repository (manual, read-only page)
        //
        // Accounts & Finance › Financial Statements › Trial Balance
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.AccountsFinance.FinancialStatements.ITrialBalanceRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.FinancialStatements.TrialBalanceRepository
        >();

        //=======================================================
        // Final Accounts Repository (manual, read-only pages)
        //
        // Accounts & Finance › Financial Statements › Profit &
        // Loss, Balance Sheet (built on the Trial Balance engine)
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.AccountsFinance.FinancialStatements.IFinalAccountsRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.FinancialStatements.FinalAccountsRepository
        >();

        //=======================================================
        // Financial Flows Repository (manual, read-only pages)
        //
        // Accounts & Finance › Financial Statements › Cash Flow
        // Statement, Changes in Equity, Receipt & Payment Account
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.AccountsFinance.FinancialStatements.IFinancialFlowsRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.FinancialStatements.FinancialFlowsRepository
        >();

        //=======================================================
        // Daily Statements Repository (manual, read-only pages)
        //
        // Accounts & Finance › Financial Statements › Daily
        // Collection Statement, Invoice-wise Profit & Loss
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.AccountsFinance.FinancialStatements.IDailyStatementsRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.FinancialStatements.DailyStatementsRepository
        >();

        //=======================================================
        // Product Ledgers Repository (manual, read-only pages)
        //
        // Inventory Management › Product Ledgers : Motor Bikes
        // Ledger, Spare Parts & Lubricants Ledger, Accessories
        // Ledger (stock history per product, FIFO batch values).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.InventoryManagement.ProductLedgers.IProductLedgersRepository,
            AppCore.Infrastructure.Repositories.InventoryManagement.ProductLedgers.ProductLedgersRepository
        >();

        //=======================================================
        // Enquiry Setup Repository (manual, hand-written page)
        //
        // Enquiry Management › Enquiry Profiles › Enquiry Setup :
        // Source of Enquiry, Enquiry Status, Interest Levels,
        // Follow-up Methods, Lost Reasons (one table, five tabs).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EnquiryManagement.EnquiryProfiles.IEnquirySetupRepository,
            AppCore.Infrastructure.Repositories.EnquiryManagement.EnquiryProfiles.EnquirySetupRepository
        >();

        //=======================================================
        // Registration Configuration Repository (manual, hand-
        // written page)
        //
        // Registration Management > Registration Control >
        // Registration Configuration : types, fees, costs, stage
        // timings (four tables, four tabs).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.RegistrationControl.IRegistrationConfigurationRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationControl.RegistrationConfigurationRepository
        >();

        //=======================================================
        // Customer File Configuration Repository (manual, hand-
        // written page) : Registration Management > Customer File.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.CustomerFile.ICustomerFileConfigurationRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.CustomerFile.CustomerFileConfigurationRepository
        >();

        //=======================================================
        // Customer Files Repository (manual, hand-written page) :
        // Registration Management > Customer File > Customer Files.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.CustomerFile.ICustomerFilesRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.CustomerFile.CustomerFilesRepository
        >();

        //=======================================================
        // Bookings Repository (manual, hand-written page) : Sales
        // Operations > Booking Management > Bookings.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.SalesOperations.BookingManagement.IBookingsRepository,
            AppCore.Infrastructure.Repositories.SalesOperations.BookingManagement.BookingsRepository
        >();

        // Receivable Against Sales / Accounts Payable (hand-written;
        // MANUAL, owner 2026-12-09) : read-only reports
        services.AddScoped<
            AppCore.Application.AccountsFinance.AccountingRegisters.IPartyDuesRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.AccountingRegisters.PartyDuesRepository
        >();

        // Daily Cash Remittance (hand-written; MANUAL, owner
        // 2026-12-02) : the cash button of the sales lists
        services.AddScoped<
            AppCore.Application.AccountsFinance.CashRemittance.ICashRemittanceService,
            AppCore.Infrastructure.Platform.Accounting.CashRemittanceService
        >();

        // Sales Quotations - MB / SP / AC (hand-written; MANUAL)
        services.AddScoped<
            AppCore.Application.SalesOperations.Shared.ISalesQuotationsRepository,
            AppCore.Infrastructure.Repositories.Shared.SalesQuotationsRepository
        >();

        //=======================================================
        // Registration Profiles Repository (manual, hand-written
        // page) : Registration Management > Registration
        // Processing > Registration Profiles.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.RegistrationProcessing.IRegistrationProfilesRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing.RegistrationProfilesRepository
        >();

        //=======================================================
        // Registration Payments Repository (manual, hand-written
        // page) : Registration Management > Registration
        // Processing > Registration Payments.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.RegistrationProcessing.IRegistrationPaymentsRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing.RegistrationPaymentsRepository
        >();

        //=======================================================
        // Registration Dashboard Repository (manual, hand-written
        // page, 2026-11-25) : Registration Management >
        // Registration Control > Registration Dashboard.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.RegistrationControl.IRegistrationDashboardRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationControl.RegistrationDashboardRepository
        >();

        //=======================================================
        // Customer File Dashboard Repository (manual, hand-written
        // page, 2026-11-26) : Registration Management > Customer
        // File > Customer File Dashboard.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.CustomerFile.ICustomerFileDashboardRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.CustomerFile.CustomerFileDashboardRepository
        >();

        //=======================================================
        // Tax Token Renewals Repository (manual, hand-written
        // page, 2026-11-25) : Registration Management >
        // After-Sales Registration > Tax Token Renewals.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.AfterSalesRegistration.ITaxTokenRenewalsRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.AfterSalesRegistration.TaxTokenRenewalsRepository
        >();

        //=======================================================
        // Ownership Transfers Repository (manual, hand-written
        // page, 2026-11-25) : Registration Management >
        // After-Sales Registration > Ownership Transfers.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.AfterSalesRegistration.IOwnershipTransfersRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.AfterSalesRegistration.OwnershipTransfersRepository
        >();

        //=======================================================
        // Registration Fees Repository (manual, hand-written
        // page) : Registration Management > Registration Control
        // > Registration Fees.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.RegistrationProcessing.IRegistrationFeesRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing.RegistrationFeesRepository
        >();

        //=======================================================
        // EMI Claim Sheets Repository (manual, hand-written
        // page) : EMI Management > EMI Claims > EMI Claim Sheets.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EmiManagement.EmiClaims.IEmiClaimSheetsRepository,
            AppCore.Infrastructure.Repositories.EmiManagement.EmiClaims.EmiClaimSheetsRepository
        >();

        //=======================================================
        // EMI Plans Repository (manual, hand-written page) : EMI
        // Management > EMI Setup > EMI Plans (In-House EMI).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EmiManagement.EmiSetup.IEmiPlansRepository,
            AppCore.Infrastructure.Repositories.EmiManagement.EmiSetup.EmiPlansRepository
        >();

        //=======================================================
        // EMI Agreements Repository (manual, hand-written page) :
        // EMI Management > In-House EMI > EMI Agreements.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EmiManagement.InHouseEmi.IEmiAgreementsRepository,
            AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementsRepository
        >();

        //=======================================================
        // EMI Agreement Papers Repository (manual, hand-written) :
        // EMI Agreements > tab "Agreement" (2026-11-26).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EmiManagement.InHouseEmi.IEmiAgreementPapersRepository,
            AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementPapersRepository
        >();

        //=======================================================
        // EMI Collections Repository (manual, hand-written page) :
        // EMI Management > In-House EMI > EMI Collections.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EmiManagement.InHouseEmi.IEmiCollectionsRepository,
            AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiCollectionsRepository
        >();

        //=======================================================
        // EMI Dashboard Repository (manual, hand-written page,
        // read only) : EMI Management > EMI Control > EMI
        // Dashboard.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EmiManagement.EmiControl.IEmiDashboardRepository,
            AppCore.Infrastructure.Repositories.EmiManagement.EmiControl.EmiDashboardRepository
        >();

        //=======================================================
        // EMI Claim Collections Repository (manual, hand-written
        // page) : EMI Management > EMI Claims > EMI Claim
        // Collections.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.EmiManagement.EmiClaims.IEmiClaimCollectionsRepository,
            AppCore.Infrastructure.Repositories.EmiManagement.EmiClaims.EmiClaimCollectionsRepository
        >();

        //=======================================================
        // Registration Deliveries Repository (manual, hand-written
        // pages) : Registration Completed (Registration Profiles)
        // and Delivery Acknowledgements.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.RegistrationProcessing.IRegistrationDeliveriesRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing.RegistrationDeliveriesRepository
        >();

        //=======================================================
        // CKD Documents Status Repository (manual, hand-written
        // page) : Inventory Management > Inventory Status.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.InventoryManagement.CkdDocuments.ICkdDocumentsRepository,
            AppCore.Infrastructure.Repositories.InventoryManagement.CkdDocuments.CkdDocumentsRepository
        >();

        // Used Bikes (MANUAL : hand-written page) : Resale &
        // Exchange Shop > Used Bike Stock
        services.AddScoped
        <
            AppCore.Application.ResaleExchangeShop.UsedBikes.IUsedBikesRepository,
            AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikes.UsedBikesRepository
        >();

        // Used Bike Sales (MANUAL : hand-written page) : Resale &
        // Exchange Shop > Resale
        services.AddScoped
        <
            AppCore.Application.ResaleExchangeShop.UsedBikeSales.IUsedBikeSalesRepository,
            AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikeSales.UsedBikeSalesRepository
        >();

        // Purchase - Used Bikes (MANUAL : hand-written page) :
        // Resale & Exchange > Sales & Purchase Operation
        services.AddScoped
        <
            AppCore.Application.ResaleExchangeShop.UsedBikePurchases.IUsedBikePurchasesRepository,
            AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikePurchases.UsedBikePurchasesRepository
        >();

        // Daily Expenses (MANUAL : hand-written page) : Accounts &
        // Finance > Voucher Management
        services.AddScoped
        <
            AppCore.Application.AccountsFinance.VoucherManagement.DailyExpenses.IDailyExpensesRepository,
            AppCore.Infrastructure.Repositories.AccountsFinance.VoucherManagement.DailyExpensesRepository
        >();


        //=======================================================
        // Warranty Configuration Repository (manual, hand-
        // written page)
        //
        // Warranty Management > Warranty Control > Warranty
        // Configuration : warranty parts, sales policies, service
        // policies (three tables, three tabs).
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.WarrantyManagement.WarrantyControl.IWarrantyConfigurationRepository,
            AppCore.Infrastructure.Repositories.WarrantyManagement.WarrantyControl.WarrantyConfigurationRepository
        >();

        //=======================================================
        // Data Management (manual, AppCore Admin only)
        //
        // Infrastructure Control › Data Management : Database
        // Backups, Data Reset, Reset History.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Platform.DataManagement.IDataManagementService,
            AppCore.Infrastructure.Platform.DataManagement.DataManagementService
        >();

        //=======================================================
        // Barcode Management Repository (manual, utility page)
        //
        // Inventory Management › Pricing & Labels › Barcode
        // Management : labels of the stock batches, hang-tags of
        // the motor bikes, print history.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.InventoryManagement.PricingLabels.IBarcodeManagementRepository,
            AppCore.Infrastructure.Repositories.InventoryManagement.PricingLabels.BarcodeManagementRepository
        >();

        //=======================================================
        // AUTO REGISTER SERVICES
        //=======================================================

        // AUTO-BEGIN : AUTO REGISTER SERVICES

        // AUTO-BEGIN : PdiTemplates

        services.AddScoped
        <
            IPdiTemplatesRepository,
            PdiTemplatesRepository
        >();

        // AUTO-END : PdiTemplates

        // AUTO-BEGIN : MotorBikeSpecifications

        services.AddScoped
        <
            IMotorBikeSpecificationsRepository,
            MotorBikeSpecificationsRepository
        >();

        // AUTO-END : MotorBikeSpecifications

        // AUTO-BEGIN : SalesReturnsMb

        services.AddScoped
        <
            ISalesReturnsMbRepository,
            SalesReturnsMbRepository
        >();

        // AUTO-END : SalesReturnsMb

        // AUTO-BEGIN : SalesQuotationsMb

        services.AddScoped
        <
            ISalesQuotationsMbRepository,
            SalesQuotationsMbRepository
        >();

        // AUTO-END : SalesQuotationsMb

        // AUTO-BEGIN : SalesInvoicesMb

        services.AddScoped
        <
            ISalesInvoicesMbRepository,
            SalesInvoicesMbRepository
        >();

        // AUTO-END : SalesInvoicesMb

        // AUTO-BEGIN : BikeDeliveries

        services.AddScoped
        <
            IBikeDeliveriesRepository,
            BikeDeliveriesRepository
        >();

        // AUTO-END : BikeDeliveries

        // AUTO-BEGIN : BikeAccessorySchemes

        services.AddScoped
        <
            IBikeAccessorySchemesRepository,
            BikeAccessorySchemesRepository
        >();

        // AUTO-END : BikeAccessorySchemes

        // AUTO-BEGIN : SalesReturnsAc

        services.AddScoped
        <
            ISalesReturnsAcRepository,
            SalesReturnsAcRepository
        >();

        // AUTO-END : SalesReturnsAc

        // AUTO-BEGIN : SalesReturnsSp

        services.AddScoped
        <
            ISalesReturnsSpRepository,
            SalesReturnsSpRepository
        >();

        // AUTO-END : SalesReturnsSp

        // AUTO-BEGIN : SalesQuotationsSp

        services.AddScoped
        <
            ISalesQuotationsSpRepository,
            SalesQuotationsSpRepository
        >();

        // AUTO-END : SalesQuotationsSp

        // AUTO-BEGIN : SalesQuotationsAc

        services.AddScoped
        <
            ISalesQuotationsAcRepository,
            SalesQuotationsAcRepository
        >();

        // AUTO-END : SalesQuotationsAc

        // AUTO-BEGIN : SalesInvoicesAc

        services.AddScoped
        <
            ISalesInvoicesAcRepository,
            SalesInvoicesAcRepository
        >();

        // AUTO-END : SalesInvoicesAc

        // AUTO-BEGIN : TestRides

        services.AddScoped
        <
            ITestRidesRepository,
            TestRidesRepository
        >();

        // AUTO-END : TestRides

        // AUTO-BEGIN : ServiceAppointments

        services.AddScoped
        <
            IServiceAppointmentsRepository,
            ServiceAppointmentsRepository
        >();

        // AUTO-END : ServiceAppointments

        // AUTO-BEGIN : BikeModels

        services.AddScoped
        <
            IBikeModelsRepository,
            BikeModelsRepository
        >();

        // AUTO-END : BikeModels

        // AUTO-BEGIN : SalesInvoicesSp

        services.AddScoped
        <
            ISalesInvoicesSpRepository,
            SalesInvoicesSpRepository
        >();

        // AUTO-END : SalesInvoicesSp

        // AUTO-BEGIN : ServiceEnquiries

        services.AddScoped
        <
            IServiceEnquiriesRepository,
            ServiceEnquiriesRepository
        >();

        // AUTO-END : ServiceEnquiries

        // AUTO-BEGIN : SalesEnquiries

        services.AddScoped
        <
            ISalesEnquiriesRepository,
            SalesEnquiriesRepository
        >();

        // AUTO-END : SalesEnquiries

        // Enquiry Dashboard (hand-written, read only : NO Code Sync)
        services.AddScoped
        <
            AppCore.Application.EnquiryManagement.EnquiryProfiles.IEnquiryDashboardRepository,
            AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles.EnquiryDashboardRepository
        >();

        // AUTO-BEGIN : MassStoring

        services.AddScoped
        <
            IMassStoringRepository,
            MassStoringRepository
        >();

        // AUTO-END : MassStoring

        // AUTO-BEGIN : ProductTransfer

        services.AddScoped
        <
            IProductTransferRepository,
            ProductTransferRepository
        >();

        // AUTO-END : ProductTransfer

        // AUTO-BEGIN : PriceAdjustment

        services.AddScoped
        <
            IPriceAdjustmentRepository,
            PriceAdjustmentRepository
        >();

        // AUTO-END : PriceAdjustment

        // AUTO-BEGIN : OpeningStock

        services.AddScoped
        <
            IOpeningStockRepository,
            OpeningStockRepository
        >();

        // AUTO-END : OpeningStock

        // AUTO-BEGIN : SparePartsLubricantsReceiving

        services.AddScoped
        <
            ISparePartsLubricantsReceivingRepository,
            SparePartsLubricantsReceivingRepository
        >();

        // AUTO-END : SparePartsLubricantsReceiving

        // AUTO-BEGIN : MotorBikeReceiving

        services.AddScoped
        <
            IMotorBikeReceivingRepository,
            MotorBikeReceivingRepository
        >();

        // AUTO-END : MotorBikeReceiving

        // AUTO-BEGIN : AccessoriesReceiving

        services.AddScoped
        <
            IAccessoriesReceivingRepository,
            AccessoriesReceivingRepository
        >();

        // AUTO-END : AccessoriesReceiving

        // AUTO-BEGIN : PurchaseReturnsSp

        services.AddScoped
        <
            IPurchaseReturnsSpRepository,
            PurchaseReturnsSpRepository
        >();

        // AUTO-END : PurchaseReturnsSp

        // AUTO-BEGIN : PurchaseAdjustmentsSp

        services.AddScoped
        <
            IPurchaseAdjustmentsSpRepository,
            PurchaseAdjustmentsSpRepository
        >();

        // AUTO-END : PurchaseAdjustmentsSp

        // AUTO-BEGIN : PurchaseReturnsAc

        services.AddScoped
        <
            IPurchaseReturnsAcRepository,
            PurchaseReturnsAcRepository
        >();

        // AUTO-END : PurchaseReturnsAc

        // AUTO-BEGIN : PurchaseAdjustmentsAc

        services.AddScoped
        <
            IPurchaseAdjustmentsAcRepository,
            PurchaseAdjustmentsAcRepository
        >();

        // AUTO-END : PurchaseAdjustmentsAc

        // AUTO-BEGIN : PurchasesSp

        services.AddScoped
        <
            IPurchasesSpRepository,
            PurchasesSpRepository
        >();

        // AUTO-END : PurchasesSp

        // AUTO-BEGIN : PurchasesAc

        services.AddScoped
        <
            IPurchasesAcRepository,
            PurchasesAcRepository
        >();

        // AUTO-END : PurchasesAc

        // AUTO-BEGIN : ProductPricing

        services.AddScoped
        <
            IProductPricingRepository,
            ProductPricingRepository
        >();

        // AUTO-END : ProductPricing

        // AUTO-BEGIN : ProductPricingMotorBikes

        services.AddScoped
        <
            IProductPricingMotorBikesRepository,
            ProductPricingMotorBikesRepository
        >();

        // AUTO-END : ProductPricingMotorBikes

        // AUTO-BEGIN : PurchaseOrdersSp

        services.AddScoped
        <
            IPurchaseOrdersSpRepository,
            PurchaseOrdersSpRepository
        >();

        // AUTO-END : PurchaseOrdersSp

        // AUTO-BEGIN : PurchaseOrdersAc

        services.AddScoped
        <
            IPurchaseOrdersAcRepository,
            PurchaseOrdersAcRepository
        >();

        // AUTO-END : PurchaseOrdersAc

        // AUTO-BEGIN : PurchasesMb

        services.AddScoped
        <
            IPurchasesMbRepository,
            PurchasesMbRepository
        >();

        // AUTO-END : PurchasesMb

        // AUTO-BEGIN : PurchaseReturnsMb

        services.AddScoped
        <
            IPurchaseReturnsMbRepository,
            PurchaseReturnsMbRepository
        >();

        // AUTO-END : PurchaseReturnsMb

        // AUTO-BEGIN : PurchaseAdjustmentsMb

        services.AddScoped
        <
            IPurchaseAdjustmentsMbRepository,
            PurchaseAdjustmentsMbRepository
        >();

        // AUTO-END : PurchaseAdjustmentsMb

        // AUTO-BEGIN : PurchaseOrdersMb

        services.AddScoped
        <
            IPurchaseOrdersMbRepository,
            PurchaseOrdersMbRepository
        >();

        // AUTO-END : PurchaseOrdersMb

        // AUTO-BEGIN : SalesVat

        services.AddScoped
        <
            ISalesVatRepository,
            SalesVatRepository
        >();

        // AUTO-END : SalesVat

        // AUTO-BEGIN : PurchaseVat

        services.AddScoped
        <
            IPurchaseVatRepository,
            PurchaseVatRepository
        >();

        // AUTO-END : PurchaseVat

        // AUTO-BEGIN : EmiReimbursementSchemes

        services.AddScoped
        <
            IEmiReimbursementSchemesRepository,
            EmiReimbursementSchemesRepository
        >();

        // AUTO-END : EmiReimbursementSchemes

        // AUTO-BEGIN : PosReconciliations

        services.AddScoped
        <
            IPosReconciliationsRepository,
            PosReconciliationsRepository
        >();

        // AUTO-END : PosReconciliations

        // AUTO-BEGIN : MfsReconciliations

        services.AddScoped
        <
            IMfsReconciliationsRepository,
            MfsReconciliationsRepository
        >();

        // AUTO-END : MfsReconciliations

        // AUTO-BEGIN : EmiReconciliations

        services.AddScoped
        <
            IEmiReconciliationsRepository,
            EmiReconciliationsRepository
        >();

        // AUTO-END : EmiReconciliations

        // AUTO-BEGIN : CheckReconciliations

        services.AddScoped
        <
            ICheckReconciliationsRepository,
            CheckReconciliationsRepository
        >();

        // AUTO-END : CheckReconciliations

        // AUTO-BEGIN : ReceiptVoucher

        services.AddScoped
        <
            IReceiptVoucherRepository,
            ReceiptVoucherRepository
        >();

        // AUTO-END : ReceiptVoucher

        // AUTO-BEGIN : JournalVoucher

        services.AddScoped
        <
            IJournalVoucherRepository,
            JournalVoucherRepository
        >();

        // AUTO-END : JournalVoucher

        // AUTO-BEGIN : FundTransfer

        services.AddScoped
        <
            IFundTransferRepository,
            FundTransferRepository
        >();

        // AUTO-END : FundTransfer

        // AUTO-BEGIN : EmiAccounts

        services.AddScoped
        <
            IEmiAccountsRepository,
            EmiAccountsRepository
        >();

        // AUTO-END : EmiAccounts

        // AUTO-BEGIN : MembershipStatus

        services.AddScoped
        <
            IMembershipStatusRepository,
            MembershipStatusRepository
        >();

        // AUTO-END : MembershipStatus

        // Business Promotions : Promotional Offers (MANUAL : hand-
        // written pages, PromotionalOffers_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.SalesOperations.Shared.IPromotionalOffersRepository,
            AppCore.Infrastructure.Repositories.SalesOperations.Shared.PromotionalOffersRepository
        >();

        // Human Resource phase 1 : Shifts, Holidays, Leave Types,
        // Salary Heads, Employees (MANUAL : hand-written pages,
        // HumanResource_Phase1_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.IHrSetupRepository<AppCore.Application.HumanResourceManangement.HumanResourceSetup.HrShiftDto>,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.HrShiftsRepository
        >();

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.IHrSetupRepository<AppCore.Application.HumanResourceManangement.HumanResourceSetup.HrHolidayDto>,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.HrHolidaysRepository
        >();

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.IHrSetupRepository<AppCore.Application.HumanResourceManangement.HumanResourceSetup.HrLeaveTypeDto>,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.HrLeaveTypesRepository
        >();

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.IHrSetupRepository<AppCore.Application.HumanResourceManangement.HumanResourceSetup.HrSalaryHeadDto>,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.HrSalaryHeadsRepository
        >();

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.EmployeeManagement.IEmployeesRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.EmployeeManagement.EmployeesRepository
        >();

        // Human Resource phase 2 : Daily / Monthly Attendance, Leave
        // Applications (MANUAL : hand-written pages,
        // HumanResource_Phase2_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.AttendanceManagement.IAttendanceRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement.AttendanceRepository
        >();

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.AttendanceManagement.ILeaveApplicationsRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement.LeaveApplicationsRepository
        >();

        // Human Resource phase 3 : Salary Advances, Salary Sheets
        // (MANUAL : hand-written pages,
        // HumanResource_Phase3_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.PayrollManagement.ISalaryAdvancesRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.PayrollManagement.SalaryAdvancesRepository
        >();

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.PayrollManagement.ISalarySheetsRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.PayrollManagement.SalarySheetsRepository
        >();

        // Human Resource : Payroll Payments / PF Payments (MANUAL :
        // hand-written page, HumanResource_Payments_Engine.sql; NO
        // Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.PayrollManagement.IHrPaymentsRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.PayrollManagement.HrPaymentsRepository
        >();

        // Human Resource : Leave Encashments, Festival Bonus (MANUAL :
        // hand-written pages,
        // HumanResource_Bonus_Encashment_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.PayrollManagement.ILeaveEncashmentsRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.PayrollManagement.LeaveEncashmentsRepository
        >();

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.PayrollManagement.IBonusSheetsRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.PayrollManagement.BonusSheetsRepository
        >();

        // Human Resource phase 4 : Employee Movements (MANUAL :
        // hand-written page, HumanResource_Phase4_Engine.sql; NO
        // Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.EmployeeManagement.IEmployeeMovementsRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.EmployeeManagement.EmployeeMovementsRepository
        >();

        // Human Resource phase 5 : Staff & Payroll Reports (MANUAL :
        // hand-written page, HumanResource_Phase5_Engine.sql; NO
        // Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HrReports.IHrReportsRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HrReports.HrReportsRepository
        >();

        // Human Resource : Salary Structures (MANUAL : hand-written
        // page, HumanResource_SalaryStructures_Engine.sql; NO Code
        // Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.ISalaryStructuresRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.SalaryStructuresRepository
        >();

        // Human Resource : provident fund (MANUAL : hand-written
        // pages, HumanResource_ProvidentFund_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.ProvidentFund.IProvidentFundRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.ProvidentFund.ProvidentFundRepository
        >();

        // Human Resource : overtime structures (MANUAL : hand-written
        // page, HumanResource_OvertimeStructures_Engine.sql; NO Code
        // Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.IOvertimeStructuresRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.OvertimeStructuresRepository
        >();

        // Human Resource : bonus structures (MANUAL : hand-written
        // page, HumanResource_BonusStructures_Engine.sql; NO Code
        // Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.IBonusStructuresRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.BonusStructuresRepository
        >();

        // Fixed Assets Management (MANUAL : hand-written pages,
        // FixedAssets_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.FixedAssetsManagement.IFaSetupRepository,
            AppCore.Infrastructure.Repositories.FixedAssetsManagement.FaSetupRepository
        >();

        services.AddScoped
        <
            AppCore.Application.FixedAssetsManagement.IFaAssetsRepository,
            AppCore.Infrastructure.Repositories.FixedAssetsManagement.FaAssetsRepository
        >();

        services.AddScoped
        <
            AppCore.Application.FixedAssetsManagement.IFaDepreciationRepository,
            AppCore.Infrastructure.Repositories.FixedAssetsManagement.FaDepreciationRepository
        >();

        services.AddScoped
        <
            AppCore.Application.FixedAssetsManagement.IFaMovementsRepository,
            AppCore.Infrastructure.Repositories.FixedAssetsManagement.FaMovementsRepository
        >();

        services.AddScoped
        <
            AppCore.Application.FixedAssetsManagement.IFaReportsRepository,
            AppCore.Infrastructure.Repositories.FixedAssetsManagement.FaReportsRepository
        >();

        // Service Operations : the workshop and the job cards (MANUAL :
        // hand-written pages, ServiceOperations_Workshop_Engine.sql; NO
        // Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IWorkshopSetupRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.WorkshopSetupRepository
        >();

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IJobCardsRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.JobCardsRepository
        >();

        // Service Operations : service estimates (MANUAL : hand-written
        // page, ServiceOperations_Estimates_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IServiceEstimatesRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.ServiceEstimatesRepository
        >();

        // Service Operations : observations and diagnoses (MANUAL :
        // hand-written pages, ServiceOperations_Diagnosis_Engine.sql;
        // NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IWorkshopDiagnosisRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.WorkshopDiagnosisRepository
        >();

        // Service Operations : parts outsourced for a job card
        // (MANUAL : hand-written, ServiceOperations_Outsourced_Parts.sql;
        // NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IWorkshopOutsourcedPartsRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.WorkshopOutsourcedPartsRepository
        >();

        // Service Operations : the list of outside works (MANUAL :
        // hand-written, ServiceOperations_Outside_Works.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IWorkshopOutsideWorksRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.WorkshopOutsideWorksRepository
        >();

        // Service Operations > Service Cafe : the cafe items (MANUAL :
        // hand-written, ServiceCafe_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ICafeItemsRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.CafeItemsRepository
        >();

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ICafePurchasesRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.CafePurchasesRepository
        >();

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ICafeSalesRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.CafeSalesRepository
        >();

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ICafeTokenServeRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.CafeTokenServeRepository
        >();

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ICafeDayEndRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.CafeDayEndRepository
        >();

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ICafePurchaseReturnRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.CafePurchaseReturnRepository
        >();

        // Service Operations : parts requisitions, issues, returns
        // (MANUAL : hand-written pages, ServiceOperations_Parts_Engine.sql;
        // NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IWorkshopPartsRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.WorkshopPartsRepository
        >();

        // Service Operations : service invoices, service returns,
        // free service claims (MANUAL : hand-written pages,
        // ServiceOperations_Billing_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IServiceInvoicesRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.ServiceInvoicesRepository
        >();

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IFreeServiceClaimsRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.FreeServiceClaimsRepository
        >();

        // Service Operations : Workshop Dashboard and Service
        // Reports (MANUAL : read-only hand-written pages; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.IWorkshopReportsRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.WorkshopReportsRepository
        >();

        // Warranty Management : Sales Warranty Records (MANUAL :
        // read-only hand-written page; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.WarrantyManagement.SalesWarranty.ISalesWarrantyRecordsRepository,
            AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.SalesWarrantyRecordsRepository
        >();

        // Warranty Management : Sales Warranty Claims (MANUAL :
        // hand-written page, owner 2026-12-30; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.WarrantyManagement.SalesWarranty.ISalesWarrantyClaimsRepository,
            AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.SalesWarrantyClaimsRepository
        >();

        // Warranty Management : Warranty Settlement (MANUAL :
        // hand-written page, owner 2026-12-30; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.WarrantyManagement.SalesWarranty.IWarrantySettlementsRepository,
            AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.WarrantySettlementsRepository
        >();

        // Warranty Management : Manufacturer Claims (MANUAL :
        // hand-written page, owner 2027-01-01; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.WarrantyManagement.SalesWarranty.IManufacturerClaimsRepository,
            AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.ManufacturerClaimsRepository
        >();

        // Warranty Management : Warranty Dashboard (MANUAL :
        // hand-written page, owner 2027-01-01; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.WarrantyManagement.SalesWarranty.IWarrantyDashboardRepository,
            AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.WarrantyDashboardRepository
        >();

        // Sales Operations Dashboard (the module's own dashboard,
        // MANUAL : read only; owner 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.SalesOperations.MotorBikeSales.ISalesDashboardRepository,
            AppCore.Infrastructure.Repositories.SalesOperations.MotorBikeSales.SalesDashboardRepository
        >();

        // Service Operations Dashboard (the module's own dashboard,
        // MANUAL : read only; owner 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.Common.ModuleDashboard.IServiceDashboardRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.ServiceDashboardRepository
        >();

        // Accessories Operations Dashboard (MANUAL : read only;
        // owner 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.Common.ModuleDashboard.IAccessoriesDashboardRepository,
            AppCore.Infrastructure.Repositories.SalesOperations.AccessoriesDashboardRepository
        >();

        // Resale & Exchange Dashboard (MANUAL : read only; owner
        // 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.Common.ModuleDashboard.IResaleDashboardRepository,
            AppCore.Infrastructure.Repositories.ResaleExchangeShop.ResaleDashboardRepository
        >();

        // Registration Management Dashboard (MANUAL : read only; owner
        // 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.Common.ModuleDashboard.IRegistrationModuleDashboardRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationControl.RegistrationModuleDashboardRepository
        >();

        // Inventory Management Dashboard (MANUAL : read only; owner
        // 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.Common.ModuleDashboard.IInventoryDashboardRepository,
            AppCore.Infrastructure.Repositories.InventoryManagement.Dashboard.InventoryDashboardRepository
        >();

        // Human Resource Management Dashboard (MANUAL : read only;
        // owner 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.Common.ModuleDashboard.IHrDashboardRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.Dashboard.HrDashboardRepository
        >();

        // VAT books : Purchase Book (MANUAL : read only; owner
        // 2027-01-01)
        services.AddScoped
        <
            AppCore.Application.VATManagement.VATBooksReturns.VatBooks.IVatBooksRepository,
            AppCore.Infrastructure.Repositories.VATManagement.VATBooksReturns.VatBooksRepository
        >();

        // Human Resource : leave encashment policies (MANUAL :
        // hand-written page,
        // HumanResource_EncashmentPolicies_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.ILeaveEncashPoliciesRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.LeaveEncashPoliciesRepository
        >();

        // Human Resource : the weekly holiday (MANUAL : hand-written
        // page, HumanResource_WeeklyHoliday_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.HumanResourceManangement.HumanResourceSetup.IWeeklyHolidayRepository,
            AppCore.Infrastructure.Repositories.HumanResourceManangement.HumanResourceSetup.WeeklyHolidayRepository
        >();

        // Terms & Conditions (MANUAL : hand-written page,
        // TermsConditions_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.Settings.GeneralSettings.ITermsConditionsRepository,
            AppCore.Infrastructure.Repositories.Settings.GeneralSettings.TermsConditionsRepository
        >();

        // Check Books (MANUAL : hand-written page,
        // CheckBooks_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.Settings.AccountSettings.CheckBooks.ICheckBooksRepository,
            AppCore.Infrastructure.Repositories.Settings.AccountSettings.CheckBooksRepository
        >();

        // Membership Fees Collection (MANUAL : hand-written page,
        // MembershipFees_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            IMembershipFeesCollectionRepository,
            MembershipFeesCollectionRepository
        >();

        // VAT Payment - MB (MANUAL : hand-written page,
        // VatPayment_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.VATManagement.VATBooksReturns.IVatPaymentRepository,
            AppCore.Infrastructure.Repositories.VATManagement.VATBooksReturns.VatPaymentRepository
        >();

        // Documents Portal (MANUAL : hand-written page,
        // DocumentsPortal_Engine.sql; NO Code Sync)

        services.AddScoped
        <
            AppCore.Application.RegistrationManagement.RegistrationProcessing.IDocumentsPortalRepository,
            AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing.DocumentsPortalRepository
        >();

        // AUTO-BEGIN : MembershipPolicies

        services.AddScoped
        <
            IMembershipPoliciesRepository,
            MembershipPoliciesRepository
        >();

        // AUTO-END : MembershipPolicies

        // AUTO-BEGIN : MembershipCards

        services.AddScoped
        <
            IMembershipCardsRepository,
            MembershipCardsRepository
        >();

        // AUTO-END : MembershipCards

        // AUTO-BEGIN : SupplierProfiles

        services.AddScoped
        <
            ISupplierProfilesRepository,
            SupplierProfilesRepository
        >();

        // AUTO-END : SupplierProfiles

        // AUTO-BEGIN : CustomerProfiles

        services.AddScoped
        <
            ICustomerProfilesRepository,
            CustomerProfilesRepository
        >();

        // AUTO-END : CustomerProfiles

        // AUTO-BEGIN : Locations

        services.AddScoped
        <
            ILocationsRepository,
            LocationsRepository
        >();

        // AUTO-END : Locations

        // AUTO-BEGIN : MembershipServices

        services.AddScoped
        <
            IMembershipServicesRepository,
            MembershipServicesRepository
        >();

        // AUTO-END : MembershipServices

        // AUTO-BEGIN : CustomizedServices

        services.AddScoped
        <
            ICustomizedServicesRepository,
            CustomizedServicesRepository
        >();

        // AUTO-END : CustomizedServices

        // AUTO-BEGIN : LaborChart

        services.AddScoped
        <
            ILaborChartRepository,
            LaborChartRepository
        >();

        // AUTO-END : LaborChart

        // AUTO-BEGIN : ScheduledServices

        services.AddScoped
        <
            IScheduledServicesRepository,
            ScheduledServicesRepository
        >();

        // AUTO-END : ScheduledServices

        // AUTO-BEGIN : ServiceSubCategory

        services.AddScoped
        <
            IServiceSubCategoryRepository,
            ServiceSubCategoryRepository
        >();

        // AUTO-END : ServiceSubCategory

        // AUTO-BEGIN : ServicePolicy

        services.AddScoped
        <
            IServicePolicyRepository,
            ServicePolicyRepository
        >();

        // AUTO-END : ServicePolicy

        // AUTO-BEGIN : ServiceCategory

        services.AddScoped
        <
            IServiceCategoryRepository,
            ServiceCategoryRepository
        >();

        // AUTO-END : ServiceCategory

        // AUTO-BEGIN : BusinessConfiguration

        services.AddScoped
        <
            IBusinessConfigurationRepository,
            BusinessConfigurationRepository
        >();

        // AUTO-END : BusinessConfiguration

        // AUTO-BEGIN : Accessories

        services.AddScoped
        <
            IAccessoriesRepository,
            AccessoriesRepository
        >();

        // AUTO-END : Accessories

        // AUTO-BEGIN : RackManagement

        services.AddScoped
        <
            IRackManagementRepository,
            RackManagementRepository
        >();

        // AUTO-END : RackManagement

        // AUTO-BEGIN : SpareParts

        services.AddScoped
        <
            ISparePartsRepository,
            SparePartsRepository
        >();

        // AUTO-END : SpareParts

        // AUTO-BEGIN : MotorBikes

        services.AddScoped
        <
            IMotorBikesRepository,
            MotorBikesRepository
        >();

        // AUTO-END : MotorBikes

        // AUTO-BEGIN : ProductCategory

        services.AddScoped
        <
            IProductCategoryRepository,
            ProductCategoryRepository
        >();

        // AUTO-END : ProductCategory

        // AUTO-BEGIN : BrandManagement

        services.AddScoped
        <
            IBrandManagementRepository,
            BrandManagementRepository
        >();

        // AUTO-END : BrandManagement

        // AUTO-BEGIN : ProductSubCategory

        services.AddScoped
        <
            IProductSubCategoryRepository,
            ProductSubCategoryRepository
        >();

        // AUTO-END : ProductSubCategory

        // AUTO-BEGIN : CardCharges

        services.AddScoped
        <
            ICardChargesRepository,
            CardChargesRepository
        >();

        // AUTO-END : CardCharges

        // AUTO-BEGIN : POSAccounts

        services.AddScoped
        <
            IPOSAccountsRepository,
            POSAccountsRepository
        >();

        // AUTO-END : POSAccounts

        // AUTO-BEGIN : MFSAccounts

        services.AddScoped
        <
            IMFSAccountsRepository,
            MFSAccountsRepository
        >();

        // AUTO-END : MFSAccounts

        // AUTO-BEGIN : BankAccounts

        services.AddScoped
        <
            IBankAccountsRepository,
            BankAccountsRepository
        >();

        // AUTO-END : BankAccounts

        // AUTO-BEGIN : ColorManagement

        services.AddScoped
        <
            IColorManagementRepository,
            ColorManagementRepository
        >();

        // AUTO-END : ColorManagement

        // AUTO-BEGIN : SystemConfigurations

        services.AddScoped
        <
            ISystemConfigurationsRepository,
            SystemConfigurationsRepository
        >();

        // AUTO-END : SystemConfigurations

        // AUTO-BEGIN : FinancialYears

        services.AddScoped
        <
            IFinancialYearsRepository,
            FinancialYearsRepository
        >();

        // AUTO-END : FinancialYears

        // AUTO-BEGIN : CardSetup

        services.AddScoped
        <
            ICardSetupRepository,
            CardSetupRepository
        >();

        // AUTO-END : CardSetup

        // AUTO-BEGIN : BankSetup

        services.AddScoped
        <
            IBankSetupRepository,
            BankSetupRepository
        >();

        // AUTO-END : BankSetup

        // AUTO-BEGIN : CashAccounts

        services.AddScoped
        <
            ICashAccountsRepository,
            CashAccountsRepository
        >();

        // AUTO-END : CashAccounts

        // AUTO-BEGIN : GeneralLedgers

        services.AddScoped
        <
            IGeneralLedgersRepository,
            GeneralLedgersRepository
        >();

        // AUTO-END : GeneralLedgers

        // AUTO-BEGIN : AccountSubGroup

        services.AddScoped
        <
            IAccountSubGroupRepository,
            AccountSubGroupRepository
        >();

        // AUTO-END : AccountSubGroup

        // AUTO-BEGIN : AccountGroup

        services.AddScoped
        <
            IAccountGroupRepository,
            AccountGroupRepository
        >();

        // AUTO-END : AccountGroup

        // AUTO-BEGIN : AccountClass

        services.AddScoped
        <
            IAccountClassRepository,
            AccountClassRepository
        >();

        // AUTO-END : AccountClass

        // AUTO-BEGIN : BranchAssignment

        services.AddScoped
        <
            IBranchAssignmentRepository,
            BranchAssignmentRepository
        >();

        // AUTO-END : BranchAssignment

        // AUTO-BEGIN : Warehouses

        services.AddScoped
        <
            IWarehousesRepository,
            WarehousesRepository
        >();

        // AUTO-END : Warehouses

        // AUTO-BEGIN : Branches

        services.AddScoped
        <
            IBranchesRepository,
            BranchesRepository
        >();

        // AUTO-END : Branches

        // AUTO-BEGIN : Wings

        services.AddScoped
        <
            IWingsRepository,
            WingsRepository
        >();

        // AUTO-END : Wings

        // AUTO-BEGIN : SubOrdinateComponents

        services.AddScoped
        <
            ISubOrdinateComponentsRepository,
            SubOrdinateComponentsRepository
        >();

        // AUTO-END : SubOrdinateComponents

        // AUTO-BEGIN : CoreComponents

        services.AddScoped
        <
            ICoreComponentsRepository,
            CoreComponentsRepository
        >();

        // AUTO-END : CoreComponents

        // AUTO-BEGIN : Company

        services.AddScoped
        <
            ICompanyRepository,
            CompanyRepository
        >();

        // AUTO-END : Company

        // AUTO-BEGIN : WidgetConfiguration

        services.AddScoped
        <
            IWidgetConfigurationRepository,
            WidgetConfigurationRepository
        >();

        // AUTO-END : WidgetConfiguration

        // AUTO-BEGIN : RoleBasedDBComponents

        services.AddScoped
        <
            IRoleBasedDBComponentsRepository,
            RoleBasedDBComponentsRepository
        >();

        // AUTO-END : RoleBasedDBComponents

        // AUTO-BEGIN : DefaultDBComponents

        services.AddScoped
        <
            IDefaultDBComponentsRepository,
            DefaultDBComponentsRepository
        >();

        // AUTO-END : DefaultDBComponents

        // AUTO-BEGIN : Dashboards

        services.AddScoped
        <
            IDashboardsRepository,
            DashboardsRepository
        >();

        // AUTO-END : Dashboards

        // AUTO-BEGIN : LoginPages

        services.AddScoped
        <
            ILoginPagesRepository,
            LoginPagesRepository
        >();

        // AUTO-END : LoginPages

        // AUTO-BEGIN : ApplicationComponents

        services.AddScoped
        <
            IApplicationComponentsRepository,
            ApplicationComponentsRepository
        >();

        // AUTO-END : ApplicationComponents

        // AUTO-BEGIN : SpecialAssignment

        services.AddScoped
        <
            ISpecialAssignmentRepository,
            SpecialAssignmentRepository
        >();

        // AUTO-END : SpecialAssignment

        // AUTO-BEGIN : RoleAssignment

        services.AddScoped
        <
            IRoleAssignmentRepository,
            RoleAssignmentRepository
        >();

        // AUTO-END : RoleAssignment

        // AUTO-BEGIN : UserProfile

        services.AddScoped
        <
            IUserProfileRepository,
            UserProfileRepository
        >();

        // AUTO-END : UserProfile

        // AUTO-BEGIN : ActivityAssignment

        services.AddScoped
        <
            IActivityAssignmentRepository,
            ActivityAssignmentRepository
        >();

        // AUTO-END : ActivityAssignment

        // AUTO-BEGIN : RoleProfile

        services.AddScoped
        <
            IRoleProfileRepository,
            RoleProfileRepository
        >();

        // AUTO-END : RoleProfile

        // AUTO-BEGIN : PaymentVoucher

        services.AddScoped
        <
            IPaymentVoucherRepository,
            PaymentVoucherRepository
        >();

        // AUTO-END : PaymentVoucher

        // AUTO-BEGIN : Designation

        services.AddScoped
        <
            IDesignationRepository,
            DesignationRepository
        >();

        // AUTO-END : Designation

        // AUTO-BEGIN : Department

        services.AddScoped
        <
            IDepartmentRepository,
            DepartmentRepository
        >();

        // AUTO-END : Department

        // AUTO-BEGIN : DeploymentCenter

        services.AddScoped
        <
            IDeploymentCenterRepository,
            DeploymentCenterRepository
        >();

        // AUTO-END : DeploymentCenter

        // AUTO-BEGIN : ServerManagement

        services.AddScoped
        <
            IServerManagementRepository,
            ServerManagementRepository
        >();

        // AUTO-END : ServerManagement

        // AUTO-BEGIN : SourceControl

        services.AddScoped
        <
            ISourceControlRepository,
            SourceControlRepository
        >();

        // AUTO-END : SourceControl

        // AUTO-BEGIN : UtilityComponents

        services.AddScoped
        <
            IUtilityComponentsRepository,
            UtilityComponentsRepository
        >();

        // AUTO-END : UtilityComponents

        // AUTO-BEGIN : LayoutComponents

        services.AddScoped
        <
            ILayoutComponentsRepository,
            LayoutComponentsRepository
        >();

        // AUTO-END : LayoutComponents

        // AUTO-BEGIN : ControlComponents

        services.AddScoped
        <
            IControlComponentsRepository,
            ControlComponentsRepository
        >();

        // AUTO-END : ControlComponents

        // AUTO-END : AUTO REGISTER SERVICES


        //=======================================================
        // Platform Common Services
        //=======================================================

        services.AddScoped
        <
            ITemplateLoader,
            TemplateLoader
        >();

        services.AddScoped
        <
            IPlaceholderEngine,
            PlaceholderEngine
        >();

        services.AddScoped
        <
            IFileGenerator,
            FileGenerator
        >();

        services.AddScoped
        <
            IFileUpdater,
            FileUpdater
        >();

        services.AddScoped
        <
            IFileRemover,
            FileRemover
        >();


        //=======================================================
        // Module Synchronization Engines
        //=======================================================

        services.AddScoped
        <
            IBackendSynchronizationEngine,
            ModuleBackendSynchronizationEngine
        >();

        services.AddScoped
        <
            IFrontendSynchronizationEngine,
            ModuleFrontendSynchronizationEngine
        >();


        //=======================================================
        // Menu Synchronization Engines
        //=======================================================

        services.AddScoped
        <
            IMenuBackendSynchronizationEngine,
            MenuBackendSynchronizationEngine
        >();

        services.AddScoped
        <
            IMenuFrontendSynchronizationEngine,
            MenuFrontendSynchronizationEngine
        >();


        //=======================================================
        // Submenu Synchronization Engines
        //=======================================================

        services.AddScoped
        <
            ISubmenuFrontendSynchronizationEngine,
            SubmenuFrontendSynchronizationEngine
        >();

        services.AddScoped
        <
            ISubmenuBackendSynchronizationEngine,
            SubmenuBackendSynchronizationEngine
        >();


        //=======================================================
        // Code Synchronization Engines
        //=======================================================

        services.AddScoped
        <
            IFrontendCodeSynchronizationEngine,
            FrontendCodeSynchronizationEngine
        >();

        services.AddScoped
        <
            IBackendCodeSynchronizationEngine,
            BackendCodeSynchronizationEngine
        >();

        services.AddScoped
        <
            IBackendRegistrationEngine,
            BackendRegistrationEngine
        >();

        services.AddScoped
        <
            ICodeSynchronizationEngine,
            CodeSynchronizationEngine
        >();


        //=======================================================
        // Backend Project Builder
        //=======================================================

        services.AddScoped
        <
            BackendProjectBuildContextResolver
        >();

        services.AddScoped
        <
            BackendProjectBuildValidator
        >();

        services.AddScoped
        <
            BackendProjectBuildExecutor
        >();

        services.AddScoped
        <
            IBackendProjectBuilder,
            AppCore.Infrastructure.Platform.ProjectBuilder.BackendProjectBuilder.BackendProjectBuilder
        >();


        //=======================================================
        // Database Creation Engine
        //=======================================================

        services.AddScoped
        <
            DatabaseProjectResolver
        >();

        services.AddScoped
        <
            DatabaseConnectionResolver
        >();

        services.AddScoped
        <
            DatabaseCommandExecutor
        >();

        services.AddScoped
        <
            DatabaseOperationResolver
        >();

        services.AddScoped
        <
            IDatabaseCreationEngine,
            DatabaseEngine
        >();


        //=======================================================
        // Platform Accounting (voucher foundation)
        //
        // Voucher numbers, the ledger list and the ONLY writer of
        // VoucherEntries. Used by every voucher page (RV / PV /
        // JV / FT) and every reconciliation (RRV / RRP).
        //
        // VAT applicability : the dated VAT Management switches
        // (MOD-013) read by Purchase Orders - SP / AC.
        //=======================================================

        services.AddScoped
        <
            IVoucherNumberService,
            VoucherNumberService
        >();

        services.AddScoped
        <
            IVoucherLedgerRepository,
            VoucherLedgerRepository
        >();

        services.AddScoped
        <
            IVoucherPostingService,
            VoucherPostingService
        >();

        services.AddScoped
        <
            IVatApplicabilityService,
            VatApplicabilityService
        >();

        // Fixed posting ledgers (VAT, Inter-Branch ...) from the
        // Posting Setup page
        services.AddScoped
        <
            IPostingLedgerService,
            PostingLedgerService
        >();


        //=======================================================
        // Platform Shell (top bar, sidebar footer, app footer)
        //
        // Favorites, notifications and the top bar context.
        // Fully qualified : no using lines needed.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Platform.Shell.IShellRepository,
            AppCore.Infrastructure.Platform.Shell.ShellRepository
        >();


        //=======================================================
        // Public Website (api/public/website, anonymous)
        //
        // Company, branches and bike models for the company's
        // public website. Fully qualified : no using lines needed.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Public.Website.IPublicWebsiteRepository,
            AppCore.Infrastructure.Repositories.Public.Website.PublicWebsiteRepository
        >();


        //=======================================================
        // Website Configuration (Settings › General Settings,
        // custom page). Fully qualified : no using lines needed.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Settings.GeneralSettings.IWebsiteConfigurationRepository,
            AppCore.Infrastructure.Repositories.Settings.GeneralSettings.WebsiteConfigurationRepository
        >();


        //=======================================================
        // Development Management Engines
        //=======================================================

        services.AddScoped
        <
            IModuleSynchronizationEngine,
            ModuleSynchronizationEngine
        >();

        services.AddScoped
        <
            IMenuSynchronizationEngine,
            MenuSynchronizationEngine
        >();

        services.AddScoped
        <
            ISubmenuSynchronizationEngine,
            SubmenuSynchronizationEngine
        >();


        //=======================================================
        // Model Onboarding (custom page, outside Code Sync)
        //=======================================================

        services.AddScoped
        <
            IModelOnboardingService,
            ModelOnboardingService
        >();


        //=======================================================
        // Parts & Accessories Onboarding (custom page, outside
        // Code Sync)
        //=======================================================

        services.AddScoped
        <
            IPartsOnboardingService,
            PartsOnboardingService
        >();


        //=======================================================
        // Financial Year : Auto Create Next (switch
        // CFG-MOD-003-0111; background job + bell). Outside the
        // AUTO blocks : hand-written.
        //=======================================================

        services.AddScoped
        <
            IFinancialYearAutoCreateService,
            FinancialYearAutoCreateService
        >();


        //=======================================================
        // Lifting (Procurement > Purchase Analysis; plain SQL,
        // no entity). Hand-written, outside Code Sync.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.Procurement.PurchaseAnalysis.ILiftingRepository,
            AppCore.Infrastructure.Repositories.Procurement.PurchaseAnalysis.LiftingRepository
        >();


        //=======================================================
        // Service Tools (Service Operations > Service Tools; plain
        // SQL, no entity). Hand-written, outside Code Sync.
        //=======================================================

        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ServiceTools.IServiceToolsRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.ServiceTools.ServiceToolsRepository
        >();

        // Tool Purchases & Disposals : expensed through its own
        // voucher, capitalised / disposed through Fixed Assets
        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ServiceTools.IToolProcurementRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.ServiceTools.ToolProcurementRepository
        >();

        // Tools Setup : tool categories (Fixed Assets asset groups when
        // it is in use) and the catalogue of tool types
        services.AddScoped
        <
            AppCore.Application.ServiceOperations.ServiceTools.IToolSetupRepository,
            AppCore.Infrastructure.Repositories.ServiceOperations.ServiceTools.ToolSetupRepository
        >();


        //=======================================================
        // Return Services
        //=======================================================

        return services;
    }
}
