//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Service Cafe Routes (Service Operations; owner 2026-12-19)
//
// Hand-written, NO Code Synchronization. Menu and pages made by
// ServiceCafe_Engine.sql.
//   /service-operations/service-cafe/cafe-items/list?tab= | add |
//        edit/:id | view/:id | categories/add | categories/edit/:id |
//        categories/view/:id | sub-categories/add | ... (one page with
//        three tabs : Cafe Items, Item Category, Item Sub Category)
//===============================================================

const cafeItems =
    () =>
        import('../cafe-items/cafe-items').then(m => m.CafeItemsPage);


const cafePurchases =
    () =>
        import('../cafe-purchases/cafe-purchases').then(m => m.CafePurchasesPage);

const cafeStock =
    () =>
        import('../cafe-stock/cafe-stock').then(m => m.CafeStockPage);

const cafeSales =
    () =>
        import('../cafe-sales/cafe-sales').then(m => m.CafeSalesPage);

const tokenServe =
    () =>
        import('../token-serve/token-serve').then(m => m.TokenServePage);

const dayEndCafe =
    () =>
        import('../day-end-cafe/day-end-cafe').then(m => m.DayEndCafePage);

const purchaseReturnCafe =
    () =>
        import('../purchase-return-cafe/purchase-return-cafe').then(m => m.PurchaseReturnCafePage);

export const serviceCafeRoutes:
    Routes =
[
    {
        path:'',
        redirectTo:'cafe-items',
        pathMatch:'full'
    },

    {
        path:'cafe-items',

        data:
        {
            breadcrumb:'Cafe Items'
        },

        children:
        [
            { path:'', pathMatch:'full', redirectTo:'list' },
            { path:'list', loadComponent:cafeItems, data:{ mode:'list' } },
            { path:'add', loadComponent:cafeItems, data:{ mode:'add', breadcrumb:'Add' } },
            { path:'edit/:id', loadComponent:cafeItems, data:{ mode:'edit', breadcrumb:'Edit' } },
            { path:'view/:id', loadComponent:cafeItems, data:{ mode:'view', breadcrumb:'View' } },
            { path:'categories/add', loadComponent:cafeItems, data:{ mode:'add', kind:'category', breadcrumb:'Add Item Category' } },
            { path:'categories/edit/:id', loadComponent:cafeItems, data:{ mode:'edit', kind:'category', breadcrumb:'Edit Item Category' } },
            { path:'categories/view/:id', loadComponent:cafeItems, data:{ mode:'view', kind:'category', breadcrumb:'View Item Category' } },
            { path:'sub-categories/add', loadComponent:cafeItems, data:{ mode:'add', kind:'sub-category', breadcrumb:'Add Item Sub Category' } },
            { path:'sub-categories/edit/:id', loadComponent:cafeItems, data:{ mode:'edit', kind:'sub-category', breadcrumb:'Edit Item Sub Category' } },
            { path:'sub-categories/view/:id', loadComponent:cafeItems, data:{ mode:'view', kind:'sub-category', breadcrumb:'View Item Sub Category' } }
        ]
    },
    {
        path:'purchase-cafe',
        data:
        {
            breadcrumb:'Purchase - Cafe'
        },
        children:
        [
            { path:'', pathMatch:'full', redirectTo:'list' },
            { path:'list', loadComponent:cafePurchases, data:{ mode:'list' } },
            { path:'add', loadComponent:cafePurchases, data:{ mode:'add', breadcrumb:'Add' } },
            { path:'edit/:id', loadComponent:cafePurchases, data:{ mode:'edit', breadcrumb:'Edit' } },
            { path:'view/:id', loadComponent:cafePurchases, data:{ mode:'view', breadcrumb:'View' } }
        ]
    },

    {
        path:'cafe-stock',
        data:
        {
            breadcrumb:'Cafe Stock'
        },
        children:
        [
            { path:'', pathMatch:'full', redirectTo:'list' },
            { path:'list', loadComponent:cafeStock, data:{ mode:'list' } }
        ]
    },

    {
        path:'cafe-sale',
        data:
        {
            breadcrumb:'Cafe Sale'
        },
        children:
        [
            { path:'', pathMatch:'full', redirectTo:'list' },
            { path:'list', loadComponent:cafeSales, data:{ mode:'list' } },
            { path:'add', loadComponent:cafeSales, data:{ mode:'add', breadcrumb:'New Sale' } },
            { path:'view/:id', loadComponent:cafeSales, data:{ mode:'view', breadcrumb:'View' } }
        ]
    },

    {
        path:'token-serve',
        data:
        {
            breadcrumb:'Token Serve'
        },
        children:
        [
            { path:'', pathMatch:'full', redirectTo:'list' },
            { path:'list', loadComponent:tokenServe, data:{ mode:'list' } }
        ]
    },

    {
        path:'day-end-cafe',
        data:
        {
            breadcrumb:'Day End - Cafe'
        },
        children:
        [
            { path:'', pathMatch:'full', redirectTo:'list' },
            { path:'list', loadComponent:dayEndCafe, data:{ mode:'list' } },
            { path:'add', loadComponent:dayEndCafe, data:{ mode:'add', breadcrumb:'New Day End' } },
            { path:'view/:id', loadComponent:dayEndCafe, data:{ mode:'view', breadcrumb:'View' } }
        ]
    },

    {
        path:'purchase-return-cafe',
        data:
        {
            breadcrumb:'Purchase Return - Cafe'
        },
        children:
        [
            { path:'', pathMatch:'full', redirectTo:'list' },
            { path:'list', loadComponent:purchaseReturnCafe, data:{ mode:'list' } },
            { path:'add', loadComponent:purchaseReturnCafe, data:{ mode:'add', breadcrumb:'New Return' } },
            { path:'view/:id', loadComponent:purchaseReturnCafe, data:{ mode:'view', breadcrumb:'View' } }
        ]
    }
];
