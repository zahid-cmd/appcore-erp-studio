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
    SaveUsedBikePurchase,
    UsedBikePurchaseLine,
    UsedBikePurchasesPage
}
from '../models/used-bike-purchases.model';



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

const line =
    (x: any): UsedBikePurchaseLine =>
    ({
        Brand:text(x, 'Brand'),
        Model:text(x, 'Model'),
        Color:text(x, 'Color'),
        ProductName:text(x, 'ProductName'),
        ChassisNo:text(x, 'ChassisNo'),
        EngineNo:text(x, 'EngineNo'),
        RegistrationNo:text(x, 'RegistrationNo'),
        RegistrationDate:text(x, 'RegistrationDate').slice(0, 10),
        MeterReading:
            pick(x, 'MeterReading') === null || pick(x, 'MeterReading') === undefined
                ? null
                : num(x, 'MeterReading'),
        PurchasePrice:num(x, 'PurchasePrice'),
        Papers:list(x, 'Papers').map(code => String(code)),
        UsedBikeId:num(x, 'UsedBikeId') || null
    });



//===============================================================
// Purchase - Used Bikes : the API
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class UsedBikePurchasesService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/resale-exchange-shop/resale/used-bike-purchases`;

    getPage():
        Observable<UsedBikePurchasesPage>
    {
        return this.http
            .get<any>(this.apiUrl)
            .pipe(
                map(
                    page =>
                    ({
                        Today:text(page, 'Today').slice(0, 10),
                        BranchId:num(page, 'BranchId'),
                        BranchName:text(page, 'BranchName'),
                        BlockMessage:text(page, 'BlockMessage'),
                        Purchases:
                            list(page, 'Purchases').map
                            (
                                x =>
                                ({
                                    UsedBikePurchaseId:num(x, 'UsedBikePurchaseId'),
                                    PurchaseNo:text(x, 'PurchaseNo'),
                                    PurchaseDate:text(x, 'PurchaseDate').slice(0, 10),
                                    CustomerId:num(x, 'CustomerId'),
                                    CustomerCode:text(x, 'CustomerCode'),
                                    CustomerName:text(x, 'CustomerName'),
                                    CustomerPhone:text(x, 'CustomerPhone'),
                                    BikeCount:num(x, 'BikeCount'),
                                    TotalAmount:num(x, 'TotalAmount'),
                                    Narration:text(x, 'Narration'),
                                    Status:text(x, 'Status'),
                                    PostedDate:text(x, 'PostedDate').slice(0, 10),
                                    CancelReason:text(x, 'CancelReason'),
                                    CancelledDate:text(x, 'CancelledDate').slice(0, 10),
                                    ExchangeInvoiceNo:text(x, 'ExchangeInvoiceNo'),
                                    ExchangeAmount:num(x, 'ExchangeAmount'),
                                    ExchangeDate:text(x, 'ExchangeDate').slice(0, 10),
                                    ExchangeUses:
                                        list(x, 'ExchangeUses').map
                                        (
                                            u =>
                                            ({
                                                InvoiceNo:text(u, 'InvoiceNo'),
                                                Date:text(u, 'Date').slice(0, 10),
                                                Amount:num(u, 'Amount')
                                            })
                                        ),
                                    Lines:list(x, 'Lines').map(line)
                                })
                            ),
                        Sellers:
                            list(page, 'Sellers').map
                            (
                                x =>
                                ({
                                    CustomerId:num(x, 'CustomerId'),
                                    Label:text(x, 'Label'),
                                    CustomerCode:text(x, 'CustomerCode'),
                                    CustomerName:text(x, 'CustomerName'),
                                    Phone:text(x, 'Phone'),
                                    Address:text(x, 'Address')
                                })
                            )
                    })
                )
            );
    }

    create
    (
        model: SaveUsedBikePurchase
    ):
        Observable<any>
    {
        return this.http.post<any>(this.apiUrl, model);
    }

    update
    (
        usedBikePurchaseId: number,
        model: SaveUsedBikePurchase
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${usedBikePurchaseId}`, model);
    }

    remove
    (
        usedBikePurchaseId: number
    ):
        Observable<void>
    {
        return this.http.delete<void>(`${this.apiUrl}/${usedBikePurchaseId}`);
    }

    post
    (
        usedBikePurchaseId: number
    ):
        Observable<void>
    {
        return this.http.post<void>(`${this.apiUrl}/${usedBikePurchaseId}/post`, {});
    }

    // Posted -> Cancelled : the journal reversed, the bikes out of
    // the Used Bikes stock
    cancel
    (
        usedBikePurchaseId: number,
        reason: string
    ):
        Observable<void>
    {
        return this.http.post<void>(`${this.apiUrl}/${usedBikePurchaseId}/cancel`, { Reason:reason });
    }

    getHistory
    (
        usedBikePurchaseId: number
    ):
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.apiUrl}/history/${usedBikePurchaseId}`);
    }
}
