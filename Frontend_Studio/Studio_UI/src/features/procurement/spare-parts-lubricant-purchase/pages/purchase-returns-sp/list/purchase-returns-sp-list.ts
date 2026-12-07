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
    PR_SP_PAGE,
    purchaseReturnProviders
}
from '../../../../shared/purchase-return/purchase-return.config';


//===============================================================
// Purchase Returns - SP List (hand-written : NEVER run Code
// Sync for this page again)
//
// The page is the shared Purchase Return list
// (procurement/shared/purchase-return); this file only gives it
// this page's config (PR_SP_PAGE).
//===============================================================

@Component(
{
    selector:'purchaseReturnsSp-list',

    standalone:true,

    imports:
    [
        PurchaseReturnList
    ],

    providers:
        purchaseReturnProviders(
            PR_SP_PAGE
        ),

    templateUrl:'./purchase-returns-sp-list.html',

    styleUrl:'./purchase-returns-sp-list.css'
})

export class PurchaseReturnsSpList
{
}
