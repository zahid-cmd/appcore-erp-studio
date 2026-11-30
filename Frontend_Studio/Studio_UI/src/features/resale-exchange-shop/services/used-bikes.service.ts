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
    UsedBikeSaleCredit,
    UsedBikeSalesPage,
    UsedBikesPage
}
from '../models/used-bikes.model';

import
{
    VoucherDebitLine
}
from '../../../shared/components/accounting/accounting.models';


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

// A Payment Desk row of a saved sale (complete : Verified)
const debitLine =
    (x: any): VoucherDebitLine =>
    ({
        Mode:(text(x, 'Mode') || 'Cash') as any,
        LedgerType:text(x, 'LedgerType'),
        SubGroupCode:text(x, 'SubGroupCode'),
        SubGroupName:text(x, 'SubGroupName'),
        LedgerCode:text(x, 'LedgerCode'),
        LedgerName:text(x, 'LedgerName'),
        AccountId:num(x, 'AccountId'),
        Amount:num(x, 'Amount'),
        ShortNotes:text(x, 'ShortNotes'),
        ChargePercent:num(x, 'ChargePercent'),
        ChargeAmount:num(x, 'ChargeAmount'),
        ChargeBorneBy:text(x, 'ChargeBorneBy') as any,
        CardSetupId:num(x, 'CardSetupId'),
        CardName:text(x, 'CardName'),
        TransactionRef:text(x, 'TransactionRef'),
        TenureMonths:num(x, 'TenureMonths'),
        InterestPercent:num(x, 'InterestPercent'),
        InterestAmount:num(x, 'InterestAmount'),
        TotalCharged:num(x, 'TotalCharged'),
        CustomerChargeAmount:num(x, 'CustomerChargeAmount'),
        CustomerInterestAmount:num(x, 'CustomerInterestAmount'),
        EmiSchemeCode:'',
        EmiClaimChargeAmount:0,
        EmiClaimInterestAmount:0,
        EmiClaimLedgerCode:'',
        EmiDeductionAmount:num(x, 'EmiDeductionAmount'),
        EmiSchemeTenureMonths:0,
        EmiSchemeInterestAmount:0,
        CheckNo:text(x, 'CheckNo'),
        CheckDate:text(x, 'CheckDate').slice(0, 10),
        CheckBank:text(x, 'CheckBank'),
        PayeeName:'',
        PayeeAccount:'',
        CheckStatus:'',
        ClearedVoucherNo:'',
        Verified:true
    });

