//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Service Tools Routes (Service Operations; owner 2026-12-13)
//
// Hand-written, NO Code Synchronization. Menu and pages made by
// ServiceTools_Engine.sql.
//   /service-operations/service-tools/tools-setup/list |
//        categories/add | categories/edit/:id | types/add | types/edit/:id
//   /service-operations/service-tools/tool-register/list | add |
//        edit/:id | view/:id | holders/add | holders/edit/:id |
//        allocations/add | allocations/view/:id
//   /service-operations/service-tools/tool-procurement/list |
//        purchases/add | purchases/edit/:id | purchases/view/:id |
//        disposals/add | disposals/view/:id
//   /service-operations/service-tools/tool-counts/list | add |
//        view/:id
//===============================================================

const register =
    () =>
        import('../register/tool-register-list').then(m => m.ToolRegisterList);

const toolForm =
    () =>
        import('../register/tool-form').then(m => m.ToolForm);

const holderForm =
    () =>
        import('../register/holder-form').then(m => m.HolderForm);

const allocationForm =
    () =>
        import('../register/allocation-form').then(m => m.ToolAllocationForm);

const setupList =
    () =>
        import('../setup/tools-setup-list').then(m => m.ToolsSetupList);

const setupForm =
    () =>
        import('../setup/tools-setup-form').then(m => m.ToolsSetupForm);

const procurementList =
    () =>
        import('../procurement/tool-procurement-list').then(m => m.ToolProcurementList);

const purchaseForm =
    () =>
        import('../procurement/tool-purchase-form').then(m => m.ToolPurchaseForm);

const disposalForm =
    () =>
        import('../procurement/tool-disposal-form').then(m => m.ToolDisposalForm);

const countList =
    () =>
        import('../counts/tool-count-list').then(m => m.ToolCountList);

const countForm =
    () =>
        import('../counts/tool-count-form').then(m => m.ToolCountForm);


export const serviceToolsRoutes:
    Routes =
[
    {
        path:'',
        redirectTo:'tool-register',
        pathMatch:'full'
    },

    // Tools Setup (owner 2026-12-14; menu page made by
    // ServiceTools_Setup.sql)
    {
        path:'tools-setup',

        data:
        {
            breadcrumb:'Tools Setup'
        },

        children:
        [
            { path:'', redirectTo:'list', pathMatch:'full' },
            { path:'list', data:{ breadcrumb:'Tools Setup' }, loadComponent:setupList },
            { path:'categories/add', data:{ breadcrumb:'Add Tool Category', kind:'category' }, loadComponent:setupForm },
            { path:'categories/edit/:id', data:{ breadcrumb:'Edit Tool Category', kind:'category' }, loadComponent:setupForm },
            { path:'types/add', data:{ breadcrumb:'Add Tool', kind:'type' }, loadComponent:setupForm },
            { path:'types/edit/:id', data:{ breadcrumb:'Edit Tool', kind:'type' }, loadComponent:setupForm }
        ]
    },

    {
        path:'tool-register',

        data:
        {
            breadcrumb:'Tool Register'
        },

        children:
        [
            { path:'', redirectTo:'list', pathMatch:'full' },
            { path:'list', data:{ breadcrumb:'Tool Register' }, loadComponent:register },
            { path:'add', data:{ breadcrumb:'Add Tool' }, loadComponent:toolForm },
            { path:'edit/:id', data:{ breadcrumb:'Edit Tool' }, loadComponent:toolForm },
            { path:'view/:id', data:{ breadcrumb:'View Tool' }, loadComponent:toolForm },
            { path:'holders/add', data:{ breadcrumb:'Add Holder' }, loadComponent:holderForm },
            { path:'holders/edit/:id', data:{ breadcrumb:'Edit Holder' }, loadComponent:holderForm },
            { path:'holders/view/:id', data:{ breadcrumb:'View Holder', mode:'view' }, loadComponent:holderForm },
            { path:'allocations/add', data:{ breadcrumb:'Give Tools' }, loadComponent:allocationForm },
            { path:'allocations/view/:id', data:{ breadcrumb:'Allocation' }, loadComponent:allocationForm },
            { path:'allocations/edit/:id', data:{ breadcrumb:'Edit Allocation', mode:'edit' }, loadComponent:allocationForm }
        ]
    },

    // Tool Purchases & Disposals (owner 2026-12-14; menu page made by
    // ServiceTools_Procurement.sql)
    {
        path:'tool-procurement',

        data:
        {
            breadcrumb:'Tool Purchases & Disposals'
        },

        children:
        [
            { path:'', redirectTo:'list', pathMatch:'full' },
            { path:'list', data:{ breadcrumb:'Tool Purchases & Disposals' }, loadComponent:procurementList },
            { path:'purchases/add', data:{ breadcrumb:'Buy Tools' }, loadComponent:purchaseForm },
            { path:'purchases/edit/:id', data:{ breadcrumb:'Edit Tool Purchase' }, loadComponent:purchaseForm },
            { path:'purchases/view/:id', data:{ breadcrumb:'View Tool Purchase' }, loadComponent:purchaseForm },
            { path:'disposals/add', data:{ breadcrumb:'Dispose Of A Tool' }, loadComponent:disposalForm },
            { path:'disposals/view/:id', data:{ breadcrumb:'View Tool Disposal' }, loadComponent:disposalForm }
        ]
    },

    {
        path:'tool-counts',

        data:
        {
            breadcrumb:'Tool Counts'
        },

        children:
        [
            { path:'', redirectTo:'list', pathMatch:'full' },
            { path:'list', data:{ breadcrumb:'Tool Counts' }, loadComponent:countList },
            { path:'add', data:{ breadcrumb:'New Count' }, loadComponent:countForm },
            { path:'view/:id', data:{ breadcrumb:'View Count' }, loadComponent:countForm }
        ]
    }
];
