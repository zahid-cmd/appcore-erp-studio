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
    PriceList
}
from '../models/price-list.model';

import
{
    mapPriceList
}
from './price-list.service';


//===============================================================
// Product List service (read only)
//
//   GET <api>?type=MB|SP|AC          every product of the type
//                                    (no stock, no cost)
//   GET <api>?type=&print=true       the same; needs "Print"
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class ProductListService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/settings/product-settings/product-list`;

    get
    (
        type:
            string,
        print:
            boolean = false
    ):
        Observable<PriceList>
    {
        return this.http
            .get<any>(this.apiUrl, { params:print ? { type, print:'true' } : { type } })
            .pipe(map(mapPriceList));
    }
}
