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
from '../../../../../environments/environment';

//===============================================================
// VAT books (VAT Management > VAT Books & Returns; owner
// 2027-01-01) : Purchase Book. The server sends the columns and
// the rows as ready text. Read only.
//===============================================================

export interface VatBookColumn
{
    Header: string;
    Align: 'left' | 'right' | 'center';
    Width: string;
    // the small second line under the column of this index
    // (-1 : a column of its own)
    Under: number;
}

export interface VatBookFigure
{
    Label: string;
    Value: string;
}

export interface VatBookReport
{
    From: string;
    To: string;
    Type: string;
    BranchId: number | null;
    BranchLocked: boolean;
    Branches: { Id: number; Name: string }[];
    WithOpening: boolean;
    Searched: boolean;
    CanPrint: boolean;
    Columns: VatBookColumn[];
    Rows: string[][];
    // the rows (by position, from 0) that take figures back : a
    // return or a cancel, shown in red
    Minus: number[];
    // the total line of the paper : one text per column
    Totals: string[];
    Figures: VatBookFigure[];
}

// What the page asks for
export interface VatBookAsk
{
    from: string;
    to: string;
    type: string;
    branchId: number | null;
    opening: boolean;
    text: string;
}

export interface VatBookWords
{
    key: string;
    title: string;
    subtitle: string;
    icon: string;
    search: string;
    empty: string;
    fine: string;
    // the opening stock tick is offered
    opening: boolean;
    // the type tabs of the book ('' : all)
    types: { id: string; label: string }[];
}

// The books, by the last part of the page address
export const VAT_BOOKS:
    Record<string, VatBookWords> =
{
    'purchase-book':
    {
        key:'purchase-book',
        title:'Purchase Book',
        subtitle:'Mushak 6.1 : the purchases, purchase returns and opening stock that carry VAT',
        icon:'fas fa-book-open',
        search:'Search purchase, Mushak, supplier, BIN, product...',
        empty:'No purchase with VAT in these dates',
        fine:'A return or a cancelled purchase shows as minus, on its own date. Claimable VAT is the rebate that can be taken.',
        opening:true,
        types:
        [
            { id:'', label:'All' },
            { id:'MB', label:'Motor Bikes' },
            { id:'SP', label:'Spare Parts & Lubricants' },
            { id:'AC', label:'Accessories' },
            { id:'CF', label:'Service Cafe' }
        ]
    },

    'sales-book':
    {
        key:'sales-book',
        title:'Sales Book',
        subtitle:'Mushak 6.2 : the sales, service bills and cafe sales that carry VAT, with their returns',
        icon:'fas fa-book-open-reader',
        search:'Search invoice, customer, BIN, product...',
        empty:'No sale with VAT in these dates',
        fine:'A return or a cancelled sale shows as minus, on its own date. Value addition is the VAT less the VAT paid at source.',
        opening:false,
        types:
        [
            { id:'', label:'All' },
            { id:'MB', label:'Motor Bikes' },
            { id:'SP', label:'Spare Parts' },
            { id:'AC', label:'Accessories' },
            { id:'SV', label:'Service Charges' },
            { id:'CF', label:'Service Cafe' }
        ]
    },

    // the worksheet of a month : no tabs, no search ; it opens on
    // last month
    'vat-returns':
    {
        key:'vat-returns',
        title:'VAT Returns',
        subtitle:'Mushak 9.1 : the worksheet of a month, counted from the books and the VAT payments',
        icon:'fas fa-file-invoice',
        search:'',
        empty:'Nothing in these dates',
        fine:'A worksheet to key into the NBR system. The note numbers of the form are your VAT consultant\'s to map. It opens on last month.',
        opening:false,
        types:[]
    },

    // one kind of goods at a time : it carries a stock balance
    'purchase-sales-book':
    {
        key:'purchase-sales-book',
        title:'Purchase & Sale Book',
        subtitle:'Mushak 6.2.1 : purchases and sales in one list, with the stock before and after each row',
        icon:'fas fa-book',
        search:'Search document, party, BIN, product...',
        empty:'No purchase or sale with VAT in these dates',
        fine:'Stock is counted from the VAT books (opening stock + purchases - sales), value without VAT. A sale takes the average purchase value out.',
        opening:false,
        types:
        [
            { id:'MB', label:'Motor Bikes' },
            { id:'SP', label:'Spare Parts & Lubricants' },
            { id:'AC', label:'Accessories' }
        ]
    }
};

// 2026-01-10 : 10-Jan-2026
export function vatBookDay(value: string | null | undefined): string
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
export class VatBookService
{
    private readonly http =
        inject(HttpClient);

    get(book: string, ask: VatBookAsk): Observable<VatBookReport>
    {
        let params =
            new HttpParams().set('opening', ask.opening ? 'true' : 'false');

        if (ask.from)
        {
            params = params.set('from', ask.from);
        }

        if (ask.to)
        {
            params = params.set('to', ask.to);
        }

        if (ask.type)
        {
            params = params.set('type', ask.type);
        }

        if (ask.branchId)
        {
            params = params.set('branchId', String(ask.branchId));
        }

        if (ask.text)
        {
            params = params.set('text', ask.text);
        }

        return this.http
            .get<any>(`${environment.apiUrl}/vat-management/vat-books-returns/${book}`, { params })
            .pipe(map(x => pascal(x) as VatBookReport));
    }
}
