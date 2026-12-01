//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Inventory Management > Barcode & Label (owner 2026-12-01 : the old menu
// Pricing & Labels split in three menus, one page per product
// type). Hand-written : never run Menu / Submenu / Code Sync.
//===============================================================

export const BarcodeLabelMenuRoutes:
Routes =
[

    {
        path:'',

        children:
        [

            //===========================================================
            // Barcode & Label - Motor Bikes
            //===========================================================

            {
                path:'barcode-label-motor-bikes',

                data:
                {
                    breadcrumb:'Barcode & Label - Motor Bikes'
                },

                loadChildren:() =>
                    import(
                        './barcode-management.routes'
                    )
                    .then(
                        m =>
                            m.barcodeLabelRoutes('Barcode & Label - Motor Bikes')
                    )
            },

            //===========================================================
            // Barcode & Label - Spare Parts
            //===========================================================

            {
                path:'barcode-label-spare-parts',

                data:
                {
                    breadcrumb:'Barcode & Label - Spare Parts'
                },

                loadChildren:() =>
                    import(
                        './barcode-management.routes'
                    )
                    .then(
                        m =>
                            m.barcodeLabelRoutes('Barcode & Label - Spare Parts')
                    )
            },

            //===========================================================
            // Barcode & Label - Accessories
            //===========================================================

            {
                path:'barcode-label-accessories',

                data:
                {
                    breadcrumb:'Barcode & Label - Accessories'
                },

                loadChildren:() =>
                    import(
                        './barcode-management.routes'
                    )
                    .then(
                        m =>
                            m.barcodeLabelRoutes('Barcode & Label - Accessories')
                    )
            }

        ]

    }

];
