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
    EmiClaimCollection,
    EmiClaimCollectionBrand,
    EmiClaimCollectionLine,
    EmiClaimCollectionRow,
    EmiClaimCollectionsPage,
    EmiClaimMoneyAccount,
    EmiClaimOpenSheet
}
from '../models/emi-claim-collections.model';

// camelCase from the API -> PascalCase of the page
function pascal(x: any): any
{
    const row: Record<string, any> = {};

    for (const key of Object.keys(x ?? {}))
    {
        row[key.charAt(0).toUpperCase() + key.slice(1)] = x[key];
    }

    return row;
}

const rows =
    (x: any): any[] => (Array.isArray(x) ? x : []).map(pascal);

const num =
    (x: any): number => Number(x) || 0;

const text =
    (x: any): string => String(x ?? '');

function collectionRow(x: any): EmiClaimCollectionRow
{
    const r = pascal(x);

    return {
        PublicId:text(r.PublicId),
        CollectionNo:text(r.CollectionNo),
        CollectionDate:text(r.CollectionDate),
        BrandId:num(r.BrandId),
        BrandName:text(r.BrandName),
        ReceiveMode:text(r.ReceiveMode),
        AccountName:text(r.AccountName),
        ReferenceNo:text(r.ReferenceNo),
        Amount:num(r.Amount),
        SheetCount:num(r.SheetCount),
        SheetNos:text(r.SheetNos),
        Remarks:text(r.Remarks),
        IsCancelled:!!r.IsCancelled,
        CancelReason:text(r.CancelReason)
    };
}

function collection(x: any): EmiClaimCollection
{
    const r = pascal(x);

    return {
        ...collectionRow(x),
        BranchName:text(r.BranchName),
        DebitLedgerCode:text(r.DebitLedgerCode),
        DebitLedgerName:text(r.DebitLedgerName),
        SupplierName:text(r.SupplierName),
        Lines:rows(r.Lines).map(l => ({
            SheetNo:text(l.SheetNo),
            SheetDate:text(l.SheetDate),
            Period:text(l.Period),
            BalanceBefore:num(l.BalanceBefore),
            Amount:num(l.Amount),
            Cut:num(l.Cut),
            SheetStatus:text(l.SheetStatus)
        })) as EmiClaimCollectionLine[]
    };
}

//===============================================================
// EMI Claim Collections (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class EmiClaimCollectionsService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/emi-management/emi-claims/emi-claim-collections`;

    getPage():
        Observable<EmiClaimCollectionsPage>
    {
        return this.http
            .get<any>(this.api)
            .pipe(map(x =>
            {
                const page = pascal(x);

                return {
                    Today:text(page.Today),
                    Collections:(Array.isArray(page.Collections) ? page.Collections : []).map(collectionRow),
                    Brands:rows(page.Brands).map(b => ({
                        BrandId:num(b.BrandId),
                        BrandName:text(b.BrandName),
                        ClaimLedgerCode:text(b.ClaimLedgerCode),
                        ClaimLedgerName:text(b.ClaimLedgerName),
                        SupplierCode:text(b.SupplierCode),
                        SupplierName:text(b.SupplierName),
                        PayableLedgerCode:text(b.PayableLedgerCode),
                        PayableLedgerName:text(b.PayableLedgerName)
                    })) as EmiClaimCollectionBrand[],
                    OpenSheets:rows(page.OpenSheets).map(s => ({
                        PublicId:text(s.PublicId),
                        SheetNo:text(s.SheetNo),
                        SheetDate:text(s.SheetDate),
                        BrandId:num(s.BrandId),
                        PeriodFrom:text(s.PeriodFrom),
                        PeriodTo:text(s.PeriodTo),
                        ApprovalDate:text(s.ApprovalDate),
                        ClaimTotal:num(s.ClaimTotal),
                        CutTotal:num(s.CutTotal),
                        ApprovedTotal:num(s.ApprovedTotal),
                        CollectedTotal:num(s.CollectedTotal),
                        Balance:num(s.Balance)
                    })) as EmiClaimOpenSheet[],
                    Accounts:rows(page.Accounts).map(a => ({
                        LedgerCode:text(a.LedgerCode),
                        LedgerName:text(a.LedgerName),
                        LedgerType:text(a.LedgerType)
                    })) as EmiClaimMoneyAccount[]
                };
            }));
    }

    get(publicId: string):
        Observable<EmiClaimCollection>
    {
        return this.http
            .get<any>(`${this.api}/${publicId}`)
            .pipe(map(collection));
    }

    // The number the next collection will get (a preview) : a
    // Receipt Voucher no (Money) or ECC-... (Adjustment)
    nextNo(mode: string, date: string):
        Observable<string>
    {
        return this.http
            .get<any>(`${this.api}/next-no`, { params:{ mode, date } })
            .pipe(map(x => String(x?.voucherNo ?? x?.VoucherNo ?? '')));
    }

    // Saved and posted at once
    save(body: any):
        Observable<EmiClaimCollection>
    {
        return this.http
            .post<any>(this.api, body)
            .pipe(map(collection));
    }

    cancel(publicId: string, reason: string):
        Observable<void>
    {
        return this.http
            .put<void>(`${this.api}/${publicId}/cancel`, { Reason:reason });
    }

    // A cancelled collection leaves the list
    delete(publicId: string):
        Observable<void>
    {
        return this.http
            .delete<void>(`${this.api}/${publicId}`);
    }

    // The most recently deleted collection comes back
    restore():
        Observable<void>
    {
        return this.http
            .put<void>(`${this.api}/restore`, {});
    }

    // The History drawer of the page
    getHistory():
        Observable<{ title: string; description: string; user: string; dateTime: string }[]>
    {
        return this.http
            .get<any[]>(`${this.api}/history`)
            .pipe(map(x => (Array.isArray(x) ? x : []).map(pascal).map(h => ({
                title:String(h.Title ?? ''),
                description:String(h.Description ?? ''),
                user:String(h.UserName ?? 'System'),
                dateTime:String(h.DateTime ?? '')
            }))));
    }
}
