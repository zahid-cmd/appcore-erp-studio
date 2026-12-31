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
            },

            //===========================================================
            // Purchase Book (Mushak 6.1; hand-written, read only,
            // owner 2027-01-01). Menu made by
            // VatManagement_Navigation.sql.
            //===========================================================

            {
                path:'purchase-book',

                data:
                {
                    breadcrumb:'Purchase Book'
                },

                loadComponent:() =>
                    import(
                        '../pages/vat-book/vat-book'
                    )
                    .then(
                        m =>
                            m.VatBookPage
                    )
            },

            //===========================================================
            // Sales Book (Mushak 6.2; the same hand-written page,
            // owner 2027-01-01)
            //===========================================================

            {
                path:'sales-book',

                data:
                {
                    breadcrumb:'Sales Book'
                },

                loadComponent:() =>
                    import(
                        '../pages/vat-book/vat-book'
                    )
                    .then(
                        m =>
                            m.VatBookPage
                    )
            },

            //===========================================================
            // Purchase Sales Book (Mushak 6.2.1; the same hand-written
            // page, owner 2027-01-01)
            //===========================================================

            {
                path:'purchase-sales-book',

                data:
                {
                    breadcrumb:'Purchase & Sale Book'
                },

                loadComponent:() =>
                    import(
                        '../pages/vat-book/vat-book'
                    )
                    .then(
                        m =>
                            m.VatBookPage
                    )
            },

            //===========================================================
            // VAT Returns (Mushak 9.1 worksheet; the same hand-written
            // page, owner 2027-01-01)
            //===========================================================

            {
                path:'vat-returns',

                data:
                {
                    breadcrumb:'VAT Returns'
                },

                loadComponent:() =>
                    import(
                        '../pages/vat-book/vat-book'
                    )
                    .then(
                        m =>
                            m.VatBookPage
                    )
            }

        ]
    }
];
