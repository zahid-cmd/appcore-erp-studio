//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    DestroyRef,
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
    Router
}
from '@angular/router';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { textToDate as hrToDate, dateToText as hrToText } from '../../../../shared/utils/date-text';

import { WsService } from '../../shared/ws.service';
import { openWorkInProgressPrint } from '../../print/work-in-progress.print';
import { openServiceReportPrint } from '../../print/service-report.print';
import { SummaryLineComponent, SummaryLineItem } from '../../../../shared/components/layout/summary-line/summary-line';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    WsReport,
    wsDay
}
from '../../shared/ws.models';


//===============================================================
// Model
//===============================================================

interface Option
{
    label: string;
    value: any;
}

interface Words
{
    title: string;
    subtitle: string;
    icon: string;
    search: string;
    empty: string;
    // as of now : the report takes no period
    asOf?: boolean;
    // it has a paper (Print Engine)
    print?: boolean;
}

// What differs between the five reports (the address says which)
const REPORTS:
    Record<string, Words> =
{
    'service-history':
    {
        title:'Service History',
        subtitle:'What was done to a bike or for a customer',
        icon:'fas fa-clock-rotate-left',
        search:'Chassis, registration, mobile, customer, job card...',
        empty:'No job card in the period matches.'
    },
    'job-card-register':
    {
        title:'Job Card Register',
        subtitle:'Every job card of the period with its status and its invoice',
        icon:'fas fa-book',
        search:'Job card, customer, mobile, bike, model...',
        empty:'No job card in the period.'
    },
    'technician-performance':
    {
        title:'Technician Performance',
        subtitle:'Jobs, work entries and time worked in the period',
        icon:'fas fa-user-clock',
        search:'Technician code or name...',
        empty:'No technician worked in the period.'
    },
    'parts-consumption':
    {
        title:'Parts Consumption',
        subtitle:'Parts issued to job cards in the period, less returns, at cost',
        icon:'fas fa-gears',
        search:'Part number or name...',
        empty:'No parts were issued in the period.'
    },
    'service-due-list':
    {
        title:'Service Due List',
        subtitle:'Bikes whose next service falls due in the period',
        icon:'fas fa-calendar-check',
        search:'Customer, mobile, chassis, registration, model...',
        empty:'No service falls due in the period.'
    },
    'work-in-progress':
    {
        title:'Work In Progress',
        subtitle:'As of today : the parts on the jobs not invoiced yet, at their cost',
        icon:'fas fa-hourglass-half',
        search:'Job card, token, customer, part...',
        empty:'No part sits on an open job.',
        asOf:true,
        print:true
    },
    // Service Campaign (owner 2026-12-11)
    'campaign-summary':
    {
        title:'Campaign Summary',
        subtitle:'Campaign by campaign : bikes served, service charges gone free, parts and lubricants billed and their discount',
        icon:'fas fa-bullhorn',
        search:'Campaign no or name...',
        empty:'No job bill of the period carries a campaign.',
        print:true
    },
    'campaign-details':
    {
        title:'Campaign Details',
        subtitle:'Bill by bill : what each bike got under the campaign',
        icon:'fas fa-list-check',
        search:'Campaign, bill, job card, customer, bike...',
        empty:'No job bill of the period carries a campaign.',
        print:true
    }
};


//===============================================================
// Service Reports (Service Operations > Service Reports)
//
// One component for the five reports. The server sends the columns
// and the rows as ready text; the page filters by period, service
// center and a search text, and shows them. Read-only.
//===============================================================

@Component(
{
    selector:'service-reports',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchDropdownComponent,
        DatepickerComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        ToastComponent,
        SummaryLineComponent,
        ControlTabsComponent
    ],

    templateUrl:'./service-reports.html',

    styleUrl:'./service-reports.css'
})

