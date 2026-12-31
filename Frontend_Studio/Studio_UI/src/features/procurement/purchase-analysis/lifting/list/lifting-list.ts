//===============================================================
// Lifting list (Procurement > Purchase Analysis; owner
// 2026-12-08). Hand-written, NO Code Sync. One page for the three
// types (route data pageType : MB / SP / AC).
//
// Liftings : one row per target year of a brand + distributor /
//            supplier (or a service centre) : the year's target,
//            the net purchases so far and the achievement. Add /
//            View / Edit open the form (the 12 months).
// Analysis : every lifting running in a month : the month and its
//            target year to that month against the actual, with
//            the same period last year.
// Print    : the tab on screen (Print Engine; Excel there).
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    DestroyRef,
    OnDestroy,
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
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    SearchDropdownComponent
}
from '../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    SearchBoxComponent
}
from '../../../../../shared/components/utilities/search-box/search-box';

import
{
    CommandCenterComponent
}
from '../../../../../shared/components/utilities/command-center/command-center';

import
{
    ListTableComponent,
    ListTableColumn
}
from '../../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent,
    SummaryLineItem
}
from '../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../shared/components/controls/pagination/pagination';

import
{
    WorkspaceArtComponent
}
from '../../../../../shared/components/layout/workspace-art/workspace-art';

import
{
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    ConfirmDialogService
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    ConfirmDialogComponent
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../../shared/components/utilities/toast/toast';

import
{
    HistoryDrawerComponent
}
from '../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    LIFTING_PAGE_ICONS,
    LIFTING_PAGE_TITLES,
    LiftingAnalysis,
    LiftingListItem,
    LiftingMeasure,
    LiftingPageType,
    LiftingSetup
}
from '../lifting.model';

import
{
    LiftingService
}
from '../lifting.service';

import
{
    LiftingAnalysisRow,
    LiftingAnalysisSection,
    LiftingFigures,
    achievementOf,
    amountText,
    analysisSections,
    barOf,
    growthOf,
    monthLabel,
    percentText,
    signedText,
    thisMonth,
    toMonthKey
}
from '../lifting.calc';

import
{
    LIFTING_PRINT_KEY,
    saveLiftingPrintRequest
}
from '../lifting.print';


type ListTab =
    'list' | 'analysis';

interface Option
{
    label:string;
    value:any;
}

// a list row : the item and the texts the table shows
interface ListRow
    extends LiftingListItem
{
    NameText:string;
    NameNote:string;
    TargetText:string;
    TargetNote:string;
    ActualText:string;
    ActualNote:string;
}

const LIST_TABS:
    ControlTab[] =
[
    { id:'list', label:'Liftings' },
    { id:'analysis', label:'Analysis' }
];

const MEASURE_TABS:
    ControlTab[] =
[
    { id:'qty', label:'Units' },
    { id:'amount', label:'Value (Tk)' }
];

const STATUS_ITEMS:
    Option[] =
[
    { label:'Running', value:'Running' },
    { label:'Upcoming', value:'Upcoming' },
    { label:'Closed', value:'Closed' }
];

export function liftingPageType
(
    route:
        ActivatedRoute
):
    LiftingPageType
{
    let r:
        ActivatedRoute | null =
        route;

    while (r)
    {
        const type =
            String(r.snapshot?.data?.['pageType'] ?? '').toUpperCase();

        if (type === 'MB' || type === 'SP' || type === 'AC')
        {
            return type;
        }

        r = r.parent;
    }

    return 'MB';
}


