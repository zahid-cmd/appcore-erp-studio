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
    DeliveryAcknowledgement
}
from '../models/delivery-acknowledgements.model';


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
// Delivery Acknowledgements (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class DeliveryAcknowledgementsService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/registration-management/registration-processing/delivery-acknowledgements`;

    getList():
        Observable<DeliveryAcknowledgement[]>
    {
        return this.http
            .get<any[]>(this.api)
            .pipe(map(x => rows(x) as DeliveryAcknowledgement[]));
    }

    get(publicId: string):
        Observable<DeliveryAcknowledgement>
    {
        return this.http
            .get<any>(`${this.api}/${publicId}`)
            .pipe(map(x => pascal(x) as DeliveryAcknowledgement));
    }

    // The Registration Completed profiles : what can be delivered
    getDeliverables():
        Observable<DeliveryAcknowledgement[]>
    {
        return this.http
            .get<any[]>(`${this.api}/deliverables`)
            .pipe(map(x => rows(x) as DeliveryAcknowledgement[]));
    }

    // The number the next acknowledgement would get ('' : not known)
    getNextNumber(branchId: number, date: string):
        Observable<string>
    {
        return this.http
            .get<any>(`${this.api}/next-number`, { params:new HttpParams().set('branchId', String(branchId)).set('date', date) })
            .pipe(map(x => String(x?.code ?? x?.Code ?? '')));
    }

    // Saves : the profile moves to Delivered
    create(body: any):
        Observable<DeliveryAcknowledgement>
    {
        return this.http
            .post<any>(this.api, body)
            .pipe(map(x => pascal(x) as DeliveryAcknowledgement));
    }

    // Cancels : the profile goes back to Registration Completed
    cancel(publicId: string, reason: string):
        Observable<void>
    {
        return this.http.put<void>(`${this.api}/${publicId}/cancel`, { Reason:reason });
    }
}
