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
    ActivatedRoute,
    Router
}
from '@angular/router';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../shared/components/layout/page-canvas/page-canvas';
import { ControlTabsComponent, ControlTab } from '../../../../../shared/components/controls/control-tabs/control-tabs';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { SearchBoxComponent } from '../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { ListTableComponent, ListTableColumn } from '../../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../../shared/components/controls/pagination/pagination';
import { HistoryDrawerComponent } from '../../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { SummaryLineComponent, SummaryLineItem } from '../../../../../shared/components/layout/summary-line/summary-line';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    EmiAgreement,
    emiAgreementDate,
    emiAgreementMoney
}
from '../../../models/emi-agreements.model';

import
{
    EmiAgreementsService
}
from '../../../services/emi-agreements.service';

import
{
    EmiAgreementPaperRow
}
from '../../../models/emi-agreement-papers.model';

import
{
    EmiAgreementPapersService
}
from '../../../services/emi-agreement-papers.service';

// A row of the tab "Agreement"
type PaperRow =
    EmiAgreementPaperRow
    &
    {
        DateText:
            string;

        GuarantorText:
            string;

        ChequeText:
            string;
    };

type AgreementRow =
    EmiAgreement
    &
    {
        DateText:
            string;

        PlanText:
            string;

        FinancedText:
            string;

        InstalmentText:
            string;

        PaidText:
            string;

        BalanceText:
            string;

        NextText:
            string;

        OverdueText:
            string;

        LateText:
            string;

        PenaltyText:
            string;
    };

//===============================================================
// EMI Agreements List (EMI Management > In-House EMI)
//
// Read only : an agreement is made by posting an In-House EMI
// Sales Invoice. Loaded once, filtered / paged in the page.
// Status dropdown (Overdue = an instalment is past its due date);
// summary line below the canvas.
//===============================================================