const credit =
    (x: any): UsedBikeSaleCredit =>
    ({
        CustomerId:num(x, 'CustomerId'),
        CreditLimit:num(x, 'CreditLimit'),
        Balance:num(x, 'Balance')
    });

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

    // all (Inventory - Used Bikes) : the sold bikes too
    // everyBranch (Used Bikes On Hand, view only) : every branch;
    // else the bikes of the working branch (core business rule)
    getPage(all = false, everyBranch = false):
        Observable<UsedBikesPage>
    {
        const query =
            [all ? 'all=true' : '', everyBranch ? 'everyBranch=true' : ''].filter(x => x.length > 0).join('&');

        return this.http
            .get<any>(query ? `${this.apiUrl}?${query}` : this.apiUrl)
            .pipe(
                map(
                    page =>
                    ({
                        BlockMessage:text(page, 'BlockMessage'),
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
                                    ResalePrice:num(r, 'ResalePrice'),
                                    Status:text(r, 'Status') || 'InStock'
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
                                Remarks:text(r, 'Remarks'),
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

    updateCost
    (
        usedBikeCostId:
            number,
        model:
            AddUsedBikeCost
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/costs/${usedBikeCostId}`, model);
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
                        AllowDiscount:pick(page, 'AllowDiscount') === true,
                        MaxDiscountPercent:num(page, 'MaxDiscountPercent'),
                        BranchId:num(page, 'BranchId'),
                        BranchName:text(page, 'BranchName'),
                        BlockMessage:text(page, 'BlockMessage'),
                        AllowCreditSale:pick(page, 'AllowCreditSale') === true,
                        EnforceCreditLimit:pick(page, 'EnforceCreditLimit') === true,
                        AllowEditCreditLimit:pick(page, 'AllowEditCreditLimit') === true,
                        MaxCreditLimit:num(page, 'MaxCreditLimit'),
                        EmiAccounts:
                            list(page, 'EmiAccounts').map(
                                a =>
                                ({
                                    LedgerCode:text(a, 'LedgerCode'),
                                    LedgerName:text(a, 'LedgerName')
                                })
                            ),
                        Cards:
                            list(page, 'Cards').map(
                                c =>
                                ({
                                    CardSetupId:num(c, 'CardSetupId'),
                                    CardName:text(c, 'CardName')
                                })
                            ),

                        Accounts:accounts(page),
                        Customers:

                            list(page, 'Customers').map(
                                c =>
                                ({
                                    CustomerId:num(c, 'CustomerId'),
                                    Label:text(c, 'Label'),
                                    CustomerCode:text(c, 'CustomerCode'),
                                    CustomerName:text(c, 'CustomerName'),
                                    Phone:text(c, 'Phone'),
                                    Address:text(c, 'Address'),
                                    IsWalkIn:pick(c, 'IsWalkIn') === true,
                                    CreditLimit:num(c, 'CreditLimit')

                                })
                            ),
                        Bikes:
                            list(page, 'Bikes').map(
                                b =>
                                ({
                                    UsedBikeId:num(b, 'UsedBikeId'),
                                    Label:text(b, 'Label'),
                                    ChassisNo:text(b, 'ChassisNo'),
                                    EngineNo:text(b, 'EngineNo'),
                                    ProductName:text(b, 'ProductName'),
                                    TotalCost:num(b, 'TotalCost'),

                                    ResalePrice:num(b, 'ResalePrice'),

                                    PriceText:
                                        num(b, 'ResalePrice') > 0
                                            ? 'Tk ' + Math.round(num(b, 'ResalePrice')).toLocaleString('en-IN')
                                            : 'No price',

                                    PriceTone:
                                        num(b, 'ResalePrice') > 0 ? 'good' : 'bad'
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
                                    CustomerCode:text(s, 'CustomerCode'),
                                    ListPrice:num(s, 'ListPrice'),
                                    DiscountAmount:num(s, 'DiscountAmount'),
                                    PaymentTerm:text(s, 'PaymentTerm') || 'Cash',
                                    EmiAccountCode:text(s, 'EmiAccountCode'),
                                    EmiAccountName:text(s, 'EmiAccountName'),
                                    CardSetupId:num(s, 'CardSetupId'),
                                    CardName:text(s, 'CardName'),
                                    EmiMonths:num(s, 'EmiMonths'),
                                    EmiTransactionRef:text(s, 'EmiTransactionRef'),
                                    ReceiptVoucherNo:text(s, 'ReceiptVoucherNo'),

                                    SalePrice:num(s, 'SalePrice'),

                                    CostAmount:num(s, 'CostAmount'),
                                    ReceivedAmount:num(s, 'ReceivedAmount'),
                                    ReceivedLedgerCode:text(s, 'ReceivedLedgerCode'),
                                    ReceivedLedgerName:text(s, 'ReceivedLedgerName'),
                                    DueAmount:num(s, 'DueAmount'),
                                    CreditAmount:num(s, 'CreditAmount'),
                                    Payments:list(s, 'Payments').map(debitLine),
                                    Note:text(s, 'Note'),
                                    TransferStatus:text(s, 'TransferStatus'),
                                    TransferDate:text(s, 'TransferDate').slice(0, 10),
                                    Status:text(s, 'Status'),
                                    CancelReason:text(s, 'CancelReason'),
                                    CancelledDate:text(s, 'CancelledDate').slice(0, 10)
                                })
                            )
                    })
                )
            );
    }

    // Credit Sale pop-up : the customer's credit limit and receivable
    getCustomerCredit
    (
        customerId:
            number
    ):
        Observable<UsedBikeSaleCredit>
    {
        return this.http
            .get<any>(`${this.apiUrl}/customer-credit/${customerId}`)
            .pipe(map(credit));
    }

    setCreditLimit
    (
        customerId:
            number,
        creditLimit:
            number
    ):
        Observable<UsedBikeSaleCredit>
    {
        return this.http
            .put<any>(`${this.apiUrl}/customer-credit/${customerId}`, { CreditLimit:creditLimit })
            .pipe(map(credit));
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

    // Posted -> Cancelled : the journal reversed, the bike In Stock
    cancel
    (
        usedBikeSaleId:
            number,
        reason:
            string
    ):
        Observable<void>
    {
        return this.http.post<void>(`${this.apiUrl}/${usedBikeSaleId}/cancel`, { Reason:reason });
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
