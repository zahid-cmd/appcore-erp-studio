//===============================================================
// Imports
//===============================================================

import
{
    Injectable,
    inject
}
from '@angular/core';

import
{
    HttpClient,
    HttpParams
}
from '@angular/common/http';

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

import
{
    RegistrationPayment,
    RegistrationPaymentLine,
    RegistrationPaymentListItem
}
from '../models/registration-payments.model';


// camelCase from the API -> PascalCase of the page
function pascal(x: any): any
{
    const row: Record<string, any> = {};

    for (const key of Object.keys(x ?? {}))
    {
        row[key.charAt(0).toUpperCase() + key.slice(1)] = x[key];
    }

    return row;
}

const rows =
    (x: any): any[] => (Array.isArray(x) ? x : []).map(pascal);


//===============================================================
// Registration Payments (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class RegistrationPaymentsService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/registration-management/registration-processing/registration-payments`;

    getList():
        Observable<RegistrationPaymentListItem[]>
    {
        return this.http
            .get<any[]>(this.api)
            .pipe(map(x => rows(x) as RegistrationPaymentListItem[]));
    }

    get(publicId: string):
        Observable<RegistrationPayment>
    {
        return this.http
            .get<any>(`${this.api}/${publicId}`)
            .pipe(map(x =>
            {
                const payment = pascal(x);

                return { ...payment, Lines:rows(payment.Lines) as RegistrationPaymentLine[] } as RegistrationPayment;
            }));
    }

    // The profiles a payment of the type (Fees / Tips) can still pay
    getPayables(type: string):
        Observable<RegistrationPaymentLine[]>
    {
        return this.http
            .get<any[]>(`${this.api}/payables`, { params:new HttpParams().set('type', type) })
            .pipe(map(x => rows(x) as RegistrationPaymentLine[]));
    }

    // The number the next payment would get ('' : not known)
    getNextNumber(branchId: number, date: string):
        Observable<string>
    {
        return this.http
            .get<any>(`${this.api}/next-number`, { params:new HttpParams().set('branchId', String(branchId)).set('date', date) })
            .pipe(map(x => String(x?.code ?? x?.Code ?? '')));
    }

    // Pays : writes the Payment Voucher (posted at once)
    create(body: any):
        Observable<RegistrationPayment>
    {
        return this.http
            .post<any>(this.api, body)
            .pipe(map(x => pascal(x) as RegistrationPayment));
    }

    // Cancels the payment and its Payment Voucher
    cancel(publicId: string, reason: string):
        Observable<void>
    {
        return this.http.put<void>(`${this.api}/${publicId}/cancel`, { Reason:reason });
    }
}
