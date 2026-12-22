//===============================================================
// Tool Purchases & Disposals (Service Operations > Service Tools;
// owner 2026-12-14). Hand-written, NO Code Sync.
//
// Purchases : Draft -> Posted. Expensed lines : one Journal
//             Voucher ; lines with an asset group are capitalised
//             by Fixed Assets itself. The tools go into the Tool
//             Register.
// Disposals : Sale / Scrap / Write Off / Lost. A tool that is an
//             asset is disposed by Fixed Assets itself.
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
    ListTableColumn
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
    TOOL_PROCUREMENT_ICON,
    TOOL_PROCUREMENT_TITLE,
    ToolDisposal,
    ToolPurchase,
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


type ProcurementTab =
    'purchases' | 'disposals';

interface Option
{
    label:string;
    value:any;
}

interface PurchaseRow
    extends ToolPurchase
{
    DateText:string;
    SupplierNote:string;
    ItemsText:string;
    AmountText:string;
    AmountNote:string;
}

interface DisposalRow
    extends ToolDisposal
{
    DateText:string;
    ToolText:string;
    PriceText:string;
    RefText:string;
    Status:string;
}

const TABS:
    ControlTab[] =
[
    { id:'purchases', label:'Purchases' },
    { id:'disposals', label:'Disposals' }
];

const STATUS_ITEMS:
    Option[] =
[
    { label:'Draft', value:'Draft' },
    { label:'Posted', value:'Posted' }
];


