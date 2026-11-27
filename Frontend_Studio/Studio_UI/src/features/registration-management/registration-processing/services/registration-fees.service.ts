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
    RegistrationFeeCandidate,
    RegistrationFeeEntry,
    RegistrationFeeTypeOption,
    RegistrationFeesPage
}
from '../models/registration-fees.model';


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
// Registration Fees (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class RegistrationFeesService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/registration-management/registration-control/registration-fees`;

    getPage():
        Observable<RegistrationFeesPage>
    {
        return this.http
            .get<any>(this.api)
            .pipe(map(x =>
            {
                const page = pascal(x);

                return {
                    Today:String(page.Today ?? ''),
                    Entries:rows(page.Entries) as RegistrationFeeEntry[]
                };
            }));
    }

    // The registrations an entry of the type can be made for
    getCandidates(type: string):
        Observable<RegistrationFeeCandidate[]>
    {
        return this.http
            .get<any[]>(`${this.api}/candidates`, { params:new HttpParams().set('type', type) })
            .pipe(map(x =>
                rows(x).map(r => ({
                    ...r,
                    IsNew:!!r.IsNew,
                    RegistrationTypeId:Number(r.RegistrationTypeId) || 0,
                    CustomerFilePublicId:String(r.CustomerFilePublicId ?? ''),
                    VehiclePower:String(r.VehiclePower ?? '')
                })) as RegistrationFeeCandidate[]));
    }

    // The registration types a first collection can fix, with
    // their minimum and maximum on the date (yyyy-MM-dd)
    getTypes(date: string):
        Observable<RegistrationFeeTypeOption[]>
    {
        return this.http
            .get<any[]>(`${this.api}/types`, { params:new HttpParams().set('date', date) })
            .pipe(map(x => rows(x) as RegistrationFeeTypeOption[]));
    }

    create(body: any):
        Observable<RegistrationFeeEntry>
    {
        return this.http
            .post<any>(this.api, body)
            .pipe(map(x => pascal(x) as RegistrationFeeEntry));
    }

    cancel(publicId: string, reason: string):
        Observable<void>
    {
        return this.http
            .put<void>(`${this.api}/${publicId}/cancel`, { Reason:reason });
    }
}
