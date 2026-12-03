//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Referrer Sales Routes
//
// Hand-written, read-only page, NO Code Synchronization : one
// page, no add / edit / view routes.
//===============================================================

export const ReferrerSalesRoutes:
Routes =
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
            breadcrumb:'Reference Sales'
        },

        loadComponent:() =>
            import(
                '../pages/referrer-sales/referrer-sales'
            )
            .then(
                m =>
                    m.ReferrerSalesPage
            )
    }

];
