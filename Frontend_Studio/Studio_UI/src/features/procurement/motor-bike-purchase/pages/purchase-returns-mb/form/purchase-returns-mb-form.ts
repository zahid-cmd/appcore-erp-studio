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
    PR_MB_PAGE,
    purchaseReturnProviders
}
from '../../../../shared/purchase-return/purchase-return.config';


//===============================================================
// Purchase Returns - MB Form (hand-written : NEVER run Code
// Sync for this page again)
//
// The page is the shared Purchase Return form
// (procurement/shared/purchase-return); this file only gives it
// this page's config (PR_MB_PAGE).
//===============================================================

@Component(
{
    selector:'purchaseReturnsMb-form',

    standalone:true,

    imports:
    [
        PurchaseReturnForm
    ],

    providers:
        purchaseReturnProviders(
            PR_MB_PAGE
        ),

    templateUrl:'./purchase-returns-mb-form.html',

    styleUrl:'./purchase-returns-mb-form.css'
})

export class PurchaseReturnsMbForm
{
}
