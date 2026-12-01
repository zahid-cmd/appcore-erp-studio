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
// Product Transfer : one page per product type (owner 2026-12-01), the same
// list / form under each address, the address fixes the type.
// Hand-written : never run Code Sync.
//   name : the page name (breadcrumb)
//===============================================================

export function productTransferRoutes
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
                '../pages/product-transfer/list/product-transfer-list'
            )
            .then(
                m =>
                    m.ProductTransferList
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
                '../pages/product-transfer/form/product-transfer-form'
            )
            .then(
                m =>
                    m.ProductTransferForm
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
                '../pages/product-transfer/form/product-transfer-form'
            )
            .then(
                m =>
                    m.ProductTransferForm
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
                '../pages/product-transfer/form/product-transfer-form'
            )
            .then(
                m =>
                    m.ProductTransferForm
            )
    }

    ];
}
