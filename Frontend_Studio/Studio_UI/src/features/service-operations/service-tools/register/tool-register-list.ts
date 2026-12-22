//===============================================================
// Tool Register (Service Operations > Service Tools; owner
// 2026-12-13). Hand-written, NO Code Sync.
//
// Tools   : every tool, where it is and who answers for it.
//           Add / View / Edit open the tool form ; moving a tool
//           is changing its holder there (kept in its history).
// Holders : the tool room, the bays (with their technician) and
//           their toolboxes come by themselves ; extra toolboxes,
//           technicians' kits and shared pools are added here.
// Print   : the tools on screen (Print Engine; Excel there).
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
    ControlTabsComponent,
    ControlTab
}
from '../../../../shared/components/controls/control-tabs/control-tabs';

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
    OrbitLoaderComponent
}
from '../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    TOOL_REGISTER_ICON,
    TOOL_REGISTER_TITLE,
    TOOL_STATUSES,
    ToolAllocation,
    ToolHolder,
    ToolListItem,
    ToolSetup,
    ToolStock,
    amountText,
    dateText,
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


type RegisterTab =
    'tools' | 'holders' | 'allocations';

interface AllocationRow
    extends ToolAllocation
{
    DateText:string;
    MoveText:string;
    MoveNote:string;
    ToolsText:string;
    HandText:string;
    HandNote:string;
}

interface Option
{
    label:string;
    value:any;
    code?:string;
}

interface ToolRow
    extends ToolListItem
{
    NameNote:string;
    HolderNote:string;
    QtyText:string;
    CalibrationText:string;
    AssetText:string;
    AssetNote:string;
}

interface HolderRow
    extends ToolHolder
{
    NameNote:string;
    TypeNote:string;
    ToolsText:string;
    Status:string;
}

const TABS:
    ControlTab[] =
[
    { id:'tools', label:'Tools' },
    { id:'holders', label:'Holders' },
    { id:'allocations', label:'Allocations' }
];

// the status filter : the statuses and the calibration due list
const STATUS_ITEMS:
    Option[] =
[
    ...TOOL_STATUSES.map(s => ({ label:s, value:s })),
    { label:'Calibration due', value:'DUE' }
];


