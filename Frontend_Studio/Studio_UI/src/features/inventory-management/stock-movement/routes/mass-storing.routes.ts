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
// Mass Storing : one page per product type (owner 2026-12-01), the same
// list / form under each address, the address fixes the type.
// Hand-written : never run Code Sync.
//   name : the page name (breadcrumb)
//===============================================================

export function massStoringRoutes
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
                '../pages/mass-storing/list/mass-storing-list'
            )
            .then(
                m =>
                    m.MassStoringList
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
                '../pages/mass-storing/form/mass-storing-form'
            )
            .then(
                m =>
                    m.MassStoringForm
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
                '../pages/mass-storing/form/mass-storing-form'
            )
            .then(
                m =>
                    m.MassStoringForm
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
                '../pages/mass-storing/form/mass-storing-form'
            )
            .then(
                m =>
                    m.MassStoringForm
            )
    }

    ];
}
