//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';



//===============================================================
// EMI Management (2026-11-22)
//
// Hand-written module : never run Module / Menu / Submenu Sync
// for it. EmiManagement_Navigation.sql adds its menus and MOVES
// EMI Reimbursement Schemes here from Accounts Setup, so the menu
// opens /emi-management/emi-setup/emi-reimbursement-schemes.
// The page files stay in features\settings\account-settings; the
// old address under Accounts Setup keeps working too.
//
// EMI Claims > EMI Claim Sheets (2026-11-24) : one page, the list
// and the form of a sheet (EmiClaimSheets_Engine.sql).
//
// EMI Setup > EMI Plans (2026-11-24) : In-House EMI, step 1; a
// list page and a form page (EmiPlans_Engine.sql).
//
// In-House EMI > EMI Agreements (2026-11-24) : step 2; a list page
// and a view page, read only (EmiAgreements_Engine.sql). The
// agreement is made by posting an In-House EMI Sales Invoice.
//
// In-House EMI > EMI Collections (2026-11-24) : step 3; one page
// (list, add, open/<public id>), EmiCollections_Engine.sql.
//===============================================================

const emiPlansForm =
    () =>
        import('../pages/emi-plans/form/emi-plans-form')
            .then(m => m.EmiPlansForm);

export const emiManagementRoutes:
    Routes =
