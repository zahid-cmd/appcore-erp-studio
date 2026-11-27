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
    OwnershipPage,
    OwnershipTransfer
}
from '../models/ownership-transfers.model';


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
// Ownership Transfers (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class OwnershipTransfersService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/registration-management/after-sales-registration/ownership-transfers`;

    getPage(): Observable<OwnershipPage>
    {
        return this.http.get<any>(this.api).pipe(map(x => pascal(x) as OwnershipPage));
    }

    get(publicId: string): Observable<OwnershipTransfer>
    {
        return this.http.get<any>(`${this.api}/${publicId}`).pipe(map(x => pascal(x) as OwnershipTransfer));
    }

    collect(body: any): Observable<OwnershipTransfer>
    {
        return this.http.post<any>(this.api, body).pipe(map(x => pascal(x) as OwnershipTransfer));
    }

    // documents / pay-brta / completed / handed-over / cancel / undo
    step(publicId: string, step: string, body: any): Observable<void>
    {
        return this.http.put<void>(`${this.api}/${publicId}/${step}`, body);
    }
}
