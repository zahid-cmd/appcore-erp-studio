//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Inventory Management > Product Transfer (owner 2026-12-01 : the old menu
// Stock Movement split in two menus, one page per product type).
// Hand-written : never run Menu / Submenu / Code Sync.
//===============================================================

export const ProductTransferMenuRoutes:
Routes =
[

    {
        path:'',

        children:
        [

            //===========================================================
            // Product Transfer - Motor Bikes
            //===========================================================

            {
                path:'product-transfer-motor-bikes',

                data:
                {
                    breadcrumb:'Product Transfer - Motor Bikes'
                },

                loadChildren:() =>
                    import(
                        './product-transfer.routes'
                    )
                    .then(
                        m =>
                            m.productTransferRoutes('Product Transfer - Motor Bikes')
                    )
            },

            //===========================================================
            // Product Transfer - Spare Parts
            //===========================================================

            {
                path:'product-transfer-spare-parts',

                data:
                {
                    breadcrumb:'Product Transfer - Spare Parts'
                },

                loadChildren:() =>
                    import(
                        './product-transfer.routes'
                    )
                    .then(
                        m =>
                            m.productTransferRoutes('Product Transfer - Spare Parts')
                    )
            },

            //===========================================================
            // Product Transfer - Accessories
            //===========================================================

            {
                path:'product-transfer-accessories',

                data:
                {
                    breadcrumb:'Product Transfer - Accessories'
                },

                loadChildren:() =>
                    import(
                        './product-transfer.routes'
                    )
                    .then(
                        m =>
                            m.productTransferRoutes('Product Transfer - Accessories')
                    )
            }

        ]

    }

];
