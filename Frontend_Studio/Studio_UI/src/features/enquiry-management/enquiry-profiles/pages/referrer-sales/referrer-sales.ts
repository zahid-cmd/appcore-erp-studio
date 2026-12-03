//===============================================================
// Reference Sales (Enquiry Profiles, read only, NO Code Sync)
// (renamed from Referrer Sales, owner 2026-12-04)
//
// Owner 2026-12-03 : a referrer's Sales Enquiry is never used up.
// This page shows, per referrer, the Sales Invoices he brought
// (customer, bike, amount) for a period of invoice dates. A
// cancelled or returned sale leaves the list. Commission is not
// part of it yet.
//===============================================================

//===============================================================
// Imports
//===============================================================

import { plainBikeName } from '../../../../../shared/print/customer-name';

import
{
    ChangeDetectorRef,
    Component,
    DestroyRef,
    OnInit,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import
{
    PageHeaderComponent
}
from '../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    CommandCenterComponent
}
from '../../../../../shared/components/utilities/command-center/command-center';

import
{
    SalesEnquiriesService
}
from '../../services/sales-enquiries.service';

import
{
    Router
}
from '@angular/router';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    REFERENCE_SALES_DOC_KEY,
    REFERENCE_SALES_PRINT_KEY,
    saveReferenceSalesPrintRequest
}
from '../../print/reference-sales.print';


//===============================================================
// Models
//===============================================================

interface ReferrerSale
{
    SaleNo:
        string;
    InvoiceDate:
        string;
    Status:
        string;
    BranchName:
        string;
    CustomerName:
        string;
    CustomerPhone:
        string;
    BikeName:
        string;
    InvoiceTotal:
        number;
    EnquiryNo:
        string;
}

interface ReferrerGroup
{
    ReferrerEnquiryId:
        number;
    ReferrerEnquiryNo:
        string;
    ReferrerName:
        string;
    ReferrerMobile:
        string;
    Sales:
        ReferrerSale[];

    // a fully Returned sale stays listed but is left out of the
    // count and the total (owner 2026-12-04)
    Counted:
        number;
    Total:
        number;
}

type PeriodId =
    'month' | 'year' | 'all' | 'custom';

const PERIOD_TABS:
    ControlTab[] =
[
    { id:'month', label:'This Month' },
    { id:'year', label:'This Year' },
    { id:'all', label:'All' },
    { id:'custom', label:'Custom' }
];

// yyyy-MM-dd of a local date
function isoDate
(
    date:
        Date
):
    string
{
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}


//===============================================================
// Component
//===============================================================

