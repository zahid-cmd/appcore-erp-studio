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
from '../../../environments/environment';

import
{
    AddUsedBikeCost,
    SaveUsedBike,
    SaveUsedBikeSale,
    UsedBikeAccount,
    UsedBikeCost,
    UsedBikeSalesPage,
    UsedBikesPage
}
from '../models/used-bikes.model';


//===============================================================
// Read helpers (PascalCase or camelCase from the API)
//===============================================================

const pick =
    (x: any, name: string): any =>
        x?.[name] ?? x?.[name.charAt(0).toLowerCase() + name.slice(1)];

const text =
    (x: any, name: string): string =>
        String(pick(x, name) ?? '');

const num =
    (x: any, name: string): number =>
        Number(pick(x, name) ?? 0) || 0;

const list =
    (x: any, name: string): any[] =>
        (pick(x, name) as any[]) ?? [];

const accounts =
    (x: any): UsedBikeAccount[] =>
        list(x, 'Accounts').map(
            a =>
            ({
                LedgerCode:text(a, 'LedgerCode'),
                LedgerName:text(a, 'LedgerName')
            })
        );


//===============================================================
// Used Bikes Service
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class UsedBikesService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/resale-exchange-shop/used-bike-stock/used-bikes`;

    getPage():
        Observable<UsedBikesPage>
    {
        return this.http
            .get<any>(this.apiUrl)
            .pipe(
                map(
                    page =>
                    ({
                        Accounts:accounts(page),
                        Bikes:
                            list(page, 'Bikes').map(
                                r =>
                                ({
                                    UsedBikeId:num(r, 'UsedBikeId'),
                                    ChassisNo:text(r, 'ChassisNo'),
                                    EngineNo:text(r, 'EngineNo'),
                                    ProductCode:text(r, 'ProductCode'),
                                    ProductName:text(r, 'ProductName'),
                                    ManufactureYear:num(r, 'ManufactureYear') || null,
                                    BranchId:num(r, 'BranchId'),
                                    BranchName:text(r, 'BranchName'),
                                    TakeBackDate:text(r, 'TakeBackDate').slice(0, 10),
                                    TakeBackReturnNo:text(r, 'TakeBackReturnNo'),
                                    CustomerName:text(r, 'CustomerName'),
                                    TakeBackValue:num(r, 'TakeBackValue'),
                                    MakeReadyCost:num(r, 'MakeReadyCost'),
                                    TotalCost:num(r, 'TotalCost'),
                                    ResalePrice:num(r, 'ResalePrice')
                                })
                            )
                    })
                )
            );
    }

    save
    (
        usedBikeId:
            number,
        model:
            SaveUsedBike
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${usedBikeId}`, model);
    }

    getCosts
    (
        usedBikeId:
            number
    ):
        Observable<UsedBikeCost[]>
    {
        return this.http
            .get<any[]>(`${this.apiUrl}/${usedBikeId}/costs`)
            .pipe(
                map(
                    rows =>
                        (rows ?? []).map(
                            r =>
                            ({
                                UsedBikeCostId:num(r, 'UsedBikeCostId'),
                                CostNo:text(r, 'CostNo'),
                                CostDate:text(r, 'CostDate').slice(0, 10),
                                Source:text(r, 'Source'),
                                Amount:num(r, 'Amount'),
                                Note:text(r, 'Note'),
                                PaidFromLedgerName:text(r, 'PaidFromLedgerName'),
                                CreatedByName:text(r, 'CreatedByName')
                            })
                        )
                )
            );
    }

    addCost
    (
        usedBikeId:
            number,
        model:
            AddUsedBikeCost
    ):
        Observable<void>
    {
        return this.http.post<void>(`${this.apiUrl}/${usedBikeId}/costs`, model);
    }

    removeCost
    (
        usedBikeCostId:
            number
    ):
        Observable<void>
    {
        return this.http.delete<void>(`${this.apiUrl}/costs/${usedBikeCostId}`);
    }

    getHistory
    (
        usedBikeId:
            number
    ):
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.apiUrl}/history/${usedBikeId}`);
    }
}


//===============================================================
// Used Bike Sales Service
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class UsedBikeSalesService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/resale-exchange-shop/resale/used-bike-sales`;

    getPage():
        Observable<UsedBikeSalesPage>
    {
        return this.http
            .get<any>(this.apiUrl)
            .pipe(
                map(
                    page =>
                    ({
                        Today:text(page, 'Today').slice(0, 10),
                        Accounts:accounts(page),
                        Customers:
                            list(page, 'Customers').map(
                                c =>
                                ({
                                    CustomerId:num(c, 'CustomerId'),
                                    Label:text(c, 'Label'),
                                    IsWalkIn:pick(c, 'IsWalkIn') === true
                                })
                            ),
                        Bikes:
                            list(page, 'Bikes').map(
                                b =>
                                ({
                                    UsedBikeId:num(b, 'UsedBikeId'),
                                    Label:text(b, 'Label'),
                                    ChassisNo:text(b, 'ChassisNo'),
                                    ProductName:text(b, 'ProductName'),
                                    TotalCost:num(b, 'TotalCost'),
                                    ResalePrice:num(b, 'ResalePrice')
                                })
                            ),
                        Sales:
                            list(page, 'Sales').map(
                                s =>
                                ({
                                    UsedBikeSaleId:num(s, 'UsedBikeSaleId'),
                                    SaleNo:text(s, 'SaleNo'),
                                    SaleDate:text(s, 'SaleDate').slice(0, 10),
                                    UsedBikeId:num(s, 'UsedBikeId'),
                                    ChassisNo:text(s, 'ChassisNo'),
                                    EngineNo:text(s, 'EngineNo'),
                                    ProductName:text(s, 'ProductName'),
                                    CustomerId:num(s, 'CustomerId'),
                                    CustomerName:text(s, 'CustomerName'),
                                    CustomerPhone:text(s, 'CustomerPhone'),
                                    SalePrice:num(s, 'SalePrice'),
                                    CostAmount:num(s, 'CostAmount'),
                                    ReceivedAmount:num(s, 'ReceivedAmount'),
                                    ReceivedLedgerCode:text(s, 'ReceivedLedgerCode'),
                                    ReceivedLedgerName:text(s, 'ReceivedLedgerName'),
                                    DueAmount:num(s, 'DueAmount'),
                                    Note:text(s, 'Note'),
                                    TransferStatus:text(s, 'TransferStatus'),
                                    TransferDate:text(s, 'TransferDate').slice(0, 10),
                                    Status:text(s, 'Status')
                                })
                            )
                    })
                )
            );
    }

    create
    (
        model:
            SaveUsedBikeSale
    ):
        Observable<any>
    {
        return this.http.post<any>(this.apiUrl, model);
    }

    update
    (
        usedBikeSaleId:
            number,
        model:
            SaveUsedBikeSale
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${usedBikeSaleId}`, model);
    }

    remove
    (
        usedBikeSaleId:
            number
    ):
        Observable<void>
    {
        return this.http.delete<void>(`${this.apiUrl}/${usedBikeSaleId}`);
    }

    post
    (
        usedBikeSaleId:
            number
    ):
        Observable<void>
    {
        return this.http.post<void>(`${this.apiUrl}/${usedBikeSaleId}/post`, {});
    }

    transferDone
    (
        usedBikeSaleId:
            number
    ):
        Observable<void>
    {
        return this.http.post<void>(`${this.apiUrl}/${usedBikeSaleId}/transfer-done`, {});
    }

    getHistory
    (
        usedBikeSaleId:
            number
    ):
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.apiUrl}/history/${usedBikeSaleId}`);
    }
}
