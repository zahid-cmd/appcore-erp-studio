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

import
{
    catchError,
    forkJoin,
    of
}
from 'rxjs';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { DropdownComponent } from '../../../../shared/components/controls/dropdown/dropdown';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { DateRange, DateRangeComponent, currentMonthRange, inDateRange } from '../../../../shared/components/controls/date-range/date-range';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { AppProgressService as HrProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';
import { textToDate as hrToDate, dateToText as hrToText } from '../../../../shared/utils/date-text';

import { WsService } from '../../shared/ws.service';

import
{
    FreeServiceClaim,
    FreeServiceClaimReceipt,
    FreeServiceClaimLine,
    FreeServiceClaimLookups,
    WS_BILLING_PAGES,
    WsLedger,
    wsDay,
    wsMoney,
    wsStatusColor
}
from '../../shared/ws.models';


//===============================================================
// Model
//===============================================================

type Mode =
    'list' | 'add' | 'view' | 'settle';

interface Option
{
    label: string;
    value: any;
}


//===============================================================
// Free Service Claims (Service Operations > Service Billing)
//
// A free service on a service invoice left what the brand pays back
// on the brand's claim ledger. A claim collects those free services
// of one brand; when the brand pays (or adjusts) it, the claim is
// settled : Dr the account the money went to / Cr the claim ledger.
//===============================================================

@Component(
{
    selector:'free-service-claims',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        DropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        SearchBoxComponent,
        DateRangeComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./free-service-claims.html',

    styleUrls:['../../../emi-management/pages/emi-claim-collections/emi-claim-collections.css', '../service-invoices/service-invoices.css', './free-service-claims.css']
})

export class FreeServiceClaimsPage
implements OnInit
{
    private readonly ws = inject(WsService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progress = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly asDate = hrToDate;
    readonly money = wsMoney;
    readonly day = wsDay;

    mode:
        Mode = 'list';

    entityId =
        '';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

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

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Open', label:'Open' },
        { id:'Partly Settled', label:'Partly Settled' },
        { id:'Settled', label:'Settled' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    // the statuses sit in a dropdown on the right (one tab : the page)
    readonly statusFilterItems = this.tabs.map(x => ({ label:x.id === 'all' ? 'All Statuses' : x.label, value:x.id }));

    selectedTab =
        'all';

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Claim No', field:'ClaimNo', width:'200px', align:'center' },
        { header:'Date', field:'DateText', width:'105px', align:'center' },
        { header:'Brand', field:'BrandName', width:'180px', align:'left' },
        { header:'Services', field:'ServiceCount', width:'80px', align:'right' },
        { header:'Claimed', field:'AmountText', width:'110px', align:'right' },
        { header:'Received', field:'ReceivedText', width:'110px', align:'right' },
        { header:'Cut', field:'CutText', width:'95px', align:'right' },
        { header:'Due', field:'DueText', width:'110px', align:'right' },
        { header:'Settled On', field:'SettledText', width:'105px', align:'center' },
        { header:'Last Voucher', field:'SettlementNo', width:'190px', align:'center' },
        { header:'Status', field:'Status', width:'130px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    readonly listActions =
        { view:true, edit:false, delete:false };

    private all:
        any[] = [];

    rows:
        any[] = [];

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    historyOpened =
        false;

    historyItems:
        any[] = [];

    // Form

    lookups:
        FreeServiceClaimLookups | null = null;

    doc:
        FreeServiceClaim | null = null;

    brandItems:
        Option[] = [];

    ledgerItems:
        Option[] = [];

    private ledgers:
        WsLedger[] = [];

    brandId:
        number | null = null;

    claimDate =
        '';

    remarks =
        '';

    lines:
        FreeServiceClaimLine[] = [];

    ticked:
        Record<number, boolean> = {};

    // Settlement

    settledDate =
        '';

    settledLedger =
        '';

    settledRef =
        '';

    get canEdit(): boolean
    {
        return this.mode === 'add' && !!this.brandId;
    }

    get isOpen(): boolean
    {
        return this.mode === 'view' && this.doc?.Status === 'Open';
    }

    // A saved claim has one page (owner 2026-12-11 : no middle page) :
    // the settlement page, opened from the list. Open : ready to
    // settle; Settled / Cancelled : the same page, locked
    get isSettle(): boolean
    {
        return this.mode === 'settle' && (this.doc?.Status === 'Open' || this.doc?.Status === 'Partly Settled');
    }

    get settleNote(): string
    {
        if (this.isCancelled)
        {
            return 'The claim was cancelled : its free services are free for another claim.';
        }

        if (this.isSettled)
        {
            return this.settleMode === 'Journal'
                ? 'Settled : adjusted with the supplier account of the brand. No money moved.'
                : 'Settled : the money of the brand was received.';
        }

        return this.settleMode === 'Journal'
            ? 'Adjusted with the supplier : a Journal Voucher is made and posted when saved. No money moves.'
            : 'Money from the brand : a Receipt Voucher is made and posted when saved.';
    }

    //-----------------------------------------------------------
    // Part receipts and the cut (owner 2026-12-11). Of the balance
    // of the claim : Settled = what the brand agrees to pay, the
    // rest is Cut (a reason is needed); Received Now = what comes
    // now, what is settled but not received stays due.
    //-----------------------------------------------------------

    settledText =
        '';

    receivedText =
        '';

    cutReason =
        '';

    private num(text: string): number
    {
        const value = Number(String(text ?? '').replace(/,/g, '').trim());

        return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
    }

    // nothing received yet : a claim can still be cancelled
    get canCancel(): boolean
    {
        return this.mode === 'settle' && this.doc?.Status === 'Open';
    }

    get receivedBefore(): number
    {
        return this.doc?.ReceivedAmount ?? 0;
    }

    get cutBefore(): number
    {
        return this.doc?.CutAmount ?? 0;
    }

    get balance(): number
    {
        const doc = this.doc;

        if (!doc)
        {
            return 0;
        }

        return Math.max(0, Math.round((doc.TotalAmount - (doc.ReceivedAmount ?? 0) - (doc.CutAmount ?? 0)) * 100) / 100);
    }

    get settledNow(): number
    {
        return Math.min(this.balance, Math.max(0, this.num(this.settledText)));
    }

    get cutNow(): number
    {
        return Math.round((this.balance - this.settledNow) * 100) / 100;
    }

    get receivedNow(): number
    {
        return Math.min(this.settledNow, Math.max(0, this.num(this.receivedText)));
    }

    get dueAfter(): number
    {
        return Math.round((this.settledNow - this.receivedNow) * 100) / 100;
    }

    get receipts(): FreeServiceClaimReceipt[]
    {
        return this.doc?.Receipts ?? [];
    }

    onSettledAmount(value: unknown):
        void
    {
        this.settledText = String(value ?? '');

        // what is agreed is what comes, until it is typed otherwise
        this.receivedText = this.settledNow > 0 ? String(this.settledNow) : '0';

        this.cdr.detectChanges();
    }

    onReceivedAmount(value: unknown):
        void
    {
        this.receivedText = String(value ?? '');
        this.cdr.detectChanges();
    }

    onCutReason(value: unknown):
        void
    {
        this.cutReason = String(value ?? '');
    }

    receiptHow(row: FreeServiceClaimReceipt): string
    {
        return row.Mode === 'Journal' ? 'Adjusted with Supplier' : row.Mode === 'Cut' ? 'Cut only' : 'Bank / Cash';
    }

    get isSettled(): boolean
    {
        return this.doc?.Status === 'Settled';
    }

    get isCancelled(): boolean
    {
        return this.doc?.Status === 'Cancelled';
    }

    goBack():
        void
    {
        this.goToList();
    }

    get statusColor(): string
    {
        return wsStatusColor(this.doc?.Status ?? 'Open');
    }

    get total(): number
    {
        return this.mode === 'add'
            ? Math.round(this.lines.filter(x => this.ticked[x.LineId]).reduce((sum, x) => sum + x.Amount, 0) * 100) / 100
            : (this.doc?.TotalAmount ?? 0);
    }

    // The summary of the cart (owner 2026-12-11) : the free services
    // of the claim, service by service
    get summaryRows(): { name: string; count: number; amount: number }[]
    {
        const rows = new Map<string, { name: string; count: number; amount: number }>();

        for (const line of this.lines)
        {
            if (this.mode === 'add' && !this.ticked[line.LineId])
            {
                continue;
            }

            const name = line.ServiceName || '-';

            const row = rows.get(name) ?? { name, count:0, amount:0 };

            row.count++;
            row.amount = Math.round((row.amount + (Number(line.Amount) || 0)) * 100) / 100;

            rows.set(name, row);
        }

        return [...rows.values()];
    }

    // the brand picked on the form (its name only)
    get brandName(): string
    {
        const item = (this.brandItems as any[]).find(x => Number(x.value) === this.brandId);

        return String(item?.label ?? '').split('|')[0].trim();
    }

    get tickedCount(): number
    {
        return this.lines.filter(x => this.ticked[x.LineId]).length;
    }

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/settle/') || url.includes('/view/') ? 'settle' : url.includes('/add') ? 'add' : 'list';

        this.entityId =
            this.route.snapshot.paramMap.get('id') ?? '';

        if (this.mode === 'list')
        {
            this.loadList();
        }
        else
        {
            this.loadForm();
        }
    }

    private failed(error: any, fallback: string):
        void
    {
        this.toast.error('Error', error?.error?.message ?? fallback);
        this.cdr.detectChanges();
    }


    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.ws
            .getClaims()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:claims =>
                {
                    this.all =
                        (claims ?? []).map(x => ({
                            ...x,
                            DateText:wsDay(x.ClaimDate),
                            AmountText:wsMoney(x.TotalAmount),
                            ReceivedText:wsMoney(x.ReceivedAmount ?? 0),
                            CutText:(x.CutAmount ?? 0) > 0 ? wsMoney(x.CutAmount ?? 0) : '-',
                            DueText:wsMoney(x.DueAmount ?? 0),
                            SettledText:wsDay(x.SettledDate),
                            StatusColor:wsStatusColor(x.Status)
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'Claims could not be loaded.');
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const range: DateRange =
            { from:this.dateFrom, to:this.dateTo };

        // in the date range, or searched, or still open
        const shown =
            (x: any): boolean =>
                !!find
                || x.Status === 'Open'
                || inDateRange(String(x.ClaimDate ?? ''), range);

        const matched =
            this.all.filter(shown).filter(x =>
                (this.selectedTab === 'all' || x.Status === this.selectedTab)
                && (!find
                    || [x.ClaimNo, x.BrandName, x.SettlementNo, x.SettlementRef, x.SettledLedgerName, x.Status]
                        .some(v => String(v ?? '').toLowerCase().includes(find))));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'all';
        this.currentPage = 1;
        this.apply();
    }

    // the list opens on the current calendar month; a search text
    // looks in all the data, and open work always shows (owner
    // 2026-12-01)
    dateFrom:
        Date | null = currentMonthRange().from;

    dateTo:
        Date | null = currentMonthRange().to;

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
        this.currentPage = 1;
        this.apply();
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

    add():
        void
    {
        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    view(row: any):
        void
    {
        void this.router.navigate(['../view', row.PublicId], { relativeTo:this.route });
    }

    goToList():
        void
    {
        void this.router.navigate([this.mode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
    }

    openHistory():
        void
    {
        this.ws
            .getHistory(WS_BILLING_PAGES.claims)
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems = items;
                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }


    //===========================================================
    // Form
    //===========================================================

    private loadForm():
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        if (this.mode === 'view' || this.mode === 'settle')
        {
            forkJoin({ doc:this.ws.getClaim(this.entityId), ledgers:this.ws.getLedgers().pipe(catchError(() => of([] as WsLedger[]))) })
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe(
                {
                    next:({ doc, ledgers }) =>
                    {
                        this.loading = false;
                        this.ledgers = ledgers ?? [];

                        this.ledgerItems =
                            this.ledgers.map(x => ({ label:`${x.LedgerName}  (${x.LedgerCode})${x.LedgerType ? '  |  ' + x.LedgerType : ''}`, value:x.LedgerCode }));

                        this.settledDate = hrToText(new Date());
                        this.show(doc);
                    },
                    error:error =>
                    {
                        this.loading = false;
                        this.failed(error, 'The claim could not be loaded.');
                    }
                });

            return;
        }

        this.ws
            .getClaimLookups()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:lookups =>
                {
                    this.loading = false;
                    this.lookups = lookups;
                    this.claimDate = (lookups.Today ?? '').substring(0, 10) || hrToText(new Date());

                    this.brandItems =
                        (lookups.Brands ?? []).map(x => ({ label:`${x.BrandName}  |  ${x.ServiceCount} free service(s)  |  ${wsMoney(x.Amount)}`, value:x.BrandManagementId }));

                    if (this.brandItems.length === 1)
                    {
                        this.onBrand(this.brandItems[0].value);
                    }

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;
                    this.failed(error, 'The claim form could not be loaded.');
                }
            });
    }

    private show(doc: FreeServiceClaim):
        void
    {
        this.doc = doc;
        this.claimDate = (doc.ClaimDate ?? '').substring(0, 10);
        this.remarks = doc.Remarks ?? '';
        this.lines = doc.Lines ?? [];

        // the next receipt : the whole balance, until typed otherwise
        this.settledText = this.balance > 0 ? String(this.balance) : '';
        this.receivedText = this.settledText;
        this.cutReason = '';

        if (doc.Status === 'Partly Settled')
        {
            this.settledLedger = '';
            this.settledRef = '';
        }

        // a settled claim : how it was settled, to read only
        if (doc.Status === 'Settled')
        {
            this.settleMode = doc.SettlementMode === 'Journal' ? 'Journal' : 'Money';
            this.settledDate = (doc.SettledDate ?? '').substring(0, 10);
            this.settledLedger = doc.SettledLedgerCode ?? '';
            this.settledRef = doc.SettlementRef ?? '';
        }

        this.cdr.detectChanges();
    }

    onBrand(value: any):
        void
    {
        this.brandId = value ? Number(value) : null;
        this.lines = [];
        this.ticked = {};
        this.readNextNo();
        this.cdr.detectChanges();

        if (!this.brandId)
        {
            return;
        }

        this.ws
            .getClaimOpenLines(this.brandId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:lines =>
                {
                    this.lines = lines ?? [];

                    // everything of the brand, until the user unticks
                    this.ticked = {};

                    for (const line of this.lines)
                    {
                        this.ticked[line.LineId] = true;
                    }

                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The free services could not be loaded.')
            });
    }

    onDate(date: Date | null):
        void
    {
        this.claimDate = date ? hrToText(date) : '';
        this.readNextNo();
    }

    // The number the claim gets (owner 2026-12-11) : shown as soon as
    // the brand is known - FSC-Brand-MM-YYYY-001
    nextNo =
        '';

    private readNextNo():
        void
    {
        this.nextNo = '';

        const brandId = this.brandId;

        const date = this.claimDate;

        if (!brandId || !date)
        {
            this.cdr.detectChanges();
            return;
        }

        this.ws
            .getClaimNextNo(brandId, date)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:result =>
                {
                    // (the brand or the date may have changed meanwhile)
                    if (brandId === this.brandId && date === this.claimDate)
                    {
                        this.nextNo = result?.ClaimNo ?? '';
                        this.cdr.detectChanges();
                    }
                },
                error:() => undefined
            });
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    onTick(line: FreeServiceClaimLine, event: Event):
        void
    {
        this.ticked[line.LineId] = (event.target as HTMLInputElement).checked;
        this.cdr.detectChanges();
    }

    onSave():
        void
    {
        if (this.isSaving || this.loading || !this.canEdit || !this.brandId)
        {
            return;
        }

        if (!this.claimDate)
        {
            this.toast.error('Validation', 'Choose the date.');
            return;
        }

        const ids = this.lines.filter(x => this.ticked[x.LineId]).map(x => x.LineId);

        if (ids.length === 0)
        {
            this.toast.error('Validation', 'Tick the free services that go on the claim.');
            return;
        }

        this.isSaving = true;

        this.progress.show('Saving', 'Saving the claim...');

        this.ws
            .createClaim({ BrandManagementId:this.brandId, ClaimDate:this.claimDate, Remarks:this.remarks.trim(), LineIds:ids })
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Success', `${saved.ClaimNo} was saved.`);

                        // back to the list (owner 2026-12-11) : the claim
                        // is settled from there later
                        this.goToList();
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.failed(error, 'The claim could not be saved.');
                }
            });
    }


    //===========================================================
    // An open claim : settle or cancel
    //===========================================================

    onSettledDate(date: Date | null):
        void
    {
        this.settledDate = date ? hrToText(date) : '';
    }

    onSettledLedger(value: any):
        void
    {
        this.settledLedger = value ? String(value) : '';
    }

    onSettledRef(value: any):
        void
    {
        this.settledRef = String(value ?? '');
    }

    //-----------------------------------------------------------
    // Two ways to settle (owner 2026-12-11) : Money - the brand paid
    // (cash, bank transfer, cheque); Journal - adjusted with the
    // supplier account of the brand. Only the accounts of the way.
    //-----------------------------------------------------------

    settleMode:
        'Money' | 'Journal' = 'Money';

    // the settlement page : its tab, as on the EMI Claim Collections
    readonly settleTabs:
        ControlTab[] = [{ id:'settlement', label:'Claim Settlement' }];

    // Cash or Bank : the accounts of the mode only
    moneyMode =
        'Cash';

    readonly moneyModeItems =
        ['Cash', 'Bank'].map(x => ({ label:x, value:x }));

    onMoneyMode(value: unknown):
        void
    {
        const mode = value ? String(value) : 'Cash';

        if (mode === this.moneyMode)
        {
            return;
        }

        this.moneyMode = mode;

        const items = this.moneyItems;

        this.settledLedger = items.length === 1 ? String(items[0].value) : '';

        this.cdr.detectChanges();
    }

    // the voucher, before it is posted : debit first; the receipt,
    // then the cut (each its own debit and credit)
    get journalRows(): { code: string; name: string; side: string; debit: number; credit: number }[]
    {
        const journal = this.settleMode === 'Journal';

        const receivable = `Free Service Claim Receivable${this.doc?.BrandName ? ' - ' + this.doc.BrandName : ''}`;

        const rows: { code: string; name: string; side: string; debit: number; credit: number }[] = [];

        const received = this.receivedNow;

        const cut = this.cutNow;

        if (received > 0)
        {
            rows.push({ code:this.settledLedger, name:this.settledLedgerName || (journal ? 'Supplier account of the brand' : `${this.moneyMode} account`), side:'Dr', debit:received, credit:0 });
            rows.push({ code:'', name:receivable, side:'Cr', debit:0, credit:received });
        }

        if (cut > 0)
        {
            rows.push({ code:this.doc?.CutLedgerCode ?? '', name:this.doc?.CutLedgerName || 'Claim Cut Account (Service Policy)', side:'Dr', debit:cut, credit:0 });
            rows.push({ code:'', name:receivable, side:'Cr', debit:0, credit:cut });
        }

        return rows;
    }

    get moneyItems(): Option[]
    {
        return (this.doc?.MoneyAccounts ?? [])
            .filter(x => (x.LedgerType ?? '').toLowerCase() === this.moneyMode.toLowerCase())
            .map(x => ({ label:`${x.LedgerName}  (${x.LedgerCode})  |  ${x.LedgerType}`, value:x.LedgerCode }));
    }

    get supplierItems(): Option[]
    {
        return (this.doc?.SupplierAccounts ?? [])
            .map(x => ({ label:`${x.LedgerName}  (${x.LedgerCode})`, value:x.LedgerCode }));
    }

    get settledLedgerName(): string
    {
        const all = [...(this.doc?.MoneyAccounts ?? []), ...(this.doc?.SupplierAccounts ?? [])];

        return all.find(x => x.LedgerCode === this.settledLedger)?.LedgerName
            ?? (this.isSettled ? (this.doc?.SettledLedgerName ?? '') : '');
    }

    onSettleMode(mode: 'Money' | 'Journal'):
        void
    {
        if (mode === this.settleMode)
        {
            return;
        }

        this.settleMode = mode;

        // one supplier account : it is the one
        const suppliers = this.supplierItems;

        const money = this.moneyItems;

        this.settledLedger =
            mode === 'Journal'
                ? (suppliers.length === 1 ? String(suppliers[0].value) : '')
                : (money.length === 1 ? String(money[0].value) : '');

        this.cdr.detectChanges();
    }

    settle():
        void
    {
        if (!this.doc || this.isSaving)
        {
            return;
        }

        if (!this.settledDate)
        {
            this.toast.error('Validation', 'Choose the date the brand settled the claim.');
            return;
        }

        const settled = this.settledNow;

        const received = this.receivedNow;

        const cut = this.cutNow;

        if (this.num(this.settledText) > this.balance)
        {
            this.toast.error('Validation', `The settled amount cannot be more than the balance of the claim (${wsMoney(this.balance)}).`);
            return;
        }

        if (this.num(this.receivedText) > settled)
        {
            this.toast.error('Validation', `The received amount cannot be more than the settled amount (${wsMoney(settled)}).`);
            return;
        }

        if (received <= 0 && cut <= 0)
        {
            this.toast.error('Validation', 'Give the amount received, or the amount the brand cut.');
            return;
        }

        if (received > 0 && !this.settledLedger)
        {
            this.toast.error('Validation', this.settleMode === 'Journal' ? 'Choose the supplier account of the brand.' : 'Choose the cash or bank account the money came into.');
            return;
        }

        if (cut > 0 && !this.cutReason.trim())
        {
            this.toast.error('Validation', `The brand cut ${wsMoney(cut)} : write the reason of the cut.`);
            return;
        }

        if (cut > 0 && !this.doc.CutLedgerCode)
        {
            this.toast.error('Validation', `The Service Policy of ${this.doc.BrandName} has no Claim Cut Account : pick it there first.`);
            return;
        }

        const doc = this.doc;

        const ledgerName = this.settledLedgerName;

        const mode = this.settleMode;

        const due = this.dueAfter;

        const parts: string[] = [];

        if (received > 0)
        {
            parts.push(mode === 'Journal' ? `${wsMoney(received)} adjusted with ${ledgerName} (no money moves)` : `${wsMoney(received)} received in ${ledgerName}`);
        }

        if (cut > 0)
        {
            parts.push(`${wsMoney(cut)} cut`);
        }

        parts.push(due > 0 ? `${wsMoney(due)} stays due` : 'nothing stays due');

        this.confirmDialog.open(
            'Settle the Claim',
            `${doc.ClaimNo} : ${parts.join(', ')}. It is posted to the accounts at once and cannot be changed. Go on?`,
            () =>
            {
                this.isSaving = true;

                this.progress.show('Posting', 'Settling the claim...');

                this.ws
                    .settleClaim(
                        doc.PublicId,
                        {
                            SettledDate:this.settledDate,
                            Mode:mode,
                            LedgerCode:received > 0 ? this.settledLedger : '',
                            LedgerName:received > 0 ? ledgerName : '',
                            Reference:this.settledRef.trim(),
                            SettledAmount:settled,
                            ReceivedAmount:received,
                            CutReason:cut > 0 ? this.cutReason.trim() : ''
                        })
                    .subscribe(
                    {
                        next:saved =>
                            this.progress.finish(() =>
                            {
                                this.isSaving = false;

                                // a balance is left : the claim stays here for the next receipt
                                if (saved.Status === 'Partly Settled')
                                {
                                    this.toast.success('Success', `${saved.ClaimNo} : posted (${saved.SettlementNo}). ${wsMoney(saved.DueAmount ?? 0)} is still due.`);
                                    this.settledDate = hrToText(new Date());
                                    this.show(saved);
                                    return;
                                }

                                this.toast.success('Success', `${saved.ClaimNo} was settled (${saved.SettlementNo}).`);
                                this.goToList();
                            }),
                        error:error =>
                        {
                            this.progress.fail();
                            this.isSaving = false;
                            this.failed(error, 'The claim could not be settled.');
                        }
                    });
            },
            'Settle',
            'Not yet',
            'primary');
    }

    cancel():
        void
    {
        if (!this.doc || this.isSaving)
        {
            return;
        }

        const doc = this.doc;

        this.confirmDialog.open(
            'Cancel the Claim',
            `Cancel ${doc.ClaimNo}? Its free services become free for another claim.`,
            () =>
            {
                this.isSaving = true;

                this.ws.cancelClaim(doc.PublicId).subscribe(
                {
                    next:saved =>
                    {
                        this.isSaving = false;
                        this.toast.success('Success', `${saved.ClaimNo} was cancelled.`);
                        this.show(saved);
                    },
                    error:error =>
                    {
                        this.isSaving = false;
                        this.failed(error, 'The claim could not be cancelled.');
                    }
                });
            },
            'Cancel the claim',
            'Keep it',
            'danger');
    }
}
