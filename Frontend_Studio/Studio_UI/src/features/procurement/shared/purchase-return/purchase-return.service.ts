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
    PurchaseReturn,
    PurchaseReturnLine,
    PurchaseReturnSaved,
    PurchaseReturnSource,
    PurchaseReturnSourceDetail,
    PurchaseReturnSourceLine,
    PurchaseReturnStatus,
    PurchaseReturnSwitches,
    PurchaseReturnUnit,
    SavePurchaseReturn
}
from './purchase-return.model';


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

const flag =
    (x: any, name: string): boolean =>
        pick(x, name) === true;

const day =
    (x: any, name: string): string =>
        text(x, name).substring(0, 10);

const list =
    (x: any, name: string): any[] =>
        Array.isArray(pick(x, name)) ? pick(x, name) : [];


function toSwitches(x: any): PurchaseReturnSwitches
{
    return {
        PostOnApproval:flag(x, 'PostOnApproval'),
        BranchId:num(x, 'BranchId'),
        BranchName:text(x, 'BranchName'),
        Today:day(x, 'Today'),
        BranchProblem:text(x, 'BranchProblem')
    };
}


function toSource(x: any): PurchaseReturnSource
{
    return {
        PublicId:text(x, 'PublicId'),
        PurchaseNo:text(x, 'PurchaseNo'),
        PurchaseDate:day(x, 'PurchaseDate'),
        SupplierName:text(x, 'SupplierName'),
        SupplierInvoiceNo:text(x, 'SupplierInvoiceNo'),
        MushakNo:text(x, 'MushakNo'),
        TotalPayable:num(x, 'TotalPayable'),
        Returnable:num(x, 'Returnable')
    };
}


function toUnit(x: any): PurchaseReturnUnit
{
    return {
        MotorBikeUnitId:num(x, 'MotorBikeUnitId'),
        ChassisNo:text(x, 'ChassisNo'),
        EngineNo:text(x, 'EngineNo'),
        Status:text(x, 'Status'),
        Returnable:flag(x, 'Returnable'),
        Note:text(x, 'Note')
    };
}


function toSourceLine(x: any): PurchaseReturnSourceLine
{
    return {
        PurchaseLineId:num(x, 'PurchaseLineId'),
        LineNo:num(x, 'LineNo'),
        ProductCode:text(x, 'ProductCode'),
        ProductName:text(x, 'ProductName'),
        Unit:text(x, 'Unit'),
        Purchased:num(x, 'Purchased'),
        Returned:num(x, 'Returned'),
        Pending:num(x, 'Pending'),
        OnHand:num(x, 'OnHand'),
        InTransit:num(x, 'InTransit'),
        Returnable:num(x, 'Returnable'),
        UnitCost:num(x, 'UnitCost'),
        VatRate:num(x, 'VatRate'),
        VatPerUnit:num(x, 'VatPerUnit'),
        Note:text(x, 'Note'),
        Units:list(x, 'Units').map(toUnit)
    };
}


function toSourceDetail(x: any): PurchaseReturnSourceDetail
{
    return {
        PublicId:text(x, 'PublicId'),
        PurchaseNo:text(x, 'PurchaseNo'),
        PurchaseDate:day(x, 'PurchaseDate'),
        SupplierCode:text(x, 'SupplierCode'),
        SupplierName:text(x, 'SupplierName'),
        SupplierInvoiceNo:text(x, 'SupplierInvoiceNo'),
        MushakNo:text(x, 'MushakNo'),
        BranchName:text(x, 'BranchName'),
        TotalPayable:num(x, 'TotalPayable'),
        VatCharged:flag(x, 'VatCharged'),
        Lines:list(x, 'Lines').map(toSourceLine)
    };
}


function toLine(x: any): PurchaseReturnLine
{
    return {
        PurchaseReturnLineId:num(x, 'PurchaseReturnLineId'),
        LineNo:num(x, 'LineNo'),
        PurchaseLineId:num(x, 'PurchaseLineId'),
        PurchaseLineNo:num(x, 'PurchaseLineNo'),
        ProductCode:text(x, 'ProductCode'),
        ProductName:text(x, 'ProductName'),
        Unit:text(x, 'Unit'),
        PurchasedQuantity:num(x, 'PurchasedQuantity'),
        Quantity:num(x, 'Quantity'),
        UnitCost:num(x, 'UnitCost'),
        CostAmount:num(x, 'CostAmount'),
        VatRate:num(x, 'VatRate'),
        VatAmount:num(x, 'VatAmount'),
        VatClaimed:num(x, 'VatClaimed'),
        LineTotal:num(x, 'LineTotal'),
        CampaignAmount:num(x, 'CampaignAmount'),
        UnitIds:list(x, 'UnitIds').map(v => Number(v) || 0).filter(v => v > 0),
        ChassisNos:text(x, 'ChassisNos'),
        ShortNotes:text(x, 'ShortNotes')
    };
}


