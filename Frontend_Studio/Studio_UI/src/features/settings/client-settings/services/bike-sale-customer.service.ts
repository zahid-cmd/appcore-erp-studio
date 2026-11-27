//===============================================================
// Bike sale customer check (2026-11-24)
//
// A motor bike may be quoted, booked or sold only to an Inbound
// customer whose profile holds every BRTA Form-17 detail (server :
// BikeSaleCustomerRules). Sales Invoices - MB, Sales Quotations -
// MB and Bookings - MB ask when a customer is picked:
//
//   ready      : the page goes on
//   not ready  : "Update the customer now ?"
//                Yes -> the customer's edit page (?bikeSale=1, an
//                       Outside customer opens on the Inbound tab =
//                       conversion), and after Update back to the
//                       sale page with the customer picked again
//                No  -> the customer is taken off (no sale)
//===============================================================

import
{
    Injectable,
    inject
}
from '@angular/core';

import
{
    HttpClient
}
from '@angular/common/http';

import
{
    Router
}
from '@angular/router';

import
{
    Observable,
    map
}
from 'rxjs';

import
{
    environment
}
from '../../../../environments/environment';


export interface BikeSaleCustomerCheck
{
    CustomerId:
        number;
    // opens the customer's edit page
    PublicId:
        string;
    CustomerCode:
        string;
    DisplayName:
        string;
    // Inbound / Outside
    CustomerType:
        string;
    IsCorporate:
        boolean;
    // Outside : convert to Inbound first
    NeedsConversion:
        boolean;
    // the profile fields still missing
    Missing:
        string[];
    Ready:
        boolean;
    Message:
        string;
}


@Injectable(
{
    providedIn:'root'
})

export class BikeSaleCustomerService
{
    private readonly http =
        inject(HttpClient);

    private readonly router =
        inject(Router);

    private readonly apiUrl =
        `${environment.apiUrl}/settings/client-settings/customer-profiles`;

    check
    (
        customerId:
            number
    ):
        Observable<BikeSaleCustomerCheck>
    {
        // the API answers in camelCase : read either casing
        return this.http
            .get<any>(
                `${this.apiUrl}/bike-sale-check/${customerId}`
            )
            .pipe(
                map(raw => this.normalize(raw))
            );
    }

    private normalize
    (
        raw:
            any
    ):
        BikeSaleCustomerCheck
    {
        const pick =
            (name: string): any =>
                raw?.[name] ?? raw?.[name.charAt(0).toLowerCase() + name.slice(1)];

        const missing =
            pick('Missing');

        return {
            CustomerId:
                Number(pick('CustomerId') ?? 0),
            PublicId:
                String(pick('PublicId') ?? ''),
            CustomerCode:
                String(pick('CustomerCode') ?? ''),
            DisplayName:
                String(pick('DisplayName') ?? ''),
            CustomerType:
                String(pick('CustomerType') ?? ''),
            IsCorporate:
                !!pick('IsCorporate'),
            NeedsConversion:
                !!pick('NeedsConversion'),
            Missing:
                Array.isArray(missing) ? missing.map(x => String(x)) : [],
            Ready:
                !!pick('Ready'),
            Message:
                String(pick('Message') ?? '')
        };
    }

    // The dialog's title and text
    title
    (
        check:
            BikeSaleCustomerCheck
    ):
        string
    {
        return check.NeedsConversion
            ? 'Outside Customer : Conversion Needed'
            : 'Customer Profile Incomplete';
    }

    text
    (
        check:
            BikeSaleCustomerCheck
    ):
        string
    {
        const fields =
            check.Missing.length
                ? check.Missing.join(', ')
                : '';

        const name =
            check.DisplayName || check.CustomerCode;

        if (check.NeedsConversion)
        {
            return `${name} is an Outside customer (${check.CustomerCode}). A motor bike can be sold only to an Inbound customer : ` +
                `convert to Inbound${fields ? ' and update ' + fields : ''}. Update now? (No = this customer cannot be used for the sale.)`;
        }

        return `${name} needs these details before a motor bike sale (BRTA Form-17) : ${fields}. ` +
            'Update now? (No = this customer cannot be used for the sale.)';
    }

    // Yes : the customer's edit page; back to returnUrl (the sale
    // page) after Update
    openCustomer
    (
        check:
            BikeSaleCustomerCheck,
        returnUrl:
            string
    ):
        void
    {
        void this.router.navigate(
            [
                '/settings/client-settings/customer-profiles/edit',
                check.PublicId
            ],
            {
                queryParams:
                {
                    bikeSale:
                        1,

                    returnUrl:
                        returnUrl
                }
            }
        );
    }
}
