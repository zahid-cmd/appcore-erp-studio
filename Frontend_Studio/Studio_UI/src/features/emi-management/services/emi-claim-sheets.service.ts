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
from '../../../environments/environment';

import
{
    EmiClaimBrand,
    EmiClaimSale,
    EmiClaimSheet,
    EmiClaimSheetRow,
    EmiClaimSheetsPage
}
from '../models/emi-claim-sheets.model';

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

function sheetRow(x: any): EmiClaimSheetRow
{
    const r = pascal(x);

    return {
        PublicId:String(r.PublicId ?? ''),
        SheetNo:String(r.SheetNo ?? ''),
        SheetDate:String(r.SheetDate ?? ''),
        BrandId:num(r.BrandId),
        BrandName:String(r.BrandName ?? ''),
        PeriodFrom:String(r.PeriodFrom ?? ''),
        PeriodTo:String(r.PeriodTo ?? ''),
        SaleCount:num(r.SaleCount),
        ClaimTotal:num(r.ClaimTotal),
        ApprovedTotal:num(r.ApprovedTotal),
        CutTotal:num(r.CutTotal),
        CollectedTotal:num(r.CollectedTotal),
        WrittenOffTotal:num(r.WrittenOffTotal),
        Balance:num(r.Balance),
        Status:String(r.Status ?? ''),
        Remarks:String(r.Remarks ?? ''),
        CutVoucherNos:String(r.CutVoucherNos ?? ''),
        CancelReason:String(r.CancelReason ?? ''),
        CloseDate:String(r.CloseDate ?? ''),
        CloseReason:String(r.CloseReason ?? ''),
        CloseVoucherNo:String(r.CloseVoucherNo ?? '')
    };
}

function sale(x: any): EmiClaimSale
{
    const r = pascal(x);

    return {
        LineId:num(r.LineId),
        Source:String(r.Source ?? ''),
        PaymentId:num(r.PaymentId),
        InvoiceNo:String(r.InvoiceNo ?? ''),
        InvoiceDate:String(r.InvoiceDate ?? ''),
        BranchName:String(r.BranchName ?? ''),
        CustomerName:String(r.CustomerName ?? ''),
        CustomerPhone:String(r.CustomerPhone ?? ''),
        ItemText:String(r.ItemText ?? ''),
        CardName:String(r.CardName ?? ''),
        TenureMonths:num(r.TenureMonths),
        SchemeCode:String(r.SchemeCode ?? ''),
        ClaimCharge:num(r.ClaimCharge),
        ClaimInterest:num(r.ClaimInterest),
        ClaimAmount:num(r.ClaimAmount),
        ApprovedAmount:num(r.ApprovedAmount),
        CutReason:String(r.CutReason ?? ''),
        CutVoucherNo:String(r.CutVoucherNo ?? '')
    };
}

function sheet(x: any): EmiClaimSheet
{
    const r = pascal(x);

    return {
        ...sheetRow(x),
        BrandCode:String(r.BrandCode ?? ''),
        BranchName:String(r.BranchName ?? ''),
        ClaimCharge:num(r.ClaimCharge),
        ClaimInterest:num(r.ClaimInterest),
        ApprovalDate:String(r.ApprovalDate ?? ''),
        Lines:(Array.isArray(r.Lines) ? r.Lines : []).map(sale)
    };
}

//===============================================================
// EMI Claim Sheets (hand-written page, NO Code Sync)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class EmiClaimSheetsService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/emi-management/emi-claims/emi-claim-sheets`;

    getPage():
        Observable<EmiClaimSheetsPage>
    {
        return this.http
            .get<any>(this.api)
            .pipe(map(x =>
            {
                const page = pascal(x);

                return {
                    Today:String(page.Today ?? ''),
                    Sheets:(Array.isArray(page.Sheets) ? page.Sheets : []).map(sheetRow),
                    Brands:rows(page.Brands).map(b => ({
                        BrandId:num(b.BrandId),
                        BrandCode:String(b.BrandCode ?? ''),
                        BrandName:String(b.BrandName ?? ''),
                        ClaimLedgerCode:String(b.ClaimLedgerCode ?? ''),
                        ClaimLedgerName:String(b.ClaimLedgerName ?? '')
                    })) as EmiClaimBrand[]
                };
            }));
    }

    // The EMI sales of the brand in the period that wait for a
    // sheet (sheetPublicId : that sheet's own sales are kept)
    getCandidates(brandId: number, from: string, to: string, sheetPublicId: string):
        Observable<EmiClaimSale[]>
    {
        let params =
            new HttpParams()
                .set('brandId', String(brandId))
                .set('from', from)
                .set('to', to);

        if (sheetPublicId)
        {
            params = params.set('sheet', sheetPublicId);
        }

        return this.http
            .get<any[]>(`${this.api}/candidates`, { params })
            .pipe(map(x => (Array.isArray(x) ? x : []).map(sale)));
    }

    get(publicId: string):
        Observable<EmiClaimSheet>
    {
        return this.http
            .get<any>(`${this.api}/${publicId}`)
            .pipe(map(sheet));
    }

    // publicId '' : a new sheet
    save(publicId: string, body: any):
        Observable<EmiClaimSheet>
    {
        return (publicId
            ? this.http.put<any>(`${this.api}/${publicId}`, body)
            : this.http.post<any>(this.api, body))
            .pipe(map(sheet));
    }

    submit(publicId: string):
        Observable<void>
    {
        return this.http
            .put<void>(`${this.api}/${publicId}/submit`, {});
    }

    approve(publicId: string, body: any):
        Observable<EmiClaimSheet>
    {
        return this.http
            .put<any>(`${this.api}/${publicId}/approve`, body)
            .pipe(map(sheet));
    }

    cancel(publicId: string, reason: string):
        Observable<void>
    {
        return this.http
            .put<void>(`${this.api}/${publicId}/cancel`, { Reason:reason });
    }

    // Close Balance : the supplier will not pay the rest
    close(publicId: string, closeDate: string, reason: string):
        Observable<EmiClaimSheet>
    {
        return this.http
            .put<any>(`${this.api}/${publicId}/close`, { CloseDate:closeDate, Reason:reason })
            .pipe(map(sheet));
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
