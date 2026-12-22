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
    PagedResult,
    toPagedParams,
    toPagedResult
}
from '../../../../shared/paging/paged-result.model';

import
{
    CustomizedService,
    CreateCustomizedService,
    UpdateCustomizedService,
    CustomizedServicesDefaults,
    CustomizedServiceWork,
    CustomizedServiceSubCategoryOption
}
from '../models/customized-services.model';


//===============================================================
// Customized Services Service
//===============================================================

@Injectable(
{
    providedIn:'root'
})

export class CustomizedServicesService
{
    //===========================================================
    // Injection
    //===========================================================

    private readonly http =
        inject(HttpClient);


    //===========================================================
    // API
    //===========================================================

    private readonly apiUrl =
        `${environment.apiUrl}/settings/service-settings/customized-services`;


    //===========================================================
    // Read a value in PascalCase or camelCase
    //===========================================================

    private pick
    (
        item:
            any,
        name:
            string
    ):
        any
    {
        if
        (
            item == null
        )
        {
            return undefined;
        }

        const camel =
            name.charAt(0).toLowerCase() + name.slice(1);

        return item[name] ?? item[camel];
    }


    //===========================================================
    // Normalize
    //===========================================================

    normalize
    (
        item:
            any
    ):
        CustomizedService
    {
        const text =
            (name: string): string =>
                String(this.pick(item, name) ?? '');

        const num =
            (name: string): number =>
                Number(this.pick(item, name) ?? 0);

        return {
            PublicId:
                String(item?.PublicId ?? item?.publicId ?? ''),

            CustomizedServiceId:
                num('CustomizedServiceId'),

            ServiceCode:
                text('ServiceCode'),

            ServiceSubCategoryId:
                num('ServiceSubCategoryId'),

            BrandManagementId:
                num('BrandManagementId'),

            BrandName:
                String(this.pick(item, 'BrandName') ?? ''),

            SubCategoryCode:
                text('SubCategoryCode'),

            SubCategoryName:
                text('SubCategoryName'),

            ServiceName:
                text('ServiceName'),

            StandardMinutes:
                num('StandardMinutes'),

            ServiceCharge:
                num('ServiceCharge'),

            IncomeLedgerCode:
                text('IncomeLedgerCode'),

            IncomeLedgerName:
                text('IncomeLedgerName'),

            Remarks:
                text('Remarks'),

            Checklist:
                (this.pick(item, 'Checklist') ?? []).map(
                    (work: any) =>
                        this.normalizeWork(work)
                ),

            IsActive:
                Boolean(
                    this.pick(item, 'IsActive')
                    ??
                    true
                )
        };
    }

    // Checklist : one Labor Chart work
    private normalizeWork
    (
        item:
            any
    ):
        CustomizedServiceWork
    {
        return {
            LaborChartId:
                Number(this.pick(item, 'LaborChartId') ?? 0),

            BrandManagementId:
                Number(this.pick(item, 'BrandManagementId') ?? 0),

            LaborCode:
                String(this.pick(item, 'LaborCode') ?? ''),

            Section:
                String(this.pick(item, 'Section') ?? ''),

            OperationName:
                String(this.pick(item, 'OperationName') ?? ''),

            StandardMinutes:
                Number(this.pick(item, 'StandardMinutes') ?? 0),

            ServiceCharge:
                Number(this.pick(item, 'ServiceCharge') ?? 0),

            IsActive:
                Boolean(this.pick(item, 'IsActive') ?? true)
        };
    }


    //===========================================================
    // Normalize Sub Category Option
    //===========================================================

    private normalizeOption
    (
        item:
            any
    ):
        CustomizedServiceSubCategoryOption
    {
        const text =
            (name: string): string =>
                String(this.pick(item, name) ?? '');

        return {
            ServiceSubCategoryId:
                Number(this.pick(item, 'ServiceSubCategoryId') ?? 0),

            SubCategoryCode:
                text('SubCategoryCode'),

            SubCategoryName:
                text('SubCategoryName'),

            CategoryName:
                text('CategoryName'),

            IsActive:
                Boolean(this.pick(item, 'IsActive') ?? false),

            ItemCreationAllowed:
                Boolean(this.pick(item, 'ItemCreationAllowed') ?? false),

            NextServiceCode:
                text('NextServiceCode'),

            NextIncomeLedgerCode:
                text('NextIncomeLedgerCode'),

            Message:
                text('Message')
        };
    }


    //===========================================================
    // Get All
    //===========================================================

    getAll():
        Observable<CustomizedService[]>
    {
        return this.http
            .get<any[]>(
                this.apiUrl
            )
            .pipe(
                map(
                    response =>
                        (response ?? []).map(
                            item =>
                                this.normalize(
                                    item
                                )
                        )
                )
            );
    }


    //===========================================================
    // Get Defaults (Service Categories + next codes)
    //===========================================================

    getDefaults():
        Observable<CustomizedServicesDefaults>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/defaults`
            )
            .pipe(
                map(
                    response =>
                    ({
                        SubCategories:
                            (this.pick(response, 'SubCategories') ?? []).map(
                                (item: any) =>
                                    this.normalizeOption(
                                        item
                                    )
                            ),

                        Brands:
                            (this.pick(response, 'Brands') ?? []).map(
                                (item: any) =>
                                ({
                                    BrandManagementId:
                                        Number(this.pick(item, 'BrandManagementId') ?? 0),

                                    BrandName:
                                        String(this.pick(item, 'BrandName') ?? '')
                                })
                            ),

                        LaborWorks:
                            (this.pick(response, 'LaborWorks') ?? []).map(
                                (item: any) =>
                                    this.normalizeWork(item)
                            )
                    })
                )
            );
    }


    //===========================================================
    // Get By Id
    //===========================================================

    getById
    (
        id:
            string
    ):
        Observable<CustomizedService>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/${id}`
            )
            .pipe(
                map(
                    response =>
                        this.normalize(
                            response
                        )
                )
            );
    }


    //===========================================================
    // Create
    //===========================================================

    create
    (
        model:
            CreateCustomizedService
    ):
        Observable<string>
    {
        return this.http.post<string>(
            this.apiUrl,
            model
        );
    }


    //===========================================================
    // Update
    //===========================================================

    update
    (
        publicId:
            string,

        model:
            UpdateCustomizedService
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}`,
            model
        );
    }


    //===========================================================
    // Delete
    //===========================================================

    delete
    (
        id:
            string
    ):
        Observable<void>
    {
        return this.http.delete<void>(
            `${this.apiUrl}/${id}`
        );
    }


    //===========================================================
    // Restore
    //===========================================================

    restore():
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/restore`,
            {}
        );
    }


    //===========================================================
    // Get History
    //===========================================================

    getHistory():
        Observable<any[]>
    {
        return this.http.get<any[]>(
            `${this.apiUrl}/history`
        );
    }



    //===========================================================
    // One list page (server paging)
    //
    // query : page, pageSize, search, sort, dir and the list's
    //         filters; blanks are left out
    // counts: Total · Active · Inactive
    //===========================================================

    getPaged
    (
        query:
            Record<string, unknown>
    ):
        Observable<PagedResult<any>>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/paged`,
                { params:toPagedParams({ ...query }) }
            )
            .pipe(
                map(
                    raw =>
                        toPagedResult(raw, (x: any) => this.normalize(x))
                )
            );
    }
}
