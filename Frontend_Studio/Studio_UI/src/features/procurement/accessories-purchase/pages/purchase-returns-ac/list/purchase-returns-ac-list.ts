//===============================================================
// Imports
//===============================================================

import
{
    Component
}
from '@angular/core';

import
{
    PurchaseReturnList
}
from '../../../../shared/purchase-return/list/purchase-return-list';

import
{
    PR_AC_PAGE,
    purchaseReturnProviders
}
from '../../../../shared/purchase-return/purchase-return.config';


//===============================================================
// Purchase Returns - AC List (hand-written : NEVER run Code
// Sync for this page again)
//
// The page is the shared Purchase Return list
// (procurement/shared/purchase-return); this file only gives it
// this page's config (PR_AC_PAGE).
//===============================================================

@Component(
{
    selector:'purchaseReturnsAc-list',

    standalone:true,

    imports:
    [
        PurchaseReturnList
    ],

    providers:
        purchaseReturnProviders(
            PR_AC_PAGE
        ),

    templateUrl:'./purchase-returns-ac-list.html',

    styleUrl:'./purchase-returns-ac-list.css'
})

export class PurchaseReturnsAcList
{
}
