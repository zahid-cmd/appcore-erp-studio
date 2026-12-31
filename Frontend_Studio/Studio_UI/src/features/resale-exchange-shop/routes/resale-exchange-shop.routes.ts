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
    moduleConfigurationRoutes
}
from '../../settings/general-settings/routes/module-configuration.routes';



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
// Draft -> Posted (UsedBikeSales_Engine.sql); list + the sale page
// (add / edit / view : one page, laid out like the Sales Invoice;
// 2026-11-27).
//
// Resale Setup > Resale & Exchange Configuration (2026-11-27) : the
// switches of the module (the System Configurations page locked to
// it, found by its name); ResaleExchange_Configuration_Setup.sql.
//===============================================================


export const resaleExchangeShopRoutes:
    Routes =
[
    ...moduleConfigurationRoutes(
        'resale-setup',
        'Resale Setup',
        'RESALE & EXCHANGE',
        'Resale & Exchange Configuration'),

    //===========================================================
    // Dashboard (hand-written, owner 2027-01-01) : the module's
    // own dashboard, opened by a click on the module in the
    // sidebar; drawn by the shared module dashboard screen. Not
    // a menu page : never run Menu / Submenu Sync for it.
    //===========================================================

    {
        path:'dashboard',

        data:
        {
            breadcrumb:'Dashboard',

            dashboardApi:'resale-exchange-shop/dashboard',

            dashboardTitle:'Resale & Exchange Dashboard',

            dashboardSubtitle:'Used bikes : stock, sales, profit, and what waits'
        },

        loadComponent:() =>
            import(
                '../../../shared/components/layout/module-dashboard/module-dashboard'
            )
            .then(
                m =>
                    m.ModuleDashboardPage
            )
    },

    {
        path:'',

        redirectTo:'dashboard',

        pathMatch:'full'
    },

    {
        path:'used-bike-stock',


        data:
        {
            breadcrumb:'Inventory & Pricing'
        },

        children:
        [
            // Pricing & Costing - Used Bikes (owner 2026-11-28) : the
            // same bikes as Inventory - Used Bikes, with the money :
            // make-ready costs and the resale price are set here
            {
                path:'used-bike-pricing',

                data:
                {
                    breadcrumb:'Pricing & Costing - Used Bikes',

                    // the Used Bikes list in its money mode
                    ubMode:'pricing'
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
            },

            {
                path:'used-bikes',

                data:
                {
                    breadcrumb:'Inventory - Used Bikes'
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
            breadcrumb:'Sales & Purchase Operation'
        },

        children:
        [
            // Purchase - Used Bikes (owner 2026-11-28) : bikes bought
            // from a customer, Draft -> Posted
            // (UsedBikePurchases_Engine.sql); list + the purchase page
            // (add / edit / view : one page, laid out like Purchase - MB)
            {
                path:'used-bike-purchases',

                data:
                {
                    breadcrumb:'Purchase - Used Bikes'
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
                            import('../pages/used-bike-purchases/list/used-bike-purchases-list')
                                .then(m => m.UsedBikePurchasesList)
                    },

                    {
                        path:'add',

                        data:
                        {
                            breadcrumb:'Add'
                        },

                        loadComponent:() =>
                            import('../pages/used-bike-purchases/form/used-bike-purchase-form')
                                .then(m => m.UsedBikePurchaseForm)
                    },

                    {
                        path:'edit/:id',

                        data:
                        {
                            breadcrumb:'Edit'
                        },

                        loadComponent:() =>
                            import('../pages/used-bike-purchases/form/used-bike-purchase-form')
                                .then(m => m.UsedBikePurchaseForm)
                    },

                    {
                        path:'view/:id',

                        data:
                        {
                            breadcrumb:'View'
                        },

                        loadComponent:() =>
                            import('../pages/used-bike-purchases/form/used-bike-purchase-form')
                                .then(m => m.UsedBikePurchaseForm)
                    }
                ]
            },

            {
                path:'used-bike-sales',

                data:
                {
                    breadcrumb:'Sales - Used Bikes'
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
                    },
                    {
                        path:'add',
                        data:
                        {
                            breadcrumb:'Add'
                        },
                        loadComponent:() =>
                            import('../pages/used-bike-sales/form/used-bike-sale-form')
                                .then(m => m.UsedBikeSaleForm)
                    },
                    {
                        path:'edit/:id',
                        data:
                        {
                            breadcrumb:'Edit'
                        },
                        loadComponent:() =>
                            import('../pages/used-bike-sales/form/used-bike-sale-form')
                                .then(m => m.UsedBikeSaleForm)
                    },
                    {
                        path:'view/:id',
                        data:
                        {
                            breadcrumb:'View'
                        },
                        loadComponent:() =>
                            import('../pages/used-bike-sales/form/used-bike-sale-form')
                                .then(m => m.UsedBikeSaleForm)
                    }

                ]
            }
        ]
    }
];
