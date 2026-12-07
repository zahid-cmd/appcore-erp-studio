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
    TAX_TOKEN_CALL_RESULTS,
    TaxTokenBike,
    TaxTokenBikeDetail,
    TaxTokenPage,
    TaxTokenRenewal,
    taxTokenStatusText
}
from '../../models/tax-token-renewals.model';

import
{
    TaxTokenRenewalsService
}
from '../../services/tax-token-renewals.service';


type TabId =
    'due' | 'overdue' | 'process' | 'renewed' | 'all';

type BikeRow =
    TaxTokenBike
    &
    {
        ExpiryText: string;
        DaysText: string;
        StateText: string;
        StateColor: string;
        PlanText: string;
    };

type RenewalRow =
    TaxTokenRenewal
    &
    {
        DateText: string;
        AmountText: string;
        StatusText: string;
        StatusColor: string;
        NewExpiryText: string;
    };

// The money dialog : collect (receipt), pay BRTA / refund (payment)
type MoneyKind =
    'collect' | 'brta' | 'refund';

// A step dialog of a renewal
type StepKind =
    'renewed' | 'handed' | 'undo' | 'call' | 'outside' | '';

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
    'Tax Token Renewals';

const BASE =
    '/registration-management/after-sales-registration/tax-token-renewals';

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
    'Collect : a Receipt Voucher : cash / bank / MFS debited, Tax Token Collection Account credited (all of it).',
    'Pay BRTA (next step) : a Payment Voucher : Tax Token Collection Account debited with the BRTA fee + late fine.',
    'Renewed : the new expiry date and token no; a Journal Voucher moves the service charge to Tax Token Renewal Income.',
    'Handed over : the token goes to the customer or a nominee. No accounting.',
    'Cancel only before BRTA is paid : the whole amount is refunded by a Payment Voucher.',
    'One renewal in process per bike. The ledgers are chosen on Posting Setup (Tax Token Collection Account, Tax Token Renewal Income).'
];


//===============================================================
// Tax Token Renewals (hand-written page, 2026-11-25; NO Code
// Sync) : Registration Management > After-Sales Registration.
//
//   list    tabs Due Soon / Overdue / In Process / Renewed / All;
//           a bike : log a call, Renew, view
//   renew   collect the renewal money (Receipt Voucher)
//   view    one bike : the steps of its renewal in process (Pay
//           BRTA, Renewed, Handed over, Cancel, Undo), its
//           renewals and calls
//===============================================================

