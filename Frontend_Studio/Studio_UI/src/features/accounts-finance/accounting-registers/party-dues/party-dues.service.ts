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


//===============================================================
// Party dues reports (Accounts & Finance > Accounting Registers;
// owner 2026-12-09) : Receivable Against Sales, Accounts Payable.
// The server sends the columns and the rows as ready text.
//===============================================================

export interface PartyDuesColumn
{
    Header: string;
    Align: 'left' | 'right' | 'center';
    Width: string;
    // the small second line under the column of this index
    // (-1 : a column of its own)
    Under: number;
}

export interface PartyDuesFigure
{
    Label: string;
    Value: string;
}

export interface PartyDuesReport
{
    AsOn: string;
    Branches: { Id: number; Name: string }[];
    BranchLocked: boolean;
    BranchId: number | null;
    Types: PartyDuesFigure[];
    Columns: PartyDuesColumn[];
    Rows: string[][];
    // party views : the bills of every row, in the order of Rows
    DetailColumns: PartyDuesColumn[];
    Details: string[][][];
    Totals: string[];
    Figures: PartyDuesFigure[];
    CanPrint: boolean;
}

// What differs between the two pages (the address says which)
export interface PartyDuesWords
{
    key: string;
    title: string;
    subtitle: string;
    icon: string;
    search: string;
    // its tabs : the view asked of the server, the text, the empty
    // line, and whether the type filter applies
    tabs: { view: string; label: string; empty: string; typed: boolean }[];
    fine: string;
}

export const PARTY_DUES:
    Record<string, PartyDuesWords> =
{
    'receivable-against-sales':
    {
        key:'receivable-against-sales',
        title:'Receivable Against Sales',
        subtitle:'What customers owe, as of today or a back date, by business line',
        icon:'fas fa-hand-holding-dollar',
        search:'Invoice, customer, code, mobile...',
        tabs:
        [
            { view:'customer', label:'By Customer', empty:'No customer owes on an invoice.', typed:true },
            { view:'invoice', label:'By Invoice', empty:'No invoice has a due left.', typed:true },
            { view:'emi', label:'In-House EMI', empty:'No In-House EMI agreement has a balance.', typed:false }
        ],
        fine:'A receipt credits the customer\'s ledger, not one invoice : what he owes now is given to his invoices with a due, the oldest invoice is paid first. In-House EMI is on its own tab.'
    },
    'accounts-payable':
    {
        key:'accounts-payable',
        title:'Accounts Payable',
        subtitle:'What the company owes for its purchases, as of today or a back date',
        icon:'fas fa-file-invoice-dollar',
        search:'Purchase, supplier, code, supplier invoice...',
        tabs:
        [
            { view:'supplier', label:'By Supplier', empty:'Nothing is payable to a supplier.', typed:true },
            { view:'invoice', label:'By Purchase', empty:'No purchase has a payable left.', typed:true }
        ],
        fine:'A payment debits the supplier\'s ledger, not one purchase : what is owed now is given to his purchases, the oldest purchase is paid first.'
    }
};

// 2026-01-10 : 10-Jan-2026
export function partyDuesDay(value: string | null | undefined): string
{
    const parts = (value ?? '').substring(0, 10).split('-');

    if (parts.length !== 3)
    {
        return value ?? '';
    }

    const months =
        ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return `${parts[2]}-${months[Number(parts[1]) - 1] ?? parts[1]}-${parts[0]}`;
}

// The API answers in camelCase; the page reads PascalCase
function pascal(value: any): any
{
    if (Array.isArray(value))
    {
        return value.map(pascal);
    }

    if (value && typeof value === 'object')
    {
        const row: Record<string, any> = {};

        for (const key of Object.keys(value))
        {
            row[key.charAt(0).toUpperCase() + key.slice(1)] = pascal(value[key]);
        }

        return row;
    }

    return value;
}

@Injectable(
{
    providedIn:'root'
})
export class PartyDuesService
{
    private readonly http =
        inject(HttpClient);

    // asOn : yyyy-MM-dd, '' : today
    get(report: string, view: string, branchId: number | null, type: string, text: string, asOn: string): Observable<PartyDuesReport>
    {
        let params =
            new HttpParams().set('view', view);

        if (branchId)
        {
            params = params.set('branchId', String(branchId));
        }

        if (type)
        {
            params = params.set('type', type);
        }

        if (text)
        {
            params = params.set('text', text);
        }

        if (asOn)
        {
            params = params.set('asOn', asOn);
        }

        return this.http
            .get<any>(`${environment.apiUrl}/accounts-finance/accounting-registers/${report}`, { params })
            .pipe(map(x => pascal(x) as PartyDuesReport));
    }
}
