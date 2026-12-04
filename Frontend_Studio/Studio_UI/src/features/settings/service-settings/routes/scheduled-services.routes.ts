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
//===============================================================

export const ScheduledServicesRoutes:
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
            breadcrumb:'Scheduled Services'
        },

        loadComponent:() =>
            import(
                '../pages/scheduled-services/list/scheduled-services-list'
            )
            .then(
                m =>
                    m.ScheduledServicesList
            )
    },


    //===========================================================
    // Configure Ledgers (owner 2026-12-04)
    //===========================================================

    {
        path:'configure',

        data:
        {
            breadcrumb:'Configure Ledgers'
        },

        loadComponent:() =>
            import(
                '../pages/scheduled-services/configure/configure-ledgers'
            )
            .then(
                m =>
                    m.ConfigureLedgers
            )
    },


    //===========================================================
    // Add
    //===========================================================

    {
        path:'add',

        data:
        {
            breadcrumb:'Add Scheduled Services'
        },

        loadComponent:() =>
            import(
                '../pages/scheduled-services/form/scheduled-services-form'
            )
            .then(
                m =>
                    m.ScheduledServicesForm
            )
    },


    //===========================================================
    // Edit
    //===========================================================

    {
        path:'edit/:id',

        data:
        {
            breadcrumb:'Edit Scheduled Services'
        },

        loadComponent:() =>
            import(
                '../pages/scheduled-services/form/scheduled-services-form'
            )
            .then(
                m =>
                    m.ScheduledServicesForm
            )
    },


    //===========================================================
    // View
    //===========================================================

    {
        path:'view/:id',

        data:
        {
            breadcrumb:'View Scheduled Services'
        },

        loadComponent:() =>
            import(
                '../pages/scheduled-services/form/scheduled-services-form'
            )
            .then(
                m =>
                    m.ScheduledServicesForm
            )
    }

];