export function toPurchaseReturn(x: any): PurchaseReturn
{
    return {
        PurchaseReturnId:num(x, 'PurchaseReturnId'),
        PublicId:text(x, 'PublicId'),
        PageType:text(x, 'PageType'),
        ReturnNo:text(x, 'ReturnNo'),
        ReturnDate:day(x, 'ReturnDate'),
        BranchId:num(x, 'BranchId'),
        BranchName:text(x, 'BranchName'),
        PurchasePublicId:text(x, 'PurchasePublicId'),
        PurchaseNo:text(x, 'PurchaseNo'),
        PurchaseDate:day(x, 'PurchaseDate'),
        SupplierCode:text(x, 'SupplierCode'),
        SupplierName:text(x, 'SupplierName'),
        SupplierInvoiceNo:text(x, 'SupplierInvoiceNo'),
        MushakNo:text(x, 'MushakNo'),
        CreditNoteNo:text(x, 'CreditNoteNo'),
        CreditNoteDate:day(x, 'CreditNoteDate'),
        Reason:text(x, 'Reason'),
        TotalQuantity:num(x, 'TotalQuantity'),
        TotalCost:num(x, 'TotalCost'),
        TotalVat:num(x, 'TotalVat'),
        TotalAmount:num(x, 'TotalAmount'),
        TotalCampaign:num(x, 'TotalCampaign'),
        Status:(text(x, 'Status') || 'Draft') as PurchaseReturnStatus,
        VoucherNo:text(x, 'VoucherNo'),
        CancelReason:text(x, 'CancelReason'),
        CreatedByName:text(x, 'CreatedByName'),
        CreatedDate:text(x, 'CreatedDate'),
        PostedByName:text(x, 'PostedByName'),
        PostedDate:text(x, 'PostedDate'),
        LineCount:num(x, 'LineCount'),
        Lines:list(x, 'Lines').map(toLine)
    };
}


function toSaved(x: any): PurchaseReturnSaved
{
    return {
        PurchaseReturnId:num(x, 'PurchaseReturnId'),
        PublicId:text(x, 'PublicId'),
        ReturnNo:text(x, 'ReturnNo'),
        Status:(text(x, 'Status') || 'Draft') as PurchaseReturnStatus
    };
}


//===============================================================
// Purchase Returns - MB / SP / AC : one service; each call takes
// the page's API path (PurchaseReturnPageConfig.apiPath)
//===============================================================

@Injectable(
{
    providedIn:'root'
})

export class PurchaseReturnService
{
    private readonly http =
        inject(HttpClient);


    private url(apiPath: string): string
    {
        return `${environment.apiUrl}/${apiPath}`;
    }


    getSwitches(apiPath: string): Observable<PurchaseReturnSwitches>
    {
        return this.http
            .get<any>(`${this.url(apiPath)}/switches`)
            .pipe(map(toSwitches));
    }


    // Posted purchases of the login branch with something left
    findPurchases(apiPath: string, search: string): Observable<PurchaseReturnSource[]>
    {
        const params =
            new HttpParams().set('search', search ?? '');

        return this.http
            .get<any[]>(`${this.url(apiPath)}/purchases`, { params })
            .pipe(map(rows => (rows ?? []).map(toSource)));
    }


    // One purchase : what is left on each line (except = the draft
    // being edited, so its own quantities are not counted as pending)
    getPurchase(apiPath: string, purchasePublicId: string, except = ''): Observable<PurchaseReturnSourceDetail>
    {
        let params = new HttpParams();

        if (except)
        {
            params = params.set('except', except);
        }

        return this.http
            .get<any>(`${this.url(apiPath)}/purchases/${purchasePublicId}`, { params })
            .pipe(map(toSourceDetail));
    }


    // Every return of the branch (the list filters by date itself)
    getAll(apiPath: string): Observable<PurchaseReturn[]>
    {
        return this.http
            .get<any[]>(this.url(apiPath))
            .pipe(map(rows => (rows ?? []).map(toPurchaseReturn)));
    }


    getById(apiPath: string, publicId: string): Observable<PurchaseReturn>
    {
        return this.http
            .get<any>(`${this.url(apiPath)}/${publicId}`)
            .pipe(map(toPurchaseReturn));
    }


    create(apiPath: string, dto: SavePurchaseReturn): Observable<PurchaseReturnSaved>
    {
        return this.http
            .post<any>(this.url(apiPath), dto)
            .pipe(map(toSaved));
    }


    update(apiPath: string, publicId: string, dto: SavePurchaseReturn): Observable<PurchaseReturnSaved>
    {
        return this.http
            .put<any>(`${this.url(apiPath)}/${publicId}`, dto)
            .pipe(map(toSaved));
    }


    approve(apiPath: string, publicId: string): Observable<PurchaseReturnSaved>
    {
        return this.http
            .put<any>(`${this.url(apiPath)}/${publicId}/approve`, {})
            .pipe(map(toSaved));
    }


    returnToDraft(apiPath: string, publicId: string): Observable<void>
    {
        return this.http.put<void>(`${this.url(apiPath)}/${publicId}/return`, {});
    }


    post(apiPath: string, publicId: string): Observable<PurchaseReturnSaved>
    {
        return this.http
            .put<any>(`${this.url(apiPath)}/${publicId}/post`, {})
            .pipe(map(toSaved));
    }


    cancel(apiPath: string, publicId: string, reason: string): Observable<void>
    {
        return this.http.put<void>(`${this.url(apiPath)}/${publicId}/cancel`, { Reason:reason });
    }


    remove(apiPath: string, publicId: string): Observable<void>
    {
        return this.http.delete<void>(`${this.url(apiPath)}/${publicId}`);
    }


    getHistory(apiPath: string, id: number): Observable<any[]>
    {
        return this.http.get<any[]>(`${this.url(apiPath)}/history/${id}`);
    }
}
