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
    DailyExpensesPage,
    SaveDailyExpense
}
from '../models/daily-expenses.model';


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


//===============================================================
// Daily Expenses : the API
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class DailyExpensesService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/accounts-finance/voucher-management/daily-expenses`;

    // The number the next entry of that date would get
    peekNo(date: string):
        Observable<string>
    {
        return this.http
            .get<any>(`${this.apiUrl}/peek-no`, { params:{ date } })
            .pipe(map(x => text(x, 'ExpenseNo')));
    }

    getPage():
        Observable<DailyExpensesPage>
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
                        PettyCashCode:text(page, 'PettyCashCode'),
                        PettyCashName:text(page, 'PettyCashName'),
                        PettyCashBalance:num(page, 'PettyCashBalance'),
                        Heads:
                            list(page, 'Heads').map
                            (
                                x =>
                                ({
                                    LedgerCode:text(x, 'LedgerCode'),
                                    LedgerName:text(x, 'LedgerName'),
                                    Label:text(x, 'Label')
                                })
                            ),
                        Expenses:
                            list(page, 'Expenses').map
                            (
                                x =>
                                ({
                                    DailyExpenseId:num(x, 'DailyExpenseId'),
                                    ExpenseNo:text(x, 'ExpenseNo'),
                                    ExpenseDate:text(x, 'ExpenseDate').slice(0, 10),
                                    PettyCashName:text(x, 'PettyCashName'),
                                    TotalAmount:num(x, 'TotalAmount'),
                                    Narration:text(x, 'Narration'),
                                    Heads:text(x, 'Heads'),
                                    Status:text(x, 'Status'),
                                    ApprovedDate:text(x, 'ApprovedDate').slice(0, 10),
                                    CancelReason:text(x, 'CancelReason'),
                                    CancelledDate:text(x, 'CancelledDate').slice(0, 10),
                                    Lines:
                                        list(x, 'Lines').map
                                        (
                                            l =>
                                            ({
                                                LedgerCode:text(l, 'LedgerCode'),
                                                LedgerName:text(l, 'LedgerName'),
                                                Amount:num(l, 'Amount'),
                                                SpentOn:text(l, 'SpentOn')
                                            })
                                        )
                                })
                            )
                    })
                )
            );
    }

    create(dto: SaveDailyExpense):
        Observable<any>
    {
        return this.http.post<any>(this.apiUrl, dto);
    }

    update(id: number, dto: SaveDailyExpense):
        Observable<any>
    {
        return this.http.put<any>(`${this.apiUrl}/${id}`, dto);
    }

    remove(id: number):
        Observable<any>
    {
        return this.http.delete<any>(`${this.apiUrl}/${id}`);
    }

    approve(id: number):
        Observable<any>
    {
        return this.http.post<any>(`${this.apiUrl}/${id}/approve`, {});
    }

    cancel(id: number, reason: string):
        Observable<any>
    {
        return this.http.post<any>(`${this.apiUrl}/${id}/cancel`, { Reason:reason });
    }

    getHistory(id: number):
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.apiUrl}/history/${id}`);
    }
}
