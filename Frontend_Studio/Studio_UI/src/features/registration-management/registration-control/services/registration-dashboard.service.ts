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
    RegistrationDashboard
}
from '../models/registration-dashboard.model';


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
// Registration Dashboard (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class RegistrationDashboardService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/registration-management/registration-control/registration-dashboard`;

    // branchId 0 = all; period month / fy / 30d
    get(branchId: number, period: string):
        Observable<RegistrationDashboard>
    {
        const params =
            new HttpParams()
                .set('branchId', String(branchId || 0))
                .set('period', period || 'month');

        return this.http
            .get<any>(this.api, { params })
            .pipe(map(x => pascal(x) as RegistrationDashboard));
    }
}
