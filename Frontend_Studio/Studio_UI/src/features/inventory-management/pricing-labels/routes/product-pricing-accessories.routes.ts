//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Product Pricing - Accessories : the same list / form as Product
// Pricing - Spare Parts (one engine); the page's route fixes the
// product type (AC). Hand-written : never run Submenu / Code Sync.
//===============================================================

export const ProductPricingAccessoriesRoutes:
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
            breadcrumb:'Product Pricing - Accessories'
        },

        loadComponent:() =>
            import(
                '../pages/product-pricing/list/product-pricing-list'
            )
            .then(
                m =>
                    m.ProductPricingList
            )
    },


    //===========================================================
    // Add
    //===========================================================

    {
        path:'add',

        data:
        {
            breadcrumb:'Add Product Pricing - Accessories'
        },

        loadComponent:() =>
            import(
                '../pages/product-pricing/form/product-pricing-form'
            )
            .then(
                m =>
                    m.ProductPricingForm
            )
    },


    //===========================================================
    // Edit
    //===========================================================

    {
        path:'edit/:id',

        data:
        {
            breadcrumb:'Update Product Pricing - Accessories'
        },

        loadComponent:() =>
            import(
                '../pages/product-pricing/form/product-pricing-form'
            )
            .then(
                m =>
                    m.ProductPricingForm
            )
    },


    //===========================================================
    // View
    //===========================================================

    {
        path:'view/:id',

        data:
        {
            breadcrumb:'View Product Pricing - Accessories'
        },

        loadComponent:() =>
            import(
                '../pages/product-pricing/form/product-pricing-form'
            )
            .then(
                m =>
                    m.ProductPricingForm
            )
    }

];