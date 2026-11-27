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
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { SearchBoxComponent } from '../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { ListTableComponent, ListTableColumn } from '../../../../../shared/components/layout/list-table/list-table';
import { ControlTabsComponent, ControlTab } from '../../../../../shared/components/controls/control-tabs/control-tabs';
import { PaginationComponent } from '../../../../../shared/components/controls/pagination/pagination';
import { HistoryDrawerComponent } from '../../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { SummaryLineComponent, SummaryLineItem } from '../../../../../shared/components/layout/summary-line/summary-line';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogService } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ConfirmDialogComponent } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ProgressDialogComponent } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    EmiPlan,
    emiPlanDownText,
    emiPlanInterestText,
    emiPlanNumber,
    emiPlanPenaltyText
}
from '../../../models/emi-plans.model';

import
{
    EmiPlansService
}
from '../../../services/emi-plans.service';

type PlanRow =
    EmiPlan
    &
    {
        InterestText:
            string;

        MonthsText:
            string;

        DownText:
            string;

        PenaltyText:
            string;

        GraceText:
            string;
    };

//===============================================================
// EMI Plans List (EMI Management > EMI Setup)
//
// Short setup list : loaded once, filtered / paged in the page.
// Status dropdown; summary line below the canvas.
//===============================================================

@Component(
{
    selector:'emi-plans-list',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchDropdownComponent,
        ControlTabsComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        SummaryLineComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./emi-plans-list.html',
    styleUrl:'./emi-plans-list.css'
})
export class EmiPlansList
implements OnInit
{
    private readonly service = inject(EmiPlansService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly statusItems =
    [
        { label:'All Status', value:'all' },
        { label:'Active', value:'active' },
        { label:'Inactive', value:'inactive' }
    ];

    selectedTab =
        'all';

    // Control tabs (toolbar, left) : the plans of one interest
    // method
    readonly methodTabs:
        ControlTab[] =
    [
        { id:'all', label:'All Plans' },
        { id:'Flat', label:'Flat Rate' },
        { id:'Reducing', label:'Reducing Balance' },
        { id:'LumpSum', label:'Fixed Interest' },
        { id:'None', label:'No Interest' }
    ];

    selectedMethod =
        'all';

    searchText =
        '';

    loading =
        false;

    loadFailed =
        false;

    private all:
        PlanRow[] = [];

    rows:
        PlanRow[] = [];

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
        { header:'Code', field:'Code', width:'100px', align:'center' },
        { header:'Plan Name', field:'Name', width:'190px', align:'left' },
        { header:'Interest', field:'InterestText', width:'340px', align:'left' },
        { header:'Months', field:'MonthsText', width:'90px', align:'center' },
        { header:'Down Payment', field:'DownText', width:'170px', align:'center' },
        { header:'Late Penalty', field:'PenaltyText', width:'140px', align:'center' },
        { header:'Grace Days', field:'GraceText', width:'100px', align:'center' },
        { header:'Status', field:'IsActive', type:'status', width:'110px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'120px', align:'center' }
    ];

    ngOnInit():
        void
    {
        this.load();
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
                            InterestText:emiPlanInterestText(x),
                            MonthsText:x.MinMonths === x.MaxMonths ? `${x.MinMonths}` : `${x.MinMonths} to ${x.MaxMonths}`,
                            DownText:emiPlanDownText(x),
                            PenaltyText:emiPlanPenaltyText(x),
                            GraceText:x.PenaltyType === 'None' ? '' : `${x.GraceDays}`
                        }));

                    this.loading = false;
                    this.apply();
                },

                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The EMI plans could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        // search (the status is applied after : the summary counts
        // all statuses)
        const base =
            this.all.filter(x =>
                (this.selectedMethod === 'all' || x.InterestMethod === this.selectedMethod)
                &&
                (!find || [x.Code, x.Name, x.InterestText, x.PenaltyText, x.Remarks].some(v => (v ?? '').toLowerCase().includes(find))));

        const matched =
            base.filter(x =>
                this.selectedTab === 'all' || (this.selectedTab === 'active') === x.IsActive);

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        const count =
            (value: number): string => value.toLocaleString('en-US');

        this.summaryItems =
        [
            { label:'Total', value:count(base.length), tone:'' },
            { label:'Active', value:count(base.filter(x => x.IsActive).length), tone:'ok' },
            { label:'Inactive', value:count(base.filter(x => !x.IsActive).length), tone:'bad' }
        ];

        this.cdr.detectChanges();
    }

    onMethodChange(value: string):
        void
    {
        this.selectedMethod = value || 'all';
        this.currentPage = 1;
        this.apply();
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
        // Short list : it stays in code order
    }

    add():
        void
    {
        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    view(row: PlanRow):
        void
    {
        void this.router.navigate(['../view', row.PublicId], { relativeTo:this.route });
    }

    edit(row: PlanRow):
        void
    {
        void this.router.navigate(['../edit', row.PublicId], { relativeTo:this.route });
    }

    refresh():
        void
    {
        this.load();
    }

    delete(row: PlanRow):
        void
    {
        this.confirmDialog.open(
            'Delete EMI Plan',
            `Delete ${row.Code} ${row.Name}? Restore brings it back.`,
            () =>
                this.service.delete(row.PublicId).subscribe(
                {
                    next:() =>
                    {
                        this.toast.success('Deleted', `${row.Code} was deleted.`);
                        this.load();
                    },

                    error:error =>
                        this.toast.error('Error', error?.error?.message ?? 'The EMI plan could not be deleted.')
                }),
            'Delete',
            'Keep',
            'danger'
        );
    }

    restore():
        void
    {
        this.confirmDialog.open(
            'Restore EMI Plan',
            'Bring back the most recently deleted EMI plan?',
            () =>
                this.service.restore().subscribe(
                {
                    next:code =>
                    {
                        this.toast.success('Restored', code ? `${code} was restored.` : 'The EMI plan was restored.');
                        this.load();
                    },

                    error:error =>
                        this.toast.error('Restore', error?.error?.message ?? 'Nothing was restored.')
                }),
            'Restore',
            'Cancel',
            'primary'
        );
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
