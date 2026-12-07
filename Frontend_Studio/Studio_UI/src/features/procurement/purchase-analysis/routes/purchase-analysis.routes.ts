//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Purchase Analysis Routes (Procurement; owner 2026-12-08, list /
// form redesign)
//
// Hand-written, NO Code Synchronization : one list and one form
// component for the three lifting types (data pageType).
//   /procurement/purchase-analysis/lifting-mb/list | add |
//                                  edit/:id | view/:id
//   /procurement/purchase-analysis/lifting-sp/...
//   /procurement/purchase-analysis/lifting-ac/...
//===============================================================

function liftingRoutes
(
    pageType:
        'MB' | 'SP' | 'AC',
    name:
        string
):
    Routes
{
    return [

        {
            path:'',
            redirectTo:'list',
            pathMatch:'full'
        },

        {
            path:'list',

            data:
            {
                breadcrumb:name,

                pageType
            },

            loadComponent:() =>
                import(
                    '../lifting/list/lifting-list'
                )
                .then(
                    m =>
                        m.LiftingList
                )
        },

        {
            path:'add',

            data:
            {
                breadcrumb:`Add ${name}`,

                pageType
            },

            loadComponent:() =>
                import(
                    '../lifting/form/lifting-form'
                )
                .then(
                    m =>
                        m.LiftingForm
                )
        },

        {
            path:'edit/:id',

            data:
            {
                breadcrumb:`Edit ${name}`,

                pageType
            },

            loadComponent:() =>
                import(
                    '../lifting/form/lifting-form'
                )
                .then(
                    m =>
                        m.LiftingForm
                )
        },

        {
            path:'view/:id',

            data:
            {
                breadcrumb:`View ${name}`,

                pageType
            },

            loadComponent:() =>
                import(
                    '../lifting/form/lifting-form'
                )
                .then(
                    m =>
                        m.LiftingForm
                )
        }

    ];
}

export const purchaseAnalysisRoutes:
Routes =
[

    {
        path:'',
        redirectTo:'lifting-mb',
        pathMatch:'full'
    },

    {
        path:'lifting-mb',

        children:liftingRoutes('MB', 'Lifting - Motor Bikes')
    },

    {
        path:'lifting-sp',

        children:liftingRoutes('SP', 'Lifting - Spare Parts')
    },

    {
        path:'lifting-ac',

        children:liftingRoutes('AC', 'Lifting - Accessories')
    }

];
