//===============================================================
// Lifting service (Procurement > Purchase Analysis)
//
//   base = /procurement/purchase-analysis/lifting-<type>
//   GET    {base}/setup
//   GET    {base}/list?search=&status=&sort=&dir=&page=&pageSize=
//   GET    {base}/analysis?month=&print=
//   GET    {base}/{publicId}
//   GET    {base}/{publicId}/analysis?print=
//   POST   {base}
//   PUT    {base}/{publicId}
//   DELETE {base}/{publicId}
//
// Answers are made PascalCase whatever the API's JSON naming.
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
    Lifting,
    LiftingAnalysis,
    LiftingList,
    LiftingPageType,
    LiftingRecordAnalysis,
    LiftingSave,
    LiftingSetup
}
from './lifting.model';


// camelCase keys to PascalCase, all the way down
function pascal
(
    value:
        any
):
    any
{
    if (Array.isArray(value))
    {
        return value.map(pascal);
    }

    if (value && typeof value === 'object')
    {
        const out:
            any = {};

        for (const key of Object.keys(value))
        {
            out[key.charAt(0).toUpperCase() + key.substring(1)] =
                pascal(value[key]);
        }

        return out;
    }

    return value;
}


export interface LiftingListQuery
{
    search:string;
    status:string;
    sort:string;
    dir:'asc' | 'desc';
    page:number;
    pageSize:number;
}


@Injectable
({
    providedIn:'root'
})
export class LiftingService
{
    private readonly http =
        inject(HttpClient);

    private base
    (
        pageType:
            LiftingPageType
    ):
        string
    {
        return `${environment.apiUrl}/procurement/purchase-analysis/lifting-${pageType.toLowerCase()}`;
    }


    getSetup
    (
        pageType:
            LiftingPageType
    ):
        Observable<LiftingSetup>
    {
        return this.http
            .get<any>(`${this.base(pageType)}/setup`)
            .pipe(map(pascal));
    }


    getList
    (
        pageType:
            LiftingPageType,
        query:
            LiftingListQuery
    ):
        Observable<LiftingList>
    {
        let params =
            new HttpParams()
                .set('page', String(query.page))
                .set('pageSize', String(query.pageSize));

        if (query.search)
        {
            params = params.set('search', query.search);
        }

        if (query.status)
        {
            params = params.set('status', query.status);
        }

        if (query.sort)
        {
            params = params.set('sort', query.sort).set('dir', query.dir);
        }

        return this.http
            .get<any>(`${this.base(pageType)}/list`, { params })
            .pipe(map(pascal));
    }


    getAnalysis
    (
        pageType:
            LiftingPageType,
        monthStart:
            string,
        print:
            boolean =
            false
    ):
        Observable<LiftingAnalysis>
    {
        let params =
            new HttpParams();

        if (monthStart)
        {
            params = params.set('month', monthStart.substring(0, 10));
        }

        if (print)
        {
            params = params.set('print', 'true');
        }

        return this.http
            .get<any>(`${this.base(pageType)}/analysis`, { params })
            .pipe(map(pascal));
    }


    get
    (
        pageType:
            LiftingPageType,
        publicId:
            string
    ):
        Observable<Lifting>
    {
        return this.http
            .get<any>(`${this.base(pageType)}/${encodeURIComponent(publicId)}`)
            .pipe(map(pascal));
    }


    getRecordAnalysis
    (
        pageType:
            LiftingPageType,
        publicId:
            string,
        print:
            boolean =
            false
    ):
        Observable<LiftingRecordAnalysis>
    {
        let params =
            new HttpParams();

        if (print)
        {
            params = params.set('print', 'true');
        }

        return this.http
            .get<any>(`${this.base(pageType)}/${encodeURIComponent(publicId)}/analysis`, { params })
            .pipe(map(pascal));
    }


    create
    (
        pageType:
            LiftingPageType,
        input:
            LiftingSave
    ):
        Observable<Lifting>
    {
        return this.http
            .post<any>(this.base(pageType), input)
            .pipe(map(pascal));
    }


    update
    (
        pageType:
            LiftingPageType,
        publicId:
            string,
        input:
            LiftingSave
    ):
        Observable<Lifting>
    {
        return this.http
            .put<any>(`${this.base(pageType)}/${encodeURIComponent(publicId)}`, input)
            .pipe(map(pascal));
    }


    delete
    (
        pageType:
            LiftingPageType,
        publicId:
            string
    ):
        Observable<unknown>
    {
        return this.http
            .delete(`${this.base(pageType)}/${encodeURIComponent(publicId)}`);
    }


    // the page's most recently deleted lifting comes back ;
    // 404 : nothing deleted
    restore
    (
        pageType:
            LiftingPageType
    ):
        Observable<any>
    {
        return this.http
            .put<any>(`${this.base(pageType)}/restore`, {});
    }


    // every save / delete / restore of the page, newest first
    history
    (
        pageType:
            LiftingPageType
    ):
        Observable<any[]>
    {
        return this.http
            .get<any[]>(`${this.base(pageType)}/history`);
    }
}
