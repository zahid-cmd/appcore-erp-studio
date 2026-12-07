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
    PR_MB_PAGE,
    purchaseReturnProviders
}
from '../../../../shared/purchase-return/purchase-return.config';


//===============================================================
// Purchase Returns - MB List (hand-written : NEVER run Code
// Sync for this page again)
//
// The page is the shared Purchase Return list
// (procurement/shared/purchase-return); this file only gives it
// this page's config (PR_MB_PAGE).
//===============================================================

@Component(
{
    selector:'purchaseReturnsMb-list',

    standalone:true,

    imports:
    [
        PurchaseReturnList
    ],

    providers:
        purchaseReturnProviders(
            PR_MB_PAGE
        ),

    templateUrl:'./purchase-returns-mb-list.html',

    styleUrl:'./purchase-returns-mb-list.css'
})

export class PurchaseReturnsMbList
{
}
