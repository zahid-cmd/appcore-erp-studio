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
    MembershipLastService,
    Membership,
    MembershipFreeService,
    CreateMembership,
    UpdateMembership,
    MembershipStatusDefaults,
    MEMBERSHIP_STATUSES
}
from '../models/membership-status.model';


//===============================================================
// Membership Services Service
//===============================================================

@Injectable(
{
    providedIn:'root'
})

export class MembershipStatusService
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
        `${environment.apiUrl}/membership-management/membership-assignment/membership-status`;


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
    // Value helpers
    //===========================================================

    private text
    (
        item:
            any,
        name:
            string
    ):
        string
    {
        return String(this.pick(item, name) ?? '');
    }


    private num
    (
        item:
            any,
        name:
            string
    ):
        number
    {
        return Number(this.pick(item, name) ?? 0);
    }


    private bool
    (
        item:
            any,
        name:
            string
    ):
        boolean
    {
        return Boolean(this.pick(item, name) ?? false);
    }


    // "2026-10-21T00:00:00" or "2026-10-21" -> "2026-10-21"
    private date
    (
        item:
            any,
        name:
            string
    ):
        string
    {
        return this.text(item, name).slice(0, 10);
    }


    //===========================================================
    // Normalize Free Service
    //===========================================================

    private normalizeFreeService
    (
        item:
            any
    ):
        MembershipFreeService
    {
        return {
            ServiceNo:
                this.num(item, 'ServiceNo'),

            DueDate:
                this.date(item, 'DueDate'),

            FromDate:
                this.date(item, 'FromDate'),

            ToDate:
                this.date(item, 'ToDate'),

            State:
                this.text(item, 'State'),

            IsEstimate:
                this.bool(item, 'IsEstimate'),

            UsedDate:
                this.date(item, 'UsedDate'),

            JobCardNo:
                this.text(item, 'JobCardNo'),

            InvoiceNo:
                this.text(item, 'InvoiceNo'),

            IsConverted:
                this.bool(item, 'IsConverted')
        };
    }


    //===========================================================
    // Normalize Membership
    //===========================================================

    normalize
    (
        item:
            any
    ):
        Membership
    {
        const vehicle =
            this.pick(item, 'CustomerVehicleId');

        return {
            MembershipId:
                this.num(item, 'MembershipId'),

            PublicId:
                this.text(item, 'PublicId'),

            MembershipNo:
                this.text(item, 'MembershipNo'),

            EntryType:
                this.text(item, 'EntryType'),

            MembershipCardId:
                this.num(item, 'MembershipCardId'),

            MembershipPolicyId:
                this.num(item, 'MembershipPolicyId'),

            CustomerId:
                this.num(item, 'CustomerId'),

            CardCode:
                this.text(item, 'CardCode'),

            CardName:
                this.text(item, 'CardName'),

            PolicyCode:
                this.text(item, 'PolicyCode'),

            CustomerCode:
                this.text(item, 'CustomerCode'),

            CustomerName:
                this.text(item, 'CustomerName'),

            CustomerType:
                this.text(item, 'CustomerType'),

            MotorBikeName:
                this.text(item, 'MotorBikeName'),

            UsedCount:
                this.num(item, 'UsedCount'),

            MissedCount:
                this.num(item, 'MissedCount'),

            RemainingCount:
                this.num(item, 'RemainingCount'),

            NextServiceNo:
                this.num(item, 'NextServiceNo'),

            NextDueDate:
                this.date(item, 'NextDueDate'),

            NextFromDate:
                this.date(item, 'NextFromDate'),

            NextToDate:
                this.date(item, 'NextToDate'),

            NextState:
                this.text(item, 'NextState'),

            IsEditable:
                this.bool(item, 'IsEditable'),

            FreeServices:
                (this.pick(item, 'FreeServices') ?? []).map(
                    (service: any) =>
                        this.normalizeFreeService(
                            service
                        )
                ),

            CustomerVehicleId:
                vehicle == null
                    ? null
                    : Number(vehicle),

            MotorBikeId:
                this.num(item, 'MotorBikeId'),

            ChassisNo:
                this.text(item, 'ChassisNo'),

            EngineNo:
                this.text(item, 'EngineNo'),

            IsComplimentary:
                this.bool(item, 'IsComplimentary'),

            GivenWithSale:
                this.bool(item, 'GivenWithSale'),

            AwaitingDelivery:
                this.bool(item, 'AwaitingDelivery'),

            SalesInvoiceId:
                this.pick(item, 'SalesInvoiceId') == null ? null : this.num(item, 'SalesInvoiceId'),

            SalesInvoiceLineId:
                this.pick(item, 'SalesInvoiceLineId') == null ? null : this.num(item, 'SalesInvoiceLineId'),

            SalesInvoiceNo:
                this.text(item, 'SalesInvoiceNo'),

            CustomerPhone:
                this.text(item, 'CustomerPhone'),

            PurchaseDate:
                this.date(item, 'PurchaseDate'),

            PurchaseDateSource:
                this.text(item, 'PurchaseDateSource'),

            LastServiceDate:
                this.date(item, 'LastServiceDate'),

            LastServiceSource:
                this.text(item, 'LastServiceSource'),

            CardDesign:
                this.text(item, 'CardDesign'),

            CardRank:
                this.num(item, 'CardRank'),

            EnrollmentDate:
                this.date(item, 'EnrollmentDate'),

            StartDate:
                this.date(item, 'StartDate'),

            ExpiryDate:
                this.date(item, 'ExpiryDate'),

            FeeAmount:
                this.num(item, 'FeeAmount'),

            FeeCollected:
                this.bool(item, 'FeeCollected'),

            ValidityMonths:
                this.num(item, 'ValidityMonths'),

            SparePartsDiscountPercent:
                this.num(item, 'SparePartsDiscountPercent'),

            LubricantDiscountPercent:
                this.num(item, 'LubricantDiscountPercent'),

            AccessoriesDiscountPercent:
                this.num(item, 'AccessoriesDiscountPercent'),

            ServiceChargeDiscountPercent:
                this.num(item, 'ServiceChargeDiscountPercent'),

            FreeServiceCount:
                this.num(item, 'FreeServiceCount'),

            CarriedServiceCount:
                this.num(item, 'CarriedServiceCount'),

            ServiceInterval:
                this.num(item, 'ServiceInterval'),

            ServiceIntervalUnit:
                this.text(item, 'ServiceIntervalUnit'),

            MissedServiceGraceDays:
                this.num(item, 'MissedServiceGraceDays'),

            EarlyAllowanceDays:
                this.num(item, 'EarlyAllowanceDays'),

            Status:
                this.text(item, 'Status'),

            StatusReason:
                this.text(item, 'StatusReason'),

            StatusDate:
                this.date(item, 'StatusDate'),

            Remarks:
                this.text(item, 'Remarks')
        };
    }


    //===========================================================
    // Get All
    //===========================================================

    getAll():
        Observable<Membership[]>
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
    // Get Defaults (next number, cards, customers, bikes)
    //===========================================================

    getDefaults():
        Observable<MembershipStatusDefaults>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/defaults`
            )
            .pipe(
                map(
                    response =>
                    {
                        const statuses =
                            (this.pick(response, 'Statuses') ?? [])
                                .map(
                                    (item: any) =>
                                        String(item ?? '')
                                )
                                .filter(
                                    (item: string) =>
                                        !!item
                                );

                        return {
                            NextMembershipNo:
                                this.text(response, 'NextMembershipNo'),

                            Today:
                                this.date(response, 'Today'),

                            Cards:
                                (this.pick(response, 'Cards') ?? []).map(
                                    (item: any) =>
                                    ({
                                        MembershipCardId:
                                            this.num(item, 'MembershipCardId'),

                                        CardCode:
                                            this.text(item, 'CardCode'),

                                        CardName:
                                            this.text(item, 'CardName'),

                                        CardRank:
                                            this.num(item, 'CardRank'),

                                        MembershipPolicyId:
                                            this.num(item, 'MembershipPolicyId'),

                                        PolicyCode:
                                            this.text(item, 'PolicyCode'),

                                        ValidityMonths:
                                            this.num(item, 'ValidityMonths'),

                                        EnrollmentFee:
                                            this.num(item, 'EnrollmentFee'),

                                        SparePartsDiscountPercent:
                                            this.num(item, 'SparePartsDiscountPercent'),

                                        LubricantDiscountPercent:
                                            this.num(item, 'LubricantDiscountPercent'),

                                        AccessoriesDiscountPercent:
                                            this.num(item, 'AccessoriesDiscountPercent'),

                                        ServiceChargeDiscountPercent:
                                            this.num(item, 'ServiceChargeDiscountPercent'),

                                        OutsideEnrollmentFee:
                                            this.num(item, 'OutsideEnrollmentFee'),

                                        OutsideSparePartsDiscountPercent:
                                            this.num(item, 'OutsideSparePartsDiscountPercent'),

                                        OutsideLubricantDiscountPercent:
                                            this.num(item, 'OutsideLubricantDiscountPercent'),

                                        OutsideAccessoriesDiscountPercent:
                                            this.num(item, 'OutsideAccessoriesDiscountPercent'),

                                        OutsideServiceChargeDiscountPercent:
                                            this.num(item, 'OutsideServiceChargeDiscountPercent'),

                                        FreeServiceCount:
                                            this.num(item, 'FreeServiceCount'),

                                        ServiceInterval:
                                            this.num(item, 'ServiceInterval'),

                                        ServiceIntervalUnit:
                                            this.text(item, 'ServiceIntervalUnit'),

                                        MissedServiceGraceDays:
                                            this.num(item, 'MissedServiceGraceDays'),

                                        EarlyAllowanceDays:
                                            this.num(item, 'EarlyAllowanceDays'),

                                        CardDesign:
                                            this.text(item, 'CardDesign'),

                                        IsComplimentary:
                                            this.bool(item, 'IsComplimentary')
                                    })
                                ),

                            Customers:
                                (this.pick(response, 'Customers') ?? []).map(
                                    (item: any) =>
                                    ({
                                        CustomerId:
                                            this.num(item, 'CustomerId'),

                                        CustomerCode:
                                            this.text(item, 'CustomerCode'),

                                        DisplayName:
                                            this.text(item, 'DisplayName'),

                                        CustomerType:
                                            this.text(item, 'CustomerType'),

                                        Phone:
                                            this.text(item, 'Phone')
                                    })
                                ),

                            MotorBikes:
                                (this.pick(response, 'MotorBikes') ?? []).map(
                                    (item: any) =>
                                    ({
                                        MotorBikeId:
                                            this.num(item, 'MotorBikeId'),

                                        ProductCode:
                                            this.text(item, 'ProductCode'),

                                        ProductName:
                                            this.text(item, 'ProductName')
                                    })
                                ),

                            SoldBikes:
                                (this.pick(response, 'SoldBikes') ?? []).map(
                                    (item: any) =>
                                    ({
                                        SalesInvoiceLineId: this.num(item, 'SalesInvoiceLineId'),
                                        SalesInvoiceId: this.num(item, 'SalesInvoiceId'),
                                        InvoiceNo: this.text(item, 'InvoiceNo'),
                                        InvoiceDate: this.date(item, 'InvoiceDate'),
                                        CustomerId: this.num(item, 'CustomerId'),
                                        CustomerCode: this.text(item, 'CustomerCode'),
                                        CustomerName: this.text(item, 'CustomerName'),
                                        CustomerPhone: this.text(item, 'CustomerPhone'),
                                        MotorBikeId: this.num(item, 'MotorBikeId'),
                                        ProductCode: this.text(item, 'ProductCode'),
                                        ProductName: this.text(item, 'ProductName'),
                                        ChassisNo: this.text(item, 'ChassisNo'),
                                        EngineNo: this.text(item, 'EngineNo'),
                                        LastServiceDate: this.date(item, 'LastServiceDate'),
                                        LastServiceInvoiceNo: this.text(item, 'LastServiceInvoiceNo')
                                    })
                                ),

                            Statuses:
                                statuses.length > 0
                                    ? statuses
                                    : [...MEMBERSHIP_STATUSES]
                        };
                    }
                )
            );
    }


    //===========================================================
    // Last service of a chassis (2026-11-30)
    //===========================================================

    getLastService
    (
        chassisNo:
            string
    ):
        Observable<MembershipLastService>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/last-service`,
                {
                    params:
                    {
                        chassisNo
                    }
                }
            )
            .pipe(
                map(
                    response =>
                    ({
                        LastServiceDate:
                            this.date(response, 'LastServiceDate'),

                        InvoiceNo:
                            this.text(response, 'InvoiceNo')
                    })
                )
            );
    }


    //===========================================================
    // Get By Id (with the free services)
    //===========================================================

    getById
    (
        id:
            string
    ):
        Observable<Membership>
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
    // Create (Enroll) / Update / Delete / Restore
    //===========================================================

    create
    (
        model:
            CreateMembership
    ):
        Observable<number>
    {
        return this.http.post<number>(
            this.apiUrl,
            model
        );
    }


    update
    (
        publicId:
            string,

        model:
            UpdateMembership
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}`,
            model
        );
    }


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
