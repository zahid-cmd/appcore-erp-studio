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
    ScheduledService,
    ConfigureScheduledService
}
from '../models/scheduled-services.model';


//===============================================================
// Scheduled Service Service
//===============================================================

@Injectable(
{
    providedIn:'root'
})

export class ScheduledServicesService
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
        `${environment.apiUrl}/settings/service-settings/scheduled-services`;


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
        ScheduledService
    {
        const text =
            (name: string): string =>
                String(this.pick(item, name) ?? '');

        const num =
            (name: string): number =>
                Number(this.pick(item, name) ?? 0);

        const flag =
            (name: string, fallback: boolean): boolean =>
                Boolean(this.pick(item, name) ?? fallback);

        const subCategoryId =
            this.pick(item, 'ServiceSubCategoryId');

        return {
            PublicId:
                String(item?.PublicId ?? item?.publicId ?? ''),

            ScheduledServiceId:
                num('ScheduledServiceId'),

            ServicePolicyId:
                num('ServicePolicyId'),

            PolicyCode:
                text('PolicyCode'),

            BrandManagementId:
                num('BrandManagementId'),

            BrandName:
                text('BrandName'),

            SequenceNo:
                num('SequenceNo'),

            ServiceType:
                text('ServiceType'),

            ServiceTypeNo:
                num('ServiceTypeNo'),

            PositionName:
                text('PositionName'),

            ServiceName:
                text('ServiceName'),

            IntervalDays:
                num('IntervalDays'),

            IntervalKm:
                num('IntervalKm'),

            GraceDays:
                num('GraceDays'),

            InPolicy:
                flag('InPolicy', true),

            IsConfigured:
                flag('IsConfigured', false),

            ServiceSubCategoryId:
                subCategoryId == null
                    ? null
                    : Number(subCategoryId),

            SubCategoryCode:
                text('SubCategoryCode'),

            SubCategoryName:
                text('SubCategoryName'),

            SubCategoryMessage:
                text('SubCategoryMessage'),

            ServiceCode:
                text('ServiceCode'),

            CustomerCharge:
                num('CustomerCharge'),

            BrandReimbursement:
                num('BrandReimbursement'),

            IncomeLedgerCode:
                text('IncomeLedgerCode'),

            IncomeLedgerName:
                text('IncomeLedgerName'),

            NextServiceCode:
                text('NextServiceCode'),

            NextIncomeLedgerCode:
                text('NextIncomeLedgerCode'),

            Remarks:
                text('Remarks'),

            Readiness:
                text('Readiness'),

            IsInvoiceable:
                flag('IsInvoiceable', false),

            IsActive:
                flag('IsActive', true)
        };
    }


    //===========================================================
    // Get All (the server syncs every Service Policy first)
    //===========================================================

    getAll():
        Observable<ScheduledService[]>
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
    // Get By Id (with the sub category / code preview)
    //===========================================================

    getById
    (
        id:
            string
    ):
        Observable<ScheduledService>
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
    // Configure (price)
    //===========================================================

    configure
    (
        publicId:
            string,

        model:
            ConfigureScheduledService
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}`,
            model
        );
    }


    //===========================================================
    // Create Ledgers (owner 2026-12-04)
    //
    // Gives every pending service of the policies its Service
    // Code and its own Income Ledger. The amounts come from the
    // Service Policy.
    //===========================================================

    createLedgers
    (
        brandIds:
            number[] =
            [],

        // true : nothing is saved, only the codes come back
        preview:
            boolean =
            false
    ):
        Observable<{ Created:number; Skipped:string[]; Rows:{ PublicId:string; ServiceCode:string; IncomeLedgerCode:string }[] }>
    {
        return this.http
            .post<any>(
                `${this.apiUrl}/${preview ? 'preview-ledgers' : 'create-ledgers'}`,
                {
                    BrandManagementIds:
                        brandIds
                }
            )
            .pipe(
                map(
                    response =>
                    ({
                        Created:
                            Number(this.pick(response, 'Created') ?? 0),

                        Skipped:
                            (this.pick(response, 'Skipped') ?? []).map(
                                (text: any) =>
                                    String(text)
                            ),

                        Rows:
                            (this.pick(response, 'Rows') ?? []).map(
                                (row: any) =>
                                ({
                                    PublicId:
                                        String(this.pick(row, 'PublicId') ?? ''),

                                    ServiceCode:
                                        String(this.pick(row, 'ServiceCode') ?? ''),

                                    IncomeLedgerCode:
                                        String(this.pick(row, 'IncomeLedgerCode') ?? '')
                                })
                            )
                    })
                )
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
