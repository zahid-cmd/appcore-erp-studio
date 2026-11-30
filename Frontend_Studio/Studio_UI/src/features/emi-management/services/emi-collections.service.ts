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
    EmiCollection,
    EmiCollectionAgreement,
    EmiCollectionLine,
    EmiCollectionOpenInstalment,
    EmiCollectionsPage
}
from '../models/emi-collections.model';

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

const rows =
    (x: any, name: string): any[] =>
    {
        const value = pick(x, name);

        return Array.isArray(value) ? value : [];
    };

function normalizeLine
(
    x: any
):
    EmiCollectionLine
{
    return {
        InstalmentNo:num(x, 'InstalmentNo'),
        DueDate:text(x, 'DueDate'),
        Principal:num(x, 'Principal'),
        Interest:num(x, 'Interest'),
        Penalty:num(x, 'Penalty'),
        Rebate:num(x, 'Rebate'),
        Amount:num(x, 'Amount')
    };
}

function normalizeCollection
(
    x: any
):
    EmiCollection
{
    return {
        PublicId:text(x, 'PublicId'),
        CollectionNo:text(x, 'CollectionNo'),
        CollectionDate:text(x, 'CollectionDate'),
        AgreementNo:text(x, 'AgreementNo'),
        InvoiceNo:text(x, 'InvoiceNo'),
        CustomerCode:text(x, 'CustomerCode'),
        CustomerName:text(x, 'CustomerName'),
        Principal:num(x, 'Principal'),
        Interest:num(x, 'Interest'),
        Penalty:num(x, 'Penalty'),
        Amount:num(x, 'Amount'),
        IsEarlyClose:!!pick(x, 'IsEarlyClose'),
        Rebate:num(x, 'Rebate'),
        ReceivedIn:text(x, 'ReceivedIn'),
        Remarks:text(x, 'Remarks'),
        IsCancelled:!!pick(x, 'IsCancelled'),
        CancelReason:text(x, 'CancelReason'),
        InstalmentNos:text(x, 'InstalmentNos'),
        Lines:rows(x, 'Lines').map(normalizeLine)
    };
}

function normalizeInstalment
(
    x: any
):
    EmiCollectionOpenInstalment
{
    return {
        InstalmentNo:num(x, 'InstalmentNo'),
        DueDate:text(x, 'DueDate'),
        InterestDue:num(x, 'InterestDue'),
        PrincipalDue:num(x, 'PrincipalDue'),
        Balance:num(x, 'Balance'),
        PenaltyPaid:num(x, 'PenaltyPaid'),
        DaysLate:num(x, 'DaysLate')
    };
}

function normalizeAgreement
(
    x: any
):
    EmiCollectionAgreement
{
    return {
        PublicId:text(x, 'PublicId'),
        AgreementNo:text(x, 'AgreementNo'),
        AgreementDate:text(x, 'AgreementDate'),
        InvoiceNo:text(x, 'InvoiceNo'),
        CustomerCode:text(x, 'CustomerCode'),
        CustomerName:text(x, 'CustomerName'),
        CustomerPhone:text(x, 'CustomerPhone'),
        PlanName:text(x, 'PlanName'),
        PenaltyType:text(x, 'PenaltyType') === 'FixedMonth' ? 'Fixed' : text(x, 'PenaltyType'),
        PenaltyRecurring:text(x, 'PenaltyType') === 'FixedMonth',
        PenaltyValue:num(x, 'PenaltyValue'),
        GraceDays:num(x, 'GraceDays'),
        RebatePercent:num(x, 'RebatePercent'),
        InstalmentAmount:num(x, 'InstalmentAmount'),
        Balance:num(x, 'Balance'),
        DueNow:num(x, 'DueNow'),
        Instalments:rows(x, 'Instalments').map(normalizeInstalment)
    };
}

//===============================================================
// EMI Collections Service :
// api/emi-management/in-house-emi/emi-collections
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class EmiCollectionsService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/emi-management/in-house-emi/emi-collections`;

    // The collections and the running agreements
    getPage():
        Observable<EmiCollectionsPage>
    {
        return this.http
            .get<any>(this.api)
            .pipe(map(page => ({
                Today:text(page, 'Today'),
                Collections:rows(page, 'Collections').map(normalizeCollection),
                Agreements:rows(page, 'Agreements').map(normalizeAgreement)
            })));
    }

    get(publicId: string):
        Observable<EmiCollection>
    {
        return this.http
            .get<any>(`${this.api}/${publicId}`)
            .pipe(map(normalizeCollection));
    }

    // The Receipt Voucher number the next collection will get
    nextNo(date: string):
        Observable<string>
    {
        return this.http
            .get<any>(`${this.api}/next-no`, { params:{ date } })
            .pipe(map(x => String(x?.voucherNo ?? x?.VoucherNo ?? '')));
    }

    // Saved and posted at once
    save(body: any):
        Observable<EmiCollection>
    {
        return this.http
            .post<any>(this.api, body)
            .pipe(map(normalizeCollection));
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

    getHistory():
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.api}/history`);
    }
}