@Component
({
    selector:'app-tool-procurement-list',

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
        ConfirmDialogComponent,
        ToastComponent
    ],

    templateUrl:'./tool-procurement-list.html',

    styleUrl:'./tool-procurement-list.css'
})
export class ToolProcurementList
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
        TOOL_PROCUREMENT_TITLE;

    readonly icon =
        TOOL_PROCUREMENT_ICON;

    readonly tabs =
        TABS;

    readonly statusItems =
        STATUS_ITEMS;

    tab:
        ProcurementTab =
        'purchases';

    centreItems:
        Option[] =
        [];

    branchId:
        number | null =
        null;

    selectedStatus:
        string | null =
        null;

    searchText =
        '';

    purchaseRows:
        PurchaseRow[] =
        [];

    disposalRows:
        DisposalRow[] =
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

    readonly disposalActions =
        { view:true, edit:false, delete:false };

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

    readonly purchaseColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Purchase No', field:'PurchaseNo', subField:'DateText', width:'160px', align:'left' },
        { header:'Supplier', field:'SupplierName', subField:'SupplierNote', align:'left' },
        { header:'Service Centre', field:'BranchName', width:'200px', align:'left', priority:2 },
        { header:'Tools', field:'ItemsText', width:'90px', align:'center' },
        { header:'Amount (Tk)', field:'AmountText', subField:'AmountNote', width:'190px', align:'right' },
        { header:'Status', field:'Status', type:'status', width:'120px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'140px', align:'center' }
    ];

    readonly disposalColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Disposal No', field:'DisposalNo', subField:'DateText', width:'160px', align:'left' },
        { header:'Tool', field:'ToolText', subField:'BranchName', align:'left' },
        { header:'Kind', field:'Kind', width:'120px', align:'center' },
        { header:'Qty', field:'Quantity', width:'80px', align:'center' },
        { header:'Price (Tk)', field:'PriceText', subField:'BuyerName', width:'170px', align:'right' },
        { header:'Booked', field:'RefText', width:'200px', align:'left', priority:2 },
        { header:'Actions', field:'actions', type:'actions', width:'110px', align:'center' }
    ];


    ngOnInit():
        void
    {
        if (String(this.route.snapshot.queryParamMap.get('tab') ?? '') === 'disposals')
        {
            this.tab =
                'disposals';
        }

        this.service
            .getProcurementSetup()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    setup =>
                    {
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

        const fail =
            (error: any):
                void =>
            {
                if (seq !== this.seq)
                {
                    return;
                }

                this.loading =
                    false;

                this.loadFailed =
                    true;

                this.purchaseRows =
                    [];

                this.disposalRows =
                    [];

                this.toast.error('Load Failed', messageOf(error, `The ${this.tab} could not be loaded.`));

                this.cdr.detectChanges();
            };

        if (this.tab === 'purchases')
        {
            this.service
                .getPurchases
                ({
                    search:this.searchText.trim(),
                    branchId:Number(this.branchId) || 0,
                    status:this.selectedStatus ?? '',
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

                            this.purchaseRows =
                                (list?.Items ?? []).map(x => this.toPurchaseRow(x));

                            this.totalRecords =
                                Number(list?.TotalRecords) || 0;

                            this.summaryItems =
                                (Number(list?.Drafts) || 0) + (Number(list?.Posted) || 0) === 0
                                    ? []
                                    :
                                    [
                                        { label:'Draft', value:String(list.Drafts ?? 0), tone:'' },
                                        { label:'Posted', value:String(list.Posted ?? 0), tone:'' },
                                        { label:'Posted Tk', value:amountText(list.PostedAmount), tone:'' }
                                    ];

                            this.loading =
                                false;

                            this.cdr.detectChanges();
                        },
                    error:fail
                });

            return;
        }

        this.service
            .getDisposals
            ({
                search:this.searchText.trim(),
                branchId:Number(this.branchId) || 0,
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

                        this.disposalRows =
                            (list?.Items ?? []).map(x => this.toDisposalRow(x));

                        this.totalRecords =
                            Number(list?.TotalRecords) || 0;

                        this.summaryItems =
                            this.totalRecords === 0
                                ? []
                                :
                                [
                                    { label:'Disposals', value:String(this.totalRecords), tone:'' },
                                    { label:'Sold For Tk', value:amountText(list.SaleAmount), tone:'' }
                                ];

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:fail
            });
    }

    private toPurchaseRow
    (
        x:
            ToolPurchase
    ):
        PurchaseRow
    {
        return {
            ...x,
            DateText:dateText(x.PurchaseDate),
            SupplierNote:x.BillNo ? `Bill ${x.BillNo}` : '',
            ItemsText:String(x.ItemCount || 0),
            AmountText:amountText(x.TotalAmount),
            AmountNote:x.CapitalAmount > 0 ? `${amountText(x.CapitalAmount)} capitalised` : 'Expensed'
        };
    }

    private toDisposalRow
    (
        x:
            ToolDisposal
    ):
        DisposalRow
    {
        return {
            ...x,
            DateText:dateText(x.DisposalDate),
            ToolText:`${x.ToolNo} · ${x.ToolName}`,
            PriceText:x.SalePrice > 0 ? amountText(x.SalePrice) : '-',
            Kind:x.Source === 'Count' ? 'Lost · count' : x.Kind,
            RefText:x.FaDisposalCode
                ? `Asset disposal ${x.FaDisposalCode}${x.JournalVoucherNo ? ' · ' + x.JournalVoucherNo : ''}`
                : (x.JournalVoucherNo ? `Voucher ${x.JournalVoucherNo}` : (x.Source === 'Count' ? 'No journal (expensed when bought)' : 'No voucher')),
            Status:'Posted'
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

    onTab
    (
        id:
            string
    ):
        void
    {
        this.tab =
            id === 'disposals' ? 'disposals' : 'purchases';

        this.searchText =
            '';

        this.currentPage =
            1;

        this.summaryItems =
            [];

        void this.router.navigate([], { relativeTo:this.route, queryParams:{ tab:this.tab === 'disposals' ? 'disposals' : null }, replaceUrl:true });

        this.loadItems();
    }

    onCentre(value: any): void { this.branchId = Number(value) || null; this.currentPage = 1; this.loadItems(); }

    onStatus(value: any): void { this.selectedStatus = value ? String(value) : null; this.currentPage = 1; this.loadItems(); }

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
    // Add / View / Edit / Delete
    //===========================================================

    add():
        void
    {
        void this.router.navigate([this.tab, 'add'], { relativeTo:this.route.parent, queryParams:{ branch:this.branchId || null } });
    }

    viewPurchase(row: ToolPurchase): void
    {
        void this.router.navigate(['purchases', 'view', row.PublicId], { relativeTo:this.route.parent });
    }

    editPurchase
    (
        row:
            ToolPurchase
    ):
        void
    {
        if (row.Status !== 'Draft')
        {
            this.toast.warning('Posted', `${row.PurchaseNo} is posted : open it and unpost it to change it.`);

            return;
        }

        void this.router.navigate(['purchases', 'edit', row.PublicId], { relativeTo:this.route.parent });
    }

    deletePurchase
    (
        row:
            ToolPurchase
    ):
        void
    {
        if (row.Status !== 'Draft')
        {
            this.toast.warning('Posted', `${row.PurchaseNo} is posted : unpost it before deleting.`);

            return;
        }

        this.confirmDialog.open
        (
            'Delete Purchase',
            `Delete the draft ${row.PurchaseNo}${row.SupplierName ? ' of ' + row.SupplierName : ''}?`,
            ():
                void =>
            {
                this.service
                    .deletePurchase(row.PublicId)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Delete Successful', `${row.PurchaseNo} deleted.`);

                                this.loadItems();
                            },
                        error:
                            error =>
                            {
                                this.toast.error('Delete Failed', messageOf(error, 'The purchase could not be deleted.'));
                            }
                    });
            }
        );
    }

    viewDisposal(row: ToolDisposal): void
    {
        // a count's short : the count, on its Journal tab
        if (row.Source === 'Count' && row.CountPublicId)
        {
            void this.router.navigate(['/service-operations/service-tools/tool-counts/view', row.CountPublicId], { queryParams:{ step:'journal' } });

            return;
        }

        void this.router.navigate(['disposals', 'view', row.PublicId], { relativeTo:this.route.parent });
    }
}
