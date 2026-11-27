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

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CheckboxComponent } from '../../../../shared/components/utilities/checkbox/checkbox';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent, ListTableRowAction, ListTableRowActionEvent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';

// (the progress bar of the payment pages)
import { HrProgressService } from '../../../human-resource-manangement/services/hr-progress.service';

import
{
    EMI_CLAIM_SHEET_STATUSES,
    EMI_CLAIM_STATUS_COLORS,
    EmiClaimBrand,
    EmiClaimSale,
    EmiClaimSheet,
    EmiClaimSheetRow,
    emiClaimDay,
    emiClaimMoney,
    emiClaimSaleKey,
    emiClaimToDate,
    emiClaimToText
}
from '../../models/emi-claim-sheets.model';

import
{
    EmiClaimSheetsService
}
from '../../services/emi-claim-sheets.service';

import
{
    openEmiClaimSheetPrint
}
from '../../print/emi-claim-sheet.print';

type ListRow =
    EmiClaimSheetRow
    &
    {
        DateText: string;
        PeriodText: string;
        SalesText: string;
        ClaimText: string;
        ApprovedText: string;
        CollectedText: string;
        BalanceText: string;
        StatusColor: string;
    };

// A sale on the form : ticked for the sheet; the approved amount
// as it is typed
type FormSale =
    EmiClaimSale
    &
    {
        Ticked: boolean;
        ApprovedInput: string;
        DateText: string;
    };

const PAGE =
    'EMI Claim Sheets';

// The page : list, add and open/<public id>
const BASE =
    '/emi-management/emi-claims/emi-claim-sheets';

const money2 =
    (value: number): number => Math.round((Number(value) || 0) * 100) / 100;

const toNumber =
    (text: string): number => money2(Number(String(text ?? '').replace(/,/g, '')));

//===============================================================
// EMI Claim Sheets (hand-written page, NO Code Sync) :
// EMI Management > EMI Claims.
//
//   list   the sheets. A row opens, prints or cancels its sheet.
//   form   a new sheet : the brand and the period are chosen, the
//          EMI sales with a claim are loaded and ticked, saved as
//          a Draft or saved and submitted.
//          Draft      the sales can still be changed
//          Submitted  locked : the approved amount of each sale
//                     is typed and the sheet is approved (what
//                     the supplier cut goes back to EMI Charges)
//          Approved and after : view and print. Close Balance
//                     (Approved / Partly Collected) : the supplier
//                     will not pay the rest, it is written off
//===============================================================

@Component(
{
    selector:'emi-claim-sheets',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        SearchBoxComponent,
        CheckboxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        HistoryDrawerComponent
    ],

    templateUrl:'./emi-claim-sheets.html',

    styleUrl:'./emi-claim-sheets.css'
})

