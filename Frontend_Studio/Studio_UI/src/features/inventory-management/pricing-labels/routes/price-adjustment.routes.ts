//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Submenu Routes
//
// Price & Stock Adjustment : one page per product type (owner
// 2026-12-01), the same list / form under three addresses, the
// address fixes the type. Hand-written : never run Code Sync.
//   name : the page name (breadcrumb)
//===============================================================

export function priceAdjustmentRoutes
(
    name:
        string
):
    Routes
{
    return [


    //===========================================================
    // Default
    //===========================================================

    {
        path:'',

        redirectTo:'list',

        pathMatch:'full'
    },


    //===========================================================
    // List
    //===========================================================

    {
        path:'list',

        data:
        {
            breadcrumb:name
        },

        loadComponent:() =>
            import(
                '../pages/price-adjustment/list/price-adjustment-list'
            )
            .then(
                m =>
                    m.PriceAdjustmentList
            )
    },


    //===========================================================
    // Add
    //===========================================================

    {
        path:'add',

        data:
        {
            breadcrumb:'Add ' + name
        },

        loadComponent:() =>
            import(
                '../pages/price-adjustment/form/price-adjustment-form'
            )
            .then(
                m =>
                    m.PriceAdjustmentForm
            )
    },


    //===========================================================
    // Edit
    //===========================================================

    {
        path:'edit/:id',

        data:
        {
            breadcrumb:'Update ' + name
        },

        loadComponent:() =>
            import(
                '../pages/price-adjustment/form/price-adjustment-form'
            )
            .then(
                m =>
                    m.PriceAdjustmentForm
            )
    },


    //===========================================================
    // View
    //===========================================================

    {
        path:'view/:id',

        data:
        {
            breadcrumb:'View ' + name
        },

        loadComponent:() =>
            import(
                '../pages/price-adjustment/form/price-adjustment-form'
            )
            .then(
                m =>
                    m.PriceAdjustmentForm
            )
    }

    ];
}
