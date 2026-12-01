//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Inventory Management > Price & Stock Adjustment (owner 2026-12-01 : the old menu
// Pricing & Labels split in three menus, one page per product
// type). Hand-written : never run Menu / Submenu / Code Sync.
//===============================================================

export const PriceStockAdjustmentMenuRoutes:
Routes =
[

    {
        path:'',

        children:
        [

            //===========================================================
            // Price & Stock Adjustment - Motor Bikes
            //===========================================================

            {
                path:'price-stock-adjustment-motor-bikes',

                data:
                {
                    breadcrumb:'Price & Stock Adjustment - Motor Bikes'
                },

                loadChildren:() =>
                    import(
                        './price-adjustment.routes'
                    )
                    .then(
                        m =>
                            m.priceAdjustmentRoutes('Price & Stock Adjustment - Motor Bikes')
                    )
            },

            //===========================================================
            // Price & Stock Adjustment - Spare Parts
            //===========================================================

            {
                path:'price-stock-adjustment-spare-parts',

                data:
                {
                    breadcrumb:'Price & Stock Adjustment - Spare Parts'
                },

                loadChildren:() =>
                    import(
                        './price-adjustment.routes'
                    )
                    .then(
                        m =>
                            m.priceAdjustmentRoutes('Price & Stock Adjustment - Spare Parts')
                    )
            },

            //===========================================================
            // Price & Stock Adjustment - Accessories
            //===========================================================

            {
                path:'price-stock-adjustment-accessories',

                data:
                {
                    breadcrumb:'Price & Stock Adjustment - Accessories'
                },

                loadChildren:() =>
                    import(
                        './price-adjustment.routes'
                    )
                    .then(
                        m =>
                            m.priceAdjustmentRoutes('Price & Stock Adjustment - Accessories')
                    )
            }

        ]

    }

];