@Component(
{
    selector:'tax-token-renewals',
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
    templateUrl:'./tax-token-renewals.html',
    styleUrl:'./tax-token-renewals.css'
})
export class TaxTokenRenewalsPage
implements OnInit
{
    private readonly service = inject(TaxTokenRenewalsService);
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

    readonly title = 'Tax Token Renewals';
    readonly subtitle = 'After-Sales Registration : bikes whose tax token runs out, renewed by us';
    readonly icon = 'fas fa-file-invoice';

    readonly rules = RULES;

    mode:
        'list' | 'renew' | 'view' = 'list';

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
        return taxTokenStatusText(status);
    }

    private today =
        regPayToText(new Date());

    page:
        TaxTokenPage | null = null;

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
        TabId = 'due';

    get tabs(): ControlTab[]
    {
        const bikes = this.bikes;

        const count = (fn: (x: BikeRow) => boolean) => bikes.filter(fn).length;

        return [
            { id:'due', label:`Due Soon (${count(x => x.State === 'DueSoon')})` },
            { id:'overdue', label:`Overdue (${count(x => x.State === 'Overdue')})` },
            { id:'process', label:`In Process (${count(x => x.State === 'InProcess')})` },
            { id:'renewed', label:'Renewals' },
            { id:'all', label:'All Bikes' }
        ];
    }

    private bikes:
        BikeRow[] = [];

    private renewals:
        RenewalRow[] = [];

    bikeRows:
        BikeRow[] = [];

    renewalRows:
        RenewalRow[] = [];

    searchText =
        '';

    branchFilter =
        0;

    sourceFilter =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    get branchItems(): { label: string; value: number }[]
    {
        return [
            { label:'All Showrooms', value:0 },
            ...(this.page?.Branches ?? []).map(x => ({ label:x.BranchName, value:x.BranchId }))
        ];
    }

    readonly sourceItems =
    [
        { label:'Ours + Outside', value:'' },
        { label:'Ours only', value:'Ours' },
        { label:'Outside only', value:'Outside' }
    ];

    summaryItems:
        { label: string; value: string }[] = [];

    get isRenewalTab(): boolean
    {
        return this.selectedTab === 'renewed';
    }

    readonly actions:
        ListTableActions =
    {
        view:false,
        edit:false,
        delete:false
    };

    readonly bikeActions:
        ListTableRowAction[] =
    [
        {
            key:'call',
            icon:'fas fa-phone',
            title:'Log a call',
            tone:'primary'
        },
        {
            key:'renew',
            icon:'fas fa-rotate',
            title:'Renew : collect the money',
            tone:'primary',
            visible:(row: BikeRow) => !row.OpenRenewalPublicId
        },
        {
            key:'view',
            icon:'fas fa-folder-open',
            title:'Open the bike : its renewal steps, renewals and calls',
            tone:'primary'
        }
    ];

    readonly renewalActions:
        ListTableRowAction[] =
    [
        {
            key:'view',
            icon:'fas fa-folder-open',
            title:'Open the bike',
            tone:'primary'
        },
        {
            key:'print',
            icon:'fas fa-print',
            title:'Print the receipt',
            tone:'primary',
            visible:(row: RenewalRow) => !!row.ReceiptVoucherPublicId
        }
    ];

    get rowActions(): ListTableRowAction[]
    {
        return this.isRenewalTab ? this.renewalActions : this.bikeActions;
    }

    private readonly bikeColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Customer', field:'CustomerName', width:'190px', align:'left' },
        { header:'Phone', field:'CustomerPhone', width:'120px', align:'left' },
        { header:'Reg No', field:'RegistrationNo', width:'190px', align:'left' },
        { header:'Chassis', field:'ChassisNo', width:'170px', align:'left' },
        { header:'Plan', field:'PlanText', width:'170px', align:'left' },
        { header:'Token Expires', field:'ExpiryText', width:'115px', align:'center' },
        { header:'Days Left', field:'DaysText', width:'95px', align:'right' },
        { header:'State', field:'StateText', width:'130px', align:'left', dotField:'StateColor' },
        { header:'Last Call', field:'LastCall', width:'150px', align:'left' },
        { header:'Source', field:'Source', width:'80px', align:'left' },
        { header:'Actions', field:'actions', type:'actions', width:'130px', align:'center' }
    ];

    private readonly renewalColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Renewal No', field:'Code', width:'200px', align:'center' },
        { header:'Date', field:'DateText', width:'105px', align:'center' },
        { header:'Customer', field:'CustomerName', width:'180px', align:'left' },
        { header:'Reg No', field:'RegistrationNo', width:'180px', align:'left' },
        { header:'Years', field:'Years', width:'60px', align:'center' },
        { header:'Amount', field:'AmountText', width:'110px', align:'right' },
        { header:'New Expiry', field:'NewExpiryText', width:'110px', align:'center' },
        { header:'Token No', field:'TokenNo', width:'130px', align:'left' },
        { header:'Status', field:'StatusText', width:'120px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
    ];

    get columns(): ListTableColumn[]
    {
        return this.isRenewalTab ? this.renewalColumns : this.bikeColumns;
    }

    //===========================================================
    // One bike (renew / view)
    //===========================================================

    detail:
        TaxTokenBikeDetail | null = null;

    get bike(): TaxTokenBike | null
    {
        return this.detail?.Bike ?? null;
    }

    // the renewal in process
    get open(): TaxTokenRenewal | null
    {
        return this.detail?.Renewals.find(x => x.Status === 'Collected' || x.Status === 'PaidToBrta' || x.Status === 'Renewed') ?? null;
    }

    // the latest renewal (its steps show when nothing is open)
    get current(): TaxTokenRenewal | null
    {
        return this.open ?? this.detail?.Renewals[0] ?? null;
    }

    stepState(step: number): 'done' | 'now' | 'next'
    {
        const r = this.current;

        if (!r || r.Status === 'Cancelled')
        {
            return 'next';
        }

        const reached =
            r.Status === 'Collected' ? 1
            : r.Status === 'PaidToBrta' ? 2
            : r.Status === 'Renewed' ? 3
            : 4;

        return step <= reached ? 'done' : step === reached + 1 ? 'now' : 'next';
    }

    // Renew form
    renewDate =
        regPayToText(new Date());

    renewYears =
        1;

    brtaText =
        '';

    fineText =
        '';

    serviceText =
        '';

    renewRemarks =
        '';

    get yearItems(): { label: string; value: number }[]
    {
        const plan = this.bike?.ValidityYears || 1;

        const items = [{ label:`${plan} year${plan === 1 ? '' : 's'} (plan)`, value:plan }];

        if (plan !== 1)
        {
            items.push({ label:'1 year', value:1 });
        }

        return items;
    }

    private num(text: string): number
    {
        return money2(Number(String(text ?? '').replace(/,/g, '')));
    }

    get brta(): number { return this.num(this.brtaText); }
    get fine(): number { return this.num(this.fineText); }
    get serviceCharge(): number { return this.num(this.serviceText); }

    get renewTotal(): number
    {
        return money2(this.brta + this.fine + this.serviceCharge);
    }

    // the expiry the renewal will give (from the old one)
    get newExpiryPreview(): string
    {
        const b = this.bike;

        if (!b?.TokenExpiry)
        {
            return '';
        }

        const d = regPayToDate(b.TokenExpiry);

        if (!d)
        {
            return '';
        }

        d.setFullYear(d.getFullYear() + (this.renewYears || 1));

        return regPayDay(regPayToText(d));
    }

    //===========================================================
    // The money : payment mode rows, then the Payment Desk (MFS)
    //===========================================================

    moneyKind:
        MoneyKind = 'collect';

    // the money dialog (Pay BRTA / Cancel & refund) is open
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

    // the amount the rows must reach
    get moneyAmount(): number
    {
        const r = this.open;

        return this.moneyKind === 'collect' ? this.renewTotal
            : !r ? 0
            : this.moneyKind === 'brta' ? money2(r.BrtaFee + r.LateFine)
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
    // Step dialogs : renewed / handed over / undo / call / an
    // outside bike
    //===========================================================

    stepKind:
        StepKind = '';

    stepDate =
        regPayToText(new Date());

    newExpiry =
        '';

    tokenNo =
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
        { label:'Customer', value:'Customer' },
        { label:'Nominee', value:'Nominee' }
    ];

    // the call
    callBike:
        { PublicId: string; Name: string; RegNo: string } | null = null;

    callResult =
        '';

    callNotes =
        '';

    callDate =
        '';

    readonly callItems =
        TAX_TOKEN_CALL_RESULTS.map(x => ({ label:x, value:x }));

    get callNeedsDate(): boolean
    {
        return this.callResult === 'Renewed elsewhere' || this.callResult === 'Will come';
    }

    // the outside bike
    private customerList:
        { CustomerId: number; CustomerName: string; Phone1: string }[] = [];

    outsideCustomerId =
        0;

    outsideBranchId =
        0;

    outsideRegNo =
        '';

    outsideChassis =
        '';

    outsideEngine =
        '';

    outsideModel =
        '';

    outsideTypeId =
        0;

    outsideExpiry =
        '';

    outsideRemarks =
        '';

    get customerItems(): { label: string; value: number }[]
    {
        return this.customerList.map(x => ({ label:`${x.CustomerName} - ${x.Phone1}`, value:x.CustomerId }));
    }

    get typeItems(): { label: string; value: number }[]
    {
        return (this.page?.Types ?? []).map(x => ({ label:x.Name, value:x.RegistrationTypeId }));
    }

    get branchPickItems(): { label: string; value: number }[]
    {
        return (this.page?.Branches ?? []).map(x => ({ label:x.BranchName, value:x.BranchId }));
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        const data = this.route.snapshot.data;
        const bikeId = this.route.snapshot.paramMap.get('bike') ?? '';

        const wanted = (this.route.snapshot.queryParamMap.get('tab') ?? '') as TabId;

        if (['due', 'overdue', 'process', 'renewed', 'all'].includes(wanted))
        {
            this.selectedTab = wanted;
        }

        this.mode = data['mode'] === 'renew' ? 'renew' : data['mode'] === 'view' ? 'view' : 'list';

        this.loadPage(() =>
        {
            if (this.mode !== 'list' && bikeId)
            {
                this.loadBike(bikeId, true);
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

    //===========================================================
    // Load
    //===========================================================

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

                    this.bikes = (page.Bikes ?? []).map(x => this.bikeRow(x));
                    this.renewals = (page.Renewals ?? []).map(x => this.renewalRow(x));

                    this.loading = false;
                    this.apply();
                    after?.();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The tax token renewals could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private bikeRow(x: TaxTokenBike): BikeRow
    {
        const late = x.DaysLeft < 0;

        return {
            ...x,
            ExpiryText:regPayDay(x.TokenExpiry),
            DaysText:late ? `${-x.DaysLeft} late` : `${x.DaysLeft} d`,
            StateText:
                x.State === 'InProcess' ? `In process : ${x.OpenRenewalStatus}`
                : x.State === 'Overdue' ? 'Overdue'
                : x.State === 'DueSoon' ? 'Due soon'
                : 'Valid',
            StateColor:
                x.State === 'InProcess' ? '#2b3f9e'
                : x.State === 'Overdue' ? '#b4232c'
                : x.State === 'DueSoon' ? '#b45309'
                : '#047857',
            PlanText:`${x.RegistrationTypeName || 'Registration'} · ${x.ValidityYears} yr`
        };
    }

    private renewalRow(x: TaxTokenRenewal): RenewalRow
    {
        return {
            ...x,
            DateText:regPayDay(x.RenewalDate),
            AmountText:regPayMoney(x.Amount),
            StatusText:taxTokenStatusText(x.Status),
            StatusColor:
                x.Status === 'Cancelled' ? '#b4232c'
                : x.Status === 'HandedOver' ? '#047857'
                : x.Status === 'Renewed' ? '#1d6b62'
                : '#2b3f9e',
            NewExpiryText:x.NewExpiry ? regPayDay(x.NewExpiry) : ''
        };
    }

    private apply():
        void
    {
        const find = this.searchText.trim().toLowerCase();

        const match = (values: string[]) =>
            !find || values.some(v => (v ?? '').toLowerCase().includes(find));

        if (this.isRenewalTab)
        {
            const rows =
                this.renewals.filter(x =>
                    (!this.branchFilter || x.BranchId === this.branchFilter)
                    && match([x.Code, x.CustomerName, x.CustomerPhone, x.RegistrationNo, x.ChassisNo, x.TokenNo, x.ReceiptVoucherNo]));

            this.totalRecords = rows.length;
            this.renewalRows = this.pageOf(rows);

            const live = rows.filter(x => x.Status !== 'Cancelled');

            this.summaryItems =
                [
                    { label:'Renewals', value:String(live.length) },
                    { label:'In process', value:String(live.filter(x => x.Status === 'Collected' || x.Status === 'PaidToBrta' || x.Status === 'Renewed').length) },
                    { label:'Collected', value:`Tk ${regPayMoney(live.reduce((s, x) => s + x.Amount, 0))}` },
                    { label:'Service charge', value:`Tk ${regPayMoney(live.reduce((s, x) => s + x.ServiceCharge, 0))}` },
                    { label:'Cancelled', value:String(rows.length - live.length) }
                ];
        }
        else
        {
            const rows =
                this.bikes.filter(x =>
                    (this.selectedTab === 'all'
                        || (this.selectedTab === 'due' && x.State === 'DueSoon')
                        || (this.selectedTab === 'overdue' && x.State === 'Overdue')
                        || (this.selectedTab === 'process' && x.State === 'InProcess'))
                    && (!this.branchFilter || x.BranchId === this.branchFilter)
                    && (!this.sourceFilter || x.Source === this.sourceFilter)
                    && match([x.CustomerName, x.CustomerPhone, x.RegistrationNo, x.ChassisNo, x.EngineNo, x.ModelName, x.ProfileNo]));

            this.totalRecords = rows.length;
            this.bikeRows = this.pageOf(rows);

            const all = this.bikes;

            this.summaryItems =
                [
                    { label:`Due in ${this.page?.DueSoonDays ?? 30} days`, value:String(all.filter(x => x.State === 'DueSoon').length) },
                    { label:'Overdue', value:String(all.filter(x => x.State === 'Overdue').length) },
                    { label:'In process', value:String(all.filter(x => x.State === 'InProcess').length) },
                    { label:'Bikes', value:`${all.length} (${all.filter(x => x.Source === 'Outside').length} outside)` }
                ];
        }

        this.cdr.detectChanges();
    }

    private pageOf<T>(rows: T[]): T[]
    {
        const pages = Math.max(1, Math.ceil(rows.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        return rows.slice(start, start + this.pageSize);
    }

    get listRows(): any[]
    {
        return this.isRenewalTab ? this.renewalRows : this.bikeRows;
    }

    get typeNote(): string
    {
        return this.isRenewalTab
            ? 'Every renewal : collected, BRTA paid, renewed, handed over or cancelled.'
            : `Due Soon = the token runs out within ${this.page?.DueSoonDays ?? 30} days (System Configuration). Our bikes come in when their registration is completed; any other bike is added by hand.`;
    }

    onTab(value: string):
        void
    {
        this.selectedTab = (['due', 'overdue', 'process', 'renewed', 'all'].includes(value) ? value : 'due') as TabId;
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string): void { this.searchText = value ?? ''; this.currentPage = 1; this.apply(); }

    onBranchFilter(value: any): void { this.branchFilter = Number(value) || 0; this.currentPage = 1; this.apply(); }

    onSourceFilter(value: any): void { this.sourceFilter = String(value ?? ''); this.currentPage = 1; this.apply(); }

    onPageChange(page: number): void { this.currentPage = page; this.apply(); }

    onPageSizeChange(size: number): void { this.pageSize = size; this.currentPage = 1; this.apply(); }

    onSort(_event: any): void { }

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        if (this.isRenewalTab)
        {
            const row = event.row as RenewalRow;

            if (event.key === 'view')
            {
                void this.router.navigate([BASE, 'view', row.BikePublicId]);
            }
            else if (event.key === 'print')
            {
                this.printVoucher('Receipt', row.ReceiptVoucherPublicId);
            }

            return;
        }

        const row = event.row as BikeRow;

        if (event.key === 'call')
        {
            this.openCall(row.PublicId, row.CustomerName, row.RegistrationNo);
        }
        else if (event.key === 'renew')
        {
            void this.router.navigate([BASE, 'renew', row.PublicId]);
        }
        else if (event.key === 'view')
        {
            void this.router.navigate([BASE, 'view', row.PublicId]);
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

    goToList():
        void
    {
        this.deskOpen = false;
        this.moneyOpen = false;
        this.stepKind = '';

        void this.router.navigate([BASE, 'list'], { queryParams:{ tab:this.selectedTab === 'due' ? null : this.selectedTab } });
    }

    //===========================================================
    // One bike
    //===========================================================

    private loadBike(publicId: string, start: boolean):
        void
    {
        this.service
            .getBike(publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:detail =>
                {
                    this.detail = detail;

                    if (start && this.mode === 'renew')
                    {
                        this.startRenew();
                    }

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.toast.error('Error', error?.error?.message ?? 'The bike could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private reloadBike():
        void
    {
        const id = this.bike?.PublicId;

        if (id)
        {
            this.loadBike(id, false);
        }
    }

    renewThis():
        void
    {
        const id = this.bike?.PublicId;

        if (id)
        {
            void this.router.navigate([BASE, 'renew', id]);
        }
    }

    //===========================================================
    // Renew : collect
    //===========================================================

    private startRenew():
        void
    {
        const b = this.bike;

        if (b && this.open)
        {
            this.toast.error(PAGE, `${b.RegistrationNo} has a renewal in process (${this.open.Code}).`);
            void this.router.navigate([BASE, 'view', b.PublicId]);
            return;
        }

        this.moneyKind = 'collect';
        this.renewDate = this.today;
        this.renewYears = b?.ValidityYears || 1;
        this.brtaText = '';
        this.fineText = '';
        this.serviceText = this.page?.ServiceCharge ? String(this.page.ServiceCharge) : '';
        this.renewRemarks = '';
        this.clearDesk();
    }

    onRenewDate(date: Date | null): void { this.renewDate = regPayToText(date); }

    onYears(value: any): void { this.renewYears = Number(value) || 1; this.cdr.detectChanges(); }

    onBrta(value: any): void { this.brtaText = String(value ?? ''); this.afterAmounts(); }

    onFine(value: any): void { this.fineText = String(value ?? ''); this.afterAmounts(); }

    onService(value: any): void { this.serviceText = String(value ?? ''); this.afterAmounts(); }

    onRenewRemarks(value: any): void { this.renewRemarks = String(value ?? ''); }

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
        const b = this.bike;

        if (!b || this.isSaving)
        {
            return;
        }

        const problem =
            !this.renewDate ? 'Date is required.'
            : !(this.brta > 0) ? 'BRTA fee is required (from BRTA\'s assessment).'
            : this.deskProblem();

        if (problem)
        {
            this.toast.error('Validation', problem);
            return;
        }

        this.confirmDialog.open(
            PAGE,
            `Collect Tk ${regPayMoney(this.renewTotal)} from ${b.CustomerName} to renew ${b.RegistrationNo} for ${this.renewYears} year(s)? A Receipt Voucher is written and posted.`,
            () => this.collect(),
            'Collect',
            'Back',
            'primary');
    }

    private collect():
        void
    {
        const b = this.bike!;

        this.isSaving = true;
        this.progressDialog.show('Saving', 'Saving the renewal...', false);

        this.service
            .collect(
            {
                BikePublicId:b.PublicId,
                RenewalDate:this.renewDate,
                Years:this.renewYears,
                BrtaFee:this.brta,
                LateFine:this.fine,
                ServiceCharge:this.serviceCharge,
                Remarks:this.renewRemarks.trim(),
                Debits:this.moneyBody()
            })
            .subscribe(
            {
                next:renewal =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.clearDesk();
                        this.toast.success('Saved', `${renewal.Code} : Receipt Voucher ${renewal.ReceiptVoucherNo}. Pay BRTA next.`);
                        void this.router.navigate([BASE, 'view', b.PublicId]);
                    }),
                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The renewal could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Pay BRTA / Cancel & refund (the money dialog)
    //===========================================================

    openMoney(kind: 'brta' | 'refund'):
        void
    {
        if (!this.open)
        {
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
        const r = this.open;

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
            {
                Date:this.moneyDate,
                Reason:this.moneyReason.trim(),
                Credits:this.moneyBody()
            },
            refund ? `${r.Code} cancelled : Tk ${regPayMoney(r.Amount)} refunded.` : `${r.Code} : BRTA paid. Enter the new expiry when the token is renewed.`,
            () => { this.moneyOpen = false; this.clearDesk(); });
    }

    //===========================================================
    // Renewed / Handed over / Undo
    //===========================================================

    openStep(kind: 'renewed' | 'handed' | 'undo'):
        void
    {
        const r = this.open ?? this.current;

        if (!r)
        {
            return;
        }

        this.stepKind = kind;
        this.stepDate = this.today;
        this.undoReason = '';

        if (kind === 'renewed')
        {
            const d = regPayToDate(r.OldExpiry);

            if (d)
            {
                d.setFullYear(d.getFullYear() + (r.Years || 1));
            }

            this.newExpiry = d ? regPayToText(d) : '';
            this.tokenNo = '';
        }

        if (kind === 'handed')
        {
            this.handedTo = 'Customer';
            this.handedName = this.bike?.CustomerName ?? '';
            this.handedPhone = this.bike?.CustomerPhone ?? '';
        }

        this.cdr.detectChanges();
    }

    closeStep(): void { this.stepKind = ''; this.callBike = null; this.cdr.detectChanges(); }

    onStepDate(date: Date | null): void { this.stepDate = regPayToText(date); }

    onNewExpiry(date: Date | null): void { this.newExpiry = regPayToText(date); }

    onTokenNo(value: any): void { this.tokenNo = String(value ?? ''); }

    onHandedTo(value: any):
        void
    {
        this.handedTo = String(value ?? 'Customer');
        this.handedName = this.handedTo === 'Customer' ? (this.bike?.CustomerName ?? '') : '';
        this.handedPhone = this.handedTo === 'Customer' ? (this.bike?.CustomerPhone ?? '') : '';
        this.cdr.detectChanges();
    }

    onHandedName(value: any): void { this.handedName = String(value ?? ''); }

    onHandedPhone(value: any): void { this.handedPhone = String(value ?? ''); }

    onUndoReason(value: any): void { this.undoReason = String(value ?? ''); }

    get undoText(): string
    {
        const r = this.current;

        return !r ? ''
            : r.Status === 'HandedOver' ? 'The handover is taken back : the renewal is Renewed again.'
            : r.Status === 'Renewed' ? `The renewal is taken back${r.JournalVoucherNo ? ' : Journal Voucher ' + r.JournalVoucherNo + ' is cancelled' : ''}, the expiry goes back to ${regPayDay(r.OldExpiry)}.`
            : r.Status === 'PaidToBrta' ? `The BRTA payment is taken back : Payment Voucher ${r.BrtaVoucherNo} is cancelled.`
            : '';
    }

    get daysText(): string
    {
        const d = this.bike?.DaysLeft ?? 0;

        return d < 0 ? `${-d} days late` : `${d} days left`;
    }

    // an outside bike with no renewal can be removed
    get canRemove(): boolean
    {
        return !!this.detail && this.detail.Bike.Source === 'Outside' && this.detail.Renewals.length === 0;
    }

    get canUndo(): boolean
    {
        const s = this.current?.Status;

        return s === 'HandedOver' || s === 'Renewed' || s === 'PaidToBrta';
    }

    saveStep():
        void
    {
        const r = this.current;

        if (!r || this.isSaving)
        {
            return;
        }

        if (this.stepKind === 'renewed')
        {
            if (!this.stepDate || !this.newExpiry)
            {
                this.toast.error('Validation', 'Date and the new expiry are required.');
                return;
            }

            this.runStep(r, 'renewed', { Date:this.stepDate, NewExpiry:this.newExpiry, TokenNo:this.tokenNo.trim() },
                `${r.Code} : renewed, the token expires ${regPayDay(this.newExpiry)}. Hand it over next.`,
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
                `${r.Code} : the token is handed over.`,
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

    private runStep(r: TaxTokenRenewal, step: string, body: any, done: string, after: () => void):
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
                        this.reloadBike();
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
    // Calls
    //===========================================================

    openCall(publicId: string, name: string, regNo: string):
        void
    {
        this.callBike = { PublicId:publicId, Name:name, RegNo:regNo };
        this.callResult = '';
        this.callNotes = '';
        this.callDate = '';
        this.stepKind = 'call';
        this.cdr.detectChanges();
    }

    openCallHere():
        void
    {
        const b = this.bike;

        if (b)
        {
            this.openCall(b.PublicId, b.CustomerName, b.RegistrationNo);
        }
    }

    onCallResult(value: any): void { this.callResult = String(value ?? ''); this.cdr.detectChanges(); }

    onCallNotes(value: any): void { this.callNotes = String(value ?? ''); }

    onCallDate(date: Date | null): void { this.callDate = regPayToText(date); }

    saveCall():
        void
    {
        const b = this.callBike;

        if (!b || this.isSaving)
        {
            return;
        }

        if (!this.callResult)
        {
            this.toast.error('Validation', 'Pick the result of the call.');
            return;
        }

        if (this.callResult === 'Renewed elsewhere' && !this.callDate)
        {
            this.toast.error('Validation', 'Renewed elsewhere : the new expiry date of the token is required.');
            return;
        }

        this.isSaving = true;

        this.service
            .addCall({ BikePublicId:b.PublicId, Result:this.callResult, Notes:this.callNotes.trim(), NextDate:this.callNeedsDate ? this.callDate : '' })
            .subscribe(
            {
                next:() =>
                {
                    this.isSaving = false;
                    this.stepKind = '';
                    this.callBike = null;
                    this.toast.success('Saved', `Call logged : ${b.Name}.`);
                    this.loadPage();

                    if (this.mode === 'view')
                    {
                        this.reloadBike();
                    }
                },
                error:error =>
                {
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The call could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // An outside bike
    //===========================================================

    openOutside():
        void
    {
        this.outsideCustomerId = 0;
        this.outsideBranchId = this.page?.Branches?.[0]?.BranchId ?? 0;
        this.outsideRegNo = '';
        this.outsideChassis = '';
        this.outsideEngine = '';
        this.outsideModel = '';
        this.outsideTypeId = this.page?.Types?.[0]?.RegistrationTypeId ?? 0;
        this.outsideExpiry = '';
        this.outsideRemarks = '';
        this.stepKind = 'outside';

        if (this.customerList.length === 0)
        {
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

        this.cdr.detectChanges();
    }

    onOutsideCustomer(value: any): void { this.outsideCustomerId = Number(value) || 0; }
    onOutsideBranch(value: any): void { this.outsideBranchId = Number(value) || 0; }
    onOutsideRegNo(value: any): void { this.outsideRegNo = String(value ?? '').toUpperCase(); }
    onOutsideChassis(value: any): void { this.outsideChassis = String(value ?? '').toUpperCase(); }
    onOutsideEngine(value: any): void { this.outsideEngine = String(value ?? '').toUpperCase(); }
    onOutsideModel(value: any): void { this.outsideModel = String(value ?? ''); }
    onOutsideType(value: any): void { this.outsideTypeId = Number(value) || 0; }
    onOutsideExpiry(date: Date | null): void { this.outsideExpiry = regPayToText(date); }
    onOutsideRemarks(value: any): void { this.outsideRemarks = String(value ?? ''); }

    saveOutside():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        const problem =
            !this.outsideCustomerId ? 'Pick the customer.'
            : !this.outsideBranchId ? 'Pick the showroom.'
            : !this.outsideRegNo.trim() ? 'Registration No is required.'
            : !this.outsideChassis.trim() ? 'Chassis No is required.'
            : !this.outsideTypeId ? 'Pick the registration type.'
            : !this.outsideExpiry ? 'Token expires is required.'
            : '';

        if (problem)
        {
            this.toast.error('Validation', problem);
            return;
        }

        this.isSaving = true;

        this.service
            .addBike(
            {
                CustomerId:this.outsideCustomerId,
                BranchId:this.outsideBranchId,
                RegistrationNo:this.outsideRegNo.trim(),
                ChassisNo:this.outsideChassis.trim(),
                EngineNo:this.outsideEngine.trim(),
                ModelName:this.outsideModel.trim(),
                RegistrationTypeId:this.outsideTypeId,
                TokenExpiry:this.outsideExpiry,
                Remarks:this.outsideRemarks.trim()
            })
            .subscribe(
            {
                next:bike =>
                {
                    this.isSaving = false;
                    this.stepKind = '';
                    this.toast.success('Saved', `${bike.RegistrationNo} added.`);
                    this.selectedTab = 'all';
                    this.loadPage();
                },
                error:error =>
                {
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The bike could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    removeOutside():
        void
    {
        const b = this.bike;

        if (!b || b.Source !== 'Outside')
        {
            return;
        }

        this.confirmDialog.open(
            PAGE,
            `Remove the outside bike ${b.RegistrationNo}? It is taken off the page.`,
            () =>
                this.service
                    .removeBike(b.PublicId)
                    .subscribe(
                    {
                        next:() =>
                        {
                            this.toast.success('Removed', `${b.RegistrationNo} removed.`);
                            this.goToList();
                        },
                        error:error => this.toast.error('Error', error?.error?.message ?? 'The bike could not be removed.')
                    }),
            'Remove',
            'Back',
            'danger');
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
