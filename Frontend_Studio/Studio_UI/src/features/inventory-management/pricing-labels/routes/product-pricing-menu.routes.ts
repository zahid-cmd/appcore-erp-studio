//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Inventory Management > Product Pricing (owner 2026-12-01 : the old menu
// Pricing & Labels split in three menus, one page per product
// type). Hand-written : never run Menu / Submenu / Code Sync.
//===============================================================

export const ProductPricingMenuRoutes:
Routes =
[

    {
        path:'',

        children:
        [

            //===========================================================
            // Product Pricing - Motor Bikes
            //===========================================================

            {
                path:'product-pricing-motor-bikes',

                data:
                {
                    breadcrumb:'Product Pricing - Motor Bikes'
                },

                loadChildren:() =>
                    import(
                        './product-pricing-motor-bikes.routes'
                    )
                    .then(
                        m =>
                            m.ProductPricingMotorBikesRoutes
                    )
            },

            //===========================================================
            // Product Pricing - Spare Parts
            //===========================================================

            {
                path:'product-pricing-spare-parts',

                data:
                {
                    breadcrumb:'Product Pricing - Spare Parts'
                },

                loadChildren:() =>
                    import(
                        './product-pricing.routes'
                    )
                    .then(
                        m =>
                            m.ProductPricingRoutes
                    )
            },

            //===========================================================
            // Product Pricing - Accessories
            //===========================================================

            {
                path:'product-pricing-accessories',

                data:
                {
                    breadcrumb:'Product Pricing - Accessories'
                },

                loadChildren:() =>
                    import(
                        './product-pricing-accessories.routes'
                    )
                    .then(
                        m =>
                            m.ProductPricingAccessoriesRoutes
                    )
            }

        ]

    }

];