[
    //===========================================================
    // EMI Setup > EMI Configuration (2026-11-26) : this module's
    // switches (EmiConfiguration_Setup.sql) and, on a second tab,
    // who signs the agreement paper. A page of its own that shows
    // the System Configurations page inside it. Kept first : the
    // setup menu's own route follows.
    //===========================================================
    {
        path:'emi-setup',
        data:
        {
            breadcrumb:'EMI Setup'
        },
        children:
        [
            {
                path:'configuration',
                data:
                {
                    breadcrumb:'Configuration'
                },
                loadComponent:() =>
                    import('../pages/emi-configuration/emi-configuration')
                        .then(m => m.EmiConfigurationPage)
            },

            // Operation Guideline (owner 2026-12-24) : the read-only
            // guideline of the module. This setup menu is hand-written
            // (no moduleConfigurationRoutes), so the route is added here.
            // The module is found by its name, like EMI Configuration.
            // Menu row : OperationGuideline_Navigation.sql.
            {
                path:'operation-guideline',

                data:
                {
                    breadcrumb:'Operation Guideline',

                    guidelineModule:'EMI MANAGEMENT',

                    guidelineTitle:'EMI Operation Guideline'
                },

                loadComponent:() =>
                    import('../../settings/general-settings/pages/operation-guideline/operation-guideline')
                        .then(m => m.OperationGuideline)
            }
        ]
    },

    // EMI Control > EMI Dashboard (2026-11-24) : read only
    {
        path:'emi-control',
        data:
        {
            breadcrumb:'EMI Control'
        },
        children:
        [
            {
                path:'emi-dashboard',
                data:
                {
                    breadcrumb:'EMI Dashboard'
                },
                loadComponent:() =>
                    import(
                        '../pages/emi-dashboard/emi-dashboard'
                    )
                    .then(
                        m =>
                            m.EmiDashboardPage
                    )
            }
        ]
    },
    {
        path:'emi-setup',

        data:
        {
            breadcrumb:'EMI Setup'
        },

        children:
        [
            {
                path:'emi-plans',
                data:
                {
                    breadcrumb:'EMI Plans'
                },
                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },
                    {
                        path:'list',
                        data:
                        {
                            breadcrumb:'EMI Plans'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-plans/list/emi-plans-list'
                            )
                            .then(
                                m =>
                                    m.EmiPlansList
                            )
                    },
                    {
                        path:'add',
                        data:
                        {
                            breadcrumb:'Add EMI Plan'
                        },
                        loadComponent:emiPlansForm
                    },
                    {
                        path:'edit/:id',
                        data:
                        {
                            breadcrumb:'Edit EMI Plan'
                        },
                        loadComponent:emiPlansForm
                    },
                    {
                        path:'view/:id',
                        data:
                        {
                            breadcrumb:'View EMI Plan'
                        },
                        loadComponent:emiPlansForm
                    },
                    {
                        path:'**',
                        redirectTo:'list'
                    }
                ]
            },
            {
                path:'emi-reimbursement-schemes',

                data:
                {
                    breadcrumb:'EMI Reimbursement Schemes'
                },

                loadChildren:() =>
                    import(
                        '../../settings/account-settings/routes/emi-reimbursement-schemes.routes'
                    )
                    .then(
                        m =>
                            m.EmiReimbursementSchemesRoutes
                    )
            }
        ]
    },
    {
        path:'in-house-emi',
        data:
        {
            breadcrumb:'In-House EMI'
        },
        children:
        [
            {
                path:'emi-agreements',
                data:
                {
                    breadcrumb:'EMI Agreements'
                },
                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },
                    {
                        path:'list',
                        data:
                        {
                            breadcrumb:'EMI Agreements'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-agreements/list/emi-agreements-list'
                            )
                            .then(
                                m =>
                                    m.EmiAgreementsList
                            )
                    },
                    {
                        path:'view/:id',
                        data:
                        {
                            breadcrumb:'EMI Amortization Schedule'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-agreements/view/emi-agreements-view'
                            )
                            .then(
                                m =>
                                    m.EmiAgreementsView
                            )
                    },
                    // The agreement paper (tab "Agreement", 2026-11-26)
                    {
                        path:'paper/:id',
                        data:
                        {
                            breadcrumb:'EMI Agreement Paper'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-agreements/paper/emi-agreement-paper'
                            )
                            .then(
                                m =>
                                    m.EmiAgreementPaperPage
                            )
                    },
                    {
                        path:'**',
                        redirectTo:'list'
                    }
                ]
            },
            {
                path:'emi-collections',
                data:
                {
                    breadcrumb:'EMI Collections'
                },
                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },
                    {
                        path:'list',
                        data:
                        {
                            breadcrumb:'EMI Collections'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-collections/emi-collections'
                            )
                            .then(
                                m =>
                                    m.EmiCollectionsPage
                            )
                    },
                    {
                        path:'add',
                        data:
                        {
                            breadcrumb:'EMI Collections'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-collections/emi-collections'
                            )
                            .then(
                                m =>
                                    m.EmiCollectionsPage
                            )
                    },
                    // open/<the collection's public id>
                    {
                        path:'open/:id',
                        data:
                        {
                            breadcrumb:'EMI Collections'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-collections/emi-collections'
                            )
                            .then(
                                m =>
                                    m.EmiCollectionsPage
                            )
                    },
                    {
                        path:'**',
                        redirectTo:'list'
                    }
                ]
            }
        ]
    },
    {
        path:'emi-claims',
        data:
        {
            breadcrumb:'EMI Claims'
        },
        children:
        [
            {
                path:'emi-claim-sheets',
                data:
                {
                    breadcrumb:'EMI Claim Sheets'
                },
                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },
                    {
                        path:'list',
                        data:
                        {
                            breadcrumb:'EMI Claim Sheets'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-claim-sheets/emi-claim-sheets'
                            )
                            .then(
                                m =>
                                    m.EmiClaimSheetsPage
                            )
                    },
                    {
                        path:'add',
                        data:
                        {
                            breadcrumb:'EMI Claim Sheets'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-claim-sheets/emi-claim-sheets'
                            )
                            .then(
                                m =>
                                    m.EmiClaimSheetsPage
                            )
                    },
                    // open/<the sheet's public id>
                    {
                        path:'open/:id',
                        data:
                        {
                            breadcrumb:'EMI Claim Sheets'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-claim-sheets/emi-claim-sheets'
                            )
                            .then(
                                m =>
                                    m.EmiClaimSheetsPage
                            )
                    },
                    {
                        path:'**',
                        redirectTo:'list'
                    }
                ]
            },
            {
                path:'emi-claim-collections',
                data:
                {
                    breadcrumb:'EMI Claim Collections'
                },
                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },
                    {
                        path:'list',
                        data:
                        {
                            breadcrumb:'EMI Claim Collections'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-claim-collections/emi-claim-collections'
                            )
                            .then(
                                m =>
                                    m.EmiClaimCollectionsPage
                            )
                    },
                    {
                        path:'add',
                        data:
                        {
                            breadcrumb:'EMI Claim Collections'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-claim-collections/emi-claim-collections'
                            )
                            .then(
                                m =>
                                    m.EmiClaimCollectionsPage
                            )
                    },
                    // open/<the collection's public id>
                    {
                        path:'open/:id',
                        data:
                        {
                            breadcrumb:'EMI Claim Collections'
                        },
                        loadComponent:() =>
                            import(
                                '../pages/emi-claim-collections/emi-claim-collections'
                            )
                            .then(
                                m =>
                                    m.EmiClaimCollectionsPage
                            )
                    },
                    {
                        path:'**',
                        redirectTo:'list'
                    }
                ]
            }
        ]
    }
];
