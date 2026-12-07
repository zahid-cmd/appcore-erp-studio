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
    PurchaseReturnForm
}
from '../../../../shared/purchase-return/form/purchase-return-form';

import
{
    PR_SP_PAGE,
    purchaseReturnProviders
}
from '../../../../shared/purchase-return/purchase-return.config';


//===============================================================
// Purchase Returns - SP Form (hand-written : NEVER run Code
// Sync for this page again)
//
// The page is the shared Purchase Return form
// (procurement/shared/purchase-return); this file only gives it
// this page's config (PR_SP_PAGE).
//===============================================================

@Component(
{
    selector:'purchaseReturnsSp-form',

    standalone:true,

    imports:
    [
        PurchaseReturnForm
    ],

    providers:
        purchaseReturnProviders(
            PR_SP_PAGE
        ),

    templateUrl:'./purchase-returns-sp-form.html',

    styleUrl:'./purchase-returns-sp-form.css'
})

export class PurchaseReturnsSpForm
{
}
