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
    HttpClient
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
    TaxTokenBike,
    TaxTokenBikeDetail,
    TaxTokenPage,
    TaxTokenRenewal
}
from '../models/tax-token-renewals.model';


// camelCase from the API -> PascalCase of the page (deep)
function pascal(value: any): any
{
    if (Array.isArray(value))
    {
        return value.map(pascal);
    }

    if (value && typeof value === 'object')
    {
        const row: Record<string, any> = {};

        for (const key of Object.keys(value))
        {
            row[key.charAt(0).toUpperCase() + key.slice(1)] = pascal(value[key]);
        }

        return row;
    }

    return value;
}


//===============================================================
// Tax Token Renewals (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class TaxTokenRenewalsService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/registration-management/after-sales-registration/tax-token-renewals`;

    getPage(): Observable<TaxTokenPage>
    {
        return this.http.get<any>(this.api).pipe(map(x => pascal(x) as TaxTokenPage));
    }

    getBike(publicId: string): Observable<TaxTokenBikeDetail>
    {
        return this.http.get<any>(`${this.api}/bikes/${publicId}`).pipe(map(x => pascal(x) as TaxTokenBikeDetail));
    }

    addBike(body: any): Observable<TaxTokenBike>
    {
        return this.http.post<any>(`${this.api}/bikes`, body).pipe(map(x => pascal(x) as TaxTokenBike));
    }

    removeBike(publicId: string): Observable<void>
    {
        return this.http.delete<void>(`${this.api}/bikes/${publicId}`);
    }

    addCall(body: any): Observable<void>
    {
        return this.http.post<void>(`${this.api}/calls`, body);
    }

    collect(body: any): Observable<TaxTokenRenewal>
    {
        return this.http.post<any>(`${this.api}/renewals`, body).pipe(map(x => pascal(x) as TaxTokenRenewal));
    }

    // pay-brta / renewed / handed-over / cancel / undo
    step(publicId: string, step: string, body: any): Observable<void>
    {
        return this.http.put<void>(`${this.api}/renewals/${publicId}/${step}`, body);
    }
}