export class ServiceReportsPage
implements OnInit
{
    private readonly ws = inject(WsService);
    private readonly router = inject(Router);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly asDate = hrToDate;

    report =
        'job-card-register';

    words =
        REPORTS['job-card-register'];

    loading =
        false;

    loadFailed =
        false;

    readonly listConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:true,
        reserveFooterSpace:true,
        bodyScrollable:true,
        fixedHeight:true,
        visibleRows:10,
        // room for the small second line of a cell
        rowHeight:38,
        headerHeight:36,
        footerHeight:56
    };

    // Campaign Report (owner 2026-12-13) : the list is campaign by
    // campaign, the View icon of a row opens the bills of that one
    // campaign. The other reports have no row icon.
    get listActions():
        { view: boolean; edit: boolean; delete: boolean }
    {
        return this.report === 'campaign-summary' ? this.viewActions : this.noActions;
    }

    private readonly viewActions =
        { view:true, edit:false, delete:false };

    private readonly noActions =
        { view:false, edit:false, delete:false };

    columns:
        ListTableColumn[] = [];

    private all:
        any[] = [];

    rows:
        any[] = [];

    // The closing figures of the report, as one line
    // The campaign reports (owner 2026-12-12) : the totals are a
    // summary line below the list, the Service Center on the right
    get isCampaign():
        boolean
    {
        return this.report.startsWith('campaign-');
    }

    // One list, no Details tab (owner 2026-12-13 : "the details tab
    // should not have multi campaign detailing") : the campaigns of
    // the period; View on a row shows the bills of that campaign
    // alone, the back arrow comes back. The period and the service
    // center stay.
    campaignOf: { no: string; name: string } | null = null;

    // the search of the list, kept while a campaign is open
    private listSearch = '';

    // the search inside the bills of the campaign (not sent)
    private detailFind = '';

    get campaignTabs(): ControlTab[]
    {
        return this.campaignOf
            ? [{ id:'one', label:this.campaignOf.no }]
            : [{ id:'one', label:'Campaigns' }];
    }

    readonly campaignTab = 'one';

    onView(row: any):
        void
    {
        if (this.report !== 'campaign-summary')
        {
            return;
        }

        const at = this.reportColumns.findIndex(x => x.Header === 'Campaign');

        const no = String(row?.['c' + at] ?? '').trim();

        if (at < 0 || !no)
        {
            return;
        }

        const name = String(row?.['s' + at] ?? '').trim();

        this.campaignOf = { no, name };
        this.listSearch = this.searchText;
        this.searchText = '';
        this.detailFind = '';
        this.report = 'campaign-details';
        this.words =
            {
                ...REPORTS['campaign-details'],
                title:'Campaign Details',
                subtitle:`${no}${name ? ' - ' + name : ''} : bill by bill, what each bike got`,
                search:'Bill, job card, customer, bike...',
                icon:'fas fa-bullhorn'
            };

        this.clearRows();
        this.load();
    }

    backToCampaigns():
        void
    {
        if (!this.campaignOf)
        {
            return;
        }

        this.campaignOf = null;
        this.searchText = this.listSearch;
        this.detailFind = '';
        this.report = 'campaign-summary';
        this.words = this.campaignWords(this.report);

        this.clearRows();
        this.load();
    }

    private clearRows():
        void
    {
        // the other list is not as wide : back to its left edge
        document.querySelector('.page-canvas')?.scrollTo({ left:0 });

        this.all = [];
        this.rows = [];
        this.columns = [];
        this.summaryItems = [];
    }

    // the columns of the report as the server gave them
    private reportColumns: { Header: string }[] = [];

    // one page for the two : its name stays, the line under it and
    // the search hint follow the tab
    private campaignWords(tab: string):
        Words
    {
        return { ...REPORTS[tab], title:'Campaign Report', icon:'fas fa-bullhorn' };
    }

    summaryItems: SummaryLineItem[] = [];

    summaryNoun = '';

    summaryDetail = '';

    totalsText =
        '';

    cut =
        false;

    from =
        '';

    to =
        '';

    branchId:
        number | null = null;

    branchItems:
        Option[] = [];

    searchText =
        '';

    private searchTimer:
        any = null;

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    // The last load asked for : an older answer is dropped
    private run =
        0;

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase().split('?')[0];

        this.report =
            Object.keys(REPORTS).find(x => url.includes('/' + x)) ?? 'job-card-register';

        this.words =
            REPORTS[this.report];

        // Campaign Report : one page, it opens on Summary
        if (url.includes('/campaign-report'))
        {
            this.report = 'campaign-summary';

            this.words = this.campaignWords(this.report);
        }

        this.load();
    }

    load():
        void
    {
        const run = ++this.run;

        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.ws
            .getReport(this.report, this.from, this.to, this.branchId, this.campaignOf ? this.campaignOf.no : this.searchText.trim())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:report =>
                {
                    if (run !== this.run)
                    {
                        return;
                    }

                    this.loading = false;
                    this.show(report);
                },
                error:error =>
                {
                    if (run !== this.run)
                    {
                        return;
                    }

                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The report could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private show(report: WsReport):
        void
    {
        // the period the server used (its default the first time)
        this.from = (report.From ?? '').substring(0, 10);
        this.to = (report.To ?? '').substring(0, 10);

        if (this.branchItems.length === 0)
        {
            this.branchItems = (report.Branches ?? []).map(x => ({ label:x.Name, value:x.Id }));
        }

        const columns = report.Columns ?? [];

        this.reportColumns = columns;

        this.columns =
            [
                { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
                // a column "under" another one is its small second
                // line (more of them : side by side, || between)
                ...columns
                    .map((x, i) =>
                    {
                        const sub = columns.some(y => (y.Under ?? -1) === i && !y.Figure);

                        // a serial token under it : the big figure
                        const figure = columns.findIndex(y => (y.Under ?? -1) === i && !!y.Figure);

                        return {
                            header:x.Header,
                            field:'c' + i,
                            width:x.Width,
                            align:x.Align,
                            ...(sub ? { subField:'s' + i } : {}),
                            ...(figure >= 0 ? { subFigureField:'c' + figure } : {}),
                            own:(x.Under ?? -1) < 0
                        };
                    })
                    .filter(x => x.own)
                    // the bills of one campaign : its column would
                    // say the same on every row
                    .filter(x => !(this.campaignOf && x.header === 'Campaign'))
                    .map(({ own, ...x }) => x as ListTableColumn),
                // Campaign Report : View opens the bills of the campaign
                ...(this.report === 'campaign-summary'
                    ? [{ header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' } as ListTableColumn]
                    : [])
            ];

        this.all =
            (report.Rows ?? []).map(cells =>
            {
                const row: Record<string, string> = {};

                // a date reads 18-Nov-2026
                cells.forEach((value, i) => row['c' + i] = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? wsDay(value) : value);

                // the second line of a column : the texts under it
                columns.forEach((x, i) =>
                {
                    const under = x.Under ?? -1;

                    if (under >= 0 && !x.Figure && row['c' + i])
                    {
                        row['s' + under] = row['s' + under] ? `${row['s' + under]}  ||  ${row['c' + i]}` : row['c' + i];
                    }
                });

                return row;
            });

        this.totalsText =
            (report.Totals ?? [])
                .map((value, i) => !value ? '' : (i === 0 || /[a-z]\)$/i.test(value) ? value : `${columns[i]?.Header ?? ''} ${value}`))
                .filter(x => !!x)
                .join('   |   ');

        if (this.isCampaign)
        {
            const totals = report.Totals ?? [];

            // the total of a column, by its header
            const of =
                (header: string): string => totals[columns.findIndex(x => x.Header === header)] ?? '';

            const first = totals[0] ?? '';

            const count =
                (word: string): string => (new RegExp('(\\d+) ' + word).exec(first) ?? [])[1] ?? '';

            const summary = this.report === 'campaign-summary';

            this.summaryNoun = summary ? 'campaigns' : 'bills';

            this.summaryItems =
                [
                    { label:'Total', value:summary ? (count('campaign') || '0') : (count('bill') || '0'), tone:'' },
                    ...(summary ? [{ label:'Bills', value:of('Bills') || '0', tone:'' as const, icon:'fas fa-file-invoice', share:false }] : []),
                    { label:'Bikes Served', value:summary ? (of('Bikes') || '0') : (count('bike') || '0'), tone:'', icon:'fas fa-motorcycle', share:false },
                    { label:'Service Free', value:of('Service Free') || '0.00', tone:'ok', share:false },
                    { label:'Parts Disc.', value:of('Parts Discount') || '0.00', tone:'warn', share:false },
                    { label:'Lubr. Disc.', value:of('Lubricant Discount') || '0.00', tone:'warn', share:false },
                    { label:'Total Disc.', value:of('Discount') || '0.00', tone:'bad', icon:'fas fa-bullhorn', share:false },
                    { label:'Bill Amount', value:of('Bill Amount') || '0.00', tone:'', icon:'fas fa-coins', share:false }
                ];

            this.summaryDetail =
                `Billed : Service ${of('Service') || '0.00'} · Parts ${of('Spare Parts') || '0.00'} · Lubricants ${of('Lubricants') || '0.00'}`;

            this.totalsText = '';
        }

        this.cut = !!report.Cut;

        this.currentPage = 1;
        this.apply();
    }

    private apply():
        void
    {
        // inside a campaign : its bills are searched here, the
        // server gave all of them
        const find = this.campaignOf ? this.detailFind.trim().toLowerCase() : '';

        const list =
            find
                ? this.all.filter(x => Object.values(x).some(v => String(v ?? '').toLowerCase().includes(find)))
                : this.all;

        this.totalRecords = list.length;

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = list.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    // The search goes to the server (a moment after typing)
    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';

        if (this.campaignOf)
        {
            this.detailFind = this.searchText;
            this.currentPage = 1;
            this.apply();

            return;
        }

        clearTimeout(this.searchTimer);

        this.searchTimer = setTimeout(() => this.load(), 500);
    }

    onFrom(date: Date | null):
        void
    {
        this.from = date ? hrToText(date) : '';
        this.load();
    }

    onTo(date: Date | null):
        void
    {
        this.to = date ? hrToText(date) : '';
        this.load();
    }

    onBranch(value: any):
        void
    {
        this.branchId = value ? Number(value) : null;
        this.load();
    }

    // Work In Progress : the paper, job by job, for the service
    // center and the search of the page
    print():
        void
    {
        const problem =
            this.report === 'work-in-progress'
                ? openWorkInProgressPrint(this.router, this.branchId, this.searchText.trim())
                : openServiceReportPrint(this.router, this.report, this.from, this.to, this.branchId, this.campaignOf ? this.campaignOf.no : this.searchText.trim());

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    onPageChange(page: number):
        void
    {
        this.currentPage = page;
        this.apply();
    }

    onPageSizeChange(size: number):
        void
    {
        this.pageSize = size;
        this.currentPage = 1;
        this.apply();
    }
}
