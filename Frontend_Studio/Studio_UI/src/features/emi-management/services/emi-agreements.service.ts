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
    EmiAgreement,
    EmiAgreementInstalment
}
from '../models/emi-agreements.model';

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

function normalizeInstalment
(
    x: any
):
    EmiAgreementInstalment
{
    return {
        InstalmentNo:num(x, 'InstalmentNo'),
        DueDate:text(x, 'DueDate'),
        Principal:num(x, 'Principal'),
        Interest:num(x, 'Interest'),
        Amount:num(x, 'Amount'),
        Paid:num(x, 'Paid'),
        PenaltyPaid:num(x, 'PenaltyPaid'),
        Balance:num(x, 'Balance'),
        PaidDate:text(x, 'PaidDate'),
        Status:text(x, 'Status'),
        DaysLate:num(x, 'DaysLate'),
        PenaltyDue:num(x, 'PenaltyDue')
    };
}

function normalizeAgreement
(
    x: any
):
    EmiAgreement
{
    const rows =
        pick(x, 'Instalments');

    return {
        PublicId:text(x, 'PublicId'),
        AgreementNo:text(x, 'AgreementNo'),
        AgreementDate:text(x, 'AgreementDate'),
        BranchName:text(x, 'BranchName'),
        InvoiceNo:text(x, 'InvoiceNo'),
        CustomerCode:text(x, 'CustomerCode'),
        CustomerName:text(x, 'CustomerName'),
        CustomerPhone:text(x, 'CustomerPhone'),
        PlanCode:text(x, 'PlanCode'),
        PlanName:text(x, 'PlanName'),
        InterestMethod:text(x, 'InterestMethod'),
        InterestRate:num(x, 'InterestRate'),
        LumpBaseAmount:num(x, 'LumpBaseAmount'),
        LumpInterestAmount:num(x, 'LumpInterestAmount'),
        LumpBasis:text(x, 'LumpBasis'),
        PenaltyType:text(x, 'PenaltyType') === 'FixedMonth' ? 'Fixed' : text(x, 'PenaltyType'),
        PenaltyRecurring:text(x, 'PenaltyType') === 'FixedMonth',
        PenaltyValue:num(x, 'PenaltyValue'),
        GraceDays:num(x, 'GraceDays'),
        RebatePercent:num(x, 'RebatePercent'),
        InvoiceTotal:num(x, 'InvoiceTotal'),
        DownPayment:num(x, 'DownPayment'),
        FinancedAmount:num(x, 'FinancedAmount'),
        Months:num(x, 'Months'),
        InstalmentAmount:num(x, 'InstalmentAmount'),
        InterestTotal:num(x, 'InterestTotal'),
        TotalPayable:num(x, 'TotalPayable'),
        FirstDueDate:text(x, 'FirstDueDate'),
        LastDueDate:text(x, 'LastDueDate'),
        Paid:num(x, 'Paid'),
        PenaltyPaid:num(x, 'PenaltyPaid'),
        Balance:num(x, 'Balance'),
        OverdueCount:num(x, 'OverdueCount'),
        OverdueAmount:num(x, 'OverdueAmount'),
        MaxDaysLate:num(x, 'MaxDaysLate'),
        InterestRebated:num(x, 'InterestRebated'),
        PrincipalBalance:num(x, 'PrincipalBalance'),
        PenaltyDue:num(x, 'PenaltyDue'),
        PaidCount:num(x, 'PaidCount'),
        NextDueDate:text(x, 'NextDueDate'),
        Status:text(x, 'Status'),
        CancelReason:text(x, 'CancelReason'),
        Instalments:(Array.isArray(rows) ? rows : []).map(normalizeInstalment)
    };
}

//===============================================================
// EMI Agreements Service :
// api/emi-management/in-house-emi/emi-agreements
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class EmiAgreementsService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/emi-management/in-house-emi/emi-agreements`;

    getAll():
        Observable<EmiAgreement[]>
    {
        return this.http
            .get<any[]>(this.apiUrl)
            .pipe(map(rows => (Array.isArray(rows) ? rows : []).map(normalizeAgreement)));
    }

    // One agreement with its instalments
    getById(publicId: string):
        Observable<EmiAgreement>
    {
        return this.http
            .get<any>(`${this.apiUrl}/${publicId}`)
            .pipe(map(normalizeAgreement));
    }

    // Reschedule : what is unpaid goes on new instalments
    reschedule(publicId: string, months: number, firstDueDate: string, reason: string):
        Observable<void>
    {
        return this.http
            .put<void>(`${this.apiUrl}/${publicId}/reschedule`, { Months:months, FirstDueDate:firstDueDate, Reason:reason });
    }

    getHistory():
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.apiUrl}/history`);
    }
}