export class EmiClaimSheetsPage
implements OnInit
{
    private readonly service = inject(EmiClaimSheetsService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progressDialog = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'EMI Claim Sheets';

    readonly subtitle = 'The EMI claims of a brand, sent to the supplier';

    readonly icon = 'fas fa-file-lines';

    mode:
        'list' | 'form' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly asDate = emiClaimToDate;

    money(value: number): string
    {
        return emiClaimMoney(value);
    }

    day(value: string): string
    {
        return emiClaimDay(value);
    }

    //===========================================================
    // The list
    //===========================================================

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

    readonly formConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:false,
        reserveFooterSpace:false,
        bodyScrollable:false,
        fixedHeight:true
    };

    private all:
        ListRow[] = [];

    rows:
        ListRow[] = [];

    private brands:
        EmiClaimBrand[] = [];

    private today =
        emiClaimToText(new Date());

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    statusFilter =
        '';

    // The tabs of the list : every sheet, or the sheets of one status
    readonly listTabs:
        ControlTab[] =
    [
        { id:'all', label:'All Claim Sheets' },
        ...EMI_CLAIM_SHEET_STATUSES.map(x => ({ id:x as string, label:x as string }))
    ];

    listTab =
        'all';

    summaryItems:
        { label: string; value: string }[] = [];

    readonly actions:
        ListTableActions =
    {
        view:false,
        edit:false,
        delete:false
    };

    readonly rowActions:
        ListTableRowAction[] =
    [
        {
            key:'open',
            icon:'fas fa-folder-open',
            title:'Open the sheet',
            tone:'primary'
        },
        {
            key:'print',
            icon:'fas fa-print',
            title:'Print the claim sheet',
            tone:'default',
            visible:(row: ListRow) => row.Status !== 'Cancelled'
        },
        {
            key:'cancel',
            icon:'fas fa-ban',
            title:'Cancel the sheet : its sales are free for another sheet',
            tone:'danger',
            visible:(row: ListRow) => row.Status === 'Draft' || row.Status === 'Submitted'
        }
    ];

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Sheet No / Date', field:'SheetNo', width:'215px', align:'left', subField:'DateText' },
        { header:'Brand', field:'BrandName', align:'left' },
        { header:'Period', field:'PeriodText', width:'200px', align:'left' },
        { header:'Sales', field:'SalesText', width:'70px', align:'center' },
        { header:'Claim', field:'ClaimText', width:'120px', align:'right' },
        { header:'Approved', field:'ApprovedText', width:'120px', align:'right' },
        { header:'Collected', field:'CollectedText', width:'120px', align:'right' },
        { header:'Balance', field:'BalanceText', width:'120px', align:'right' },
        { header:'Status', field:'Status', width:'150px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'130px', align:'center' }
    ];

    //===========================================================
    // The form
    //===========================================================

    // The sheet that is open (null : a new one)
    sheet:
        EmiClaimSheet | null = null;

    brandId =
        0;

    sheetDate =
        '';

    periodFrom =
        '';

    periodTo =
        '';

    remarks =
        '';

    approvalDate =
        '';

    sales:
        FormSale[] = [];

    salesLoading =
        false;

    // The sales were loaded for this brand and period
    private loadedFor =
        '';

    get status(): string
    {
        return this.sheet?.Status ?? 'New';
    }

    get statusColor(): string
    {
        return EMI_CLAIM_STATUS_COLORS[this.status] ?? '#0f766e';
    }

    // New or Draft : the sales can be changed
    get canEdit(): boolean
    {
        return !this.sheet || this.sheet.Status === 'Draft';
    }

    // Submitted : the approved amounts are typed
    get canApprove(): boolean
    {
        return this.sheet?.Status === 'Submitted';
    }

    get canCancel(): boolean
    {
        return this.sheet?.Status === 'Draft' || this.sheet?.Status === 'Submitted';
    }

    // Approved / Partly Collected with a balance : the rest can
    // be written off (Close Balance)
    get canClose(): boolean
    {
        return (this.sheet?.Status === 'Approved' || this.sheet?.Status === 'Partly Collected')
            && (this.sheet?.Balance ?? 0) > 0;
    }

    // From the approval on : collected, written off, balance
    get showMoney(): boolean
    {
        return ['Approved', 'Partly Collected', 'Collected', 'Closed'].includes(this.status);
    }

    // The approved columns show from Submitted on
    get showApproved(): boolean
    {
        return !!this.sheet && this.sheet.Status !== 'Draft';
    }

    get formTitle(): string
    {
        // (the sheet no : on the form, not in the header)
        return this.sheet ? 'EMI Claim Sheet' : 'New EMI Claim Sheet';
    }

    get formNote(): string
    {
        switch (this.status)
        {
            case 'New':
                return 'Choose the brand and the period, load the EMI sales, untick what is not sent now, then save.';

            case 'Draft':
                return 'Draft : the sales can still be changed. Submit it when it is sent to the supplier.';

            case 'Submitted':
                return 'Submitted : locked. When the supplier answers, type the approved amount of each sale and approve the sheet.';

            case 'Approved':
                return 'Approved : the money is received on EMI Claim Collections.';

            case 'Partly Collected':
                return 'Partly collected : the rest is received on EMI Claim Collections, or closed if the supplier will not pay it.';

            case 'Collected':
                return 'Collected in full.';

            case 'Closed':
                return `Closed : Tk ${emiClaimMoney(this.sheet?.WrittenOffTotal ?? 0)} written off${this.sheet?.CloseVoucherNo ? ' (journal ' + this.sheet.CloseVoucherNo + ')' : ''}. ${this.sheet?.CloseReason ?? ''}`;

            case 'Cancelled':
                return `Cancelled : ${this.sheet?.CancelReason ?? ''}`;

            default:
                return `${this.status}.`;
        }
    }

    get brandItems(): { label: string; value: number }[]
    {
        const items =
            this.brands.map(x => ({ label:x.BrandName, value:x.BrandId }));

        // (a sheet of a brand that is no longer listed)
        if (this.sheet && !items.some(x => x.value === this.sheet!.BrandId))
        {
            items.push({ label:this.sheet.BrandName, value:this.sheet.BrandId });
        }

        return items;
    }

    get brand(): EmiClaimBrand | null
    {
        return this.brands.find(x => x.BrandId === this.brandId) ?? null;
    }

    get ledgerText(): string
    {
        const brand = this.brand;

        return !brand
            ? ''
            : brand.ClaimLedgerCode
                ? `${brand.ClaimLedgerCode} - ${brand.ClaimLedgerName}`
                : 'Not set on Brand Management';
    }

    get ticked(): FormSale[]
    {
        return this.sales.filter(x => x.Ticked);
    }

    get allTicked(): boolean
    {
        return this.sales.length > 0 && this.sales.every(x => x.Ticked);
    }

    get claimTotal(): number
    {
        return money2(this.ticked.reduce((sum, x) => sum + x.ClaimAmount, 0));
    }

    approvedOf(row: FormSale): number
    {
        return this.canApprove ? toNumber(row.ApprovedInput) : row.ApprovedAmount;
    }

    cutOf(row: FormSale): number
    {
        return money2(row.ClaimAmount - this.approvedOf(row));
    }

    get approvedTotal(): number
    {
        return money2(this.ticked.reduce((sum, x) => sum + this.approvedOf(x), 0));
    }

    get cutTotal(): number
    {
        return money2(this.claimTotal - this.approvedTotal);
    }

    get emptyText(): string
    {
        return this.salesLoading
            ? 'Loading the EMI sales...'
            : !this.brandId
                ? 'Choose the brand, then Load Sales.'
                : this.loadedFor
                    ? 'No EMI sale of this brand with a claim waits for a sheet in this period.'
                    : 'Press Load Sales to list the EMI sales of the period.';
    }

    //===========================================================
    // The tabs of the form : the sales, the summary of the sheet
    //===========================================================

    formTabs:
        ControlTab[] =
    [
        { id:'sales', label:'Sales' },
        { id:'summary', label:'Summary', disabled:true }
    ];

    formTab =
        'sales';

    // (the summary : of a saved sheet)
    private setFormTabs():
        void
    {
        this.formTabs =
        [
            { id:'sales', label:'Sales' },
            { id:'summary', label:'Summary', disabled:!this.sheet }
        ];

        if (!this.sheet)
        {
            this.formTab = 'sales';
        }
    }

    onFormTab(id: string):
        void
    {
        this.formTab = id === 'summary' && this.sheet ? 'summary' : 'sales';
        this.cdr.detectChanges();
    }

    // From the approval on : what the supplier agreed to
    private get approvedKnown(): boolean
    {
        return !!this.sheet && !['Draft', 'Submitted', 'Cancelled'].includes(this.sheet.Status);
    }

    get summaryTiles(): { label: string; value: string; note: string; tone: string }[]
    {
        const s = this.sheet;

        if (!s)
        {
            return [];
        }

        const known = this.approvedKnown;

        const tk =
            (value: number): string => `Tk ${emiClaimMoney(value)}`;

        return [
            { label:'Claim', value:tk(s.ClaimTotal), note:`${s.SaleCount} sale(s)`, tone:'main' },
            { label:'Approved', value:known ? tk(s.ApprovedTotal) : '-', note:known ? `On ${emiClaimDay(s.ApprovalDate) || '-'}` : 'Not approved yet', tone:'ok' },
            { label:'Cut by Supplier', value:known ? tk(s.CutTotal) : '-', note:s.CutVoucherNos ? `Journal ${s.CutVoucherNos}` : 'Back to EMI Charges', tone:s.CutTotal > 0 ? 'cut' : '' },
            { label:'Collected', value:known ? tk(s.CollectedTotal) : '-', note:'EMI Claim Collections', tone:'ok' },
            { label:'Written Off', value:known ? tk(s.WrittenOffTotal) : '-', note:s.CloseVoucherNo ? `Journal ${s.CloseVoucherNo}` : 'Close Balance', tone:s.WrittenOffTotal > 0 ? 'cut' : '' },
            { label:'Balance', value:s.Status === 'Cancelled' ? '-' : tk(s.Balance), note:'Still to come', tone:s.Balance > 0 ? 'warn' : '' }
        ];
    }

    get summaryFacts(): { label: string; value: string; wide: boolean }[]
    {
        const s = this.sheet;

        if (!s)
        {
            return [];
        }

        const facts =
        [
            { label:'Sheet No', value:s.SheetNo, wide:false },
            { label:'Sheet Date', value:emiClaimDay(s.SheetDate), wide:false },
            { label:'Brand', value:s.BrandName, wide:false },
            { label:'Status', value:s.Status, wide:false },
            { label:'Sales Period', value:`${emiClaimDay(s.PeriodFrom)} - ${emiClaimDay(s.PeriodTo)}`, wide:false },
            { label:'Branch', value:s.BranchName, wide:false },
            { label:'Claim on Card Charge', value:`Tk ${emiClaimMoney(s.ClaimCharge)}`, wide:false },
            { label:'Claim on Interest', value:`Tk ${emiClaimMoney(s.ClaimInterest)}`, wide:false },
            { label:'EMI Claim Receivable', value:this.ledgerText, wide:true },
            { label:'Remarks', value:s.Remarks, wide:true }
        ];

        if (s.Status === 'Closed')
        {
            facts.push({ label:'Closed On', value:emiClaimDay(s.CloseDate), wide:false });
            facts.push({ label:'Journal of the Write-off', value:s.CloseVoucherNo, wide:false });
            facts.push({ label:'Reason of Closing', value:s.CloseReason, wide:true });
        }

        if (s.Status === 'Cancelled')
        {
            facts.push({ label:'Reason of Cancelling', value:s.CancelReason, wide:true });
        }

        return facts;
    }

    //===========================================================
    // History (the drawer of the list)
    //===========================================================

    historyOpened =
        false;

    historyItems:
        any[] = [];

    openHistory():
        void
    {
        this.service
            .getHistory()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems = items;
                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },

                error:error =>
                    this.toast.error('Error', error?.error?.message ?? 'The history of the claim sheets could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        const url = this.router.url.toLowerCase();

        const id = this.route.snapshot.paramMap.get('id') ?? '';

        if (url.includes('/open/') && id)
        {
            this.mode = 'form';
            this.loadPage(() => this.openSheet(id));
        }
        else if (url.includes('/add'))
        {
            this.mode = 'form';
            this.loadPage(() => this.startNew());
        }
        else
        {
            this.loadPage(() => this.apply());
        }
    }

    // The sheets and the brands
    private loadPage(then: () => void):
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .getPage()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:page =>
                {
                    this.today = page.Today || this.today;
                    this.brands = page.Brands;

                    this.all =
                        page.Sheets.map(x => ({
                            ...x,
                            DateText:emiClaimDay(x.SheetDate),
                            PeriodText:`${emiClaimDay(x.PeriodFrom)} - ${emiClaimDay(x.PeriodTo)}`,
                            SalesText:String(x.SaleCount),
                            ClaimText:emiClaimMoney(x.ClaimTotal),
                            ApprovedText:x.Status === 'Draft' || x.Status === 'Submitted' || x.Status === 'Cancelled' ? '-' : emiClaimMoney(x.ApprovedTotal),
                            CollectedText:x.CollectedTotal > 0 ? emiClaimMoney(x.CollectedTotal) : '-',
                            BalanceText:x.Status === 'Cancelled' ? '-' : emiClaimMoney(x.Balance),
                            StatusColor:EMI_CLAIM_STATUS_COLORS[x.Status] ?? '#64748b'
                        }));

                    this.loading = false;

                    then();
                },

                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The claim sheets could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loadPage(() => this.apply());
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const matched =
            this.all.filter(x =>
                (!this.statusFilter || x.Status === this.statusFilter)
                &&
                (!find || [x.SheetNo, x.DateText, x.BrandName, x.PeriodText, x.Status, x.Remarks, x.CutVoucherNos]
                    .some(v => (v ?? '').toLowerCase().includes(find))));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        const live = matched.filter(x => x.Status !== 'Cancelled');

        this.summaryItems =
        [
            { label:'Sheets', value:live.length.toLocaleString('en-US') },
            { label:'Claim', value:`Tk ${emiClaimMoney(live.reduce((sum, x) => sum + x.ClaimTotal, 0))}` },
            { label:'Collected', value:`Tk ${emiClaimMoney(live.reduce((sum, x) => sum + x.CollectedTotal, 0))}` },
            { label:'Balance', value:`Tk ${emiClaimMoney(live.reduce((sum, x) => sum + x.Balance, 0))}` }
        ];

        this.cdr.detectChanges();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.apply();
    }

    onListTab(id: string):
        void
    {
        this.listTab = id || 'all';
        this.statusFilter = this.listTab === 'all' ? '' : this.listTab;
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

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        const row = event.row as ListRow;

        if (event.key === 'open')
        {
            void this.router.navigate([BASE, 'open', row.PublicId]);
        }
        else if (event.key === 'print')
        {
            this.print(row.PublicId);
        }
        else if (event.key === 'cancel')
        {
            this.askCancel(row);
        }
    }

    add():
        void
    {
        void this.router.navigate([BASE, 'add']);
    }

    goToList():
        void
    {
        void this.router.navigate([BASE, 'list']);
    }

    private print(publicId: string):
        void
    {
        const problem = openEmiClaimSheetPrint(this.router, publicId);

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    printSheet():
        void
    {
        if (this.sheet)
        {
            this.print(this.sheet.PublicId);
        }
    }

    //===========================================================
    // Cancel a sheet (pop-up : the reason)
    //===========================================================

    cancelRow:
        EmiClaimSheetRow | null = null;

    cancelReason =
        '';

    askCancel(row: EmiClaimSheetRow | null):
        void
    {
        if (!row)
        {
            return;
        }

        this.cancelRow = row;
        this.cancelReason = '';
        this.cdr.detectChanges();
    }

    onCancelReason(value: any):
        void
    {
        this.cancelReason = String(value ?? '');
    }

    keepSheet():
        void
    {
        this.cancelRow = null;
        this.cdr.detectChanges();
    }

    confirmCancel():
        void
    {
        const row = this.cancelRow;

        if (!row || this.isSaving)
        {
            return;
        }

        const reason =
            this.cancelReason.trim();

        if (reason.length < 5)
        {
            this.toast.error(PAGE, 'Write why the sheet is cancelled (at least 5 characters).');
            return;
        }

        this.isSaving = true;
        this.progressDialog.show('Saving', `Cancelling ${row.SheetNo}...`, false);

        this.service
            .cancel(row.PublicId, reason)
            .subscribe(
            {
                next:() =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.cancelRow = null;

                        if (this.mode === 'form')
                        {
                            this.goToList();
                        }
                        else
                        {
                            this.loadList();
                        }

                        this.toast.success('Cancelled', `${row.SheetNo} cancelled : its sales are free for another sheet.`);
                    }),

                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The sheet could not be cancelled.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Close Balance (pop-up : the date and the reason) : the
    // supplier will not pay the rest of an approved sheet
    //===========================================================

    closeOpen =
        false;

    closeDate =
        '';

    closeReason =
        '';

    askClose():
        void
    {
        if (!this.canClose)
        {
            return;
        }

        this.closeOpen = true;
        this.closeDate = this.today;
        this.closeReason = '';
        this.cdr.detectChanges();
    }

    onCloseDate(value: any):
        void
    {
        this.closeDate = emiClaimToText(value) || this.closeDate;
    }

    onCloseReason(value: any):
        void
    {
        this.closeReason = String(value ?? '');
    }

    keepOpen():
        void
    {
        this.closeOpen = false;
        this.cdr.detectChanges();
    }

    confirmClose():
        void
    {
        const sheet = this.sheet;

        if (!sheet || !this.canClose || this.isSaving)
        {
            return;
        }

        const reason =
            this.closeReason.trim();

        if (reason.length < 5)
        {
            this.toast.error(PAGE, 'Write why the balance is closed (at least 5 characters).');
            return;
        }

        this.isSaving = true;
        this.progressDialog.show('Saving', `Closing the balance of ${sheet.SheetNo}...`, false);

        this.service
            .close(sheet.PublicId, this.closeDate, reason)
            .subscribe(
            {
                next:saved =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.closeOpen = false;
                        this.show(saved);
                        this.toast.success('Closed', `${saved.SheetNo} : Tk ${emiClaimMoney(saved.WrittenOffTotal)} written off.`);
                    }),

                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The balance could not be closed.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Form : a new sheet / an open sheet
    //===========================================================

    private static firstOfMonth(day: string): string
    {
        return /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day.substring(0, 8)}01` : day;
    }

    private static toForm(x: EmiClaimSale, ticked: boolean): FormSale
    {
        return {
            ...x,
            Ticked:ticked,
            ApprovedInput:emiClaimMoney(x.ApprovedAmount),
            DateText:emiClaimDay(x.InvoiceDate)
        };
    }

    private startNew():
        void
    {
        this.sheet = null;
        this.brandId = this.brands.length === 1 ? this.brands[0].BrandId : 0;
        this.sheetDate = this.today;
        this.periodFrom = EmiClaimSheetsPage.firstOfMonth(this.today);
        this.periodTo = this.today;
        this.remarks = '';
        this.approvalDate = this.today;
        this.sales = [];
        this.loadedFor = '';
        this.setFormTabs();
        this.cdr.detectChanges();
    }

    private show(sheet: EmiClaimSheet):
        void
    {
        this.sheet = sheet;
        this.brandId = sheet.BrandId;
        this.sheetDate = sheet.SheetDate;
        this.periodFrom = sheet.PeriodFrom;
        this.periodTo = sheet.PeriodTo;
        this.remarks = sheet.Remarks;
        this.approvalDate = sheet.ApprovalDate || this.today;
        this.sales = sheet.Lines.map(x => EmiClaimSheetsPage.toForm(x, true));
        this.loadedFor = '';
        this.setFormTabs();
        this.cdr.detectChanges();
    }

    private openSheet(publicId: string):
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .get(publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:sheet =>
                {
                    this.loading = false;
                    this.show(sheet);
                },

                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The claim sheet could not be loaded.');
                    this.goToList();
                }
            });
    }

    onBrand(value: any):
        void
    {
        if (!this.canEdit || this.sheet)
        {
            return;
        }

        this.brandId = Number(value) || 0;

        // (the sales of another brand)
        this.sales = [];
        this.loadedFor = '';
        this.cdr.detectChanges();
    }

    onSheetDate(value: any):
        void
    {
        this.sheetDate = emiClaimToText(value) || this.sheetDate;
    }

    onFrom(value: any):
        void
    {
        this.periodFrom = emiClaimToText(value) || this.periodFrom;
    }

    onTo(value: any):
        void
    {
        this.periodTo = emiClaimToText(value) || this.periodTo;
    }

    onApprovalDate(value: any):
        void
    {
        this.approvalDate = emiClaimToText(value) || this.approvalDate;
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    // The EMI sales of the brand in the period that wait for a
    // sheet. What was ticked stays ticked; a new sale comes ticked.
    loadSales():
        void
    {
        if (!this.canEdit || this.salesLoading)
        {
            return;
        }

        if (!this.brandId)
        {
            this.toast.error(PAGE, 'Choose the brand first.');
            return;
        }

        if (!this.periodFrom || !this.periodTo || this.periodTo < this.periodFrom)
        {
            this.toast.error(PAGE, 'The To date is before the From date.');
            return;
        }

        const before =
            new Map(this.sales.map(x => [emiClaimSaleKey(x), x.Ticked]));

        const key =
            `${this.brandId}|${this.periodFrom}|${this.periodTo}`;

        this.salesLoading = true;
        this.cdr.detectChanges();

        this.service
            .getCandidates(this.brandId, this.periodFrom, this.periodTo, this.sheet?.PublicId ?? '')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.salesLoading = false;
                    this.loadedFor = key;

                    this.sales =
                        rows.map(x => EmiClaimSheetsPage.toForm(x, before.get(emiClaimSaleKey(x)) ?? true));

                    if (rows.length === 0)
                    {
                        this.toast.info(PAGE, 'No EMI sale with a claim waits for a sheet in this period.');
                    }

                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.salesLoading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The EMI sales could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    onTick(row: FormSale, value: boolean):
        void
    {
        if (this.canEdit)
        {
            row.Ticked = !!value;
        }
    }

    onTickAll(value: boolean):
        void
    {
        if (this.canEdit)
        {
            this.sales.forEach(x => x.Ticked = !!value);
        }
    }

    onApproved(row: FormSale, event: Event):
        void
    {
        row.ApprovedInput = (event.target as HTMLInputElement).value;
    }

    // Leaving the box : 2 decimals, never above the claim
    onApprovedBlur(row: FormSale):
        void
    {
        const value =
            Math.min(Math.max(toNumber(row.ApprovedInput), 0), row.ClaimAmount);

        row.ApprovedInput = emiClaimMoney(value);

        if (value >= row.ClaimAmount)
        {
            row.CutReason = '';
        }
    }

    onCutReason(row: FormSale, event: Event):
        void
    {
        row.CutReason = (event.target as HTMLInputElement).value;
    }

    //-----------------------------------------------------------
    // Save (Draft) / Save and Submit
    //-----------------------------------------------------------

    private saveIssue(): string
    {
        if (!this.brandId)
        {
            return 'Choose the brand.';
        }

        if (!this.sheetDate)
        {
            return 'The sheet date is required.';
        }

        if (!this.periodFrom || !this.periodTo || this.periodTo < this.periodFrom)
        {
            return 'The To date is before the From date.';
        }

        if (this.ticked.length === 0)
        {
            return this.sales.length === 0
                ? 'Load the EMI sales of the period first.'
                : 'Tick at least one sale for the sheet.';
        }

        const outside =
            this.ticked.find(x => x.InvoiceDate < this.periodFrom || x.InvoiceDate > this.periodTo);

        return outside
            ? `${outside.InvoiceNo} (${outside.DateText}) is outside the period : change the period or untick it.`
            : '';
    }

    onSave(submit: boolean):
        void
    {
        if (!this.canEdit || this.isSaving)
        {
            return;
        }

        const issue = this.saveIssue();

        if (issue)
        {
            this.toast.error(PAGE, issue);
            return;
        }

        const what =
            `${this.ticked.length} sale(s), claim Tk ${emiClaimMoney(this.claimTotal)}`;

        this.confirmDialog.open(
            PAGE,
            submit
                ? `Save and submit the sheet (${what})? A submitted sheet is locked : its sales are no longer changed.`
                : `Save the sheet as a Draft (${what})?`,
            () => this.save(submit),
            submit ? 'Save and Submit' : 'Save',
            'Back',
            'primary');
    }

    private save(submit: boolean):
        void
    {
        this.isSaving = true;
        this.progressDialog.show('Saving', 'Saving the claim sheet...', false);

        const body =
        {
            BrandId:this.brandId,
            SheetDate:this.sheetDate,
            PeriodFrom:this.periodFrom,
            PeriodTo:this.periodTo,
            Remarks:this.remarks.trim(),
            Sales:this.ticked.map(x => ({ Source:x.Source, PaymentId:x.PaymentId }))
        };

        const failed =
            (error: any, text: string): void =>
            {
                this.progressDialog.fail();
                this.isSaving = false;
                this.toast.error('Error', error?.error?.message ?? text);
                this.cdr.detectChanges();
            };

        this.service
            .save(this.sheet?.PublicId ?? '', body)
            .subscribe(
            {
                next:saved =>
                {
                    if (!submit)
                    {
                        this.progressDialog.finish(() =>
                        {
                            this.isSaving = false;
                            this.goToList();
                            this.toast.success('Saved', `${saved.SheetNo} saved as a Draft.`);
                        });

                        return;
                    }

                    this.service
                        .submit(saved.PublicId)
                        .subscribe(
                        {
                            next:() =>
                                this.progressDialog.finish(() =>
                                {
                                    this.isSaving = false;
                                    this.goToList();
                                    this.toast.success('Submitted', `${saved.SheetNo} submitted : print it for the supplier.`);
                                }),

                            error:error =>
                            {
                                // saved, not submitted : it stays a Draft
                                this.show(saved);

                                failed(error, `${saved.SheetNo} was saved but could not be submitted.`);
                            }
                        });
                },

                error:error => failed(error, 'The claim sheet could not be saved.')
            });
    }

    //-----------------------------------------------------------
    // Approve (Submitted)
    //-----------------------------------------------------------

    onApprove():
        void
    {
        if (!this.canApprove || !this.sheet || this.isSaving)
        {
            return;
        }

        if (!this.approvalDate)
        {
            this.toast.error(PAGE, 'The approval date is required.');
            return;
        }

        for (const row of this.sales)
        {
            const approved = toNumber(row.ApprovedInput);

            if (!(approved >= 0) || approved > row.ClaimAmount)
            {
                this.toast.error(PAGE, `${row.InvoiceNo} : the approved amount must be between 0 and the claim (${emiClaimMoney(row.ClaimAmount)}).`);
                return;
            }

            if (approved < row.ClaimAmount && (row.CutReason ?? '').trim().length < 3)
            {
                this.toast.error(PAGE, `${row.InvoiceNo} : write why the supplier cut Tk ${emiClaimMoney(row.ClaimAmount - approved)}.`);
                return;
            }
        }

        const cut = this.cutTotal;

        this.confirmDialog.open(
            PAGE,
            cut > 0
                ? `Approve ${this.sheet.SheetNo} : claim Tk ${emiClaimMoney(this.claimTotal)}, approved Tk ${emiClaimMoney(this.approvedTotal)}? The cut of Tk ${emiClaimMoney(cut)} goes back to EMI Charges (a journal is posted). This is not taken back.`
                : `Approve ${this.sheet.SheetNo} in full : Tk ${emiClaimMoney(this.claimTotal)}? Nothing is cut, no journal is posted. This is not taken back.`,
            () => this.approve(),
            'Approve',
            'Back',
            'primary');
    }

    private approve():
        void
    {
        const sheet = this.sheet;

        if (!sheet)
        {
            return;
        }

        this.isSaving = true;
        this.progressDialog.show('Saving', `Approving ${sheet.SheetNo}...`, false);

        const body =
        {
            ApprovalDate:this.approvalDate,
            Lines:this.sales.map(x => ({
                LineId:x.LineId,
                ApprovedAmount:toNumber(x.ApprovedInput),
                CutReason:(x.CutReason ?? '').trim()
            }))
        };

        this.service
            .approve(sheet.PublicId, body)
            .subscribe(
            {
                next:saved =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.show(saved);

                        this.toast.success(
                            'Approved',
                            saved.CutTotal > 0
                                ? `${saved.SheetNo} : approved Tk ${emiClaimMoney(saved.ApprovedTotal)}, cut Tk ${emiClaimMoney(saved.CutTotal)}.`
                                : `${saved.SheetNo} : approved in full, Tk ${emiClaimMoney(saved.ApprovedTotal)}.`);
                    }),

                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The sheet could not be approved.');
                    this.cdr.detectChanges();
                }
            });
    }
}