@Component
({
    selector:'app-lifting-list',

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
        SummaryLineComponent,
        PaginationComponent,
        WorkspaceArtComponent,
        OrbitLoaderComponent,
        ConfirmDialogComponent,
        ToastComponent,
        HistoryDrawerComponent
    ],

    templateUrl:'./lifting-list.html',

    styleUrl:'./lifting-list.css'
})
export class LiftingList
    implements OnInit, OnDestroy
{
    private readonly service =
        inject(LiftingService);

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly toast =
        inject(ToastService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly pageType:
        LiftingPageType =
        liftingPageType(this.route);

    readonly title =
        LIFTING_PAGE_TITLES[this.pageType];

    readonly icon =
        LIFTING_PAGE_ICONS[this.pageType];

    readonly subtitle =
        this.pageType === 'MB'
            ? 'Purchase target per brand and distributor, by the distributor\'s target year'
            : this.pageType === 'SP'
                ? 'Purchase target per brand and supplier, and per service centre, by target year'
                : 'Purchase target per brand and supplier, by target year';

    readonly tabs =
        LIST_TABS;

    readonly measureTabs =
        MEASURE_TABS;

    readonly statusItems =
        STATUS_ITEMS;

    readonly units =
        this.pageType === 'MB';

    tab:
        ListTab =
        'list';

    setup:
        LiftingSetup | null =
        null;

    //-----------------------------------------------------------
    // List
    //-----------------------------------------------------------

    rows:
        ListRow[] =
        [];

    totalRecords =
        0;

    currentPage =
        1;

    pageSize =
        10;

    searchText =
        '';

    selectedStatus:
        string | null =
        null;

    private sortField =
        '';

    private sortDirection:
        'asc' | 'desc' =
        'asc';

    loading =
        false;

    loadFailed =
        false;

    summaryItems:
        SummaryLineItem[] =
        [];

    private searchTimer:
        ReturnType<typeof setTimeout> | null =
        null;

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
        rowHeight:48,
        headerHeight:36,
        footerHeight:56
    };

    readonly columns:
        ListTableColumn[] =
    [
        {
            header:'#',
            field:'serial',
            type:'serial',
            width:'56px',
            align:'center'
        },
        {
            header:'Lifting No',
            field:'LiftingNo',
            subField:'TargetYearText',
            width:'220px',
            align:'left',
            sortable:true
        },
        {
            header:this.pageType === 'SP' ? 'Brand · Supplier / Centre' : (this.pageType === 'MB' ? 'Brand · Distributor' : 'Brand · Supplier'),
            field:'NameText',
            subField:'NameNote',
            align:'left',
            sortable:true
        },
        {
            header:'Year Target',
            field:'TargetText',
            subField:'TargetNote',
            width:'170px',
            align:'right',
            sortable:true
        },
        {
            header:'Actual To Date',
            field:'ActualText',
            subField:'ActualNote',
            width:'170px',
            align:'right',
            sortable:true
        },
        {
            header:'Achieved',
            field:'AchievementPct',
            type:'template',
            width:'150px',
            align:'center',
            sortable:true
        },
        {
            header:'Status',
            field:'Status',
            type:'status',
            width:'120px',
            align:'center',
            sortable:true
        },
        {
            header:'Actions',
            field:'actions',
            type:'actions',
            width:'140px',
            align:'center'
        }
    ];

    //-----------------------------------------------------------
    // Analysis
    //-----------------------------------------------------------

    measure:
        LiftingMeasure =
        this.pageType === 'MB' ? 'qty' : 'amount';

    monthStart =
        thisMonth();

    // false until the API has answered once : it picks the month
    // to open on (this month, else the nearest one a lifting runs
    // in)
    private monthKnown =
        false;

    monthItems:
        Option[] =
        [];

    analysis:
        LiftingAnalysis | null =
        null;

    sections:
        LiftingAnalysisSection[] =
        [];

    analysisLoading =
        false;

    analysisError =
        '';

    // liftings opened to their model / segment lines
    private readonly opened =
        new Set<string>();

    private seq =
        0;

    // template helpers
    readonly amountText =
        amountText;

    readonly signedText =
        signedText;

    readonly percentText =
        percentText;

    readonly barOf =
        barOf;


    ngOnInit():
        void
    {
        this.service
            .getSetup(this.pageType)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    setup =>
                    {
                        this.setup =
                            setup;

                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        // the list answers for itself
                    }
            });

        this.loadItems();
    }


    ngOnDestroy():
        void
    {
        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
        }
    }


    //===========================================================
    // List
    //===========================================================

    loadItems():
        void
    {
        const seq =
            ++this.seq;

        this.loading =
            true;

        this.loadFailed =
            false;

        this.cdr.detectChanges();

        this.service
            .getList
            (
                this.pageType,
                {
                    search:this.searchText.trim(),
                    status:this.selectedStatus ?? '',
                    sort:this.sortField,
                    dir:this.sortDirection,
                    page:this.currentPage,
                    pageSize:this.pageSize
                }
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    list =>
                    {
                        if (seq !== this.seq)
                        {
                            return;
                        }

                        this.rows =
                            (list?.Items ?? []).map(x => this.toRow(x));

                        this.totalRecords =
                            Number(list?.TotalRecords) || 0;

                        const total =
                            (Number(list?.Running) || 0) + (Number(list?.Upcoming) || 0) + (Number(list?.Closed) || 0);

                        this.summaryItems =
                            total === 0
                                ? []
                                :
                                [
                                    { label:'Total', value:String(total), tone:'' },
                                    { label:'Running', value:String(list.Running ?? 0), tone:'ok' },
                                    { label:'Upcoming', value:String(list.Upcoming ?? 0), tone:'' },
                                    { label:'Closed', value:String(list.Closed ?? 0), tone:'' }
                                ];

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

                        this.loading =
                            false;

                        this.loadFailed =
                            true;

                        this.rows =
                            [];

                        this.toast.error('Load Failed', this.messageOf(error, 'The liftings could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }


    private toRow
    (
        x:
            LiftingListItem
    ):
        ListRow
    {
        const centre =
            x.TargetKind === 'CENTRE';

        const upcoming =
            x.Status === 'Upcoming';

        return {
            ...x,
            NameText:centre ? x.BranchName : x.BrandName,
            NameNote:centre
                ? 'Service centre'
                : (x.SupplierName || x.SupplierCode || ''),
            TargetText:this.units
                ? `${amountText(x.TargetQty)} units`
                : `Tk ${amountText(x.TargetAmount)}`,
            TargetNote:'',
            ActualText:upcoming
                ? '-'
                : (this.units ? `${amountText(x.ActualQty)} units` : `Tk ${amountText(x.ActualAmount)}`),
            ActualNote:upcoming
                ? `Starts ${monthLabel(x.StartMonth)}`
                : `of ${this.units ? amountText(x.ToDateTargetQty) + ' units' : 'Tk ' + amountText(x.ToDateTargetAmount)} to date`
        };
    }


    private messageOf
    (
        error:
            any,
        fallback:
            string
    ):
        string
    {
        // no answer at all : the API is down / restarting
        if (error?.status === 0)
        {
            return 'The server cannot be reached. Check that the API is running, then reload the page.';
        }

        const body =
            error?.error;

        if (typeof body === 'string' && body.trim())
        {
            return body;
        }

        return body?.message || body?.title || fallback;
    }


    onSearch
    (
        value:
            string
    ):
        void
    {
        this.searchText =
            value ?? '';

        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
        }

        this.searchTimer =
            setTimeout
            (
                () =>
                {
                    this.currentPage =
                        1;

                    this.loadItems();
                },
                350
            );
    }


    onStatusFilterChange
    (
        value:
            any
    ):
        void
    {
        this.selectedStatus =
            value ? String(value) : null;

        this.currentPage =
            1;

        this.loadItems();
    }


    onSort
    (
        event:
        {
            field:string;
            direction:'asc' | 'desc';
        }
    ):
        void
    {
        const map:
            Record<string, string> =
        {
            LiftingNo:'liftingno',
            NameText:'name',
            TargetText:this.units ? 'targetqty' : 'targetamount',
            ActualText:this.units ? 'actualqty' : 'actualamount',
            AchievementPct:'achievementpct',
            Status:'status'
        };

        this.sortField =
            map[event.field] ?? '';

        this.sortDirection =
            event.direction === 'desc' ? 'desc' : 'asc';

        this.currentPage =
            1;

        this.loadItems();
    }


    onPageChange
    (
        page:
            number
    ):
        void
    {
        this.currentPage =
            page;

        this.loadItems();
    }


    onPageSizeChange
    (
        size:
            number
    ):
        void
    {
        this.pageSize =
            size;

        this.currentPage =
            1;

        this.loadItems();
    }


    refresh():
        void
    {
        if (this.tab === 'analysis')
        {
            this.loadAnalysis();

            return;
        }

        this.searchText =
            '';

        this.selectedStatus =
            null;

        this.currentPage =
            1;

        this.loadItems();
    }


    //===========================================================
    // Add / View / Edit / Delete
    //===========================================================

    add():
        void
    {
        void this.router.navigate(['add'], { relativeTo:this.route.parent });
    }


    view
    (
        row:
            LiftingListItem
    ):
        void
    {
        void this.router.navigate(['view', row.PublicId], { relativeTo:this.route.parent });
    }


    edit
    (
        row:
            LiftingListItem
    ):
        void
    {
        // a Closed target year is locked (the API refuses too)
        if (row.Status === 'Closed')
        {
            this.toast.info('Closed Target Year', `${row.LiftingNo} is Closed : a closed target year cannot be changed.`);

            return;
        }

        void this.router.navigate(['edit', row.PublicId], { relativeTo:this.route.parent });
    }


    delete
    (
        row:
            ListRow
    ):
        void
    {
        if (row.Status === 'Closed')
        {
            this.toast.info('Closed Target Year', `${row.LiftingNo} is Closed : a closed target year cannot be deleted.`);

            return;
        }

        this.confirmDialog.open
        (
            'Delete Lifting',
            `Delete ${row.LiftingNo} : ${row.NameText}, ${row.TargetYearText}? Its targets go too (the history is kept).`,
            ():
                void =>
            {
                this.service
                    .delete(this.pageType, row.PublicId)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Delete Successful', `${row.LiftingNo} deleted.`);

                                this.loadItems();
                            },
                        error:
                            error =>
                            {
                                this.toast.error('Delete Failed', this.messageOf(error, 'The lifting could not be deleted.'));
                            }
                    });
            }
        );
    }


    //===========================================================
    // Restore and History (the command bar, as on every list)
    //===========================================================

    restore():
        void
    {
        this.confirmDialog.open
        (
            'Restore Lifting',
            'Restore the most recently deleted lifting ?',
            ():
                void =>
            {
                this.service
                    .restore(this.pageType)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            answer =>
                            {
                                this.toast.success('Restore Successful', `${answer?.code ?? answer?.Code ?? 'The lifting'} has been restored.`);

                                if (this.tab === 'analysis')
                                {
                                    this.loadAnalysis();

                                    return;
                                }

                                this.loadItems();
                            },
                        error:
                            error =>
                            {
                                if (error?.status === 404)
                                {
                                    this.toast.info('No Data to Restore', 'There is no deleted lifting to restore.');

                                    return;
                                }

                                this.toast.error('Restore Failed', this.messageOf(error, 'The lifting could not be restored.'));
                            }
                    });
            },
            'Restore',
            'Cancel',
            'primary'
        );
    }


    historyOpened =
        false;

    historyItems:
        any[] = [];

    get historyTitle():
        string
    {
        return `${this.title} \u00B7 History`;
    }


    openHistory():
        void
    {
        this.service
            .history(this.pageType)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    list =>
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
                error:
                    error =>
                    {
                        this.toast.error('History Failed', this.messageOf(error, 'The history could not be loaded.'));
                    }
            });
    }


    closeHistory():
        void
    {
        this.historyOpened = false;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Tabs
    //===========================================================

    onTab
    (
        id:
            string
    ):
        void
    {
        this.tab =
            id === 'analysis' ? 'analysis' : 'list';

        if (this.tab === 'analysis' && !this.analysis)
        {
            this.loadAnalysis();
        }

        this.cdr.detectChanges();
    }


    //===========================================================
    // Analysis
    //===========================================================

    loadAnalysis():
        void
    {
        this.analysisLoading =
            true;

        this.analysisError =
            '';

        this.cdr.detectChanges();

        this.service
            .getAnalysis(this.pageType, this.monthKnown ? this.monthStart : '')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    analysis =>
                    {
                        this.analysis =
                            analysis;

                        this.monthStart =
                            toMonthKey(analysis?.MonthStart) || this.monthStart;

                        this.monthKnown =
                            true;

                        this.monthItems =
                            (analysis?.Months ?? []).map
                            (
                                m =>
                                ({
                                    label:m.Label,
                                    value:toMonthKey(m.MonthStart)
                                })
                            );

                        this.refreshSections();

                        this.analysisLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.analysisLoading =
                            false;

                        this.analysisError =
                            this.messageOf(error, 'The analysis could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }


    private refreshSections():
        void
    {
        this.sections =
            analysisSections(this.analysis, this.measure);
    }


    onMonth
    (
        value:
            any
    ):
        void
    {
        const key =
            toMonthKey(String(value ?? ''));

        if (!key || key === this.monthStart)
        {
            return;
        }

        this.monthStart =
            key;

        this.loadAnalysis();
    }


    onMeasure
    (
        id:
            string
    ):
        void
    {
        this.measure =
            id === 'amount' || !this.units ? 'amount' : 'qty';

        this.refreshSections();

        this.cdr.detectChanges();
    }


    sectionHead
    (
        section:
            LiftingAnalysisSection
    ):
        string
    {
        return section.kind === 'BRAND' && this.units
            ? 'Brand · Distributor'
            : section.head;
    }


    isOpen
    (
        key:
            string
    ):
        boolean
    {
        return this.opened.has(key);
    }


    toggle
    (
        key:
            string
    ):
        void
    {
        if (this.opened.has(key))
        {
            this.opened.delete(key);
        }
        else
        {
            this.opened.add(key);
        }

        this.cdr.detectChanges();
    }


    openLifting
    (
        row:
            LiftingAnalysisRow
    ):
        void
    {
        if (row.publicId)
        {
            void this.router.navigate(['view', row.publicId], { relativeTo:this.route.parent });
        }
    }


    pct
    (
        f:
            LiftingFigures
    ):
        number | null
    {
        return achievementOf(f.target, f.actual);
    }


    growth
    (
        f:
            LiftingFigures
    ):
        number | null
    {
        return growthOf(f.actual, f.lastYear);
    }


    devClass
    (
        f:
            LiftingFigures
    ):
        string
    {
        const d =
            f.actual - f.target;

        return d > 0 ? 'lf-up' : d < 0 ? 'lf-down' : '';
    }


    get unitLabel():
        string
    {
        return this.measure === 'qty' ? 'units' : 'Tk';
    }


    get monthText():
        string
    {
        return monthLabel(this.monthStart);
    }


    //===========================================================
    // Print : the tab on screen (Print Viewer, new tab)
    //===========================================================

    print():
        void
    {
        if (this.setup && !this.setup.CanPrint)
        {
            this.toast.error('Not Allowed', `You do not have the "Print" permission on ${this.title}.`);

            return;
        }

        const doc =
            this.tab === 'analysis' ? 'lifting-analysis' : 'lifting-list';

        const token =
            saveLiftingPrintRequest
            ({
                pageType:this.pageType,
                search:this.searchText.trim(),
                status:this.selectedStatus ?? '',
                monthStart:this.monthStart,
                measure:this.measure,
                publicId:''
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', LIFTING_PRINT_KEY, token],
                    {
                        queryParams:
                        {
                            doc,
                            orient:'landscape'
                        }
                    }
                )
            );

        // Not "noopener" : the new tab keeps this session's login
        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print Failed', 'The browser blocked the print tab. Allow pop-ups for this site.');
        }
    }
}