@Component
({
    selector:'app-tool-register-list',

    standalone:true,

    imports:
    [
        CommonModule,
        OrbitLoaderComponent,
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
        ConfirmDialogComponent,
        ToastComponent
    ],

    templateUrl:'./tool-register-list.html',

    styleUrl:'./tool-register-list.css'
})
export class ToolRegisterList
    implements OnInit, OnDestroy
{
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
        TOOL_REGISTER_TITLE;

    readonly icon =
        TOOL_REGISTER_ICON;

    readonly tabs =
        TABS;

    readonly statusItems =
        STATUS_ITEMS;

    tab:
        RegisterTab =
        'tools';

    setup:
        ToolSetup | null =
        null;

    centreItems:
        Option[] =
        [];

    holderItems:
        Option[] =
        [];

    branchId:
        number | null =
        null;

    holderId:
        number | null =
        null;

    selectedStatus:
        string | null =
        null;

    searchText =
        '';

    //-----------------------------------------------------------
    // Tools
    //-----------------------------------------------------------

    rows:
        ToolRow[] =
        [];

    totalRecords =
        0;

    currentPage =
        1;

    pageSize =
        10;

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

    private seq =
        0;

    //-----------------------------------------------------------
    // Holders
    //-----------------------------------------------------------

    holderRows:
        HolderRow[] =
        [];

    setupLoading =
        false;

    setupFailed =
        false;

    readonly holderActions =
        { view:true, edit:true, delete:false };

    readonly holderRowActions:
        ListTableRowAction[] =
    [
        {
            key:'tools',
            icon:'fas fa-screwdriver-wrench',
            title:'Tools'
        },
        {
            key:'delete',
            icon:'fas fa-trash-can',
            title:'Delete',
            visible:(row: HolderRow) => !row.IsSystem
        }
    ];

    //-----------------------------------------------------------
    // Allocations (owner 2026-12-18)
    //-----------------------------------------------------------

    allocRows:
        AllocationRow[] =
        [];

    allocTotal =
        0;

    allocPage =
        1;

    allocPageSize =
        10;

    allocLoading =
        false;

    allocFailed =
        false;

    private allocSeq =
        0;

    readonly allocActions =
        { view:true, edit:true, delete:false };

    readonly allocColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Allocation No', field:'AllocationNo', subField:'DateText', width:'170px', align:'left' },
        { header:'From → To', field:'MoveText', subField:'MoveNote', align:'left' },
        { header:'Tools', field:'ToolsText', width:'110px', align:'center' },
        { header:'Given By / Received By', field:'HandText', subField:'HandNote', width:'260px', align:'left', priority:2 },
        { header:'Actions', field:'actions', type:'actions', width:'110px', align:'center' }
    ];

    loadAllocations():
        void
    {
        const seq =
            ++this.allocSeq;

        this.allocLoading =
            true;

        this.allocFailed =
            false;

        this.cdr.detectChanges();

        this.service
            .getAllocations(this.searchText.trim(), Number(this.branchId) || 0, this.allocPage, this.allocPageSize)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    list =>
                    {
                        if (seq !== this.allocSeq)
                        {
                            return;
                        }

                        this.allocTotal =
                            Number(list?.TotalCount) || 0;

                        this.allocRows =
                            (list?.Items ?? []).map
                            (
                                a =>
                                ({
                                    ...a,
                                    DateText:dateText(a.AllocationDate),
                                    MoveText:`${a.FromHolderName} → ${a.ToHolderName}`,
                                    MoveNote:[a.BranchName, a.Remarks].filter(x => !!x).join(' · '),
                                    ToolsText:`${a.ToolCount}`,
                                    HandText:a.GivenBy || '-',
                                    HandNote:a.ReceivedBy ? `to ${a.ReceivedBy}` : ''
                                })
                            );

                        this.allocLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        if (seq !== this.allocSeq)
                        {
                            return;
                        }

                        this.allocLoading =
                            false;

                        this.allocFailed =
                            true;

                        this.toast.error('Load Failed', messageOf(error, 'The allocations could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }

    onAllocPage(page: number): void { this.allocPage = page; this.loadAllocations(); }

    onAllocPageSize(size: number): void { this.allocPageSize = size; this.allocPage = 1; this.loadAllocations(); }

    editAllocation
    (
        row:
            AllocationRow
    ):
        void
    {
        void this.router.navigate(['allocations', 'edit', row.PublicId], { relativeTo:this.route.parent });
    }

    viewAllocation
    (
        row:
            AllocationRow
    ):
        void
    {
        void this.router.navigate(['allocations', 'view', row.PublicId], { relativeTo:this.route.parent });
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
        rowHeight:48,
        headerHeight:36,
        footerHeight:56
    };

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Tool No', field:'ToolNo', subField:'Category', width:'150px', align:'left', sortable:true },
        { header:'Tool', field:'Name', subField:'NameNote', align:'left', sortable:true },
        { header:'Qty', field:'QtyText', width:'80px', align:'center', sortable:true },
        { header:'Holder', field:'HolderName', subField:'HolderNote', width:'230px', align:'left', sortable:true },
        { header:'Condition', field:'Condition', width:'110px', align:'center', sortable:true, priority:2 },
        { header:'Calibration', field:'CalibrationText', width:'140px', align:'center', sortable:true, priority:3 },
        { header:'Fixed Asset', field:'AssetText', subField:'AssetNote', width:'160px', align:'left', priority:3 },
        { header:'Status', field:'Status', type:'status', width:'130px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'140px', align:'center' }
    ];

    readonly holderColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Holder', field:'Name', subField:'NameNote', align:'left' },
        { header:'Type', field:'HolderTypeText', subField:'TypeNote', width:'190px', align:'left' },
        { header:'Answers For The Tools', field:'ResponsibleName', width:'230px', align:'left' },
        { header:'Tools', field:'ToolsText', width:'90px', align:'center' },
        { header:'Status', field:'Status', type:'status', width:'120px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'140px', align:'center' }
    ];


    ngOnInit():
        void
    {
        const tab =
            String(this.route.snapshot.queryParamMap.get('tab') ?? '');

        if (tab === 'holders' || tab === 'allocations')
        {
            this.tab =
                tab;
        }

        this.loadSetup();

        this.loadItems();

        if (this.tab === 'allocations')
        {
            this.loadAllocations();
        }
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
    // Setup : the centres and the holders
    //===========================================================

    loadSetup():
        void
    {
        this.setupLoading =
            true;

        this.setupFailed =
            false;

        this.cdr.detectChanges();

        this.service
            .getSetup()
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

                        this.buildHolders();

                        this.setupLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.setupLoading =
                            false;

                        this.setupFailed =
                            true;

                        if (this.tab === 'holders')
                        {
                            this.toast.error('Load Failed', messageOf(error, 'The holders could not be loaded.'));
                        }

                        this.cdr.detectChanges();
                    }
            });
    }

    private buildHolders():
        void
    {
        const holders =
            (this.setup?.Holders ?? [])
                .filter(h => !this.branchId || Number(h.BranchId) === Number(this.branchId));

        this.holderItems =
            holders
                .filter(h => h.IsActive)
                .map(h => ({ label:h.Name, value:Number(h.ToolHolderId), code:this.branchId ? h.HolderTypeText : `${h.HolderTypeText} · ${h.BranchName}` }));

        if (this.holderId && !this.holderItems.some(h => Number(h.value) === Number(this.holderId)))
        {
            this.holderId =
                null;
        }

        const text =
            this.searchText.trim().toLowerCase();

        this.holderRows =
            holders
                .filter
                (
                    h =>
                        !text
                        || h.Name.toLowerCase().includes(text)
                        || h.Code.toLowerCase().includes(text)
                        || (h.ResponsibleName ?? '').toLowerCase().includes(text)
                )
                .map(h => this.toHolderRow(h));
    }

    private toHolderRow
    (
        h:
            ToolHolder
    ):
        HolderRow
    {
        let note =
            h.Code;

        if (h.HolderType === 'POOL' && h.MemberBayNames)
        {
            note = `${h.Code} · ${h.MemberBayNames}`;
        }

        return {
            ...h,
            NameNote:note,
            TypeNote:this.branchId ? '' : h.BranchName,
            ToolsText:String(h.ToolCount || 0),
            Status:h.IsActive ? 'Active' : 'Inactive',
            ResponsibleName:h.ResponsibleName || (h.HolderType === 'BOX' && Number(h.WorkshopBayId) > 0 ? 'No technician yet' : '-')
        };
    }


    //===========================================================
    // Tools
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

        const due =
            this.selectedStatus === 'DUE';

        this.service
            .getList
            ({
                search:this.searchText.trim(),
                branchId:Number(this.branchId) || 0,
                holderId:Number(this.holderId) || 0,
                status:due ? '' : (this.selectedStatus ?? ''),
                due,
                sort:this.sortField,
                dir:this.sortDirection,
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

                        const total =
                            (Number(list?.InUse) || 0) + (Number(list?.UnderRepair) || 0) + (Number(list?.Lost) || 0) + (Number(list?.Retired) || 0);

                        this.summaryItems =
                            total === 0
                                ? []
                                :
                                [
                                    { label:'Total', value:String(total), tone:'' },
                                    { label:'In Use', value:String(list.InUse ?? 0), tone:'' },
                                    { label:'Under Repair', value:String(list.UnderRepair ?? 0), tone:'' },
                                    { label:'Lost', value:String(list.Lost ?? 0), tone:'' },
                                    { label:'Retired', value:String(list.Retired ?? 0), tone:'' },
                                    { label:'Calibration Due', value:String(list.Due ?? 0), tone:'' }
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

                        if (this.tab === 'tools')
                        {
                            this.toast.error('Load Failed', messageOf(error, 'The tools could not be loaded.'));
                        }

                        this.cdr.detectChanges();
                    }
            });
    }

    private toRow
    (
        x:
            ToolListItem
    ):
        ToolRow
    {
        const calibration =
            dateText(x.NextCalibrationDate);

        return {
            ...x,
            NameNote:x.TrackMode === 'SINGLE'
                ? (x.SerialNo ? `Serial ${x.SerialNo}` : 'Single tool')
                : 'Counted item',
            QtyText:String(x.Quantity ?? 0),
            HolderNote:[x.StoragePlace ? `At ${x.StoragePlace}` : '', x.ResponsibleName, this.branchId ? '' : x.BranchName].filter(s => !!s).join(' · '),
            CalibrationText:calibration ? (x.CalibrationDue ? `Due ${calibration}` : calibration) : '-',
            AssetText:x.AssetNo || '-',
            AssetNote:x.AssetNo ? `Book value ${amountText(x.BookValue)}` : ''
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

        if (this.tab === 'holders')
        {
            this.buildHolders();

            this.cdr.detectChanges();

            return;
        }

        if (this.tab === 'allocations')
        {
            if (this.searchTimer)
            {
                clearTimeout(this.searchTimer);
            }

            this.searchTimer =
                setTimeout(() => { this.allocPage = 1; this.loadAllocations(); }, 350);

            return;
        }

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

    onCentre
    (
        value:
            any
    ):
        void
    {
        this.branchId =
            Number(value) || null;

        this.buildHolders();

        this.currentPage =
            1;

        this.loadItems();

        if (this.tab === 'allocations')
        {
            this.allocPage = 1;

            this.loadAllocations();
        }
    }

    onHolder
    (
        value:
            any
    ):
        void
    {
        this.holderId =
            Number(value) || null;

        this.currentPage =
            1;

        this.loadItems();
    }

    onStatus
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
            ToolNo:'toolno',
            Name:'name',
            QtyText:'quantity',
            HolderName:'holder',
            Condition:'condition',
            CalibrationText:'calibration',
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

    onTab
    (
        id:
            string
    ):
        void
    {
        this.tab =
            id === 'holders' || id === 'allocations' ? id : 'tools';

        this.searchText =
            '';

        if (this.tab === 'holders')
        {
            this.buildHolders();
        }
        else if (this.tab === 'allocations')
        {
            this.allocPage = 1;

            this.loadAllocations();
        }
        else
        {
            this.loadItems();
        }

        void this.router.navigate([], { relativeTo:this.route, queryParams:{ tab:this.tab === 'tools' ? null : this.tab }, replaceUrl:true });

        this.cdr.detectChanges();
    }

    refresh():
        void
    {
        this.searchText =
            '';

        this.loadSetup();

        if (this.tab === 'tools')
        {
            this.currentPage =
                1;

            this.loadItems();
        }

        if (this.tab === 'allocations')
        {
            this.allocPage =
                1;

            this.loadAllocations();
        }
    }


    //===========================================================
    // Add / View / Edit / Delete
    //===========================================================

    add():
        void
    {
        if (this.tab === 'holders')
        {
            void this.router.navigate(['holders', 'add'], { relativeTo:this.route.parent, queryParams:{ branch:this.branchId || null } });

            return;
        }

        if (this.tab === 'allocations')
        {
            void this.router.navigate(['allocations', 'add'], { relativeTo:this.route.parent, queryParams:{ branch:this.branchId || null } });

            return;
        }

        void this.router.navigate(['add'], { relativeTo:this.route.parent, queryParams:{ branch:this.branchId || null, holder:this.holderId || null } });
    }

    view
    (
        row:
            ToolListItem
    ):
        void
    {
        void this.router.navigate(['view', row.PublicId], { relativeTo:this.route.parent });
    }

    edit
    (
        row:
            ToolListItem
    ):
        void
    {
        void this.router.navigate(['edit', row.PublicId], { relativeTo:this.route.parent });
    }

    delete
    (
        row:
            ToolRow
    ):
        void
    {
        this.confirmDialog.open
        (
            'Delete Tool',
            `Delete ${row.ToolNo} : ${row.Name}? Its history is kept.`,
            ():
                void =>
            {
                this.service
                    .delete(row.PublicId)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Delete Successful', `${row.ToolNo} deleted.`);

                                this.loadItems();

                                this.loadSetup();
                            },
                        error:
                            error =>
                            {
                                this.toast.error('Delete Failed', messageOf(error, 'The tool could not be deleted.'));
                            }
                    });
            }
        );
    }

    //-----------------------------------------------------------
    // the tools a holder has (pop up)
    //-----------------------------------------------------------

    toolsPop:
        HolderRow | null =
        null;

    toolsPopLines:
        ToolStock[] =
        [];

    toolsPopLoading =
        false;

    toolsPopFailed =
        false;

    private toolsPopSeq =
        0;

    get toolsPopQty():
        number
    {
        return this.toolsPopLines.reduce((s, l) => s + (Number(l.Quantity) || 0), 0);
    }

    openHolderTools
    (
        row:
            HolderRow
    ):
        void
    {
        const seq =
            ++this.toolsPopSeq;

        this.toolsPop =
            row;

        this.toolsPopLines =
            [];

        this.toolsPopLoading =
            true;

        this.toolsPopFailed =
            false;

        this.cdr.detectChanges();

        this.service
            .getAllocationStock(Number(row.BranchId) || 0, Number(row.ToolHolderId) || 0, true)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    lines =>
                    {
                        if (seq !== this.toolsPopSeq)
                        {
                            return;
                        }

                        this.toolsPopLines =
                            lines ?? [];

                        this.toolsPopLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        if (seq !== this.toolsPopSeq)
                        {
                            return;
                        }

                        this.toolsPopLoading =
                            false;

                        this.toolsPopFailed =
                            true;

                        this.cdr.detectChanges();
                    }
            });
    }

    closeHolderTools():
        void
    {
        this.toolsPopSeq++;

        this.toolsPop =
            null;

        this.cdr.detectChanges();
    }

    // the full register filtered by this holder
    openHolderInTools():
        void
    {
        const row =
            this.toolsPop;

        this.closeHolderTools();

        if (row)
        {
            this.holderId =
                Number(row.ToolHolderId) || null;

            this.onTab('tools');
        }
    }

    viewHolder
    (
        row:
            HolderRow
    ):
        void
    {
        void this.router.navigate(['holders', 'view', row.PublicId], { relativeTo:this.route.parent });
    }

    editHolder
    (
        row:
            HolderRow
    ):
        void
    {
        void this.router.navigate(['holders', 'edit', row.PublicId], { relativeTo:this.route.parent });
    }

    onHolderAction
    (
        event:
            ListTableRowActionEvent
    ):
        void
    {
        const row:
            HolderRow =
            event.row;

        // the tools this holder has : a pop up
        if (event.key === 'tools')
        {
            this.openHolderTools(row);

            return;
        }

        if (event.key !== 'delete' || row.IsSystem)
        {
            return;
        }

        this.confirmDialog.open
        (
            'Delete Holder',
            `Delete ${row.Name} (${row.HolderTypeText})?`,
            ():
                void =>
            {
                this.service
                    .deleteHolder(row.PublicId)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Delete Successful', `${row.Name} deleted.`);

                                this.loadSetup();
                            },
                        error:
                            error =>
                            {
                                this.toast.error('Delete Failed', messageOf(error, 'The holder could not be deleted.'));
                            }
                    });
            }
        );
    }


    //===========================================================
    // Print : the tools on screen
    //===========================================================

    print():
        void
    {
        if (this.tab === 'allocations')
        {
            this.toast.info('Print', 'Open an allocation to print its handover slip.');

            return;
        }

        if (this.setup && !this.setup.CanPrint)
        {
            this.toast.error('Not Allowed', `You do not have the "Print" permission on ${this.title}.`);

            return;
        }

        const due =
            this.selectedStatus === 'DUE';

        const token =
            saveServiceToolsPrintRequest
            ({
                search:this.searchText.trim(),
                branchId:Number(this.branchId) || 0,
                holderId:Number(this.holderId) || 0,
                status:due ? '' : (this.selectedStatus ?? ''),
                due,
                countId:''
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', SERVICE_TOOLS_PRINT_KEY, token],
                    {
                        queryParams:
                        {
                            doc:this.tab === 'holders' ? 'tool-holders' : 'tool-list',
                            orient:'landscape'
                        }
                    }
                )
            );

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print Failed', 'The browser blocked the print tab. Allow pop-ups for this site.');
        }
    }
}
