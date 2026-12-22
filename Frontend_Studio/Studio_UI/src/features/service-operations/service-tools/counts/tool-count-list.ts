//===============================================================
// Tool Counts (Service Operations > Service Tools; owner
// 2026-12-13). Hand-written, NO Code Sync.
//
// Every count : a periodic count of a holder / a whole service
// centre, or a bay HANDOVER (giver and receiver). The printed
// sheet is signed, then marked Signed here.
//===============================================================

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../shared/components/controls/control-tabs/control-tabs';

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
from '../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    SearchDropdownComponent
}
from '../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    SearchBoxComponent
}
from '../../../../shared/components/utilities/search-box/search-box';

import
{
    CommandCenterComponent
}
from '../../../../shared/components/utilities/command-center/command-center';

import
{
    ListTableComponent,
    ListTableColumn,
    ListTableRowAction,
    ListTableRowActionEvent
}
from '../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent,
    SummaryLineItem
}
from '../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../shared/components/controls/pagination/pagination';

import
{
    ConfirmDialogService
}
from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    ConfirmDialogComponent
}
from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ToastService
}
from '../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../shared/components/utilities/toast/toast';

import
{
    TOOL_COUNTS_ICON,
    TOOL_COUNTS_TITLE,
    ToolCountListItem,
    ToolCountSetup,
    dateText,
    isoDate,
    messageOf
}
from '../service-tools.model';

import
{
    ServiceToolsService
}
from '../service-tools.service';

import
{
    SERVICE_TOOLS_PRINT_KEY,
    saveServiceToolsPrintRequest
}
from '../service-tools.print';


interface Option
{
    label:string;
    value:any;
}

interface CountRow
    extends ToolCountListItem
{
    DateText:string;
    TypeText:string;
    WhatNote:string;
    PeopleText:string;
    ResultText:string;
    ResultNote:string;
    Status:string;
}

const TYPE_ITEMS:
    Option[] =
[
    { label:'Periodic', value:'PERIODIC' },
    { label:'Handover', value:'HANDOVER' }
];

const SIGNED_ITEMS:
    Option[] =
[
    { label:'Signed', value:'signed' },
    { label:'Not signed yet', value:'unsigned' }
];


