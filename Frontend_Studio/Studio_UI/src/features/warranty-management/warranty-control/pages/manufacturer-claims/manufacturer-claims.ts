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
    HttpClient,
    HttpParams
}
from '@angular/common/http';

import
{
    ActivatedRoute,
    Router
}
from '@angular/router';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import
{
    environment
}
from '../../../../../environments/environment';

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchBoxComponent } from '../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent } from '../../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { HistoryDrawerComponent } from '../../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { DateRange, DateRangeComponent } from '../../../../../shared/components/controls/date-range/date-range';
import { wsDay } from '../../../../service-operations/shared/ws.models';
import { openManufacturerClaimsPrint } from './manufacturer-claims.print';


//===============================================================
// Helpers
//===============================================================

function iso(date: Date | null | undefined): string
{
    if (!date || isNaN(date.getTime()))
    {
        return '';
    }

    const two = (n: number): string => String(n).padStart(2, '0');

    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const money =
    (n: number): string => Number(n || 0).toLocaleString('en-US');

const STATUS_COLORS: Record<string, string> =
{
    'Pending':'#64748b',
    'Emailed':'#2563eb',
    'Approved':'#0f766e',
    'Processing':'#7c3aed',
    'Settled':'#15803d',
    'Rejected':'#dc2626',
    'Cancelled':'#94a3b8'
};


//===============================================================
// Manufacturer Claims (Warranty Management > Warranty Control)
//
// Owner 2027-01-01 : one statement per brand : what the
// manufacturer was claimed, what it answered and what it still
// owes us (parts, the value of the stock we gave, repair / repaint
// cost on its account, the defective parts we hold for it), with
// the balance of its ledger in the books.
//   list        one row per brand
//   view/:id    the brand and its claims (Sales and Service)
// Read only : the rows are made on Sales Warranty, Service Warranty
// and Warranty Settlement, so only History here (no Delete, no
// Restore). The claim counts go by the date range (claim date,
// current month first); a search looks in every date; the dues
// are always as of now.
// Hand-written page : NEVER run Code Sync.
//===============================================================

@Component(
{
    selector:'manufacturer-claims',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        DateRangeComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        ToastComponent,
        HistoryDrawerComponent
    ],
    templateUrl:'./manufacturer-claims.html',
    styleUrl:'./manufacturer-claims.css'
})
export class ManufacturerClaimsPage
implements OnInit
{
    private readonly http = inject(HttpClient);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    private readonly api =
        `${environment.apiUrl}/warranty-management/warranty-control/manufacturer-claims`;

    // 0 = the list of the brands; else the statement of one brand
    brandId =
        0;

    brand:
        any = null;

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
        rowHeight:32,
        headerHeight:36,
        footerHeight:56
    };

    dateFrom:
        Date | null = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    dateTo:
        Date | null = new Date();

    readonly brandColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Manufacturer / Brand', field:'brandName', subField:'claimLine', width:'260px', align:'left' },
        { header:'Claims', field:'claimsText', subField:'answerLine', width:'220px', align:'left' },
        { header:'Parts Due', field:'partsText', subField:'partsLine', width:'190px', align:'left' },
        { header:'Stock Value Due', field:'stockText', subField:'stockLine', width:'170px', align:'right' },
        { header:'Work Cost Claimed', field:'workText', subField:'workLine', width:'170px', align:'right' },
        { header:'Defective Parts', field:'defectiveText', subField:'defectiveLine', width:'170px', align:'left' },
        { header:'Ledger Balance', field:'ledgerText', subField:'ledgerLine', width:'230px', align:'right' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    readonly claimColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Claim No', field:'claimNo', subField:'kindLine', width:'220px', align:'left' },
        { header:'Customer / Stock', field:'whoText', subField:'chassisNo', width:'210px', align:'left' },
        { header:'Parts', field:'partsText', subField:'countLine', width:'240px', align:'left' },
        { header:'Manufacturer', field:'refText', subField:'answerLine', width:'180px', align:'left' },
        { header:'Parts Due', field:'dueText', subField:'dueLine', width:'150px', align:'left' },
        { header:'Stock Value Due', field:'stockText', width:'140px', align:'right' },
        { header:'Work Cost', field:'workText', width:'120px', align:'right' },
        { header:'Status', field:'status', subField:'statusLine', width:'190px', align:'left', dotField:'statusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    readonly rowActions =
        { view:true, edit:false, delete:false };

    private all:
        any[] = [];

    rows:
        any[] = [];

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    // the line on the right of the toolbar
    info =
        '';

    private searchTimer:
        any = null;

    ngOnInit():
        void
    {
        this.route.paramMap
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(params =>
            {
                this.brandId = Number(params.get('id')) || 0;

                this.searchText = '';
                this.currentPage = 1;

                // the dates picked on the list go with the brand
                const query = this.route.snapshot.queryParamMap;

                const from = this.parse(query.get('from'));
                const to = this.parse(query.get('to'));

                if (from && to)
                {
                    this.dateFrom = from;
                    this.dateTo = to;
                }

                this.load();
            });
    }

    private parse(text: string | null): Date | null
    {
        const parts = (text ?? '').split('-').map(Number);

        return parts.length === 3 && parts.every(x => !isNaN(x)) && parts[0] > 0
            ? new Date(parts[0], parts[1] - 1, parts[2])
            : null;
    }

    private failed(error: any, fallback: string):
        void
    {
        this.toast.error('Error', error?.error?.message ?? fallback);

        this.cdr.detectChanges();
    }

    get title(): string
    {
        return this.brandId ? `Manufacturer Claims : ${this.brand?.brandName ?? ''}` : 'Manufacturer Claims';
    }

    get subtitle(): string
    {
        return this.brandId
            ? 'The claims of this brand, and what its manufacturer still owes us'
            : 'What each manufacturer was claimed, and what it still owes us';
    }


    //-----------------------------------------------------------
    // Load
    //-----------------------------------------------------------

    load():
        void
    {
        const find = this.searchText.trim();

        let params = new HttpParams();

        // a search looks in every date
        params = find ? params.set('find', find) : params.set('from', iso(this.dateFrom)).set('to', iso(this.dateTo));

        this.loading = true;
        this.loadFailed = false;

        this.cdr.detectChanges();

        const done = (): void =>
        {
            this.loading = false;

            this.apply();
        };

        const fail = (error: any): void =>
        {
            this.loading = false;
            this.loadFailed = true;

            this.failed(error, 'The manufacturer claims could not be loaded.');
        };

        if (this.brandId)
        {
            this.http
                .get<any>(`${this.api}/${this.brandId}`, { params })
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe(
                {
                    next:doc =>
                    {
                        this.brand = doc?.brand ?? null;

                        this.all = (doc?.claims ?? []).map((x: any) => this.claimRow(x));

                        const b = this.brand;

                        this.info =
                            b
                                ? `Due now : ${b.partsDue} part(s)` + (b.partsDueValue > 0 ? ` worth ${money(b.partsDueValue)}` + (b.partsDueEstimated ? ' (est.)' : '') : '')
                                  + ` : stock value ${money(b.stockValueDue)} : work cost ${money(b.workCostClaimed)} : ${b.defectiveInCustody} defective part(s) with us`
                                  + (b.ledgerCode ? ` : ledger ${money(b.ledgerBalance)}` + (b.ledgerShared ? ' (shared)' : '') : '')
                                : '';

                        done();
                    },
                    error:fail
                });

            return;
        }

        this.http
            .get<any[]>(this.api, { params })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    this.all = (list ?? []).map(x => this.brandRow(x));

                    const parts = this.all.reduce((sum, x) => sum + Number(x.partsDue || 0), 0);
                    const stock = this.all.reduce((sum, x) => sum + Number(x.stockValueDue || 0), 0);
                    const work = this.all.reduce((sum, x) => sum + Number(x.workCostClaimed || 0), 0);

                    this.info =
                        this.all.length === 0
                            ? 'No claim in this period and nothing is due'
                            : `Due now : ${parts} part(s) : stock value ${money(stock)} : work cost ${money(work)}`;

                    done();
                },
                error:fail
            });
    }

    private brandRow(x: any): any
    {
        return {
            ...x,
            claimLine:x.claims > 0 ? `${x.claims} claim(s) in the period` : 'No claim in the period',
            claimsText:`${x.claims} claim(s)`,
            answerLine:`${x.approved} approved : ${x.waiting} waiting : ${x.rejected} rejected` + (x.cancelled > 0 ? ` : ${x.cancelled} cancelled` : ''),
            partsText:x.partsDue > 0 ? `${x.partsDue} part(s)` : 'Nothing due',
            partsLine:x.partsDue > 0 ? (x.partsDueValue > 0 ? `Value ${money(x.partsDueValue)}` + (x.partsDueEstimated ? ' (est.)' : '') : 'No cost found') : '',
            stockText:x.stockValueDue > 0 ? money(x.stockValueDue) : '-',
            stockLine:x.stockValueDue > 0 ? 'Given from our stock' : '',
            workText:x.workCostClaimed > 0 ? money(x.workCostClaimed) : '-',
            workLine:x.workCostClaimed > 0 ? 'Repair / repaint' : '',
            defectiveText:x.defectiveInCustody > 0 ? `${x.defectiveInCustody} in our custody` : 'None with us',
            defectiveLine:x.defectiveInCustody > 0 ? 'Waiting to go back' : '',
            ledgerText:x.ledgerCode ? money(x.ledgerBalance) : 'No ledger set',
            ledgerLine:x.ledgerCode ? `${x.ledgerName || x.ledgerCode}` + (x.ledgerShared ? ' (shared by the brands)' : '') : 'Posting Setup or the brand'
        };
    }

    private claimRow(x: any): any
    {
        const sales = x.kind === 'Sales';

        return {
            ...x,
            kindLine:`${x.kind} : ${wsDay(x.claimDate)}`,
            whoText:x.customerName || (sales ? 'Stock Bike' : '-'),
            countLine:`${x.partCount} part(s)`,
            refText:x.manufacturerRef ? `Ref ${x.manufacturerRef}` : (x.emailDate ? 'No answer yet' : 'Not sent yet'),
            answerLine:x.decisionDate ? `Answered ${wsDay(x.decisionDate)}` : (x.emailDate ? `Emailed ${wsDay(x.emailDate)}` : ''),
            dueText:x.partsDue > 0 ? `${x.partsDue} part(s)` : '-',
            dueLine:x.partsDue > 0 ? (x.partsDueValue > 0 ? `Value ${money(x.partsDueValue)}` : 'No cost found') : '',
            stockText:x.stockValueDue > 0 ? money(x.stockValueDue) : '-',
            workText:x.workCostClaimed > 0 ? money(x.workCostClaimed) : '-',
            statusLine:x.defectiveInCustody > 0 ? `${x.defectiveInCustody} defective part(s) with us` : (x.branchName ?? ''),
            statusColor:STATUS_COLORS[x.status] ?? '#64748b'
        };
    }

    private apply():
        void
    {
        this.totalRecords = this.all.length;

        const pages = Math.max(1, Math.ceil(this.all.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = this.all.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;

        // the server answers the search (it looks in every date)
        clearTimeout(this.searchTimer);

        this.searchTimer = setTimeout(() => this.load(), 350);
    }

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
        this.currentPage = 1;

        this.load();
    }

    clearFilters():
        void
    {
        clearTimeout(this.searchTimer);

        this.searchText = '';
        this.dateFrom = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        this.dateTo = new Date();
        this.currentPage = 1;

        this.load();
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


    //-----------------------------------------------------------
    // Open
    //-----------------------------------------------------------

    // The list : the statement of the brand. The statement : the
    // claim, on its own page.
    view(row: any):
        void
    {
        if (!this.brandId)
        {
            void this.router.navigate(
                ['../view', row.brandManagementId],
                { relativeTo:this.route, queryParams:{ from:iso(this.dateFrom), to:iso(this.dateTo) } });

            return;
        }

        void this.router.navigate(
            ['../../..', row.kind === 'Sales' ? 'sales-warranty' : 'service-warranty', 'view', row.publicId],
            { relativeTo:this.route, queryParams:{ mfc:this.brandId, from:iso(this.dateFrom), to:iso(this.dateTo), ...this.dash } });
    }

    // { dash:1 } when the statement was opened from Warranty
    // Dashboard : Back then leads there (owner 2027-01-01)
    private get dash(): Record<string, number>
    {
        return this.route.snapshot.queryParamMap.get('dash') ? { dash:1 } : {};
    }

    goToList():
        void
    {
        if (this.dash['dash'])
        {
            void this.router.navigate(['../../..', 'warranty-dashboard', 'list'], { relativeTo:this.route });

            return;
        }

        // the dates picked stay as they were on the list
        void this.router.navigate(
            ['../../list'],
            { relativeTo:this.route, queryParams:{ from:iso(this.dateFrom), to:iso(this.dateTo) } });
    }

    print():
        void
    {
        const blocked =
            openManufacturerClaimsPrint(this.router, this.brandId, iso(this.dateFrom), iso(this.dateTo), this.searchText.trim());

        if (blocked)
        {
            this.toast.warning('Print', blocked);
        }
    }


    //-----------------------------------------------------------
    // History (the lines of the claims)
    //-----------------------------------------------------------

    historyOpened =
        false;

    historyItems:
        any[] = [];

    openHistory():
        void
    {
        this.http
            .get<any[]>(`${this.api}/history`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    this.historyItems =
                        (list ?? []).map(h =>
                        ({
                            title:h.activityTitle ?? h.ActivityTitle,
                            description:h.activityDescription ?? h.ActivityDescription,
                            user:h.performedByName ?? h.PerformedByName ?? 'System',
                            dateTime:new Date(h.performedDate ?? h.PerformedDate).toLocaleString(),
                            badge:h.activityType ?? h.ActivityType
                        }));

                    this.historyOpened = true;

                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;

        this.cdr.detectChanges();
    }
}
