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
import { ControlTab, ControlTabsComponent } from '../../../../../shared/components/controls/control-tabs/control-tabs';
import { DropdownComponent } from '../../../../../shared/components/controls/dropdown/dropdown';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { TextboxComponent } from '../../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent, ListTableRowAction, ListTableRowActionEvent } from '../../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { PaymentDeskComponent } from '../../../../../shared/components/accounting/payment-desk/payment-desk';
import { AccountingLookupService } from '../../../../../shared/components/accounting/accounting-lookup.service';
import { AuthenticationStorageService } from '../../../../../core/authentication/authentication-storage.service';

import
{
    PaymentMode,
    VoucherDebitLine,
    VoucherLedger,
    debitDetailIssue,
    emptyDebitLine,
    isDebitRowReady,
    needsDetails
}
from '../../../../../shared/components/accounting/accounting.models';

// (the progress bar of the payment pages)
import { AppProgressService as HrProgressService } from '../../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import { CustomerProfilesService } from '../../../../settings/client-settings/services/customer-profiles.service';

import
{
    regPayDay,
    regPayMoney,
    regPayToDate,
    regPayToText
}
from '../../../registration-processing/models/registration-payments.model';

import
{
    OwnershipBike,
    OwnershipPage,
    OwnershipTransfer,
    ownershipStatusText
}
from '../../models/ownership-transfers.model';

import
{
    OwnershipTransfersService
}
from '../../services/ownership-transfers.service';


type TabId =
    'process' | 'completed' | 'cancelled' | 'all';

type ListRow =
    OwnershipTransfer
    &
    {
        DateText: string;
        AmountText: string;
        StatusText: string;
        StatusColor: string;
        DocsText: string;
    };

type MoneyKind =
    'collect' | 'brta' | 'refund';

type StepKind =
    'completed' | 'handed' | 'undo' | '';

const MODES:
    PaymentMode[] =
    ['Cash', 'Bank', 'MFS'];

const MODE_LEDGER_TYPES:
    Record<string, string> =
{
    Cash:'Cash',
    Bank:'Bank',
    MFS:'MFS'
};

const PAGE =
    'Ownership Transfers';

const BASE =
    '/registration-management/after-sales-registration/ownership-transfers';

const money2 =
    (value: number): number => Math.round((Number(value) || 0) * 100) / 100;

const VOUCHER_KEYS:
    Record<string, string> =
{
    Receipt:'receipt-voucher',
    Payment:'payment-voucher',
    Journal:'journal-voucher'
};

const RULES:
    string[] =
[
    'One transfer at a time per bike (ours or outside, from Tax Token Renewals).',
    'Collect : a Receipt Voucher into the Ownership Transfer Collection Account.',
    'Pay BRTA : once every document is ticked (Payment Voucher).',
    'Completed : the bike and its Customer File go to the new owner; the service charge goes to income (Journal Voucher).',
    'Cancel & refund only before BRTA is paid. Undo goes one step back.'
];


//===============================================================
// Ownership Transfers (hand-written page, 2026-11-25; NO Code
// Sync) : Registration Management > After-Sales Registration.
//
//   list   tabs In Process / Completed / Cancelled / All
//   add    a new transfer : the bike, the new owner, documents,
//          fees, the money (Receipt Voucher)
//   view   one transfer : its 4 steps, documents, cancel, undo
//===============================================================

