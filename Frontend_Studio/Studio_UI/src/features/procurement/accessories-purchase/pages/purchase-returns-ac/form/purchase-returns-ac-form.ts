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
    PR_AC_PAGE,
    purchaseReturnProviders
}
from '../../../../shared/purchase-return/purchase-return.config';


//===============================================================
// Purchase Returns - AC Form (hand-written : NEVER run Code
// Sync for this page again)
//
// The page is the shared Purchase Return form
// (procurement/shared/purchase-return); this file only gives it
// this page's config (PR_AC_PAGE).
//===============================================================

@Component(
{
    selector:'purchaseReturnsAc-form',

    standalone:true,

    imports:
    [
        PurchaseReturnForm
    ],

    providers:
        purchaseReturnProviders(
            PR_AC_PAGE
        ),

    templateUrl:'./purchase-returns-ac-form.html',

    styleUrl:'./purchase-returns-ac-form.css'
})

export class PurchaseReturnsAcForm
{
}
