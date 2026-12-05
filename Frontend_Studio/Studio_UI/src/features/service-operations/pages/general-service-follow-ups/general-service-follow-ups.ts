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
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { DateRange, DateRangeComponent, currentMonthRange, inDateRange } from '../../../../shared/components/controls/date-range/date-range';
import { plainBikeName, plainCustomerName } from '../../../../shared/print/customer-name';

import { WsService } from '../../shared/ws.service';

import
{
    GeneralServiceFollowUp,
    wsDay
}
from '../../shared/ws.models';


//===============================================================
// General Service Follow-up (Service Operations > Workshop
// Management, owner 2026-12-05)
//
// A list only, worked out when it is opened : the sold bikes whose
// scheduled services are over, with the day their next general
// service is to be followed up (the last general service taken, or
// else the last scheduled service, + the brand's General Service
// Every), up to the brand's Follow-up Years from the sale date.
//
// The date range is on the follow-up date and opens on the current
// month; an overdue follow-up shows whatever the range; a search
// looks in every date.
//===============================================================

@Component(
{
    selector:'general-service-follow-ups',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageCanvasComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        SearchBoxComponent,
        ListTableComponent,
        PaginationComponent,
        DateRangeComponent,
        ToastComponent
    ],

    templateUrl:'./general-service-follow-ups.html',

    styleUrl:'../parts-documents/parts-documents.css'
})

export class GeneralServiceFollowUpsPage
implements OnInit
{
    private readonly ws = inject(WsService);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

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

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'45px', align:'center' },
        { header:'Follow-up', field:'NextText', width:'115px', align:'center' },
        { header:'Status', field:'StatusText', width:'125px', align:'center' },
        { header:'Customer', field:'CustomerText', width:'180px', align:'left' },
        { header:'Mobile', field:'Mobile', width:'125px', align:'center' },
        { header:'Bike', field:'BikeText', width:'140px', align:'left' },
        { header:'Chassis No', field:'ChassisNo', width:'155px', align:'left' },
        { header:'Sold On', field:'SaleText', width:'150px', align:'center' },
        { header:'Last Service', field:'LastText', width:'200px', align:'left' },
        { header:'Till', field:'UntilText', width:'115px', align:'center' }
    ];

    private all:
        any[] = [];

    rows:
        any[] = [];

    searchText =
        '';

    dateFrom:
        Date | null =
        currentMonthRange().from;

    dateTo:
        Date | null =
        currentMonthRange().to;

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    ngOnInit():
        void
    {
        this.loadList();
    }

    loadList():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.ws
            .getGeneralFollowUps()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.all = (rows ?? []).map(x => this.toRow(x));
                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The general service follow-ups could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private toRow(x: GeneralServiceFollowUp):
        any
    {
        const model =
            plainBikeName(x.ModelName).trim();

        const brand =
            String(x.BrandName ?? '').trim();

        return {
            ...x,
            NextText:wsDay(x.NextDate),
            // a bike not sold by us : its purchase date, when known
            SaleText:x.Outside ? `${wsDay(x.SaleDate) || 'Not known'} (outside)` : wsDay(x.SaleDate),
            UntilText:wsDay(x.FollowUpUntil),
            StatusText:x.Status === 'Overdue' ? `Overdue ${x.DaysLate} day${x.DaysLate === 1 ? '' : 's'}` : x.Status,
            CustomerText:plainCustomerName(x.CustomerName, x.Mobile),
            BikeText:brand && !model.toLowerCase().startsWith(brand.toLowerCase()) ? `${brand} ${model}`.trim() : model,
            LastText:x.LastGeneralDate
                ? `General ${wsDay(x.LastGeneralDate)}${x.LastJobCardNo ? ' · ' + x.LastJobCardNo : ''}`
                : `Schedule ended ${wsDay(x.ScheduleEndDate)}`
        };
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const range: DateRange =
            { from:this.dateFrom, to:this.dateTo };

        // a search looks in every date; an overdue follow-up is
        // shown whatever the range
        const matched =
            this.all.filter(x =>
                find
                    ? [x.CustomerText, x.Mobile, x.BikeText, x.ChassisNo, x.RegistrationNo, x.BranchName, x.LastJobCardNo]
                        .some(v => String(v ?? '').toLowerCase().includes(find))
                    : x.Status === 'Overdue' || inDateRange(x.NextDate, range));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.apply();
    }

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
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
}
