//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Resale & Exchange Shop (2026-11-26)
//
// Hand-written module : never run Module / Menu / Submenu Sync
// for it. ResaleExchangeShop_Navigation.sql adds its menus and
// pages. Used bikes are kept apart from the new-bike business
// (own tables, own pages), so the module can be given to a
// client on its own.
//
// Used Bike Stock > Used Bikes (2026-11-26) : the registered
// bikes taken back from In-House EMI customers on a Sales Return
// - MB (UsedBikes_Engine.sql); list + panel.
//
// Resale > Used Bike Sales (2026-11-26) : one used bike per sale,
// Draft -> Posted (UsedBikeSales_Engine.sql); list + form panel.
//===============================================================

export const resaleExchangeShopRoutes:
    Routes =
[
    {
        path:'used-bike-stock',

        data:
        {
            breadcrumb:'Used Bike Stock'
        },

        children:
        [
            {
                path:'used-bikes',

                data:
                {
                    breadcrumb:'Used Bikes'
                },

                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },

                    {
                        path:'list',

                        loadComponent:() =>
                            import('../pages/used-bikes/list/used-bikes-list')
                                .then(m => m.UsedBikesList)
                    }
                ]
            }
        ]
    },

    {
        path:'resale',

        data:
        {
            breadcrumb:'Resale'
        },

        children:
        [
            {
                path:'used-bike-sales',

                data:
                {
                    breadcrumb:'Used Bike Sales'
                },

                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },

                    {
                        path:'list',

                        loadComponent:() =>
                            import('../pages/used-bike-sales/list/used-bike-sales-list')
                                .then(m => m.UsedBikeSalesList)
                    }
                ]
            }
        ]
    }
];
