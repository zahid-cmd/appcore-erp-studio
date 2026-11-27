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

//===============================================================
// EMI Dashboard (EMI Management > EMI Control, read only)
//===============================================================

// An agreement with overdue instalments
export interface EmiDashboardOverdue
{
    PublicId: string;
    AgreementNo: string;
    CustomerName: string;
    CustomerPhone: string;
    InvoiceNo: string;
    Instalments: number;
    Amount: number;

    // The oldest overdue instalment : days after its due date
    DaysLate: number;

    // The late penalty as of today
    Penalty: number;
}

// An instalment that falls due in the next 7 days
export interface EmiDashboardDue
{
    PublicId: string;
    AgreementNo: string;
    CustomerName: string;
    CustomerPhone: string;
    InstalmentNo: number;
    DueDate: string;
    Amount: number;
}

export interface EmiDashboard
{
    Today: string;

    // In-House EMI
    RunningAgreements: number;
    ClosedAgreements: number;
    Balance: number;
    OverdueAgreements: number;
    OverdueInstalments: number;
    OverdueAmount: number;
    PenaltyDue: number;
    DueThisMonthCount: number;
    DueThisMonth: number;
    CollectionsThisMonth: number;
    CollectedThisMonth: number;
    InterestThisMonth: number;
    PenaltyThisMonth: number;

    // Credit Card EMI : the claims on the suppliers
    ClaimsWaitingCount: number;
    ClaimsWaiting: number;
    ClaimsToReceiveCount: number;
    ClaimsToReceive: number;

    Overdue: EmiDashboardOverdue[];
    DueSoon: EmiDashboardDue[];
}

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

//===============================================================
// EMI Dashboard Service :
// api/emi-management/emi-control/emi-dashboard
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class EmiDashboardService
{
    private readonly http =
        inject(HttpClient);

    private readonly api =
        `${environment.apiUrl}/emi-management/emi-control/emi-dashboard`;

    get():
        Observable<EmiDashboard>
    {
        return this.http
            .get<any>(this.api)
            .pipe(map(x => ({
                Today:text(x, 'Today'),
                RunningAgreements:num(x, 'RunningAgreements'),
                ClosedAgreements:num(x, 'ClosedAgreements'),
                Balance:num(x, 'Balance'),
                OverdueAgreements:num(x, 'OverdueAgreements'),
                OverdueInstalments:num(x, 'OverdueInstalments'),
                OverdueAmount:num(x, 'OverdueAmount'),
                PenaltyDue:num(x, 'PenaltyDue'),
                DueThisMonthCount:num(x, 'DueThisMonthCount'),
                DueThisMonth:num(x, 'DueThisMonth'),
                CollectionsThisMonth:num(x, 'CollectionsThisMonth'),
                CollectedThisMonth:num(x, 'CollectedThisMonth'),
                InterestThisMonth:num(x, 'InterestThisMonth'),
                PenaltyThisMonth:num(x, 'PenaltyThisMonth'),
                ClaimsWaitingCount:num(x, 'ClaimsWaitingCount'),
                ClaimsWaiting:num(x, 'ClaimsWaiting'),
                ClaimsToReceiveCount:num(x, 'ClaimsToReceiveCount'),
                ClaimsToReceive:num(x, 'ClaimsToReceive'),
                Overdue:rows(x, 'Overdue').map(r => ({
                    PublicId:text(r, 'PublicId'),
                    AgreementNo:text(r, 'AgreementNo'),
                    CustomerName:text(r, 'CustomerName'),
                    CustomerPhone:text(r, 'CustomerPhone'),
                    InvoiceNo:text(r, 'InvoiceNo'),
                    Instalments:num(r, 'Instalments'),
                    Amount:num(r, 'Amount'),
                    DaysLate:num(r, 'DaysLate'),
                    Penalty:num(r, 'Penalty')
                })),
                DueSoon:rows(x, 'DueSoon').map(r => ({
                    PublicId:text(r, 'PublicId'),
                    AgreementNo:text(r, 'AgreementNo'),
                    CustomerName:text(r, 'CustomerName'),
                    CustomerPhone:text(r, 'CustomerPhone'),
                    InstalmentNo:num(r, 'InstalmentNo'),
                    DueDate:text(r, 'DueDate'),
                    Amount:num(r, 'Amount')
                }))
            })));
    }
}
