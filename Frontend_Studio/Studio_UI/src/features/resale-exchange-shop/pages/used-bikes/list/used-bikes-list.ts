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
    UsedBikeAccount,
    UsedBikeCost,
    UsedBikeRow
}
from '../../../models/used-bikes.model';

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
    DropdownComponent
}
from '../../../../../shared/components/controls/dropdown/dropdown';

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
        DropdownComponent,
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

    rows: BikeRow[] = [];

    accounts: UsedBikeAccount[] = [];

    filteredRows: BikeRow[] = [];

    pagedRows: BikeRow[] = [];

    searchText = '';

    priceFilter = 'all';

    currentPage = 1;

    pageSize = 10;

    readonly tabs: ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'priced', label:'Priced' },
        { id:'unpriced', label:'No Price Yet' }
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
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Chassis No', field:'ChassisNo', subField:'BikeSub', width:'210px', align:'left', sortable:true },
        { header:'Model', field:'ProductName', width:'220px', align:'left', sortable:true },
        { header:'Taken Back From', field:'CustomerName', subField:'TakeBackReturnNo', width:'220px', align:'left', sortable:true, priority:2 },
        { header:'Date', field:'DateText', width:'110px', align:'center', sortable:true, priority:3 },
        { header:'Take-back (Tk)', field:'TakeBackText', width:'125px', align:'right', sortable:true },
        { header:'Make-ready (Tk)', field:'MakeReadyText', width:'125px', align:'right', sortable:true },
        { header:'Total Cost (Tk)', field:'TotalText', width:'125px', align:'right', sortable:true },
        { header:'Resale Price (Tk)', field:'PriceText', width:'135px', align:'right', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'110px', align:'center' }
    ];

    readonly rowActions: ListTableRowAction[] =
    [
        { key:'edit', icon:'fas fa-pen', title:'Make-ready costs and resale price', tone:'primary' },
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
            .getPage()
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.loading = false;

                        this.accounts = page.Accounts;

                        this.rows =
                            page.Bikes.map
                            (
                                x =>
                                ({
                                    ...x,
                                    DateText:this.dateText(x.TakeBackDate),
                                    BikeSub:[x.EngineNo ? `Engine ${x.EngineNo}` : '', x.BranchName].filter(v => v.length > 0).join(' · '),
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
                        || (this.priceFilter === 'priced' ? x.ResalePrice > 0 : !(x.ResalePrice > 0))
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
            case 'edit':
                this.openEdit(row);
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

    costAccount = '';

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
        this.costAccount = this.accounts.length === 1 ? this.accounts[0].LedgerCode : '';
        this.editPriceText = row.ResalePrice > 0 ? String(Math.round(row.ResalePrice)) : '';
        this.editError = '';
        this.loadCosts(row.UsedBikeId);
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
        this.editRow = null;
        this.cdr.detectChanges();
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

    onCostAccount(value: string | number | null): void
    {
        this.costAccount = String(value ?? '');
        this.editError = '';
    }

    onEditPrice(value: string | number): void
    {
        this.editPriceText = String(value ?? '');
        this.editError = '';
        this.cdr.detectChanges();
    }

    // A make-ready cost : posted at once
    addCost(): void
    {
        const row = this.editRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        const amount = this.amountOf(this.costAmountText);

        const note = this.costNote.replace(/\s+/g, ' ').trim();

        const account = this.accounts.find(x => x.LedgerCode === this.costAccount);

        if (!(amount > 0))
        {
            this.editError = 'Type the amount of the make-ready cost.';
        }
        else if (note.length < 3)
        {
            this.editError = 'Write what the make-ready cost was spent on.';
        }
        else if (!account)
        {
            this.editError = 'Choose the cash / bank account the cost was paid from.';
        }
        else
        {
            this.editError = '';
        }

        if (this.editError || !account)
        {
            this.cdr.detectChanges();

            return;
        }

        this.confirm.open(
            'Add Make-ready Cost',
            `Add Tk ${taka(amount)} for "${note}" to chassis ${row.ChassisNo}? It is posted at once : paid from ${account.LedgerName}, added to the cost of the bike.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Adding Make-ready Cost',
                                `Please wait while the cost of chassis ${row.ChassisNo} is posted...`,
                                'Make-ready cost added.',
                                this.service.addCost(
                                    row.UsedBikeId,
                                    {
                                        Amount:amount,
                                        Note:note,
                                        PaidFromLedgerCode:account.LedgerCode
                                    }) as any)
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        this.costAmountText = '';
                                        this.costNote = '';
                                        this.toast.success('Used Bikes', `Tk ${taka(amount)} added to chassis ${row.ChassisNo}.`);
                                        this.loadCosts(row.UsedBikeId);
                                        this.load();
                                    },
                                error:
                                    error =>
                                    {
                                        this.editError = this.errorText(error, 'The make-ready cost could not be saved.');
                                        this.cdr.detectChanges();
                                    }
                            }));
            },
            'Add Cost',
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
        const row = this.editRow;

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
        const v: string[] =
        [
            String(this.rows.length),
            String(this.rows.filter(x => !(x.ResalePrice > 0)).length),
            taka(this.rows.reduce((sum, x) => sum + x.TotalCost, 0)),
            taka(this.rows.reduce((sum, x) => sum + x.ResalePrice, 0))
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Bikes', value:v[0], tone:'' },
                    { label:'No price yet', value:v[1], tone:'warn' },
                    { label:'Total cost', value:v[2], tone:'' },
                    { label:'Resale prices', value:v[3], tone:'ok' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
