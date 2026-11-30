//===============================================================
// Used Bikes : list (hand-written page; owner 2026-11-26)
//
// Registered bikes taken back from In-House EMI customers on a
// Sales Return - MB. Kept apart from the regular stock. The panel
// of a bike keeps its make-ready costs (entry by entry, each one
// posted at once) and its resale price.
//===============================================================

//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    OnInit,
    inject
}
from '@angular/core';

import
{
    concatMap,
    from,
    tap,
    toArray
}
from 'rxjs';

import
{
    CommonModule
}
from '@angular/common';

import
{
    HttpErrorResponse
}
from '@angular/common/http';

import
{
    AddUsedBikeCost,
    UsedBikeAccount,
    UsedBikeCost,
    UsedBikeRow
}
from '../../../models/used-bikes.model';

import
{
    ActivatedRoute
}
from '@angular/router';

import
{
    UsedBikesService
}
from '../../../services/used-bikes.service';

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
    ListTableColumn,
    ListTableRowAction,
    ListTableRowActionEvent
}
from '../../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent
}
from '../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../shared/components/controls/pagination/pagination';

import
{
    HistoryDrawerComponent
}
from '../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    ProgressDialogComponent
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    ProgressRunner
}
from '../../../../../shared/components/utilities/progress-dialog/progress-runner';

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
    TextboxComponent
}
from '../../../../../shared/components/controls/textbox/textbox';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    ConfirmDialogComponent
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';


//===============================================================
// Row with display texts
//===============================================================

type BikeRow =
    UsedBikeRow
    &
    {
        DateText:string;
        BikeSub:string;
        TakeBackText:string;
        MakeReadyText:string;
        TotalText:string;
        PriceText:string;
        StatusText:string;
    };

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Whole taka (owner : no paisa)
const taka =
    (value: number): string =>
        Math.round(Number(value) || 0).toLocaleString('en-IN');

