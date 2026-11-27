//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Registration Profiles Routes
//
// Hand-written pages, NO Code Synchronization : the list, and the
// full page view of one profile (2026-11-23). No add / edit : the
// profiles are made by Sales Invoices - MB.
//===============================================================

export const RegistrationProfilesRoutes:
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
            breadcrumb:'Registration Profiles'
        },

        loadComponent:() =>
            import(
                '../pages/registration-profiles/list/registration-profiles-list'
            )
            .then(
                m =>
                    m.RegistrationProfilesList
            )
    },

    {
        path:'view/:id',

        data:
        {
            breadcrumb:'View Registration Profile'
        },

        loadComponent:() =>
            import(
                '../pages/registration-profiles/view/registration-profile-view'
            )
            .then(
                m =>
                    m.RegistrationProfileView
            )
    }
];
