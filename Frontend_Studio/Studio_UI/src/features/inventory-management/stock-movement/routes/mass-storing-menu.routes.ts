//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Inventory Management > Mass Storing (owner 2026-12-01 : the old menu
// Stock Movement split in two menus, one page per product type).
// Hand-written : never run Menu / Submenu / Code Sync.
//===============================================================

export const MassStoringMenuRoutes:
Routes =
[

    {
        path:'',

        children:
        [

            //===========================================================
            // Mass Storing - Spare Parts
            //===========================================================

            {
                path:'mass-storing-spare-parts',

                data:
                {
                    breadcrumb:'Mass Storing - Spare Parts'
                },

                loadChildren:() =>
                    import(
                        './mass-storing.routes'
                    )
                    .then(
                        m =>
                            m.massStoringRoutes('Mass Storing - Spare Parts')
                    )
            },

            //===========================================================
            // Mass Storing - Accessories
            //===========================================================

            {
                path:'mass-storing-accessories',

                data:
                {
                    breadcrumb:'Mass Storing - Accessories'
                },

                loadChildren:() =>
                    import(
                        './mass-storing.routes'
                    )
                    .then(
                        m =>
                            m.massStoringRoutes('Mass Storing - Accessories')
                    )
            }

        ]

    }

];