@Component(
{
    selector:'used-bikes-list',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        SummaryLineComponent,
        ProgressDialogComponent,
        ToastComponent,
        TextboxComponent,
        ControlTabsComponent,
        ConfirmDialogComponent
    ],
    templateUrl:'./used-bikes-list.html',
    styleUrl:'./used-bikes-list.css'
})
export class UsedBikesList
    implements OnInit
{
    private readonly service =
        inject(UsedBikesService);

    // Owner 2026-11-28 : one list, two pages (the route says which)
    //   Inventory - Used Bikes          : view only, no money, the
    //                                     sold bikes too
    //   Pricing & Costing - Used Bikes  : the same bikes with their
    //                                     costs and price (Add cost,
    //                                     Pricing on a bike in stock;
    //                                     a sold bike is view only)
    readonly pricing =
        inject(ActivatedRoute).snapshot.data['ubMode'] === 'pricing'
        || inject(ActivatedRoute).parent?.snapshot.data['ubMode'] === 'pricing';

    readonly pageTitle =
        this.pricing ? 'Pricing & Costing - Used Bikes' : 'Inventory - Used Bikes';

    readonly pageSubtitle =
        this.pricing
            ? 'Make-ready costs and the resale price of the used bikes'
            : 'Bikes taken back from customers : kept apart from the regular stock';

    readonly pageIcon =
        this.pricing ? 'fas fa-tags' : 'fas fa-motorcycle';

    private readonly toast =
        inject(ToastService);

    private readonly confirm =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    loading = false;

    loadFailed = false;

    // Core business rule : the working branch does not run Resale &
    // Exchange (the message; no bikes are listed)
    blockMessage = '';

    rows: BikeRow[] = [];

    accounts: UsedBikeAccount[] = [];

    filteredRows: BikeRow[] = [];

    pagedRows: BikeRow[] = [];

    searchText = '';

    priceFilter = 'all';

    currentPage = 1;

    pageSize = 10;

    readonly tabs: ControlTab[] =
        this.pricing
            ?
            [
                { id:'all', label:'All' },
                { id:'priced', label:'Priced' },
                { id:'unpriced', label:'No Price Yet' },
                { id:'sold', label:'Sold' }
            ]
            :
            [
                { id:'all', label:'All' },
                { id:'instock', label:'In Stock' },
                { id:'sold', label:'Sold' }
            ];

    readonly canvasConfig: PageCanvasConfig =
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

    readonly columns: ListTableColumn[] =
        this.pricing
            ? this.pricingColumns()
            : this.inventoryColumns();

    // Inventory : no money (owner 2026-11-28)
    private inventoryColumns(): ListTableColumn[]
    {
        return [
            { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
            { header:'Chassis No', field:'ChassisNo', subField:'BikeSub', width:'230px', align:'left', sortable:true },
            { header:'Model', field:'ProductName', width:'250px', align:'left', sortable:true },
            { header:'Came From', field:'CustomerName', subField:'TakeBackReturnNo', width:'240px', align:'left', sortable:true, priority:2 },
            { header:'Date', field:'DateText', width:'120px', align:'center', sortable:true, priority:3 },
            { header:'Branch', field:'BranchName', width:'220px', align:'left', sortable:true, priority:3 },
            { header:'Status', field:'StatusText', width:'110px', align:'center', sortable:true },
            { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
        ];
    }

    private pricingColumns(): ListTableColumn[]
    {
        return [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Chassis No', field:'ChassisNo', subField:'BikeSub', width:'210px', align:'left', sortable:true },
        { header:'Model', field:'ProductName', width:'220px', align:'left', sortable:true },
        { header:'Came From', field:'CustomerName', subField:'TakeBackReturnNo', width:'220px', align:'left', sortable:true, priority:2 },
        { header:'Date', field:'DateText', width:'110px', align:'center', sortable:true, priority:3 },
        { header:'Value In (Tk)', field:'TakeBackText', width:'125px', align:'right', sortable:true },
        { header:'Make-ready (Tk)', field:'MakeReadyText', width:'125px', align:'right', sortable:true },
        { header:'Total Cost (Tk)', field:'TotalText', width:'125px', align:'right', sortable:true },
        { header:'Resale Price (Tk)', field:'PriceText', width:'135px', align:'right', sortable:true },
        { header:'Status', field:'StatusText', width:'95px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'140px', align:'center' }
        ];
    }

    readonly rowActions: ListTableRowAction[] =
        this.pricing
            ?
            [
                { key:'cost', icon:'fas fa-screwdriver-wrench', title:'Add cost', tone:'primary', visible:(r: BikeRow) => r.Status !== 'Sold' },
                { key:'price', icon:'fas fa-tag', title:'Pricing', tone:'primary', visible:(r: BikeRow) => r.Status !== 'Sold' },
                { key:'history', icon:'fas fa-clock-rotate-left', title:'History', tone:'default' }
            ]
            :
            [
                { key:'history', icon:'fas fa-clock-rotate-left', title:'History', tone:'default' }
            ];

    readonly tableActions =
        { view:false, edit:false, delete:false };

    //===========================================================
    // Helpers
    //===========================================================

    money(value: number): string
    {
        return taka(value);
    }

    private dateText(value: string): string
    {
        if (!/^\d{4}-\d{2}-\d{2}/.test(value || ''))
        {
            return value ? value : '-';
        }

        return `${value.substring(8, 10)}-${MONTHS[Number(value.substring(5, 7)) - 1]}-${value.substring(0, 4)}`;
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message
            || (typeof e?.error === 'string' ? e.error : '')
            || fallback;
    }

    private amountOf(textValue: string): number
    {
        const amount =
            Number(String(textValue ?? '').replace(/,/g, '').trim());

        return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
    }

    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        this.load();
    }

    refresh(): void
    {
        this.load();
    }

    private load(): void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .getPage(true)
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.loading = false;

                        this.blockMessage = page.BlockMessage;

                        this.accounts = page.Accounts;

                        this.rows =
                            page.Bikes.map
                            (
                                x =>
                                ({
                                    ...x,
                                    DateText:this.dateText(x.TakeBackDate),
                                    BikeSub:[x.EngineNo ? `Engine ${x.EngineNo}` : '', this.pricing ? x.BranchName : ''].filter(v => v.length > 0).join(' · '),
                                    StatusText:x.Status === 'Sold' ? 'Sold' : 'In Stock',
                                    TakeBackText:taka(x.TakeBackValue),
                                    MakeReadyText:taka(x.MakeReadyCost),
                                    TotalText:taka(x.TotalCost),
                                    PriceText:x.ResalePrice > 0 ? taka(x.ResalePrice) : '-'
                                })
                            );

                        // The open panel follows the fresh figures
                        if (this.editRow)
                        {
                            const openId = this.editRow.UsedBikeId;

                            this.editRow = this.rows.find(x => x.UsedBikeId === openId) ?? null;
                        }

                        this.applyFilters();
                    },
                error:
                    error =>
                    {
                        this.loading = false;
                        this.loadFailed = true;
                        this.applyFilters();
                        this.toast.error('Load Failed', this.errorText(error, 'The used bikes could not be loaded.'));
                    }
            });
    }

    //===========================================================
    // Filters, paging, sort
    //===========================================================

    get totalRecords(): number
    {
        return this.filteredRows.length;
    }

    private applyFilters(): void
    {
        const text = this.searchText.trim().toLowerCase();

        this.filteredRows =
            this.rows
                .filter
                (
                    x =>
                        this.priceFilter === 'all'
                        || (this.priceFilter === 'priced' && x.ResalePrice > 0 && x.Status !== 'Sold')
                        || (this.priceFilter === 'unpriced' && !(x.ResalePrice > 0) && x.Status !== 'Sold')
                        || (this.priceFilter === 'instock' && x.Status !== 'Sold')
                        || (this.priceFilter === 'sold' && x.Status === 'Sold')
                )
                .filter
                (
                    x =>
                        !text
                        ||
                        [x.ChassisNo, x.EngineNo, x.ProductName, x.ProductCode, x.CustomerName, x.TakeBackReturnNo, x.BranchName]
                            .some(v => String(v ?? '').toLowerCase().includes(text))
                );

        const pages = Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        this.paginate();
    }

    private paginate(): void
    {
        const start = (this.currentPage - 1) * this.pageSize;

        this.pagedRows = this.filteredRows.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onSearch(text: string): void
    {
        this.searchText = text ?? '';
        this.currentPage = 1;
        this.applyFilters();
    }

    onTabChange(value: string): void
    {
        this.priceFilter = String(value || 'all');
        this.currentPage = 1;
        this.applyFilters();
    }

    onPageChange(page: number): void
    {
        this.currentPage = page;
        this.paginate();
    }

    onPageSizeChange(size: number): void
    {
        this.pageSize = size;
        this.currentPage = 1;
        this.paginate();
    }

    onSort(event: { field:string; direction:'asc' | 'desc' }): void
    {
        const raw: Record<string, string> =
        {
            DateText:'TakeBackDate',
            TakeBackText:'TakeBackValue',
            MakeReadyText:'MakeReadyCost',
            TotalText:'TotalCost',
            PriceText:'ResalePrice'
        };

        const field = raw[event.field] ?? event.field;

        const direction = event.direction === 'asc' ? 1 : -1;

        this.filteredRows =
            [...this.filteredRows].sort
            (
                (a: any, b: any) =>
                    typeof a[field] === 'number' && typeof b[field] === 'number'
                        ? (a[field] - b[field]) * direction
                        : String(a[field] ?? '').localeCompare(String(b[field] ?? ''), undefined, { numeric:true }) * direction
            );

        this.paginate();
    }

    onRowAction(event: ListTableRowActionEvent): void
    {
        const row = event.row as BikeRow;

        switch (event.key)
        {
            case 'cost':
                this.openEdit(row);
                break;

            case 'price':
                this.openPrice(row);
                break;

            case 'history':
                this.showHistory(row);
                break;
        }
    }

    //===========================================================
    // The bike's panel : make-ready costs and resale price
    //===========================================================

    editRow: BikeRow | null = null;

    costs: UsedBikeCost[] = [];

    costsLoading = false;

    costAmountText = '';

    costNote = '';

    costRemarks = '';

    // The entry being changed (null = a new one is typed)
    costEditing: UsedBikeCost | null = null;

    editPriceText = '';

    editError = '';

    get editCost(): number
    {
        return this.costsLoading
            ? (this.editRow?.MakeReadyCost ?? 0)
            : this.costs.reduce((sum, x) => sum + x.Amount, 0);
    }

    get editPrice(): number
    {
        return this.amountOf(this.editPriceText);
    }

    get editTotal(): number
    {
        return (this.editRow?.TakeBackValue ?? 0) + this.editCost;
    }

    get editProfit(): number
    {
        return this.editPrice - this.editTotal;
    }

    costDate(value: string): string
    {
        return this.dateText(value);
    }

    private openEdit(row: BikeRow): void
    {
        this.editRow = row;
        this.costs = [];
        this.costAmountText = '';
        this.costNote = '';
        this.costRemarks = '';
        this.costEditing = null;
        this.pending = [];
        this.editError = '';
        this.loadCosts(row.UsedBikeId);
    }

    // Pricing : its own small panel (owner 2026-11-27) - the resale
    // price of the bike, changed until the bike is sold
    priceRow: BikeRow | null = null;

    get priceTotal(): number
    {
        return (this.priceRow?.TakeBackValue ?? 0) + (this.priceRow?.MakeReadyCost ?? 0);
    }

    get priceProfit(): number
    {
        return this.editPrice - this.priceTotal;
    }

    private openPrice(row: BikeRow): void
    {
        this.priceRow = row;
        this.editPriceText = row.ResalePrice > 0 ? String(Math.round(row.ResalePrice)) : '';
        this.editError = '';
        this.cdr.detectChanges();
    }

    closePrice(): void
    {
        this.priceRow = null;
        this.cdr.detectChanges();
    }

    // One line, first letter a capital (owner 2026-11-27 : Spent On
    // and Short Note)
    private capital(value: string | null | undefined): string
    {
        const text = (value ?? '').replace(/\s+/g, ' ').trim();

        return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
    }

    // The short note typed on a row : first letter a capital as it
    // is typed (the cursor stays where it is)
    liveCapital(event: Event): void
    {
        const input = event.target as HTMLInputElement;

        const first = input.value.charAt(0);

        const upper = first.toUpperCase();

        if (first && upper !== first && upper.length === 1)
        {
            const start = input.selectionStart;

            const end = input.selectionEnd;

            input.value = upper + input.value.slice(1);

            input.setSelectionRange(start, end);
        }
    }

    onCostRemarks(value: string | number): void
    {
        this.costRemarks = String(value ?? '');
        this.editError = '';
    }

    // The short note of a line, typed on the line itself : kept at
    // once (nothing is posted - it is not in the journal)
    saveRemarks(cost: UsedBikeCost, value: string): void
    {
        const remarks = this.capital(value);

        if (remarks === cost.Remarks)
        {
            return;
        }

        this.service
            .updateCost(
                cost.UsedBikeCostId,
                {
                    Amount:cost.Amount,
                    Note:cost.Note,
                    Remarks:remarks
                })
            .subscribe
            ({
                next:
                    () =>
                    {
                        cost.Remarks = remarks;
                        this.editError = '';
                        this.toast.success('Used Bikes', `${cost.CostNo} : note saved.`);
                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.editError = this.errorText(error, 'The note could not be saved.');
                        this.cdr.detectChanges();
                    }
            });
    }

    private loadCosts(usedBikeId: number): void
    {
        this.costsLoading = true;
        this.cdr.detectChanges();

        this.service
            .getCosts(usedBikeId)
            .subscribe
            ({
                next:
                    rows =>
                    {
                        this.costsLoading = false;
                        this.costs = rows;
                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.costsLoading = false;
                        this.editError = this.errorText(error, 'The make-ready costs could not be loaded.');
                        this.cdr.detectChanges();
                    }
            });
    }

    closeEdit(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        if (this.pending.length === 0)
        {
            this.editRow = null;
            this.cdr.detectChanges();

            return;
        }

        this.confirm.open(
            'Lines Not Saved',
            `${this.pending.length} cost line(s), Tk ${taka(this.pendingTotal)}, are not saved. Close without saving them?`,
            () =>
            {
                this.pending = [];
                this.editRow = null;
                this.cdr.detectChanges();
            },
            'Close Without Saving',
            'Go Back',
            'danger'
        );
    }

    onCostAmount(value: string | number): void
    {
        this.costAmountText = String(value ?? '');
        this.editError = '';
    }

    onCostNote(value: string | number): void
    {
        this.costNote = String(value ?? '');
        this.editError = '';
    }

    onEditPrice(value: string | number): void
    {
        this.editPriceText = String(value ?? '');
        this.editError = '';
        this.cdr.detectChanges();
    }

    // An entry into the boxes, to be changed (until the bike is sold)
    editCostRow(cost: UsedBikeCost): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.costEditing = cost;
        this.costAmountText = String(Math.round(cost.Amount));
        this.costNote = cost.Note;
        this.costRemarks = cost.Remarks;
        this.editError = '';
        this.cdr.detectChanges();
    }

    cancelCostEdit(): void
    {
        this.costEditing = null;
        this.costAmountText = '';
        this.costNote = '';
        this.costRemarks = '';
        this.editError = '';
        this.cdr.detectChanges();
    }

    // Add Cost : a new line into the list (Save posts it, to
    // Make-Ready Payable - no payment here, a payment voucher pays it
    // later). Update Cost : a saved line changed, at once.
    addCost(): void
    {
        const row = this.editRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        const amount = this.amountOf(this.costAmountText);

        const note = this.capital(this.costNote);

        const remarks = this.capital(this.costRemarks);

        if (!(amount > 0))
        {
            this.editError = 'Type the amount of the make-ready cost.';
        }
        else if (note.length < 3)
        {
            this.editError = 'Write what the make-ready cost was spent on.';
        }
        else
        {
            this.editError = '';
        }

        if (this.editError)
        {
            this.cdr.detectChanges();

            return;
        }

        const editing = this.costEditing;

        if (editing)
        {
            if (amount === editing.Amount && note === editing.Note)
            {
                // (only the short note : kept without a posting)
                this.saveRemarks(editing, remarks);

                this.cancelCostEdit();

                return;
            }

            this.confirm.open(
                'Update Make-ready Cost',
                `Change ${editing.CostNo} from Tk ${taka(editing.Amount)} (${editing.Note}) to Tk ${taka(amount)} (${note})? The old journal is reversed and the new figure is posted.`,
                () =>
                {
                    setTimeout(
                        () =>
                            this.progress
                                .run<any>(
                                    'Updating Make-ready Cost',
                                    `Please wait while the cost of chassis ${row.ChassisNo} is posted again...`,
                                    'Make-ready cost updated.',
                                    this.service.updateCost(
                                        editing.UsedBikeCostId,
                                        {
                                            Amount:amount,
                                            Note:note,
                                            Remarks:remarks
                                        }) as any)
                                .subscribe
                                ({
                                    next:
                                        () =>
                                        {
                                            this.costEditing = null;
                                            this.costAmountText = '';
                                            this.costNote = '';
                                            this.costRemarks = '';
                                            this.toast.success('Used Bikes', `Make-ready cost of chassis ${row.ChassisNo} updated to Tk ${taka(amount)}.`);
                                            this.loadCosts(row.UsedBikeId);
                                            this.load();
                                        },
                                    error:
                                        error =>
                                        {
                                            this.editError = this.errorText(error, 'The make-ready cost could not be changed.');
                                            this.cdr.detectChanges();
                                        }
                                }));
                },
                'Update',
                'Close',
                'primary'
            );

            return;
        }

        // A new line : only added to the list (owner 2026-11-27).
        // Nothing is saved or posted until Save is pressed.
        this.pending.push({ Amount:amount, Note:note, Remarks:remarks });

        this.costAmountText = '';
        this.costNote = '';
        this.costRemarks = '';
        this.editError = '';
        this.cdr.detectChanges();
    }

    // Lines added to the list, not saved yet
    pending: AddUsedBikeCost[] = [];

    get pendingTotal(): number
    {
        return this.pending.reduce((sum, x) => sum + x.Amount, 0);
    }

    removePending(index: number): void
    {
        this.pending.splice(index, 1);
        this.editError = '';
        this.cdr.detectChanges();
    }

    onPendingRemarks(line: AddUsedBikeCost, value: string): void
    {
        line.Remarks = this.capital(value);
    }

    // Save : every new line is saved and posted, one after another
    saveCosts(): void
    {
        const row = this.editRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        if (this.pending.length === 0)
        {
            this.editError = 'Add a cost line first, then press Save.';
            this.cdr.detectChanges();

            return;
        }

        const lines = [...this.pending];

        const total = this.pendingTotal;

        const saved: AddUsedBikeCost[] = [];

        this.confirm.open(
            'Save Make-ready Costs',
            `Save ${lines.length} cost line(s), Tk ${taka(total)}, on chassis ${row.ChassisNo}? They are added to the cost of the bike and to Make-Ready Payable. Pay them later by a payment voucher.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Saving Make-ready Costs',
                                `Please wait while the costs of chassis ${row.ChassisNo} are posted...`,
                                'Make-ready costs saved.',
                                from(lines).pipe(
                                    concatMap(
                                        line =>
                                            this.service.addCost(row.UsedBikeId, line).pipe(
                                                tap(() => saved.push(line)))),
                                    toArray()) as any)
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        // (saved : the panel closes)
                                        this.pending = [];
                                        this.editRow = null;
                                        this.toast.success('Used Bikes', `${lines.length} cost line(s), Tk ${taka(total)}, saved on chassis ${row.ChassisNo}.`);
                                        this.load();
                                    },
                                error:
                                    error =>
                                    {
                                        // (the lines saved before the failure
                                        // are not new any more)
                                        this.pending = this.pending.filter(x => !saved.includes(x));
                                        this.editError = this.errorText(error, 'The make-ready costs could not be saved.');

                                        // (said aloud : the note at the foot is easy to miss)
                                        this.toast.error('Not Saved', this.editError);

                                        if (saved.length > 0)
                                        {
                                            this.loadCosts(row.UsedBikeId);
                                            this.load();
                                        }

                                        this.cdr.detectChanges();
                                    }
                            }));
            },
            'Save',
            'Close',
            'primary'
        );
    }

    // A wrong entry : its journal is reversed
    removeCost(cost: UsedBikeCost): void
    {
        const row = this.editRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        this.confirm.open(
            'Remove Make-ready Cost',
            `Remove ${cost.CostNo} (Tk ${taka(cost.Amount)}, ${cost.Note})? Its journal is reversed and the cost of the bike goes down.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Removing Make-ready Cost',
                                `Please wait while ${cost.CostNo} is reversed...`,
                                'Make-ready cost removed.',
                                this.service.removeCost(cost.UsedBikeCostId) as any)
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        if (this.costEditing?.UsedBikeCostId === cost.UsedBikeCostId)
                                        {
                                            this.costEditing = null;
                                            this.costAmountText = '';
                                            this.costNote = '';
                                        }

                                        this.toast.success('Used Bikes', `${cost.CostNo} removed.`);
                                        this.loadCosts(row.UsedBikeId);
                                        this.load();
                                    },
                                error:
                                    error =>
                                    {
                                        this.editError = this.errorText(error, 'The make-ready cost could not be removed.');
                                        this.cdr.detectChanges();
                                    }
                            }));
            },
            'Remove',
            'Close',
            'danger'
        );
    }

    savePrice(): void
    {
        const row = this.priceRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        const typed = this.editPriceText.replace(/,/g, '').trim();

        if (typed.length > 0 && !(Number(typed) >= 0))
        {
            this.editError = 'The resale price must be an amount.';
            this.cdr.detectChanges();

            return;
        }

        this.editError = '';

        this.progress
            .run<any>(
                'Saving Resale Price',
                `Please wait while chassis ${row.ChassisNo} is saved...`,
                'Resale price saved.',
                this.service.save(
                    row.UsedBikeId,
                    {
                        ResalePrice:this.editPrice
                    }) as any)
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.toast.success('Used Bikes', `Chassis ${row.ChassisNo} : resale price saved.`);
                        this.priceRow = null;
                        this.load();
                    },
                error:
                    error =>
                    {
                        this.editError = this.errorText(error, 'The resale price could not be saved.');
                        this.cdr.detectChanges();
                    }
            });
    }

    //===========================================================
    // History
    //===========================================================

    historyOpened = false;

    historyTitle = '';

    historyItems: any[] = [];

    private showHistory(row: BikeRow): void
    {
        this.service
            .getHistory(row.UsedBikeId)
            .subscribe
            ({
                next:
                    (response: any[]) =>
                    {
                        this.historyTitle = `${row.ChassisNo} · History`;

                        this.historyItems =
                            (response ?? []).map
                            (
                                h =>
                                ({
                                    title:h.activityTitle ?? h.ActivityTitle,
                                    description:h.activityDescription ?? h.ActivityDescription,
                                    user:h.performedByName ?? h.PerformedByName ?? 'System',
                                    dateTime:new Date(h.performedDate ?? h.PerformedDate).toLocaleString(),
                                    badge:h.activityType ?? h.ActivityType
                                })
                            );

                        this.historyOpened = true;
                        this.cdr.detectChanges();
                    },
                error:
                    () => this.toast.error('History', 'The history could not be loaded.')
            });
    }

    closeHistory(): void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Summary Line items (cached, so the binding keeps its reference)
    //===========================================================

    private summaryCache:
        { key:string; items:{ label:string; value:string; tone:'' | 'ok' | 'bad' | 'warn' }[] } =
        { key:'', items:[] };

    get summaryItems():
        { label:string; value:string; tone:'' | 'ok' | 'bad' | 'warn' }[]
    {
        // Inventory : the count only, no money
        if (!this.pricing)
        {
            const sold = this.rows.filter(x => x.Status === 'Sold').length;

            const stockKey = `i|${this.rows.length}|${sold}`;

            if (this.summaryCache.key !== stockKey)
            {
                this.summaryCache =
                {
                    key:stockKey,
                    items:
                    [
                        { label:'Bikes', value:String(this.rows.length), tone:'' },
                        { label:'In stock', value:String(this.rows.length - sold), tone:'ok' },
                        { label:'Sold', value:String(sold), tone:'' }
                    ]
                };
            }

            return this.summaryCache.items;
        }

        // the money of the bikes in stock (a sold bike is history)
        const stock = this.rows.filter(x => x.Status !== 'Sold');

        const v: string[] =
        [
            String(stock.length),
            String(stock.filter(x => !(x.ResalePrice > 0)).length),
            taka(stock.reduce((sum, x) => sum + x.TotalCost, 0)),
            taka(stock.reduce((sum, x) => sum + x.ResalePrice, 0))
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'In stock', value:v[0], tone:'' },
                    { label:'No price yet', value:v[1], tone:'warn' },
                    { label:'Total cost', value:v[2], tone:'' },
                    { label:'Resale prices', value:v[3], tone:'ok' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
