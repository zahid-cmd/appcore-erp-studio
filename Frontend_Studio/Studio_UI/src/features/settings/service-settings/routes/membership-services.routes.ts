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
// Add (2026-11-30) : one complimentary service per card
//===============================================================

export const MembershipServicesRoutes:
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
    // List
    //===========================================================

    {
        path:'list',

        data:
        {
            breadcrumb:'Membership Services'
        },

        loadComponent:() =>
            import(
                '../pages/membership-services/list/membership-services-list'
            )
            .then(
                m =>
                    m.MembershipServicesList
            )
    },


    //===========================================================
    // Add (2026-11-30)
    //===========================================================

    {
        path:'add',
        data:
        {
            breadcrumb:'Add Membership Service'
        },
        loadComponent:() =>
            import(
                '../pages/membership-services/form/membership-services-form'
            )
            .then(
                m =>
                    m.MembershipServicesForm
            )
    },

    //===========================================================
    // Edit
    //===========================================================

    {
        path:'edit/:id',

        data:
        {
            breadcrumb:'Configure Membership Service'
        },

        loadComponent:() =>
            import(
                '../pages/membership-services/form/membership-services-form'
            )
            .then(
                m =>
                    m.MembershipServicesForm
            )
    },


    //===========================================================
    // View
    //===========================================================

    {
        path:'view/:id',

        data:
        {
            breadcrumb:'View Membership Service'
        },

        loadComponent:() =>
            import(
                '../pages/membership-services/form/membership-services-form'
            )
            .then(
                m =>
                    m.MembershipServicesForm
            )
    }

];