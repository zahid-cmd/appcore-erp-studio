import
{
    Routes
}
from '@angular/router';


//===========================================================
// VAT Books & Returns (hand-written, 2026-11-22; menu made by
// VatPayment_Engine.sql). NEVER run Menu / Submenu / Code Sync
// for this menu : add its next pages here by hand.
//===========================================================

export const vatBooksReturnsRoutes:
Routes =
[
    {
        path:'',

        children:
        [

            //===========================================================
            // VAT Payment (hand-written page)
            //===========================================================

            {
                path:'vat-payment',

                data:
                {
                    breadcrumb:'VAT Payment'
                },

                children:
                [
                    {
                        path:'',

                        redirectTo:'list',

                        pathMatch:'full'
                    },

                    {
                        path:'list',

                        data:
                        {
                            breadcrumb:'VAT Payment'
                        },

                        loadComponent:() =>
                            import(
                                '../pages/vat-payment/list/vat-payment-list'
                            )
                            .then(
                                m =>
                                    m.VatPaymentList
                            )
                    }
                ]
            }

        ]
    }
];
