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
// Barcode & Label (hand-written : utility page, no Code Sync).
// One page per product type (owner 2026-12-01) : the same screen
// under three addresses, the address fixes the type.
//   name : the page name (breadcrumb)
//===============================================================

export function barcodeLabelRoutes
(
    name:
        string
):
    Routes
{
    return [


    //===========================================================
    // Barcode & Label
    //===========================================================

    {
        path:'',

        data:
        {
            breadcrumb:name
        },

        loadComponent:() =>
            import(
                '../pages/barcode-management/barcode-management'
            )
            .then(
                m =>
                    m.BarcodeManagementPage
            )
    }

    ];
}
