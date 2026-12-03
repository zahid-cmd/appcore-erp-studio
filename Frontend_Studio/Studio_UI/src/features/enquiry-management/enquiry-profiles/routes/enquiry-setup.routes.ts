//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Enquiry Settings Routes (the page was named Enquiry Setup
// until 2026-12-03; file and class names are kept)
//
// Hand-written page, NO Code Synchronization : one page (list
// with five tabs; add / edit / view in a modal), so there are no
// add / edit / view routes.
//===============================================================

export const EnquirySetupRoutes:
Routes =
[

    //===========================================================
    // Default
    //===========================================================

    {
        path:'',

        redirectTo:'list',

        pathMatch:'full'
    },


    //===========================================================
    // List (the whole page)
    //===========================================================

    {
        path:'list',

        data:
        {
            breadcrumb:'Enquiry Settings'
        },

        loadComponent:() =>
            import(
                '../pages/enquiry-setup/list/enquiry-setup-list'
            )
            .then(
                m =>
                    m.EnquirySetupList
            )
    }

];
