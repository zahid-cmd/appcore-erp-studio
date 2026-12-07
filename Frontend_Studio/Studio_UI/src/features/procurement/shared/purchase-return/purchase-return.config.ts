//===============================================================
// Purchase Returns pages : what makes MB / SP / AC different
//
// One list, form and service serve every Purchase Returns page
// (procurement/shared/purchase-return). Each page's own files
// only hand over its PurchaseReturnPageConfig. Hand-written
// pages : NEVER run Code Sync for them again.
//===============================================================

import
{
    InjectionToken,
    Provider
}
from '@angular/core';

import
{
    PurchaseReturnPageType
}
from './purchase-return.model';


export interface PurchaseReturnPageConfig
{
    pageType:
        PurchaseReturnPageType;

    // List header : "Purchase Returns - Spare Parts"
    title:
        string;

    // Form header in full
    fullTitle:
        string;

    // Number prefix (PRMB / PRSP / PRAC)
    prefix:
        string;

    // API path after environment.apiUrl
    apiPath:
        string;

    // The purchase page of the type (no leading slash)
    purchaseRoute:
        string;

    item:
        string;

    items:
        string;

    icon:
        string;
}


export const PR_SP_PAGE:
    PurchaseReturnPageConfig =
{
    pageType:'SP',
    title:'Purchase Returns - Spare Parts',
    fullTitle:'Purchase Return - Spare Parts & Lubricants',
    prefix:'PRSP',
    apiPath:'procurement/spare-parts-lubricant-purchase/purchase-returns-sp',
    purchaseRoute:'procurement/spare-parts-lubricant-purchase/purchases-sp',
    item:'Spare Part / Lubricant',
    items:'spare parts / lubricants',
    icon:'fa-gears'
};


export const PR_AC_PAGE:
    PurchaseReturnPageConfig =
{
    pageType:'AC',
    title:'Purchase Returns - Accessories',
    fullTitle:'Purchase Return - Accessories',
    prefix:'PRAC',
    apiPath:'procurement/accessories-purchase/purchase-returns-ac',
    purchaseRoute:'procurement/accessories-purchase/purchases-ac',
    item:'Accessory',
    items:'accessories',
    icon:'fa-helmet-safety'
};


// MB : whole chassis (the bikes are ticked)
export const PR_MB_PAGE:
    PurchaseReturnPageConfig =
{
    pageType:'MB',
    title:'Purchase Returns - Motor Bikes',
    fullTitle:'Purchase Return - Motor Bikes',
    prefix:'PRMB',
    apiPath:'procurement/motor-bike-purchase/purchase-returns-mb',
    purchaseRoute:'procurement/motor-bike-purchase/purchases-mb',
    item:'Motor Bike',
    items:'motor bikes',
    icon:'fa-motorcycle'
};


export const PURCHASE_RETURN_PAGE =
    new InjectionToken<PurchaseReturnPageConfig>('PURCHASE_RETURN_PAGE');


export function purchaseReturnProviders
(
    page:
        PurchaseReturnPageConfig
):
    Provider[]
{
    return [
        {
            provide:PURCHASE_RETURN_PAGE,
            useValue:page
        }
    ];
}
