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
// Accessories Operations : the accessory shop (wing 03), made
// 2026-11-15 (hand-written : NEVER run Module / Menu / Submenu /
// Code Sync for it).
//
//   Booking Management     Bookings - AC
//   Accessories Sales      Quotations / Invoices / Returns - AC
//   Business Promotions    Promotional Offers - Accessory Shop
//
// The pages moved here from Sales Operations; their files stay in
// features/sales-operations, only the address changed.
//===============================================================

export const accessoriesOperationsRoutes:
Routes =
[

    //===========================================================
    // Module Configuration (2026-11-20) : this module's switches.
    // Kept first : the setup menu's own route follows.
    //===========================================================

    ...moduleConfigurationRoutes(
        'accessories-setup', 'Accessories Setup', 'MOD-018', 'Accessories Configuration'),

    //===========================================================
    // Product Setup (hand-written, 2026-11-21) : this module's
    // products, split out of Inventory Management > Product Setup
    // (ProductSetup_Split.sql). The page files stay in
    // features\settings\product-settings. Never run Menu /
    // Submenu Sync for it.
    //===========================================================

    {
        path:'product-setup',

        data:
        {
            breadcrumb:'Product Setup'
        },

        loadChildren:() =>
            import(
                '../../settings/product-settings/routes/product-setup.routes'
            )
            .then(
                m =>
                    m.accessoriesProductSetupRoutes
            )
    },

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

            dashboardApi:'accessories-operations/dashboard',

            dashboardTitle:'Accessories Operations Dashboard',

            dashboardSubtitle:'The accessory shop : sales, collection, stock alerts, and what waits'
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
        path:'booking-management',

        data:
        {
            breadcrumb:'Booking Management'
        },

        loadChildren:() =>
            import(
                '../../sales-operations/booking-management/routes/booking-management.routes'
            )
            .then(
                m =>
                    m.accessoriesBookingRoutes
            )
    },

    {
        path:'accessories-sales',

        data:
        {
            breadcrumb:'Accessories Sales'
        },

        loadChildren:() =>
            import(
                '../../sales-operations/accessories-sales/routes/accessories-sales.routes'
            )
            .then(
                m =>
                    m.mnu008004Routes
            )
    },

    {
        path:'business-promotions',

        data:
        {
            breadcrumb:'Business Promotions'
        },

        children:
        [
            {
                path:'',

                redirectTo:'promotional-offers-accessory-shop',

                pathMatch:'full'
            },

            {
                path:'promotional-offers-accessory-shop',

                data:
                {
                    breadcrumb:'Promotional Offers - Accessory Shop'
                },

                loadChildren:() =>
                    import(
                        '../../sales-operations/business-promotions/routes/promotional-offers-accessory-shop.routes'
                    )
                    .then(
                        m =>
                            m.PromotionalOffersAccessoryShopRoutes
                    )
            }
        ]
    }
];
