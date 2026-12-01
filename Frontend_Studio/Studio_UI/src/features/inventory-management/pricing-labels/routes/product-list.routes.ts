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
// Product List (hand-written : read-only page, no Code Sync).
// ?type=MB|SP|AC opens on that product type (default SP).
//===============================================================

export const ProductListRoutes:
Routes =
[


    //===========================================================
    // Product List
    //===========================================================

    {
        path:'',

        data:
        {
            breadcrumb:'Product List'
        },

        loadComponent:() =>
            import(
                '../pages/product-list/product-list'
            )
            .then(
                m =>
                    m.ProductListPage
            )
    }

];
