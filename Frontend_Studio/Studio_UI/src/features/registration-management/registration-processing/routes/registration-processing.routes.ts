import
{
    Routes
}
from '@angular/router';

//===========================================================
// MNU-011-003 Routes : Registration Processing
//
// The menu is removed (owner 2026-11-23) :
//   Registration Profiles, Registration Payments
//       -> Registration Control
//          (registration-control/routes/registration-control.routes.ts)
//   Documents Portal
//       -> Registration Setup
//          (routes/registration-management.routes.ts)
//   Delivery Acknowledgements
//       -> page removed (the delivery is a row button of
//          Registration Profiles)
// Only old links are kept here : each comes to the new address.
// Menu rows : RegistrationProcessing_MoveToControl.sql.
//===========================================================

export const mnu011003Routes:
Routes =
[
    {
        path:'',

        children:
        [
            {
                path:'registration-profiles',

                children:
                [
                    {
                        path:'**',

                        redirectTo:'/registration-management/registration-control/registration-profiles'
                    }
                ]
            },

            {
                path:'registration-payments',

                children:
                [
                    {
                        path:'**',

                        redirectTo:'/registration-management/registration-control/registration-payments'
                    }
                ]
            },

            {
                path:'delivery-acknowledgements',

                children:
                [
                    {
                        path:'**',

                        redirectTo:'/registration-management/registration-control/registration-profiles'
                    }
                ]
            },

            {
                path:'documents-portal',

                children:
                [
                    {
                        path:'**',

                        redirectTo:'/registration-management/registration-setup/documents-portal'
                    }
                ]
            }
        ]
    }
];