@Component
({
    selector:'app-referrer-sales',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        CommandCenterComponent
    ],

    templateUrl:'./referrer-sales.html',

    styleUrl:'./referrer-sales.css'
})
export class ReferrerSalesPage
implements OnInit
{
    private readonly service =
        inject(SalesEnquiriesService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

    private readonly router =
        inject(Router);

    private readonly toast =
        inject(ToastService);

    readonly periodTabs =
        PERIOD_TABS;

    period:
        PeriodId =
        'month';

    customFrom:
        string =
        isoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

    customTo:
        string =
        isoDate(new Date());

    searchText:
        string =
        '';

    loading:
        boolean =
        false;

    error:
        string =
        '';

    private groups:
        ReferrerGroup[] =
        [];

    private seq =
        0;


    ngOnInit():
        void
    {
        this.load();
    }


    //===========================================================
    // Filters
    //===========================================================

    onPeriodChange
    (
        id:
            string
    ):
        void
    {
        this.period =
            (['month', 'year', 'all', 'custom'].includes(id) ? id : 'month') as PeriodId;

        this.load();
    }


    onCustomFrom
    (
        value:
            string
    ):
        void
    {
        this.customFrom =
            value || this.customFrom;

        this.load();
    }


    onCustomTo
    (
        value:
            string
    ):
        void
    {
        this.customTo =
            value || this.customTo;

        this.load();
    }


    onSearch
    (
        value:
            string
    ):
        void
    {
        this.searchText =
            String(value ?? '').substring(0, 60);
    }


    refresh():
        void
    {
        this.load();
    }


    //===========================================================
    // Print : what is on the canvas (Print Viewer, new tab; the
    // Excel is there too)
    //===========================================================

    print():
        void
    {
        if (this.loading)
        {
            return;
        }

        const range =
            this.range();

        const token =
            saveReferenceSalesPrintRequest
            ({
                from:range.from,
                to:range.to,
                periodLabel:PERIOD_TABS.find(x => x.id === this.period)?.label ?? '',
                search:this.searchText.trim()
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', REFERENCE_SALES_PRINT_KEY, token],
                    {
                        queryParams:
                        {
                            doc:REFERENCE_SALES_DOC_KEY
                        }
                    }
                )
            );

        // Not "noopener" : the new tab keeps this session's login
        const tab =
            window.open(url, '_blank');

        if (!tab)
        {
            this.toast.error(
                'Print Failed',
                'The browser blocked the print tab. Allow pop-ups for this site.'
            );
        }
    }


    private range():
        { from:string; to:string }
    {
        const today =
            new Date();

        if (this.period === 'month')
        {
            return {
                from:isoDate(new Date(today.getFullYear(), today.getMonth(), 1)),
                to:isoDate(today)
            };
        }

        if (this.period === 'year')
        {
            return {
                from:isoDate(new Date(today.getFullYear(), 0, 1)),
                to:isoDate(today)
            };
        }

        if (this.period === 'custom')
        {
            return {
                from:this.customFrom,
                to:this.customTo
            };
        }

        return { from:'', to:'' };
    }


    //===========================================================
    // Data
    //===========================================================

    private load():
        void
    {
        const seq =
            ++this.seq;

        const range =
            this.range();

        this.loading =
            true;

        this.error =
            '';

        this.cdr.detectChanges();

        this.service
            .getReferrerSales(range.from, range.to)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    rows =>
                    {
                        if (seq !== this.seq)
                        {
                            return;
                        }

                        this.groups =
                            this.group(Array.isArray(rows) ? rows : []);

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        if (seq !== this.seq)
                        {
                            return;
                        }

                        this.groups =
                            [];

                        this.loading =
                            false;

                        this.error =
                            error?.error?.message
                            || 'The referrer sales could not be loaded.';

                        this.cdr.detectChanges();
                    }
            });
    }


    private pick
    (
        row:
            any,
        name:
            string
    ):
        any
    {
        return row?.[name] ?? row?.[name.charAt(0).toLowerCase() + name.substring(1)];
    }


    private group
    (
        rows:
            any[]
    ):
        ReferrerGroup[]
    {
        const map =
            new Map<number, ReferrerGroup>();

        for (const row of rows)
        {
            const id =
                Number(this.pick(row, 'ReferrerEnquiryId') ?? 0);

            let group =
                map.get(id);

            if (!group)
            {
                group =
                {
                    ReferrerEnquiryId:id,
                    ReferrerEnquiryNo:String(this.pick(row, 'ReferrerEnquiryNo') ?? ''),
                    ReferrerName:String(this.pick(row, 'ReferrerName') ?? ''),
                    ReferrerMobile:String(this.pick(row, 'ReferrerMobile') ?? ''),
                    Sales:[],
                    Counted:0,
                    Total:0
                };

                map.set(id, group);
            }

            const total =
                Number(this.pick(row, 'InvoiceTotal') ?? 0);

            group.Sales.push
            ({
                SaleNo:String(this.pick(row, 'SaleNo') ?? ''),
                InvoiceDate:String(this.pick(row, 'InvoiceDate') ?? ''),
                Status:String(this.pick(row, 'Status') ?? ''),
                BranchName:String(this.pick(row, 'BranchName') ?? ''),
                CustomerName:String(this.pick(row, 'CustomerName') ?? ''),
                CustomerPhone:String(this.pick(row, 'CustomerPhone') ?? ''),
                BikeName:plainBikeName(String(this.pick(row, 'BikeName') ?? '')),
                InvoiceTotal:total,
                EnquiryNo:String(this.pick(row, 'EnquiryNo') ?? '')
            });

            // the whole sale came back : listed, not counted
            if (String(this.pick(row, 'Status') ?? '') !== 'Returned')
            {
                group.Counted += 1;

                group.Total +=
                    total;
            }
        }

        // the referrer with the most sales first
        return [...map.values()]
            .sort((a, b) => b.Counted - a.Counted || a.ReferrerName.localeCompare(b.ReferrerName));
    }


    // the search box : referrer, customer, sale no or bike
    get shown():
        ReferrerGroup[]
    {
        const term =
            this.searchText.trim().toLowerCase();

        if (!term)
        {
            return this.groups;
        }

        return this.groups.filter
        (
            g =>
                [g.ReferrerName, g.ReferrerMobile, g.ReferrerEnquiryNo]
                    .some(text => text.toLowerCase().includes(term))
                ||
                g.Sales.some
                (
                    s =>
                        [s.SaleNo, s.CustomerName, s.CustomerPhone, s.BikeName]
                            .some(text => text.toLowerCase().includes(term))
                )
        );
    }


    get saleCount():
        number
    {
        return this.shown.reduce((sum, g) => sum + g.Counted, 0);
    }


    get saleTotal():
        number
    {
        return this.shown.reduce((sum, g) => sum + g.Total, 0);
    }


    //===========================================================
    // Text
    //===========================================================

    dateText
    (
        iso:
            string
    ):
        string
    {
        const parts =
            (iso || '').substring(0, 10).split('-');

        return parts.length === 3
            ? `${parts[2]}-${parts[1]}-${parts[0]}`
            : '';
    }


    amountText
    (
        value:
            number
    ):
        string
    {
        return Number(value || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
    }
}
