//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';

import
{
    moved
}
from '../../../shared/utils/moved-route';


//===============================================================
// Sales Operations > Sales Setup (hand-written : NEVER run Menu /
// Submenu / Code Sync for it)
//
// Moved here 2026-11-15 : Bike Accessory Schemes (from Product
// Settings) and PDI Templates (from Service Settings). Their files
// stay where they were; only the address changed.
//===============================================================

export const salesSetupRoutes:
Routes =
[
    {
        path:'',

        redirectTo:'pdi-templates',

        pathMatch:'full'
    },

    // Bike Accessory Schemes : left Sales Setup 2026-11-20; it is
    // Settings > Product Settings since 2026-11-21 (the old address
    // opens it)
    moved('bike-accessory-schemes', '/settings/product-settings/bike-accessory-schemes'),

    {
        path:'pdi-templates',

        data:
        {
            breadcrumb:'PDI Templates'
        },

        loadChildren:() =>
            import(
                '../../settings/service-settings/routes/pdi-templates.routes'
            )
            .then(
                m =>
                    m.PdiTemplatesRoutes
            )
    }
];
