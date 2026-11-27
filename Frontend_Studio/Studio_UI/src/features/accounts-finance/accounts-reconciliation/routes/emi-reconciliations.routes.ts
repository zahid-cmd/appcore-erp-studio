//===============================================================
// Imports
//===============================================================

import
{
    Routes
}
from '@angular/router';


//===============================================================
// Submenu Routes
//
// List of EMI receipts + the EMI Settlement Center (full page).
//===============================================================

export const EmiReconciliationsRoutes:
Routes =
[


    //===========================================================
    // Default
    //===========================================================

    {
        path:'',

        redirectTo:'list',

        pathMatch:'full'
    },


    //===========================================================
    // List
    //===========================================================

    {
        path:'list',

        data:
        {
            breadcrumb:'EMI Reconciliation'
        },

        loadComponent:() =>
            import(
                '../pages/emi-reconciliations/list/emi-reconciliations-list'
            )
            .then(
                m =>
                    m.EmiReconciliationsList
            )
    },


    //===========================================================
    // EMI Settlement Center (settle / reject)
    //===========================================================

    {
        path:'center',

        data:
        {
            breadcrumb:'EMI Settlement Center'
        },

        loadComponent:() =>
            import(
                '../pages/emi-reconciliations/center/emi-settlement-center'
            )
            .then(
                m =>
                    m.EmiSettlementCenter
            )
    }

];