//===============================================================
// Imports
//===============================================================

import
{
    Route,
    Routes
}
from '@angular/router';

import
{
    moved
}
from '../../../../shared/utils/moved-route';


//===============================================================
// Product Setup of Sales / Service / Accessories Operations
// (hand-written, 2026-11-21 : NEVER run Menu / Submenu / Code Sync
// for these menus)
//
// Inventory Management > Product Setup was split
// (Backend_Studio\Database\ProductSetup_Split.sql) :
//
//   Settings > Product Settings      the common pages, always on
//                                    (product-settings.routes.ts)
//   Sales Operations > Product Setup
//       Motor Bikes, Model Onboarding, Motor Bike Specifications
//   Service Operations > Product Setup
//       Spare Parts & Lubricants, Parts Onboarding
//   Accessories Operations > Product Setup
//       Accessories, Accessories Onboarding
//
// The page files and the API addresses stay in
// features\settings\product-settings.
//
// Parts Onboarding and Accessories Onboarding are ONE page
// (pages\parts-onboarding); route data "onboardingType" fixes what
// it creates.
//===============================================================

const SALES =
    '/sales-operations/product-setup';

const SERVICE =
    '/service-operations/product-setup';

const ACCESSORIES =
    '/accessories-operations/product-setup';


export const salesProductSetupRoutes:
Routes =
[
    {
        path:'',

        redirectTo:'motor-bikes',

        pathMatch:'full'
    },

    {
        path:'motor-bikes',

        data:
        {
            breadcrumb:'Motor Bikes'
        },

        loadChildren:() =>
            import(
                './motor-bikes.routes'
            )
            .then(
                m =>
                    m.MotorBikesRoutes
            )
    },

    {
        path:'model-onboarding',

        data:
        {
            breadcrumb:'Model Onboarding'
        },

        loadComponent:() =>
            import(
                '../pages/model-onboarding/model-onboarding'
            )
            .then(
                m =>
                    m.ModelOnboarding
            )
    },

    {
        path:'motor-bike-specifications',

        data:
        {
            breadcrumb:'Motor Bike Specifications'
        },

        loadChildren:() =>
            import(
                './motor-bike-specifications.routes'
            )
            .then(
                m =>
                    m.MotorBikeSpecificationsRoutes
            )
    }
];


export const serviceProductSetupRoutes:
Routes =
[
    {
        path:'',

        redirectTo:'spare-parts',

        pathMatch:'full'
    },

    {
        path:'spare-parts',

        data:
        {
            breadcrumb:'Spare Parts & Lubricants'
        },

        loadChildren:() =>
            import(
                './spare-parts.routes'
            )
            .then(
                m =>
                    m.SparePartsRoutes
            )
    },

    {
        path:'parts-onboarding',

        data:
        {
            breadcrumb:'Parts Onboarding',

            onboardingType:'SpareParts'
        },

        loadComponent:() =>
            import(
                '../pages/parts-onboarding/parts-onboarding'
            )
            .then(
                m =>
                    m.PartsOnboarding
            )
    }
];


export const accessoriesProductSetupRoutes:
Routes =
[
    {
        path:'',

        redirectTo:'accessories',

        pathMatch:'full'
    },

    {
        path:'accessories',

        data:
        {
            breadcrumb:'Accessories'
        },

        loadChildren:() =>
            import(
                './accessories.routes'
            )
            .then(
                m =>
                    m.AccessoriesRoutes
            )
    },

    {
        path:'accessories-onboarding',

        data:
        {
            breadcrumb:'Accessories Onboarding',

            onboardingType:'Accessories'
        },

        loadComponent:() =>
            import(
                '../pages/parts-onboarding/parts-onboarding'
            )
            .then(
                m =>
                    m.PartsOnboarding
            )
    }
];


//===============================================================
// The old addresses of the pages that left (under Settings >
// Product Settings and under Inventory Management > Product Setup)
// open the new ones. The old "Parts & Accessories Onboarding" opens
// Parts Onboarding.
//===============================================================

export function productSetupMoved():
    Route[]
{
    return [
        moved('motor-bikes', `${SALES}/motor-bikes`),
        moved('model-onboarding', `${SALES}/model-onboarding`),
        moved('motor-bike-specifications', `${SALES}/motor-bike-specifications`),
        moved('spare-parts', `${SERVICE}/spare-parts`),
        moved('parts-onboarding', `${SERVICE}/parts-onboarding`),
        moved('parts-accessories-onboarding', `${SERVICE}/parts-onboarding`),
        moved('accessories', `${ACCESSORIES}/accessories`),
        moved('accessories-onboarding', `${ACCESSORIES}/accessories-onboarding`)
    ];
}
