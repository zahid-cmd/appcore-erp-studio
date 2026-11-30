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

import { Observable } from 'rxjs';

import { AuthenticationStorageService } from '../../../../core/authentication/authentication-storage.service';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { DropdownComponent } from '../../../../shared/components/controls/dropdown/dropdown';
import { PaymentDeskComponent } from '../../../../shared/components/accounting/payment-desk/payment-desk';
import { AccountingLookupService } from '../../../../shared/components/accounting/accounting-lookup.service';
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
from '../../../../shared/components/accounting/accounting.models';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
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
    emiClaimDay,
    emiClaimMoney,
    emiClaimToDate,
    emiClaimToText
}
from '../../models/emi-claim-sheets.model';

import
{
    EMI_CLAIM_RECEIVE_MODES,
    EmiClaimCollection,
    EmiClaimCollectionBrand,
    EmiClaimCollectionRow,
    EmiClaimMoneyAccount,
    EmiClaimOpenSheet,
    emiClaimModeText
}
from '../../models/emi-claim-collections.model';

import
{
    EmiClaimCollectionsService
}
from '../../services/emi-claim-collections.service';

import
{
    openEmiClaimCollectionPrint
}
from '../../print/emi-claim-collection.print';

type ListRow =
    EmiClaimCollectionRow
    &
    {
        DateText: string;
        ModeText: string;
        SheetsText: string;
        AmountText: string;
        Status: string;
        StatusColor: string;
    };

// A sheet of the brand on the form : the amount as it is typed
type FormSheet =
    EmiClaimOpenSheet
    &
    {
        DateText: string;
        PeriodText: string;
        // Collected now (text)
        AmountInput: string;
        // What the supplier agreed to pay of the balance
        Settled: number;
    };

const PAGE =
    'EMI Claim Collections';

// The money account of each payment mode : Cash, Bank and MFS only
// (as on Registration Fees)
const MODE_LEDGER_TYPES:
    Record<string, string> =
{
    Cash:'Cash',
    Bank:'Bank',
    MFS:'MFS'
};

const MODES:
    PaymentMode[] =
    ['Cash', 'Bank', 'MFS'];

// The page : list, add and open/<public id>
const BASE =
    '/emi-management/emi-claims/emi-claim-collections';

const money2 =
    (value: number): number => Math.round((Number(value) || 0) * 100) / 100;

const toNumber =
    (text: string): number => money2(Number(String(text ?? '').replace(/,/g, '')));

//===============================================================
// EMI Claim Collections (hand-written page, NO Code Sync) :
// EMI Management > EMI Claims.
//
//   list   the collections. A row opens, prints or cancels one.
//   form   a new collection : the brand, the date and how it was
//          received (bank / cash, or adjusted with the supplier),
//          then the amount against each approved sheet of the
//          brand. Saved and posted at once.
//          An open collection is view only : print, or cancel with
//          a reason (the journal is reversed).
//===============================================================

@Component(
{
    selector:'emi-claim-collections',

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
        DropdownComponent,
        PaymentDeskComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        HistoryDrawerComponent
    ],

    templateUrl:'./emi-claim-collections.html',

    styleUrl:'./emi-claim-collections.css'
})