@Component(
{
    selector:'ownership-transfers',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        DropdownComponent,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        PaymentDeskComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./ownership-transfers.html',
    styleUrl:'./ownership-transfers.css'
})
export class OwnershipTransfersPage
implements OnInit
{
    private readonly service = inject(OwnershipTransfersService);
    private readonly customers = inject(CustomerProfilesService);
    private readonly lookup = inject(AccountingLookupService);

    // The branch of the login : the money accounts offered are the
    // ones of this branch (owner 2026-12-08 : Head Office petty cash
    // showed at a showroom)
    private readonly moneyBranch =
        String(inject(AuthenticationStorageService).getUser()?.branchName ?? '').trim().toUpperCase();
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progressDialog = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'Ownership Transfers';
    readonly subtitle = 'After-Sales Registration : a registered bike changes owner at BRTA, done by us';
    readonly icon = 'fas fa-right-left';

    readonly rules = RULES;

    mode:
        'list' | 'add' | 'view' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly asDate = regPayToDate;

    money(value: number): string
    {
        return regPayMoney(value);
    }

    day(text: string): string
    {
        return text ? regPayDay(text) : '';
    }

    statusText(status: string): string
    {
        return ownershipStatusText(status);
    }

    private today =
        regPayToText(new Date());

    page:
        OwnershipPage | null = null;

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
        bodyScrollable:true,
        fixedHeight:true
    };

    selectedTab:
        TabId = 'process';

    private all:
        ListRow[] = [];

    rows:
        ListRow[] = [];

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    summaryItems:
        { label: string; value: string }[] = [];

    get tabs(): ControlTab[]
    {
        const open = this.all.filter(x => this.isOpen(x.Status)).length;

        return [
            { id:'process', label:`In Process (${open})` },
            { id:'completed', label:'Completed' },
            { id:'cancelled', label:'Cancelled' },
            { id:'all', label:'All' }
        ];
    }

    private isOpen(status: string): boolean
    {
        return status === 'Collected' || status === 'PaidToBrta' || status === 'Completed';
    }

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
            key:'view',
            icon:'fas fa-folder-open',
            title:'Open the transfer : its steps and documents',
            tone:'primary'
        },
        {
            key:'print',
            icon:'fas fa-print',
            title:'Print the receipt',
            tone:'primary',
            visible:(row: ListRow) => !!row.ReceiptVoucherPublicId
        }
    ];

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Transfer No', field:'Code', width:'200px', align:'center' },
        { header:'Date', field:'DateText', width:'105px', align:'center' },
        { header:'Reg No', field:'RegistrationNo', width:'180px', align:'left' },
        { header:'Chassis', field:'ChassisNo', width:'165px', align:'left' },
        { header:'From', field:'FromCustomerName', width:'170px', align:'left' },
        { header:'To', field:'ToCustomerName', width:'170px', align:'left' },
        { header:'Amount', field:'AmountText', width:'105px', align:'right' },
        { header:'Documents', field:'DocsText', width:'95px', align:'center' },
        { header:'Status', field:'StatusText', width:'120px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
    ];

    //===========================================================
    // Add
    //===========================================================

    bikeId =
        '';

    toCustomerId =
        0;

    transferDate =
        regPayToText(new Date());

    brtaText =
        '';

    serviceText =
        '';

    remarks =
        '';

    // the documents ticked (add form; view while Collected)
    ticked:
        string[] = [];

    private customerList:
        { CustomerId: number; CustomerName: string; Phone1: string }[] = [];

    get bikeItems(): { label: string; value: string }[]
    {
        return (this.page?.Bikes ?? []).map(x => ({
            label:`${x.RegistrationNo}  |  ${x.CustomerName}  |  ${x.ChassisNo}`,
            value:x.PublicId
        }));
    }

    get pickedBike(): OwnershipBike | null
    {
        return (this.page?.Bikes ?? []).find(x => x.PublicId === this.bikeId) ?? null;
    }

    get customerItems(): { label: string; value: number }[]
    {
        const owner = this.pickedBike?.CustomerId ?? 0;

        return this.customerList
            .filter(x => x.CustomerId !== owner)
            .map(x => ({ label:`${x.CustomerName} - ${x.Phone1}`, value:x.CustomerId }));
    }

    private num(text: string): number
    {
        return money2(Number(String(text ?? '').replace(/,/g, '')));
    }

    get brtaFee(): number { return this.num(this.brtaText); }

    get serviceCharge(): number { return this.num(this.serviceText); }

    get addTotal(): number
    {
        return money2(this.brtaFee + this.serviceCharge);
    }

    get documents(): { Key: string; Name: string }[]
    {
        return this.page?.Documents ?? [];
    }

    isTicked(key: string): boolean
    {
        return this.ticked.includes(key);
    }

    toggleDoc(key: string):
        void
    {
        this.ticked = this.isTicked(key) ? this.ticked.filter(x => x !== key) : [...this.ticked, key];
        this.cdr.detectChanges();
    }

    get docsDone(): number
    {
        return this.documents.filter(d => this.ticked.includes(d.Key)).length;
    }

    //===========================================================
    // View
    //===========================================================

    transfer:
        OwnershipTransfer | null = null;

    stepState(step: number): 'done' | 'now' | 'next'
    {
        const r = this.transfer;

        if (!r || r.Status === 'Cancelled')
        {
            return 'next';
        }

        const reached =
            r.Status === 'Collected' ? 1
            : r.Status === 'PaidToBrta' ? 2
            : r.Status === 'Completed' ? 3
            : 4;

        return step <= reached ? 'done' : step === reached + 1 ? 'now' : 'next';
    }

    get canUndo(): boolean
    {
        const s = this.transfer?.Status;

        return s === 'HandedOver' || s === 'Completed' || s === 'PaidToBrta';
    }

    get docsChanged(): boolean
    {
        const saved = (this.transfer?.Documents ?? '').split(',').filter(x => !!x).sort().join(',');

        return saved !== [...this.ticked].sort().join(',');
    }

    get undoText(): string
    {
        const r = this.transfer;

        return !r ? ''
            : r.Status === 'HandedOver' ? 'The handover is taken back : the transfer is Completed again.'
            : r.Status === 'Completed' ? `The completion is taken back : the bike goes back to ${r.FromCustomerName}${r.JournalVoucherNo ? ', Journal Voucher ' + r.JournalVoucherNo + ' is cancelled' : ''}.`
            : r.Status === 'PaidToBrta' ? `The BRTA payment is taken back : Payment Voucher ${r.BrtaVoucherNo} is cancelled.`
            : '';
    }

    //===========================================================
    // The money
    //===========================================================

    moneyKind:
        MoneyKind = 'collect';

    moneyOpen =
        false;

    moneyDate =
        regPayToText(new Date());

    moneyReason =
        '';

    private ledgers:
        VoucherLedger[] = [];

    deskRows:
        VoucherDebitLine[] = [];

    deskInput:
        VoucherDebitLine[] = [];

    deskMode:
        PaymentMode = 'Cash';

    deskLedgerCode =
        '';

    deskAmountText =
        '';

    deskOpen =
        false;

    private deskBefore:
        VoucherDebitLine[] = [];

    readonly modeItems =
        MODES.map(x => ({ label:x, value:x }));

    get moneyAmount(): number
    {
        const r = this.transfer;

        return this.moneyKind === 'collect' ? this.addTotal
            : !r ? 0
            : this.moneyKind === 'brta' ? money2(r.BrtaFee)
            : money2(r.Amount);
    }

    get ledgerItems(): { label: string; value: string }[]
    {
        const type = MODE_LEDGER_TYPES[this.deskMode] ?? '';
        const receipt = this.moneyKind === 'collect';

        return this.ledgers
            .filter(x => x.LedgerType === type && x.IsActive && (receipt ? x.CollectionAccount : x.PaymentAccount))
            .filter
            (
                x =>
                {
                    // cash : this branch only; bank / MFS of another
                    // branch only when not kept for that branch alone
                    if (!this.moneyBranch)
                    {
                        return true;
                    }

                    const own = (x.Branch ?? '').trim().toUpperCase() === this.moneyBranch;

                    return type === 'Cash' ? own : !x.BranchExclusive || own;
                }
            )
            .map(x => ({ label:x.LedgerName, value:x.LedgerCode }));
    }

    get deskTotal(): number
    {
        return money2(this.deskRows.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0));
    }

    get deskRemaining(): number
    {
        return money2(Math.max(0, this.moneyAmount - this.deskTotal));
    }

    get deskAllReady(): boolean
    {
        return this.deskRows.every(x => isDebitRowReady(x));
    }

    get deskDetailCount(): number
    {
        return this.deskRows.filter(x => needsDetails(x.Mode)).length;
    }

    get deskVerified(): number
    {
        return this.deskRows.filter(x => needsDetails(x.Mode) && isDebitRowReady(x)).length;
    }

    needsDesk(row: VoucherDebitLine): boolean
    {
        return needsDetails(row.Mode);
    }

    rowState(row: VoucherDebitLine): string
    {
        if (!needsDetails(row.Mode))
        {
            return 'Ready';
        }

        if (isDebitRowReady(row))
        {
            return 'Verified';
        }

        return debitDetailIssue(row) ? 'Details needed' : 'Ready to verify';
    }

    //===========================================================
    // Step dialogs
    //===========================================================

    stepKind:
        StepKind = '';

    stepDate =
        regPayToText(new Date());

    referenceNo =
        '';

    handedTo =
        'Customer';

    handedName =
        '';

    handedPhone =
        '';

    undoReason =
        '';

    readonly handedItems =
    [
        { label:'New owner', value:'Customer' },
        { label:'Nominee', value:'Nominee' }
    ];

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        const data = this.route.snapshot.data;
        const id = this.route.snapshot.paramMap.get('id') ?? '';

        const wanted = this.route.snapshot.queryParamMap.get('tab') ?? '';

        if (['process', 'completed', 'cancelled', 'all'].includes(wanted))
        {
            this.selectedTab = wanted as TabId;
        }

        this.mode = data['mode'] === 'add' ? 'add' : data['mode'] === 'view' ? 'view' : 'list';

        this.loadPage(() =>
        {
            if (this.mode === 'add')
            {
                this.startAdd();
            }
            else if (this.mode === 'view' && id)
            {
                this.loadTransfer(id);
            }
        });

        this.lookup
            .getLedgers(true)
            .subscribe(
            {
                next:ledgers =>
                {
                    this.ledgers = ledgers ?? [];
                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The money accounts could not be loaded.')
            });
    }

    loadPage(after?: () => void):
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
                    this.page = page;
                    this.today = page.Today || this.today;
                    this.all = (page.Transfers ?? []).map(x => this.listRow(x));
                    this.loading = false;
                    this.apply();
                    after?.();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The ownership transfers could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private listRow(x: OwnershipTransfer): ListRow
    {
        const have = (x.Documents ?? '').split(',').filter(k => !!k).length;

        return {
            ...x,
            DateText:regPayDay(x.TransferDate),
            AmountText:regPayMoney(x.Amount),
            StatusText:ownershipStatusText(x.Status),
            StatusColor:
                x.Status === 'Cancelled' ? '#b4232c'
                : x.Status === 'HandedOver' ? '#047857'
                : x.Status === 'Completed' ? '#1d6b62'
                : '#2b3f9e',
            DocsText:`${have} / ${this.page?.Documents?.length ?? 8}`
        };
    }

    private apply():
        void
    {
        const find = this.searchText.trim().toLowerCase();

        const matched =
            this.all.filter(x =>
                (this.selectedTab === 'all'
                    || (this.selectedTab === 'process' && this.isOpen(x.Status))
                    || (this.selectedTab === 'completed' && x.Status === 'HandedOver')
                    || (this.selectedTab === 'cancelled' && x.Status === 'Cancelled'))
                && (!find || [x.Code, x.RegistrationNo, x.ChassisNo, x.FromCustomerName, x.ToCustomerName, x.ToCustomerPhone, x.ReceiptVoucherNo]
                    .some(v => (v ?? '').toLowerCase().includes(find))));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        const live = this.all.filter(x => x.Status !== 'Cancelled');

        this.summaryItems =
            [
                { label:'In process', value:String(this.all.filter(x => this.isOpen(x.Status)).length) },
                { label:'Completed', value:String(this.all.filter(x => x.Status === 'HandedOver').length) },
                { label:'Collected', value:`Tk ${regPayMoney(live.reduce((s, x) => s + x.Amount, 0))}` },
                { label:'Service charge', value:`Tk ${regPayMoney(live.reduce((s, x) => s + x.ServiceCharge, 0))}` }
            ];

        this.cdr.detectChanges();
    }

    get typeNote(): string
    {
        return 'In Process = collected, BRTA paid or completed (papers not handed over yet). Completed = handed over.';
    }

    onTab(value: string):
        void
    {
        this.selectedTab = (['process', 'completed', 'cancelled', 'all'].includes(value) ? value : 'process') as TabId;
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string): void { this.searchText = value ?? ''; this.currentPage = 1; this.apply(); }

    onPageChange(page: number): void { this.currentPage = page; this.apply(); }

    onPageSizeChange(size: number): void { this.pageSize = size; this.currentPage = 1; this.apply(); }

    onSort(_event: any): void { }

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        const row = event.row as ListRow;

        if (event.key === 'view')
        {
            void this.router.navigate([BASE, 'view', row.PublicId]);
        }
        else if (event.key === 'print')
        {
            this.printVoucher('Receipt', row.ReceiptVoucherPublicId);
        }
    }

    printVoucher(type: string, publicId: string | null):
        void
    {
        const key = VOUCHER_KEYS[type] ?? '';

        if (!key || !publicId)
        {
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(['/print-viewer', key, publicId], { queryParams:{ doc:'all' } }));

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print', 'The browser blocked the print window : allow pop-ups for this site.');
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
        this.deskOpen = false;
        this.moneyOpen = false;
        this.stepKind = '';

        void this.router.navigate([BASE, 'list']);
    }

    //===========================================================
    // Add
    //===========================================================

    private startAdd():
        void
    {
        this.moneyKind = 'collect';
        this.bikeId = '';
        this.toCustomerId = 0;
        this.transferDate = this.today;
        this.brtaText = '';
        this.serviceText = this.page?.ServiceCharge ? String(this.page.ServiceCharge) : '';
        this.remarks = '';
        this.ticked = [];
        this.clearDesk();

        this.customers
            .getAll()
            .subscribe(
            {
                next:rows =>
                {
                    this.customerList =
                        (rows ?? [])
                            .filter((x: any) => x.IsActive !== false)
                            .map((x: any) => ({ CustomerId:Number(x.CustomerId), CustomerName:String(x.CustomerName ?? ''), Phone1:String(x.Phone1 ?? '') }));

                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The customers could not be loaded.')
            });
    }

    onBike(value: any): void { this.bikeId = String(value ?? ''); this.cdr.detectChanges(); }

    onToCustomer(value: any): void { this.toCustomerId = Number(value) || 0; }

    onTransferDate(date: Date | null): void { this.transferDate = regPayToText(date); }

    onBrta(value: any): void { this.brtaText = String(value ?? ''); this.afterAmounts(); }

    onService(value: any): void { this.serviceText = String(value ?? ''); this.afterAmounts(); }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); }

    private afterAmounts():
        void
    {
        if (this.deskTotal > this.moneyAmount)
        {
            this.clearDesk();
        }

        this.deskAmountText = this.deskRemaining > 0 ? String(this.deskRemaining) : '';
        this.cdr.detectChanges();
    }

    private deskProblem(): string
    {
        if (this.deskRows.length === 0)
        {
            return 'Add the payment mode : Cash, Bank or MFS.';
        }

        if (this.deskTotal !== this.moneyAmount)
        {
            return `The payment modes add up to Tk ${regPayMoney(this.deskTotal)}; the amount is Tk ${regPayMoney(this.moneyAmount)}.`;
        }

        const waiting = this.deskRows.find(x => !isDebitRowReady(x));

        return waiting
            ? `${waiting.Mode} ${waiting.LedgerName} : ${debitDetailIssue(waiting) || 'verify the row'} (open the Payment Desk on the row).`
            : '';
    }

    private moneyBody(): any[]
    {
        return this.deskRows.map(x => ({
            Mode:x.Mode,
            LedgerType:x.LedgerType,
            SubGroupCode:x.SubGroupCode,
            SubGroupName:x.SubGroupName,
            LedgerCode:x.LedgerCode,
            LedgerName:x.LedgerName,
            AccountId:x.AccountId,
            Amount:x.Amount,
            ShortNotes:x.ShortNotes ?? '',
            ChargePercent:x.ChargePercent || 0,
            ChargeAmount:x.ChargeAmount || 0,
            ChargeBorneBy:x.ChargeBorneBy || '',
            TransactionRef:x.TransactionRef ?? '',
            PayeeName:x.PayeeName ?? '',
            PayeeAccount:x.PayeeAccount ?? '',
            CheckNo:'',
            CheckDate:'',
            CheckBank:''
        }));
    }

    onCollect():
        void
    {
        const bike = this.pickedBike;

        if (this.isSaving)
        {
            return;
        }

        const problem =
            !bike ? 'Pick the bike.'
            : !this.toCustomerId ? 'Pick the new owner.'
            : !this.transferDate ? 'Date is required.'
            : !(this.brtaFee > 0) ? 'BRTA fee is required.'
            : this.deskProblem();

        if (problem)
        {
            this.toast.error('Validation', problem);
            return;
        }

        const buyer = this.customerList.find(x => x.CustomerId === this.toCustomerId)?.CustomerName ?? '';

        this.confirmDialog.open(
            PAGE,
            `Collect Tk ${regPayMoney(this.addTotal)} from ${buyer} to transfer ${bike!.RegistrationNo} from ${bike!.CustomerName}? A Receipt Voucher is written and posted.`,
            () => this.collect(),
            'Collect',
            'Back',
            'primary');
    }

    private collect():
        void
    {
        this.isSaving = true;
        this.progressDialog.show('Saving', 'Saving the transfer...', false);

        this.service
            .collect(
            {
                BikePublicId:this.bikeId,
                ToCustomerId:this.toCustomerId,
                TransferDate:this.transferDate,
                Documents:this.ticked,
                BrtaFee:this.brtaFee,
                ServiceCharge:this.serviceCharge,
                Remarks:this.remarks.trim(),
                Debits:this.moneyBody()
            })
            .subscribe(
            {
                next:transfer =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.clearDesk();
                        this.toast.success('Saved', `${transfer.Code} : Receipt Voucher ${transfer.ReceiptVoucherNo}.`);
                        void this.router.navigate([BASE, 'view', transfer.PublicId]);
                    }),
                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The transfer could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // View
    //===========================================================

    private loadTransfer(id: string):
        void
    {
        this.service
            .get(id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:transfer =>
                {
                    this.transfer = transfer;
                    this.ticked = (transfer.Documents ?? '').split(',').filter(x => !!x);
                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.toast.error('Error', error?.error?.message ?? 'The transfer could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private reload():
        void
    {
        const id = this.transfer?.PublicId;

        if (id)
        {
            this.loadTransfer(id);
        }
    }

    saveDocuments():
        void
    {
        const r = this.transfer;

        if (r)
        {
            this.runStep(r, 'documents', { Documents:this.ticked }, `${r.Code} : documents saved.`, () => undefined);
        }
    }

    openMoney(kind: 'brta' | 'refund'):
        void
    {
        const r = this.transfer;

        if (!r)
        {
            return;
        }

        if (kind === 'brta' && (this.docsDone < this.documents.length || this.docsChanged))
        {
            this.toast.error(PAGE, this.docsChanged ? 'Save the documents first.' : 'Tick every document first : BRTA is paid once the set is complete.');
            return;
        }

        this.moneyKind = kind;
        this.moneyDate = this.today;
        this.moneyReason = '';
        this.clearDesk();
        this.moneyOpen = true;
        this.afterAmounts();
    }

    closeMoney():
        void
    {
        this.moneyOpen = false;
        this.clearDesk();
        this.cdr.detectChanges();
    }

    onMoneyDate(date: Date | null): void { this.moneyDate = regPayToText(date); }

    onMoneyReason(value: any): void { this.moneyReason = String(value ?? ''); }

    saveMoney():
        void
    {
        const r = this.transfer;

        if (!r || this.isSaving)
        {
            return;
        }

        const problem =
            !this.moneyDate ? 'Date is required.'
            : this.moneyKind === 'refund' && this.moneyReason.trim().length < 5 ? 'Write why it is cancelled (at least 5 characters).'
            : this.deskProblem();

        if (problem)
        {
            this.toast.error('Validation', problem);
            return;
        }

        const refund = this.moneyKind === 'refund';

        this.runStep(
            r,
            refund ? 'cancel' : 'pay-brta',
            { Date:this.moneyDate, Reason:this.moneyReason.trim(), Credits:this.moneyBody() },
            refund ? `${r.Code} cancelled : Tk ${regPayMoney(r.Amount)} refunded.` : `${r.Code} : BRTA paid. Mark it Completed when BRTA gives the new papers.`,
            () => { this.moneyOpen = false; this.clearDesk(); });
    }

    openStep(kind: 'completed' | 'handed' | 'undo'):
        void
    {
        const r = this.transfer;

        if (!r)
        {
            return;
        }

        this.stepKind = kind;
        this.stepDate = this.today;
        this.undoReason = '';
        this.referenceNo = '';
        this.handedTo = 'Customer';
        this.handedName = r.ToCustomerName;
        this.handedPhone = r.ToCustomerPhone;
        this.cdr.detectChanges();
    }

    closeStep(): void { this.stepKind = ''; this.cdr.detectChanges(); }

    onStepDate(date: Date | null): void { this.stepDate = regPayToText(date); }

    onReferenceNo(value: any): void { this.referenceNo = String(value ?? ''); }

    onHandedTo(value: any):
        void
    {
        const r = this.transfer;

        this.handedTo = String(value ?? 'Customer');
        this.handedName = this.handedTo === 'Customer' ? (r?.ToCustomerName ?? '') : '';
        this.handedPhone = this.handedTo === 'Customer' ? (r?.ToCustomerPhone ?? '') : '';
        this.cdr.detectChanges();
    }

    onHandedName(value: any): void { this.handedName = String(value ?? ''); }

    onHandedPhone(value: any): void { this.handedPhone = String(value ?? ''); }

    onUndoReason(value: any): void { this.undoReason = String(value ?? ''); }

    saveStep():
        void
    {
        const r = this.transfer;

        if (!r || this.isSaving)
        {
            return;
        }

        if (this.stepKind === 'completed')
        {
            if (!this.stepDate)
            {
                this.toast.error('Validation', 'Date is required.');
                return;
            }

            this.runStep(r, 'completed', { Date:this.stepDate, ReferenceNo:this.referenceNo.trim() },
                `${r.Code} : completed, ${r.RegistrationNo} now belongs to ${r.ToCustomerName}.`,
                () => this.stepKind = '');
        }
        else if (this.stepKind === 'handed')
        {
            if (!this.stepDate || (this.handedTo === 'Nominee' && !this.handedName.trim()))
            {
                this.toast.error('Validation', this.stepDate ? 'The nominee\'s name is required.' : 'Date is required.');
                return;
            }

            this.runStep(r, 'handed-over', { Date:this.stepDate, HandedTo:this.handedTo, Name:this.handedName.trim(), Phone:this.handedPhone.trim() },
                `${r.Code} : the papers are handed over.`,
                () => this.stepKind = '');
        }
        else if (this.stepKind === 'undo')
        {
            if (this.undoReason.trim().length < 5)
            {
                this.toast.error('Validation', 'Write why the step is taken back (at least 5 characters).');
                return;
            }

            this.runStep(r, 'undo', { Reason:this.undoReason.trim() }, `${r.Code} : the step is taken back.`, () => this.stepKind = '');
        }
    }

    private runStep(r: OwnershipTransfer, step: string, body: any, done: string, after: () => void):
        void
    {
        this.isSaving = true;
        this.progressDialog.show('Saving', `Saving ${r.Code}...`, false);

        this.service
            .step(r.PublicId, step, body)
            .subscribe(
            {
                next:() =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        after();
                        this.toast.success('Saved', done);
                        this.reload();
                        this.loadPage();
                    }),
                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The step could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }


    //===========================================================
    // The desk rows
    //===========================================================

    private clearDesk():
        void
    {
        this.deskRows = [];
        this.deskInput = [];
        this.deskAmountText = '';
        this.deskLedgerCode = '';
        this.deskOpen = false;
    }

    onDeskMode(value: any):
        void
    {
        this.deskMode = (String(value ?? 'Cash') as PaymentMode);
        this.deskLedgerCode = '';
        this.cdr.detectChanges();
    }

    onDeskLedger(value: any): void { this.deskLedgerCode = String(value ?? ''); this.cdr.detectChanges(); }

    onDeskAmount(value: any): void { this.deskAmountText = String(value ?? ''); }

    addDeskRow():
        void
    {
        const ledger = this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if (!ledger)
        {
            this.toast.error(PAGE, this.moneyKind === 'collect' ? 'Pick the account the money is received in.' : 'Pick the account the money goes out of.');
            return;
        }

        const amount = money2(Number(this.deskAmountText.replace(/,/g, '')));

        if (!(amount > 0))
        {
            this.toast.error(PAGE, 'Amount must be more than 0.');
            return;
        }

        if (amount > this.deskRemaining)
        {
            this.toast.error(PAGE, `Only Tk ${regPayMoney(this.deskRemaining)} is left.`);
            return;
        }

        const mode = this.deskMode;

        const row: VoucherDebitLine =
        {
            ...emptyDebitLine(mode),
            LedgerType:ledger.LedgerType,
            SubGroupCode:ledger.SubGroupCode,
            SubGroupName:ledger.SubGroupName,
            LedgerCode:ledger.LedgerCode,
            LedgerName:ledger.LedgerName,
            AccountId:ledger.AccountId,
            Amount:amount,
            ChargePercent:mode === 'MFS' ? money2(ledger.ChargePercent) : 0,
            ChargeAmount:mode === 'MFS' ? money2(amount * (ledger.ChargePercent || 0) / 100) : 0,
            ChargeBorneBy:mode === 'MFS' ? 'Company' : ''
        };

        this.deskRows = [...this.deskRows, row];
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskLedgerCode = '';
        this.afterAmounts();

        if (needsDetails(mode))
        {
            this.openDesk();
        }
    }

    removeDeskRow(index: number):
        void
    {
        this.deskRows = this.deskRows.filter((_, i) => i !== index);
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.afterAmounts();
    }

    openDesk():
        void
    {
        this.deskBefore = this.deskRows.map(x => ({ ...x }));
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskOpen = true;
        this.cdr.detectChanges();
    }

    okDesk(): void { this.deskOpen = false; this.cdr.detectChanges(); }

    closeDesk():
        void
    {
        this.deskRows = this.deskBefore.map(x => ({ ...x }));
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskOpen = false;
        this.cdr.detectChanges();
    }

    onDeskChange(lines: VoucherDebitLine[]):
        void
    {
        this.deskRows = (lines ?? []).map(x => ({ ...x }));
        this.cdr.detectChanges();
    }

    onDeskValidChange(_value: boolean): void { this.cdr.detectChanges(); }
}