@Component
({
    selector:'app-tool-count-list',

    standalone:true,

    imports:
    [
        CommonModule,
        ControlTabsComponent,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        SummaryLineComponent,
        PaginationComponent,
        ConfirmDialogComponent,
        ToastComponent
    ],

    templateUrl:'./tool-count-list.html',

    styleUrl:'./tool-count-list.css'
})
export class ToolCountList
    implements OnInit, OnDestroy
{
    // the toolbar's tab : the page's name, as on the other Service
    // Tools lists (owner 2026-12-19)
    readonly tabs:
        ControlTab[] =
        [{ id:'counts', label:'Tool Counts' }];

    readonly tab =
        'counts';

    private readonly service =
        inject(ServiceToolsService);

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

    readonly title =
        TOOL_COUNTS_TITLE;

    readonly icon =
        TOOL_COUNTS_ICON;

    readonly typeItems =
        TYPE_ITEMS;

    readonly signedItems =
        SIGNED_ITEMS;

    setup:
        ToolCountSetup | null =
        null;

    centreItems:
        Option[] =
        [];

    branchId:
        number | null =
        null;

    selectedType:
        string | null =
        null;

    selectedSigned:
        string | null =
        null;

    searchText =
        '';

    rows:
        CountRow[] =
        [];

    totalRecords =
        0;

    currentPage =
        1;

    pageSize =
        10;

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

    private seq =
        0;

    readonly actions =
        { view:true, edit:false, delete:false };

    readonly rowActions:
        ListTableRowAction[] =
    [
        {
            key:'print',
            icon:'fas fa-print',
            title:'Print the sheet'
        },
        {
            key:'signed',
            icon:'fas fa-signature',
            title:'The signed sheet came back : mark it Signed',
            visible:(row: CountRow) => !row.IsSigned
        }
    ];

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
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Count No', field:'CountNo', subField:'DateText', width:'160px', align:'left' },
        { header:'Type', field:'TypeText', width:'120px', align:'center' },
        { header:'Counted', field:'HolderName', subField:'WhatNote', align:'left' },
        { header:'Giver → Receiver', field:'PeopleText', width:'260px', align:'left', priority:2 },
        { header:'Result', field:'ResultText', subField:'ResultNote', width:'170px', align:'center' },
        { header:'Sheet', field:'Status', type:'status', width:'130px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'150px', align:'center' }
    ];


    ngOnInit():
        void
    {
        this.service
            .getCountSetup()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    setup =>
                    {
                        this.setup =
                            setup;

                        this.centreItems =
                            (setup?.Centres ?? []).map(c => ({ label:c.Name, value:Number(c.Id) }));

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
            .getCounts
            ({
                search:this.searchText.trim(),
                branchId:Number(this.branchId) || 0,
                type:this.selectedType ?? '',
                signed:this.selectedSigned ?? '',
                page:this.currentPage,
                pageSize:this.pageSize
            })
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

                        this.summaryItems =
                            this.totalRecords === 0 && !list?.Unsigned
                                ? []
                                :
                                [
                                    { label:'Counts', value:String(this.totalRecords), tone:'' },
                                    { label:'Not Signed Yet', value:String(list?.Unsigned ?? 0), tone:'' },
                                    { label:'With A Shortage', value:String(list?.WithShortage ?? 0), tone:'' }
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

                        this.toast.error('Load Failed', messageOf(error, 'The counts could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }

    private toRow
    (
        x:
            ToolCountListItem
    ):
        CountRow
    {
        const handover =
            x.CountType === 'HANDOVER';

        return {
            ...x,
            DateText:dateText(x.CountDate),
            TypeText:handover ? 'Handover' : 'Periodic',
            WhatNote:x.BranchName,
            PeopleText:handover ? `${x.GiverName} → ${x.ReceiverName}` : '-',
            ResultText:x.MissingQty > 0 ? `${x.MissingQty} short` : 'All found',
            ResultNote:`${x.LineCount} tool(s)${x.DamagedQty > 0 ? ' · ' + x.DamagedQty + ' damaged' : ''}`,
            Status:x.IsSigned ? 'Signed' : 'Not Signed'
        };
    }


    //===========================================================
    // Filters
    //===========================================================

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

    onCentre(value: any): void { this.branchId = Number(value) || null; this.currentPage = 1; this.loadItems(); }

    onType(value: any): void { this.selectedType = value ? String(value) : null; this.currentPage = 1; this.loadItems(); }

    onSigned(value: any): void { this.selectedSigned = value ? String(value) : null; this.currentPage = 1; this.loadItems(); }

    onPageChange(page: number): void { this.currentPage = page; this.loadItems(); }

    onPageSizeChange(size: number): void { this.pageSize = size; this.currentPage = 1; this.loadItems(); }

    refresh():
        void
    {
        this.searchText =
            '';

        this.currentPage =
            1;

        this.loadItems();
    }


    //===========================================================
    // Add / View / Print / Signed
    //===========================================================

    add():
        void
    {
        void this.router.navigate(['add'], { relativeTo:this.route.parent, queryParams:{ branch:this.branchId || null } });
    }

    view
    (
        row:
            ToolCountListItem
    ):
        void
    {
        void this.router.navigate(['view', row.PublicId], { relativeTo:this.route.parent });
    }

    onRowAction
    (
        event:
            ListTableRowActionEvent
    ):
        void
    {
        const row:
            CountRow =
            event.row;

        if (event.key === 'print')
        {
            this.printCount(row);

            return;
        }

        if (event.key === 'signed' && !row.IsSigned)
        {
            this.markSigned(row);
        }
    }

    printCount
    (
        row:
            ToolCountListItem
    ):
        void
    {
        if (this.setup && !this.setup.CanPrint)
        {
            this.toast.error('Not Allowed', `You do not have the "Print" permission on ${this.title}.`);

            return;
        }

        const token =
            saveServiceToolsPrintRequest
            ({
                search:'',
                branchId:0,
                holderId:0,
                status:'',
                due:false,
                countId:row.PublicId
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', SERVICE_TOOLS_PRINT_KEY, token],
                    {
                        queryParams:
                        {
                            doc:'tool-count'
                        }
                    }
                )
            );

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print Failed', 'The browser blocked the print tab. Allow pop-ups for this site.');
        }
    }

    private markSigned
    (
        row:
            CountRow
    ):
        void
    {
        if (this.setup && !this.setup.CanUpdate)
        {
            this.toast.error('Not Allowed', `You do not have the "Update" permission on ${this.title}.`);

            return;
        }

        this.confirmDialog.open
        (
            'Mark Signed',
            `Has the printed sheet of ${row.CountNo} come back signed${row.CountType === 'HANDOVER' ? ' by ' + row.GiverName + ' and ' + row.ReceiverName : ''}? It is marked signed today.`,
            ():
                void =>
            {
                this.service
                    .markSigned(row.PublicId, isoDate(new Date()))
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Update Successful', `${row.CountNo} marked signed.`);

                                this.loadItems();
                            },
                        error:
                            error =>
                            {
                                this.toast.error('Update Failed', messageOf(error, 'The count could not be marked signed.'));
                            }
                    });
            },
            'Mark Signed',
            'Cancel',
            'primary'
        );
    }
}