export class EmiClaimCollectionsPage
implements OnInit
{
    private readonly service = inject(EmiClaimCollectionsService);
    private readonly lookup = inject(AccountingLookupService);
    private readonly authenticationStorage = inject(AuthenticationStorageService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progressDialog = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'EMI Claim Collections';

    readonly subtitle = 'What the supplier gave against the EMI claim sheets';

    readonly icon = 'fas fa-hand-holding-dollar';

    mode:
        'list' | 'form' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly asDate = emiClaimToDate;

    readonly modeItems = EMI_CLAIM_RECEIVE_MODES;

    money(value: number): string
    {
        return emiClaimMoney(value);
    }

    day(value: string): string
    {
        return emiClaimDay(value);
    }

    modeText(value: string): string
    {
        return emiClaimModeText(value);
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
        EmiClaimCollectionBrand[] = [];

    private openSheets:
        EmiClaimOpenSheet[] = [];

    private accounts:
        EmiClaimMoneyAccount[] = [];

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

    summaryItems:
        { label: string; value: string }[] = [];

    // The tabs of the list : every collection, one way of
    // receiving, or the cancelled ones
    readonly listTabs:
        ControlTab[] =
    [
        { id:'all', label:'All Collections' },
        { id:'Money', label:'Bank / Cash' },
        { id:'Adjustment', label:'Adjusted with Supplier' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    listTab =
        'all';

    onListTab(id: string):
        void
    {
        this.listTab = id || 'all';
        this.currentPage = 1;
        this.apply();
    }

    // The tabs of the form : how the claim was received
    formTabs:
        ControlTab[] =
    [
        { id:'Money', label:'Bank / Cash' },
        { id:'Adjustment', label:'Adjust with Supplier' }
    ];

    get modeTab(): string
    {
        return this.adjusted ? 'Adjustment' : 'Money';
    }

    // The page toolbar of the form (owner 2026-11-29) : one tab that
    // names the form and how it is received; the choice itself is
    // the Received As switch on the left card.
    get pageTabs(): ControlTab[]
    {
        const label =
            this.isNew
                ? 'Claim Collection'
                : (this.adjusted ? 'Collection - Adjusted with Supplier' : 'Collection - Bank / Cash');

        if (this.pageTabsCache.length === 0 || this.pageTabsCache[0].label !== label)
        {
            this.pageTabsCache = [{ id:'collection', label }];
        }

        return this.pageTabsCache;
    }

    private pageTabsCache:
        ControlTab[] = [];

    // A posted collection : its own way only. A brand without a
    // supplier : no adjustment.
    private setFormTabs():
        void
    {
        const brand = this.brand;

        this.formTabs =
        [
            { id:'Money', label:'Bank / Cash', disabled:!!this.doc && this.doc.ReceiveMode !== 'Money' },
            {
                id:'Adjustment',
                label:'Adjust with Supplier',
                disabled:this.doc ? this.doc.ReceiveMode !== 'Adjustment' : !!brand && !brand.SupplierCode
            }
        ];
    }

    onFormTab(id: string):
        void
    {
        if (this.isNew)
        {
            this.onMode(id);
        }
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
            key:'open',
            icon:'fas fa-folder-open',
            title:'Open the collection',
            tone:'primary'
        },
        {
            key:'print',
            icon:'fas fa-print',
            title:'Print the collection slip',
            tone:'default'
        },
        {
            key:'cancel',
            icon:'fas fa-ban',
            title:'Cancel the collection : its voucher is cancelled, the sheets are open again',
            tone:'danger',
            visible:(row: ListRow) => !row.IsCancelled
        },
        {
            // (a posted collection is cancelled first)
            key:'delete',
            icon:'fas fa-trash',
            title:'Delete this cancelled collection (Restore brings it back)',
            tone:'danger',
            visible:(row: ListRow) => row.IsCancelled
        }
    ];

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Voucher No / Date', field:'CollectionNo', width:'215px', align:'left', subField:'DateText' },
        { header:'Brand', field:'BrandName', width:'150px', align:'left' },
        { header:'Received As', field:'ModeText', width:'160px', align:'left' },
        { header:'Account / Supplier', field:'AccountName', align:'left', subField:'ReferenceNo' },
        { header:'Sheets', field:'SheetsText', width:'230px', align:'left' },
        { header:'Amount', field:'AmountText', width:'130px', align:'right' },
        { header:'Status', field:'Status', width:'120px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'130px', align:'center' }
    ];

    //===========================================================
    // The form
    //===========================================================

    // The collection that is open (null : a new one)
    doc:
        EmiClaimCollection | null = null;

    brandId =
        0;

    collectionDate =
        '';

    receiveMode =
        'Money';

    ledgerCode =
        '';

    referenceNo =
        '';

    remarks =
        '';

    sheets:
        FormSheet[] = [];

    // The number the collection will get (a preview) : a Receipt
    // Voucher no (Bank / Cash) or ECC-... (Adjust with supplier)
    voucherNo =
        '';

    private loadNo():
        void
    {
        if (!this.isNew || !this.collectionDate)
        {
            return;
        }

        const key =
            `${this.receiveMode}|${this.collectionDate}`;

        this.service
            .nextNo(this.receiveMode, this.collectionDate)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:no =>
                {
                    // (the answer of an older choice is dropped)
                    if (key === `${this.receiveMode}|${this.collectionDate}`)
                    {
                        this.voucherNo = no;
                        this.cdr.detectChanges();
                    }
                },

                error:() =>
                {
                    this.voucherNo = '';
                    this.cdr.detectChanges();
                }
            });
    }

    get isNew(): boolean
    {
        return !this.doc;
    }

    //===========================================================
    // A posted collection (view)
    //===========================================================

    get docCut(): number
    {
        return money2((this.doc?.Lines ?? []).reduce((sum, x) => sum + x.Cut, 0));
    }

    // What the sheets still carry after this collection
    get docLeft(): number
    {
        return money2((this.doc?.Lines ?? []).reduce((sum, x) => sum + Math.max(0, x.BalanceBefore - x.Amount - x.Cut), 0));
    }

    // The journal of the collection (with its cut)
    get docJournal(): { side: string; code: string; name: string; debit: number; credit: number }[]
    {
        const doc = this.doc;

        if (!doc)
        {
            return [];
        }

        const rows =
        [
            { side:'Dr', code:doc.DebitLedgerCode, name:doc.DebitLedgerName, debit:doc.Amount, credit:0 }
        ];

        if (this.docCut > 0)
        {
            rows.push({ side:'Dr', code:'', name:'EMI Charges (the cut, written off)', debit:this.docCut, credit:0 });
        }

        rows.push({ side:'Cr', code:'', name:`EMI Claim Receivable - ${doc.BrandName}`, debit:0, credit:money2(doc.Amount + this.docCut) });

        return rows;
    }

    //===========================================================
    // The cart : a claim sheet is picked on the left (its claimed,
    // cut, collected and balance are shown), the amount is typed
    // and Add puts it on the right. 'sheets' = the cart. Every
    // sheet of a collection is of one brand (the first one's).
    //===========================================================

    pickId =
        '';

    // Collection Amount : received now (filled by Settled)
    pickAmountText =
        '';

    // Settled : what the supplier agreed to pay of the balance
    pickSettledText =
        '';

    get picked(): EmiClaimOpenSheet | null
    {
        return this.openSheets.find(x => x.PublicId === this.pickId) ?? null;
    }

    // The approved sheets that wait, less the ones in the cart;
    // after the first sheet : of its brand only
    get sheetItems(): { label: string; value: string }[]
    {
        const taken = new Set(this.sheets.map(x => x.PublicId));

        return this.openSheets
            .filter(x => !taken.has(x.PublicId) && (!this.brandId || x.BrandId === this.brandId))
            .map(x => ({
                label:`${x.SheetNo} (${this.brandNameOf(x.BrandId)})`,
                value:x.PublicId
            }));
    }

    private brandNameOf(brandId: number): string
    {
        return this.brands.find(x => x.BrandId === brandId)?.BrandName ?? '';
    }

    pickText(value: number | undefined): string
    {
        return this.picked ? emiClaimMoney(value ?? 0) : '';
    }

    onPick(value: any):
        void
    {
        this.pickId = String(value ?? '');

        const sheet = this.picked;

        // (the whole balance, unless another amount is typed)
        this.pickSettledText = sheet ? emiClaimMoney(sheet.Balance) : '';
        this.pickAmountText = this.pickSettledText;

        this.cdr.detectChanges();
    }

    onPickAmount(value: any):
        void
    {
        this.pickAmountText = String(value ?? '');
        this.cdr.detectChanges();
    }

    // Balance : what stays on the sheet after this entry (its
    // balance less the cut and what is collected now)
    get pickBalanceText(): string
    {
        const sheet = this.picked;

        if (!sheet)
        {
            return '';
        }

        const settled = Math.min(Math.max(toNumber(this.pickSettledText), 0), sheet.Balance);

        return emiClaimMoney(Math.max(0, money2(settled - toNumber(this.pickAmountText))));
    }

    // Settled fills the Collection Amount (which can still be
    // typed over : a part collected now)
    onPickSettled(value: any):
        void
    {
        this.pickSettledText = String(value ?? '');
        this.pickAmountText = this.pickSettledText;
        this.cdr.detectChanges();
    }

    // Cut : what of the balance is not settled now. It is written
    // off on save (Dr EMI Charges) and the sheet is closed.
    get pickCutText(): string
    {
        const sheet = this.picked;

        return sheet
            ? emiClaimMoney(Math.max(0, money2(sheet.Balance - toNumber(this.pickSettledText))))
            : '';
    }

    addSheet():
        void
    {
        const sheet = this.picked;

        if (!sheet)
        {
            this.toast.error(PAGE, 'Pick a claim sheet first.');
            return;
        }

        const settled = money2(toNumber(this.pickSettledText));

        const amount = money2(toNumber(this.pickAmountText));

        if (!(settled > 0))
        {
            this.toast.error(PAGE, 'The settled amount must be more than 0.');
            return;
        }

        if (settled > sheet.Balance)
        {
            this.toast.error(PAGE, `${sheet.SheetNo} : the settled amount cannot be above its balance (Tk ${emiClaimMoney(sheet.Balance)}).`);
            return;
        }

        if (!(amount > 0))
        {
            this.toast.error(PAGE, 'The collection amount must be more than 0.');
            return;
        }

        if (amount > settled)
        {
            this.toast.error(PAGE, `The collection amount cannot be above the settled amount (Tk ${emiClaimMoney(settled)}).`);
            return;
        }

        const brand = this.brands.find(x => x.BrandId === sheet.BrandId);

        if (this.receiveMode === 'Adjustment' && !brand?.SupplierCode)
        {
            this.toast.error(PAGE, `${brand?.BrandName ?? 'This brand'} has no supplier : set the motor bikes supplier of the brand in Brand Management first.`);
            return;
        }

        this.brandId = sheet.BrandId;

        this.sheets =
        [
            ...this.sheets,
            {
                ...sheet,
                DateText:emiClaimDay(sheet.SheetDate),
                PeriodText:`${emiClaimDay(sheet.PeriodFrom)} - ${emiClaimDay(sheet.PeriodTo)}`,
                AmountInput:emiClaimMoney(amount),
                Settled:settled
            }
        ];

        this.pickId = '';
        this.pickAmountText = '';
        this.pickSettledText = '';

        this.setFormTabs();
        this.afterAmounts();
        this.cdr.detectChanges();
    }

    removeSheet(row: FormSheet):
        void
    {
        this.sheets = this.sheets.filter(x => x.PublicId !== row.PublicId);

        // (an empty cart : any brand again)
        if (this.sheets.length === 0)
        {
            this.brandId = 0;
        }

        this.setFormTabs();
        this.afterAmounts();
        this.cdr.detectChanges();
    }

    // The amounts changed : payment rows that no longer fit go
    private afterAmounts():
        void
    {
        if (this.deskTotal > this.total)
        {
            this.clearDesk();
        }

        this.deskAmountText = this.deskRemaining > 0 ? String(this.deskRemaining) : '';
    }

    //===========================================================
    // Bank / Cash : the payment mode rows, then the Payment Desk
    // for the details of the MFS rows (as on Registration Fees)
    //===========================================================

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

    readonly deskModeItems =
        MODES.map(x => ({ label:x, value:x }));

    private loadLedgers():
        void
    {
        if (this.ledgers.length > 0)
        {
            return;
        }

        this.lookup
            .getLedgers(true)
            .pipe(takeUntilDestroyed(this.destroyRef))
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

    // The accounts money is received in
    get ledgerItems(): { label: string; value: string }[]
    {
        const type = MODE_LEDGER_TYPES[this.deskMode] ?? '';

        // The working branch (as on the Receipt Voucher) : Cash is
        // the branch's own; the others are the branch's, or shared
        const branch =
            (this.authenticationStorage.getUser()?.branchName ?? '').trim().toUpperCase();

        return this.ledgers
            .filter(x =>
            {
                if (x.LedgerType !== type || !x.IsActive || !x.CollectionAccount)
                {
                    return false;
                }

                const own = (x.Branch ?? '').trim().toUpperCase() === branch;

                return type === 'Cash' ? own : !x.BranchExclusive || own;
            })
            .map(x => ({ label:x.LedgerName, value:x.LedgerCode }));
    }

    get deskTotal(): number
    {
        return money2(this.deskRows.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0));
    }

    get deskRemaining(): number
    {
        return money2(Math.max(0, this.total - this.deskTotal));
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

    onDeskLedger(value: any):
        void
    {
        this.deskLedgerCode = String(value ?? '');
    }

    onDeskAmount(value: any):
        void
    {
        this.deskAmountText = String(value ?? '');
    }

    addDeskRow():
        void
    {
        const ledger =
            this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if (!ledger)
        {
            this.toast.error(PAGE, 'Pick the account the money is received in.');
            return;
        }

        const amount =
            money2(Number(this.deskAmountText.replace(/,/g, '')));

        if (!(amount > 0))
        {
            this.toast.error(PAGE, 'Amount must be more than 0.');
            return;
        }

        if (amount > this.deskRemaining)
        {
            this.toast.error(PAGE, `Only Tk ${emiClaimMoney(this.deskRemaining)} is left.`);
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
            // MFS : the account's charge % (the amount on the desk);
            // the company bears it unless the desk says otherwise
            ChargePercent:mode === 'MFS' ? money2(ledger.ChargePercent) : 0,
            ChargeAmount:mode === 'MFS' ? money2(amount * (ledger.ChargePercent || 0) / 100) : 0,
            ChargeBorneBy:mode === 'MFS' ? 'Company' : ''
        };

        this.deskRows = [...this.deskRows, row];
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskLedgerCode = '';
        this.afterAmounts();

        // an MFS row : its details, at once
        if (needsDetails(mode))
        {
            this.openDesk();
        }

        this.cdr.detectChanges();
    }

    removeDeskRow(index: number):
        void
    {
        this.deskRows = this.deskRows.filter((_, i) => i !== index);
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.afterAmounts();
        this.cdr.detectChanges();
    }

    // The Payment Desk is a pop-up : Okay keeps what was typed,
    // Close leaves without it
    openDesk():
        void
    {
        this.deskBefore = this.deskRows.map(x => ({ ...x }));
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskOpen = true;
        this.cdr.detectChanges();
    }

    okDesk():
        void
    {
        this.deskOpen = false;
        this.cdr.detectChanges();
    }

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

    onDeskValidChange(_value: boolean):
        void
    {
        this.cdr.detectChanges();
    }

    //===========================================================
    // Adjust with Supplier : the journal that will be posted
    //===========================================================

    get journalRows(): { side: string; code: string; name: string; note: string; debit: number; credit: number }[]
    {
        const brand = this.brand;

        if (!brand || !(this.total > 0))
        {
            return [];
        }

        const rows =
        [
            {
                side:'Dr',
                code:brand.PayableLedgerCode,
                name:brand.PayableLedgerName || brand.SupplierName,
                note:'',
                debit:this.total,
                credit:0
            }
        ];

        // the cut : written off with the same save
        if (this.cutTotal > 0)
        {
            rows.push(
            {
                side:'Dr',
                code:'',
                name:'EMI Charges (the cut, written off)',
                note:'',
                debit:this.cutTotal,
                credit:0
            });
        }

        rows.push(
        {
            side:'Cr',
            code:brand.ClaimLedgerCode,
            name:brand.ClaimLedgerName || 'EMI Claim Receivable',
            note:'',
            debit:0,
            credit:money2(this.total + this.cutTotal)
        });

        return rows;
    }

    // The narration of the journal (as it will be posted)
    get journalNarration(): string
    {
        const brand = this.brand;

        return brand
            ? `EMI claim of ${brand.BrandName} adjusted with the supplier ${brand.SupplierName} : Tk ${emiClaimMoney(this.total)}, sheet(s) ${this.sheets.map(x => x.SheetNo).join(', ')}`
            : '';
    }

    get status(): string
    {
        return !this.doc ? 'New' : this.doc.IsCancelled ? 'Cancelled' : 'Posted';
    }

    get statusColor(): string
    {
        return !this.doc ? '#0f766e' : this.doc.IsCancelled ? '#b4232c' : '#047857';
    }

    get formTitle(): string
    {
        // (the collection no : on the form, not in the header)
        return this.doc ? 'EMI Claim Collection' : 'New EMI Claim Collection';
    }

    get formNote(): string
    {
        return !this.doc
            ? (this.adjusted
                ? 'Adjusted with what the company owes the supplier : a Journal Voucher is made and posted when saved. The cut is written off.'
                : 'Money from the supplier : a Receipt Voucher is made and posted when saved. The cut is written off.')
            : this.doc.IsCancelled
                ? `Cancelled : ${this.doc.CancelReason}`
                : 'Posted. A collection is not changed : cancel it with a reason and enter it again.';
    }

    get brandItems(): { label: string; value: number }[]
    {
        return this.brands.map(x => ({ label:x.BrandName, value:x.BrandId }));
    }

    get brand(): EmiClaimCollectionBrand | null
    {
        return this.brands.find(x => x.BrandId === this.brandId) ?? null;
    }

    get accountItems(): { label: string; value: string }[]
    {
        return this.accounts.map(x => ({ label:`${x.LedgerName} (${x.LedgerType})`, value:x.LedgerCode }));
    }

    get adjusted(): boolean
    {
        return (this.doc?.ReceiveMode ?? this.receiveMode) === 'Adjustment';
    }

    // The supplier of the brand (Adjust with supplier)
    get supplierText(): string
    {
        if (this.doc)
        {
            return this.doc.SupplierName;
        }

        const brand = this.brand;

        return !brand
            ? ''
            : brand.SupplierCode
                ? brand.SupplierName
                : 'No supplier on Brand Management';
    }

    // What is debited and what is credited
    get postingText(): string
    {
        if (this.doc)
        {
            return `Dr ${this.doc.DebitLedgerCode} - ${this.doc.DebitLedgerName}  /  Cr EMI Claim Receivable`;
        }

        const brand = this.brand;

        if (!brand)
        {
            return '';
        }

        const account =
            this.deskRows[0] ?? null;

        const debit =
            this.adjusted
                ? brand.PayableLedgerCode ? `${brand.PayableLedgerCode} - ${brand.PayableLedgerName}` : 'the supplier\'s payable'
                : account ? `${account.LedgerCode} - ${account.LedgerName}` : 'the bank / cash account';

        const credit =
            brand.ClaimLedgerCode ? `${brand.ClaimLedgerCode} - ${brand.ClaimLedgerName}` : 'EMI Claim Receivable';

        return `Dr ${debit}  /  Cr ${credit}`;
    }

    // What of the balances in the cart is cut (written off on save)
    get cutTotal(): number
    {
        return money2(this.sheets.reduce((sum, x) => sum + Math.max(0, x.Balance - x.Settled), 0));
    }

    get settledTotal(): number
    {
        return money2(this.sheets.reduce((sum, x) => sum + x.Settled, 0));
    }

    // Settled, not collected now : stays as the balance of the sheet
    get dueTotal(): number
    {
        return money2(Math.max(0, this.settledTotal - this.total));
    }

    toNum(value: string): number
    {
        return toNumber(value);
    }

    get total(): number
    {
        return money2(this.sheets.reduce((sum, x) => sum + toNumber(x.AmountInput), 0));
    }

    get balanceTotal(): number
    {
        return money2(this.sheets.reduce((sum, x) => sum + x.Balance, 0));
    }

    get withAmount(): number
    {
        return this.sheets.filter(x => toNumber(x.AmountInput) > 0).length;
    }

    get emptyText(): string
    {
        return this.loading
            ? 'Loading...'
            : this.brands.length === 0
                ? 'No approved claim sheet waits for money. Approve a sheet on EMI Claim Sheets first.'
                : 'Pick a claim sheet on the left, then press Add.';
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
                    this.toast.error('Error', error?.error?.message ?? 'The history of the claim collections could not be loaded.')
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
            this.openDoc(id);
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

    // The collections, the sheets that wait, the brands, the accounts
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
                    this.openSheets = page.OpenSheets;
                    this.accounts = page.Accounts;

                    this.all =
                        page.Collections.map(x => ({
                            ...x,
                            DateText:emiClaimDay(x.CollectionDate),
                            ModeText:emiClaimModeText(x.ReceiveMode),
                            SheetsText:x.SheetNos || String(x.SheetCount),
                            AmountText:emiClaimMoney(x.Amount),
                            Status:x.IsCancelled ? 'Cancelled' : 'Posted',
                            StatusColor:x.IsCancelled ? '#b4232c' : '#047857'
                        }));

                    this.loading = false;

                    then();
                },

                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The claim collections could not be loaded.');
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
                (this.listTab === 'all'
                    || (this.listTab === 'Cancelled' ? x.IsCancelled : !x.IsCancelled && x.ReceiveMode === this.listTab))
                &&
                (!find || [x.CollectionNo, x.DateText, x.BrandName, x.ModeText, x.AccountName, x.ReferenceNo, x.SheetNos, x.Status, x.Remarks]
                    .some(v => (v ?? '').toLowerCase().includes(find))));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        const live = matched.filter(x => !x.IsCancelled);

        const sum =
            (mode: string): number => live.filter(x => x.ReceiveMode === mode).reduce((total, x) => total + x.Amount, 0);

        this.summaryItems =
        [
            { label:'Collections', value:live.length.toLocaleString('en-US') },
            { label:'Bank / Cash', value:`Tk ${emiClaimMoney(sum('Money'))}` },
            { label:'Adjusted with supplier', value:`Tk ${emiClaimMoney(sum('Adjustment'))}` },
            { label:'Total', value:`Tk ${emiClaimMoney(live.reduce((total, x) => total + x.Amount, 0))}` },
            { label:'Still to collect', value:`Tk ${emiClaimMoney(this.openSheets.reduce((total, x) => total + x.Balance, 0))}` }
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
        else if (event.key === 'delete')
        {
            this.askDelete(row);
        }
    }

    //-----------------------------------------------------------
    // Delete (a cancelled collection) / Restore (the last deleted)
    //-----------------------------------------------------------

    private askDelete(row: ListRow):
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.confirmDialog.open(
            'Delete Collection',
            `Delete the cancelled collection ${row.CollectionNo}? It leaves the list; Restore brings it back.`,
            () => this.runListJob(
                'Deleting', 'Deleting the collection...',
                this.service.delete(row.PublicId),
                'Deleted', `${row.CollectionNo} deleted.`,
                'The collection could not be deleted.'),
            'Delete',
            'Back',
            'danger');
    }

    restore():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.confirmDialog.open(
            'Restore Collection',
            'Restore the most recently deleted collection?',
            () => this.runListJob(
                'Restoring', 'Restoring the collection...',
                this.service.restore(),
                'Restored', 'The most recently deleted collection is on the list again.',
                'No deleted collection to restore.'),
            'Restore',
            'Back',
            'primary');
    }

    private runListJob(title: string, text: string, job: Observable<void>, doneTitle: string, doneText: string, failText: string):
        void
    {
        this.isSaving = true;
        this.progressDialog.show(title, text, false);

        job
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:() =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success(doneTitle, doneText);
                        this.loadList();
                    }),

                error:(error: any) =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? failText);
                    this.cdr.detectChanges();
                }
            });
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
        const problem = openEmiClaimCollectionPrint(this.router, publicId);

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    printDoc():
        void
    {
        if (this.doc)
        {
            this.print(this.doc.PublicId);
        }
    }

    //===========================================================
    // Cancel a collection (pop-up : the reason)
    //===========================================================

    cancelRow:
        EmiClaimCollectionRow | null = null;

    cancelReason =
        '';

    askCancel(row: EmiClaimCollectionRow | null):
        void
    {
        if (!row || row.IsCancelled)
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

    keepIt():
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
            this.toast.error(PAGE, 'Write why the collection is cancelled (at least 5 characters).');
            return;
        }

        this.isSaving = true;
        this.progressDialog.show('Saving', `Cancelling ${row.CollectionNo}...`, false);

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

                        this.toast.success('Cancelled', `${row.CollectionNo} cancelled : its voucher is cancelled, the sheets are open again.`);
                    }),

                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The collection could not be cancelled.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Form : a new collection / an open collection
    //===========================================================

    private startNew():
        void
    {
        this.doc = null;
        this.collectionDate = this.today;
        this.receiveMode = 'Money';
        this.ledgerCode = '';
        this.referenceNo = '';
        this.remarks = '';
        this.brandId = 0;
        this.sheets = [];
        this.pickId = '';
        this.pickAmountText = '';
        this.pickSettledText = '';
        this.referenceNo = '';
        this.clearDesk();
        this.loadLedgers();

        this.setFormTabs();
        this.loadNo();
        this.cdr.detectChanges();
    }

    private openDoc(publicId: string):
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .get(publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:doc =>
                {
                    this.loading = false;
                    this.doc = doc;
                    this.setFormTabs();
                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The collection could not be loaded.');
                    this.goToList();
                }
            });
    }

    onDate(value: any):
        void
    {
        const before = this.collectionDate;

        this.collectionDate = emiClaimToText(value) || this.collectionDate;

        // (another month : another number)
        if (this.collectionDate !== before)
        {
            this.loadNo();
        }
    }

    onMode(value: any):
        void
    {
        const mode = String(value ?? '') === 'Adjustment' ? 'Adjustment' : 'Money';

        if (mode === 'Adjustment' && this.brand && !this.brand.SupplierCode)
        {
            this.toast.error(PAGE, `${this.brand.BrandName} has no supplier : set the motor bikes supplier of the brand in Brand Management first.`);
            this.receiveMode = 'Money';
            this.cdr.detectChanges();
            return;
        }

        this.receiveMode = mode;
        this.voucherNo = '';
        this.loadNo();
        this.cdr.detectChanges();
    }

    onAccount(value: any):
        void
    {
        this.ledgerCode = String(value ?? '');
    }

    onReference(value: any):
        void
    {
        this.referenceNo = String(value ?? '');
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    onAmount(row: FormSheet, event: Event):
        void
    {
        row.AmountInput = (event.target as HTMLInputElement).value;
    }

    // Leaving the box : 2 decimals, never above the balance
    onAmountBlur(row: FormSheet):
        void
    {
        const value =
            Math.min(Math.max(toNumber(row.AmountInput), 0), row.Balance);

        row.AmountInput = value > 0 ? emiClaimMoney(value) : '';

        this.afterAmounts();
    }

    // The whole balance of a sheet
    fill(row: FormSheet):
        void
    {
        row.AmountInput = emiClaimMoney(row.Balance);
    }

    fillAll():
        void
    {
        this.sheets.forEach(x => x.AmountInput = emiClaimMoney(x.Balance));
    }

    clearAll():
        void
    {
        this.sheets.forEach(x => x.AmountInput = '');
    }

    //-----------------------------------------------------------
    // Save and Post
    //-----------------------------------------------------------

    private saveIssue(): string
    {
        if (!this.brandId || this.sheets.length === 0)
        {
            return 'Add a claim sheet first.';
        }

        if (!this.collectionDate)
        {
            return 'The collection date is required.';
        }

        if (this.receiveMode === 'Adjustment' && !this.brand?.SupplierCode)
        {
            return 'This brand has no supplier : set it in Brand Management first.';
        }

        for (const row of this.sheets)
        {
            const amount = toNumber(row.AmountInput);

            if (!(amount >= 0) || amount > row.Balance)
            {
                return `${row.SheetNo} : the amount cannot be above its balance (${emiClaimMoney(row.Balance)}).`;
            }

            if (amount > 0 && row.ApprovalDate && this.collectionDate < row.ApprovalDate)
            {
                return `The collection date is before the approval of ${row.SheetNo} (${emiClaimDay(row.ApprovalDate)}).`;
            }
        }

        if (!(this.total > 0))
        {
            return 'Write the amount received against at least one sheet.';
        }

        if (this.receiveMode !== 'Money')
        {
            return '';
        }

        // Bank / Cash : the payment modes carry the whole amount
        if (this.deskRows.length === 0)
        {
            return 'Add how the money was received : Cash, Bank or MFS.';
        }

        if (this.deskTotal !== this.total)
        {
            return `The payment modes add up to Tk ${emiClaimMoney(this.deskTotal)}; the claim sheets add up to Tk ${emiClaimMoney(this.total)}.`;
        }

        const waiting =
            this.deskRows.find(x => !isDebitRowReady(x));

        return waiting
            ? `${waiting.Mode} ${waiting.LedgerName} : ${debitDetailIssue(waiting) || 'verify the row'} (open the Payment Desk on the row).`
            : '';
    }

    onSave():
        void
    {
        if (!this.isNew || this.isSaving)
        {
            return;
        }

        const issue = this.saveIssue();

        if (issue)
        {
            this.toast.error(PAGE, issue);
            return;
        }

        const how =
            this.adjusted
                ? `adjusted with the supplier ${this.brand?.SupplierName ?? ''}`
                : `received in ${this.deskRows.map(x => x.LedgerName).join(', ') || 'the account'}`;

        this.confirmDialog.open(
            PAGE,
            `Save and post Tk ${emiClaimMoney(this.total)} ${how}, against ${this.withAmount} sheet(s)? ${this.adjusted ? 'A Journal Voucher is made and posted at once.' : 'A Receipt Voucher is made and posted at once.'}${this.cutTotal > 0 ? ` The cut of Tk ${emiClaimMoney(this.cutTotal)} is written off to EMI Charges.` : ''} A collection is not changed afterwards, only cancelled.`,
            () => this.save(),
            'Save and Post',
            'Back',
            'primary');
    }

    private save():
        void
    {
        this.isSaving = true;
        this.progressDialog.show('Saving', 'Saving and posting the collection...', false);

        const body =
        {
            BrandId:this.brandId,
            CollectionDate:this.collectionDate,
            ReceiveMode:this.receiveMode,
            LedgerCode:'',
            Debits:this.receiveMode !== 'Money'
                ? []
                : this.deskRows.map(x => ({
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
                })),
            ReferenceNo:this.referenceNo.trim(),
            Remarks:this.remarks.trim(),
            Lines:this.sheets
                .filter(x => toNumber(x.AmountInput) > 0)
                .map(x => ({ SheetPublicId:x.PublicId, Amount:toNumber(x.AmountInput), Settled:x.Settled }))
        };

        this.service
            .save(body)
            .subscribe(
            {
                next:saved =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.goToList();
                        this.toast.success('Posted', `${saved.CollectionNo} : Tk ${emiClaimMoney(saved.Amount)} posted.`);
                    }),

                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The collection could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }
}