@Component(
{
    selector:'emi-agreements-list',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        SummaryLineComponent
    ],
    templateUrl:'./emi-agreements-list.html',
    styleUrl:'./emi-agreements-list.css'
})
export class EmiAgreementsList
implements OnInit
{
    private readonly service = inject(EmiAgreementsService);
    private readonly papers = inject(EmiAgreementPapersService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly statusItems =
    [
        { label:'All Status', value:'all' },
        { label:'Draft', value:'Draft' },
        { label:'Active', value:'Active' },
        { label:'Overdue', value:'Overdue' },
        { label:'Closed', value:'Closed' },
        { label:'Cancelled', value:'Cancelled' }
    ];

    // The page only reads : view is the one row action
    readonly tableActions: any =
    {
        view:true,
        edit:false,
        delete:false
    };

    selectedTab =
        'all';

    searchText =
        '';

    loading =
        false;

    loadFailed =
        false;

    private all:
        AgreementRow[] = [];

    private amortizationLoaded =
        false;

    rows:
        AgreementRow[] = [];

    totalRecords =
        0;

    currentPage =
        1;

    pageSize =
        10;

    summaryItems:
        SummaryLineItem[] = [];

    historyOpened =
        false;

    historyItems:
        any[] = [];

    // The two sides of the page (2026-11-25) : the amortization
    // schedules, and the agreement paper (2026-11-26 : printed on
    // stamp papers, with its guarantor, witnesses and cheques)
    readonly pageTabs:
        ControlTab[] =
        [
            // Agreement first (owner 2026-11-27 : swap the tabs)
            { id:'agreement', label:'Agreement' },
            { id:'amortization', label:'EMI Amortization' }
        ];

    pageTab =
        'agreement';

    onPageTab(value: string):
        void
    {
        this.pageTab = value || 'agreement';
        this.currentPage = 1;

        if (this.pageTab === 'agreement' && !this.papersLoaded && !this.loading)
        {
            this.loadPapers();
            return;
        }

        this.apply();
    }

    //===========================================================
    // Tab "Agreement" : the paper of every agreement
    //===========================================================

    readonly paperStatusItems =
    [
        { label:'All Papers', value:'all' },
        { label:'Not prepared', value:'Not prepared' },
        { label:'Prepared', value:'Prepared' },
        { label:'Printed', value:'Printed' },
        { label:'Signed', value:'Signed' }
    ];

    paperStatus =
        'all';

    private papersLoaded =
        false;

    private allPapers:
        PaperRow[] = [];

    paperRows:
        PaperRow[] = [];

    paperSummary:
        SummaryLineItem[] = [];

    readonly paperColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Agreement No / Date', field:'AgreementNo', width:'150px', align:'left', subField:'DateText' },
        { header:'Customer', field:'CustomerName', width:'240px', align:'left', subField:'CustomerPhone' },
        { header:'Invoice No', field:'InvoiceNo', width:'170px', align:'center' },
        { header:'Guarantor', field:'GuarantorText', width:'200px', align:'left' },
        { header:'Checks', field:'ChequeText', width:'170px', align:'center' },
        { header:'Paper', field:'PaperStatus', width:'120px', align:'center' },
        { header:'Agreement', field:'AgreementStatus', width:'110px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    private loadPapers():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.papers
            .getAll()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.allPapers =
                        rows.map(x => ({
                            ...x,
                            DateText:emiAgreementDate(x.AgreementDate),
                            GuarantorText:x.GuarantorName || '-',
                            ChequeText:
                                x.ChequeCount > 0
                                    ? `${x.ChequesInHand} of ${x.ChequeCount} in hand`
                                    : '-'
                        }));

                    this.papersLoaded = true;
                    this.loading = false;
                    this.apply();
                },

                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The agreement papers could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private applyPapers():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const base =
            this.allPapers.filter(x =>
                !find || [x.AgreementNo, x.CustomerName, x.CustomerPhone, x.InvoiceNo, x.GuarantorName].some(v => (v ?? '').toLowerCase().includes(find)));

        const matched =
            base.filter(x => this.paperStatus === 'all' || x.PaperStatus === this.paperStatus);

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.paperRows = matched.slice(start, start + this.pageSize);

        const count =
            (status: string): string =>
                base.filter(x => x.PaperStatus === status).length.toLocaleString('en-US');

        this.paperSummary =
        [
            { label:'Total', value:base.length.toLocaleString('en-US'), tone:'' },
            { label:'Not prepared', value:count('Not prepared'), tone:'bad' },
            { label:'Prepared', value:count('Prepared'), tone:'' },
            { label:'Printed', value:count('Printed'), tone:'' },
            { label:'Signed', value:count('Signed'), tone:'ok' },
            { label:'Checks in hand', value:base.reduce((total, x) => total + x.ChequesInHand, 0).toLocaleString('en-US'), tone:'' }
        ];

        this.cdr.detectChanges();
    }

    onPaperStatus(value: string):
        void
    {
        this.paperStatus = value || 'all';
        this.currentPage = 1;
        this.apply();
    }

    readonly canvasConfig:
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

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Agreement No / Date', field:'AgreementNo', width:'140px', align:'left', subField:'DateText' },
        { header:'Customer', field:'CustomerName', width:'200px', align:'left', subField:'CustomerPhone' },
        { header:'Invoice No', field:'InvoiceNo', width:'150px', align:'center' },
        { header:'Plan', field:'PlanText', width:'160px', align:'left' },
        { header:'Installment', field:'InstalmentText', width:'110px', align:'right' },
        { header:'Paid', field:'PaidText', width:'110px', align:'right' },
        { header:'Balance', field:'BalanceText', width:'110px', align:'right' },
        { header:'Overdue', field:'OverdueText', width:'120px', align:'right', subField:'LateText' },
        { header:'Penalty Due', field:'PenaltyText', width:'110px', align:'right' },
        { header:'Next Due', field:'NextText', width:'110px', align:'center' },
        { header:'Status', field:'Status', width:'100px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    ngOnInit():
        void
    {
        // Agreement opens first; back from an agreement's
        // amortization view : that tab
        if (this.route.snapshot.queryParamMap.get('tab') === 'amortization')
        {
            this.pageTab = 'amortization';
            this.load();
            return;
        }

        this.pageTab = 'agreement';
        this.loadPapers();
    }

    private load():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .getAll()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.all =
                        rows.map(x => ({
                            ...x,
                            DateText:emiAgreementDate(x.AgreementDate),
                            PlanText:`${x.PlanName} (${x.Months} m)`,
                            FinancedText:emiAgreementMoney(x.FinancedAmount),
                            InstalmentText:emiAgreementMoney(x.InstalmentAmount),
                            PaidText:emiAgreementMoney(x.Paid),
                            BalanceText:emiAgreementMoney(x.Balance),
                            NextText:emiAgreementDate(x.NextDueDate),
                            OverdueText:x.OverdueCount > 0 ? emiAgreementMoney(x.OverdueAmount) : '-',
                            LateText:x.OverdueCount > 0 ? `${x.OverdueCount} inst., ${x.MaxDaysLate} day${x.MaxDaysLate === 1 ? '' : 's'}` : '',
                            PenaltyText:x.PenaltyDue > 0 ? emiAgreementMoney(x.PenaltyDue) : '-'
                        }));

                    this.amortizationLoaded = true;
                    this.loading = false;
                    this.apply();
                },

                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The EMI agreements could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private apply():
        void
    {
        if (this.pageTab === 'agreement')
        {
            this.applyPapers();
            return;
        }

        if (!this.amortizationLoaded && !this.loading)
        {
            this.load();
            return;
        }

        const find =
            this.searchText.trim().toLowerCase();

        // search (the status is applied after : the summary counts
        // all statuses)
        const base =
            this.all.filter(x =>
                !find || [x.AgreementNo, x.CustomerName, x.CustomerCode, x.CustomerPhone, x.InvoiceNo, x.PlanName, x.PlanCode].some(v => (v ?? '').toLowerCase().includes(find)));

        // (the overdue list : the oldest overdue first)
        const matched =
            base.filter(x => this.selectedTab === 'all' || x.Status === this.selectedTab);

        if (this.selectedTab === 'Overdue')
        {
            matched.sort((x, y) => y.MaxDaysLate - x.MaxDaysLate);
        }

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        const live =
            base.filter(x => x.Status === 'Active' || x.Status === 'Overdue');

        const sum =
            (list: AgreementRow[], field: 'Balance' | 'OverdueAmount' | 'PenaltyDue'): string =>
                emiAgreementMoney(list.reduce((total, x) => total + x[field], 0));

        this.summaryItems =
        [
            { label:'Total', value:base.length.toLocaleString('en-US'), tone:'' },
            { label:'Running', value:live.length.toLocaleString('en-US'), tone:'ok' },
            { label:'Overdue', value:base.filter(x => x.Status === 'Overdue').length.toLocaleString('en-US'), tone:'bad' },
            { label:'Balance (Tk)', value:sum(live, 'Balance'), tone:'' },
            { label:'Overdue (Tk)', value:sum(live, 'OverdueAmount'), tone:'bad' },
            { label:'Penalty Due (Tk)', value:sum(live, 'PenaltyDue'), tone:'bad' }
        ];

        this.cdr.detectChanges();
    }

    onTabChange(value: string):
        void
    {
        this.selectedTab = value || 'all';
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.apply();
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

    onSort(_event: any):
        void
    {
        // Newest first
    }

    view(row: AgreementRow):
        void
    {
        void this.router.navigate(['../view', row.PublicId], { relativeTo:this.route });
    }

    // The agreement paper of a row (tab "Agreement")
    openPaper(row: PaperRow):
        void
    {
        void this.router.navigate(['../paper', row.PublicId], { relativeTo:this.route });
    }

    refresh():
        void
    {
        if (this.pageTab === 'agreement')
        {
            this.loadPapers();
            return;
        }

        this.load();
    }

    openHistory():
        void
    {
        this.service
            .getHistory()
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems =
                        (Array.isArray(items) ? items : []).map(h => ({
                            title:h.ActivityTitle ?? h.activityTitle,
                            description:h.ActivityDescription ?? h.activityDescription,
                            user:h.PerformedByName ?? h.performedByName ?? 'System',
                            dateTime:new Date(h.PerformedDate ?? h.performedDate).toLocaleString(),
                            badge:h.ActivityType ?? h.activityType
                        }));

                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },

                error:() =>
                    this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }
}
