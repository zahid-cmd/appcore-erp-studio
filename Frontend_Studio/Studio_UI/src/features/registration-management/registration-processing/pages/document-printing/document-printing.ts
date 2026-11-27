//===============================================================
// Document Printing (Registration Management > Registration
// Control; hand-written page, owner 2026-11-24; NO Code Sync)
//
// One row per chassis per invoice. The whole document set prints
// with one command in the Print Viewer :
//   Sales Invoice - MB · Our Mushak 6.3 · Supplier Mushak 6.3 ·
//   A-Challan · Specimen Letter · BRTA Form-17 · Owner's sheet ·
//   Delivery Acknowledgement
// - Configure set : tick / copies / order (saved per user)
// - Print all needs every ticked document and no sale due (Locked)
// - activity Print; every print is logged; Print again needs a
//   reason and remarks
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
    firstValueFrom
}
from 'rxjs';

import
{
    DocumentsPortalPage,
    PortalBrand,
    PortalChassisRow
}
from '../../models/documents-portal.model';

import
{
    DocumentsPortalService
}
from '../../services/documents-portal.service';

import
{
    SET_ORDER,
    SET_TITLES,
    SetItem,
    SetKey,
    documentSetId,
    openDocumentSet,
    parseSet,
    setText
}
from '../../print/document-set.print';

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
    SummaryLineComponent,
    SummaryLineItem
}
from '../../../../../shared/components/layout/summary-line/summary-line';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    SearchDropdownComponent
}
from '../../../../../shared/components/controls/search-dropdown/search-dropdown';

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
    HistoryDrawerComponent
}
from '../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    HistoryItem
}
from '../../../../../shared/components/utilities/history-drawer/history-drawer.model';

import
{
    SidebarService
}
from '../../../../../core/sidebar/sidebar.service';

import
{
    EffectiveAccessService
}
from '../../../../../core/effective-access/effective-access.service';


type TabId = 'ready' | 'incomplete' | 'printed' | 'all';

// One document of the selected chassis's set
interface SetLine
{
    key: SetKey;
    title: string;
    ticked: boolean;
    copies: number;
    has: boolean;
    note: string;
    // BRTA Form-17 / owner sheet : full data or chassis + engine
    fill: string;
}

// One chassis row with its set state
interface PrintRow
{
    chassis: PortalChassisRow;
    missing: string[];
    ready: boolean;
}

const REASONS =
[
    'Customer lost the documents',
    'Printing error / damaged copy',
    'BRTA asked for a fresh set',
    'Other'
];

// Delivery Acknowledgement is signed at the hand-over : off unless
// the user ticks it
const STANDARD_SET: SetItem[] =
    SET_ORDER.filter(k => k !== 'delivery').map(key => ({ key, copies:1 }));


@Component(
{
    selector:'document-printing',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        SummaryLineComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        HistoryDrawerComponent,
        ToastComponent
    ],

    templateUrl:'./document-printing.html',

    styleUrl:'./document-printing.css'
})

export class DocumentPrintingPage
    implements OnInit
{
    private readonly service =
        inject(DocumentsPortalService);

    private readonly toast =
        inject(ToastService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly sidebar =
        inject(SidebarService);

    private readonly access =
        inject(EffectiveAccessService);

    readonly reasons = REASONS;

    loading = false;

    loadFailed = false;

    busy = false;

    page: DocumentsPortalPage =
        { Brands:[], Mushak:[], Letters:[], OurMushak:[], Challans:[], Chassis:[], Today:'', Signers:[], DefaultSignerId:0 };

    // the user's set (documents, copies, order)
    set: SetItem[] = STANDARD_SET.map(x => ({ ...x }));

    readonly tabs: ControlTab[] =
    [
        { id:'ready', label:'Ready to print' },
        { id:'incomplete', label:'Incomplete' },
        { id:'printed', label:'Printed' },
        { id:'all', label:'All' }
    ];

    selectedTab: TabId = 'ready';

    brandFilter = 0;

    brandItems: { label:string; value:number }[] = [{ label:'All brands', value:0 }];

    searchText = '';

    private rows: PrintRow[] = [];

    shown: PrintRow[] = [];

    selectedId = 0;

    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        this.refresh();
    }

    refresh(): void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .printingPage()
            .subscribe
            ({
                next:
                    data =>
                    {
                        this.page = data.Portal;

                        const saved = parseSet(data.PrintSet);

                        this.set = saved.length ? saved : STANDARD_SET.map(x => ({ ...x }));

                        this.brandItems =
                            [{ label:'All brands', value:0 }, ...this.page.Brands.map(b => ({ label:b.BrandName, value:b.BrandId }))];

                        this.buildRows();

                        this.loading = false;
                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading = false;
                        this.loadFailed = true;
                        this.toast.error('Load Failed', this.errorText(error, 'The documents could not be loaded.'));
                        this.cdr.detectChanges();
                    }
            });
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message || (typeof e?.error === 'string' ? e.error : '') || fallback;
    }

    //===========================================================
    // Rows : sold chassis, each with what its set lacks
    //===========================================================

    private brandOf(id: number): PortalBrand | null
    {
        return this.page.Brands.find(x => x.BrandId === id) ?? null;
    }

    // What each document of the chassis needs ('' = it is there)
    private lack(c: PortalChassisRow, key: SetKey): string
    {
        switch (key)
        {
            case 'inv':
                return c.InvoicePublicId ? '' : 'no sale';
            case 'our':
                return c.OurMushakId ? '' : 'no sale';
            case 'mushak':
                return c.HasMushak ? '' : 'not uploaded';
            case 'challan':
                return c.HasChallan ? '' : 'VAT not paid / copy not uploaded';
            case 'letter':
                return this.brandOf(c.BrandId)?.CurrentLetterPublicId ? '' : 'no letter for the brand';
            case 'form17':
            case 'owner':
                return c.Form17Missing ? `data missing : ${c.Form17Missing}` : '';
            case 'delivery':
                return c.DeliveryPublicId ? '' : (c.RegistrationProfileNo ? 'not delivered yet' : 'no registration file');
        }
    }

    private rowOf(c: PortalChassisRow): PrintRow
    {
        const missing =
            this.set
                .filter(x => !!this.lack(c, x.key))
                .map(x => SET_TITLES[x.key]);

        if (c.Locked)
        {
            missing.unshift('Locked : sale due not collected');
        }

        if (c.CkdStatus !== 'Yes')
        {
            missing.push('CKD documents : No');
        }

        return { chassis:c, missing, ready:missing.length === 0 };
    }

    private buildRows(): void
    {
        this.rows =
            this.page.Chassis
                .filter(x => !!x.InvoiceNo && !!x.InvoicePublicId && x.SalesInvoiceLineId > 0)
                .map(x => this.rowOf(x));

        this.applyFilters();
    }

    applyFilters(): void
    {
        const text = this.searchText.trim().toLowerCase();

        this.shown =
            this.rows
                .filter(r => this.brandFilter === 0 || r.chassis.BrandId === this.brandFilter)
                .filter(
                    r =>
                        this.selectedTab === 'all'
                        || (this.selectedTab === 'ready' && r.ready && r.chassis.PrintCount === 0)
                        || (this.selectedTab === 'incomplete' && !r.ready)
                        || (this.selectedTab === 'printed' && r.chassis.PrintCount > 0))
                .filter(
                    r =>
                        !text
                        || [r.chassis.ChassisNo, r.chassis.EngineNo, r.chassis.InvoiceNo, r.chassis.CustomerName, r.chassis.ModelName, r.chassis.RegistrationProfileNo]
                            .join(' ')
                            .toLowerCase()
                            .includes(text));

        if (!this.shown.some(r => r.chassis.MotorBikeUnitId === this.selectedId))
        {
            this.selectedId = this.shown[0]?.chassis.MotorBikeUnitId ?? 0;
        }

        this.cdr.detectChanges();
    }

    onTabChange(value: string): void
    {
        this.selectedTab = (['ready', 'incomplete', 'printed', 'all'].includes(value) ? value : 'ready') as TabId;
        this.applyFilters();
    }

    onBrandChange(value: any): void
    {
        this.brandFilter = Number(value) || 0;
        this.applyFilters();
    }

    onSearch(value: string): void
    {
        this.searchText = value ?? '';
        this.applyFilters();
    }

    select(row: PrintRow): void
    {
        this.selectedId = row.chassis.MotorBikeUnitId;
        this.cdr.detectChanges();
    }

    get selected(): PrintRow | null
    {
        return this.shown.find(r => r.chassis.MotorBikeUnitId === this.selectedId) ?? null;
    }

    tabCount(id: TabId): number
    {
        const inBrand = this.rows.filter(r => this.brandFilter === 0 || r.chassis.BrandId === this.brandFilter);

        switch (id)
        {
            case 'ready':
                return inBrand.filter(r => r.ready && r.chassis.PrintCount === 0).length;
            case 'incomplete':
                return inBrand.filter(r => !r.ready).length;
            case 'printed':
                return inBrand.filter(r => r.chassis.PrintCount > 0).length;
            default:
                return inBrand.length;
        }
    }

    //===========================================================
    // The selected chassis's set (right panel)
    //===========================================================

    setLines(c: PortalChassisRow): SetLine[]
    {
        const fill = c.Form17Full ? 'Full data' : 'Chassis + engine';

        const lines: SetLine[] =
            this.set.map(
                x =>
                ({
                    key:x.key,
                    title:SET_TITLES[x.key],
                    ticked:true,
                    copies:x.copies,
                    has:!this.lack(c, x.key),
                    note:this.lack(c, x.key),
                    fill:x.key === 'form17' || x.key === 'owner' ? fill : ''
                }));

        for (const key of SET_ORDER)
        {
            if (!this.set.some(x => x.key === key))
            {
                lines.push({ key, title:SET_TITLES[key], ticked:false, copies:1, has:!this.lack(c, key), note:this.lack(c, key), fill:'' });
            }
        }

        return lines;
    }

    get canPrint(): boolean
    {
        const subMenuId = this.sidebar.getCurrentNavigationContext().subMenuId;

        return subMenuId !== null && this.access.canDo(subMenuId, 'Print');
    }

    //===========================================================
    // Configure set (dialog)
    //===========================================================

    configOpen = false;

    configLines: { key: SetKey; title: string; ticked: boolean; copies: number }[] = [];

    rememberSet = true;

    // after the dialog : print right away (Print all / Print again)
    printAfterConfig = false;

    openConfig(thenPrint = false): void
    {
        const ticked = this.set.map(x => ({ key:x.key, title:SET_TITLES[x.key], ticked:true, copies:x.copies }));

        const rest =
            SET_ORDER
                .filter(k => !this.set.some(x => x.key === k))
                .map(key => ({ key, title:SET_TITLES[key], ticked:false, copies:1 }));

        this.configLines = [...ticked, ...rest];
        this.printAfterConfig = thenPrint;
        this.configOpen = true;
        this.cdr.detectChanges();
    }

    toggleLine(index: number): void
    {
        this.configLines[index].ticked = !this.configLines[index].ticked;
        this.cdr.detectChanges();
    }

    setCopies(index: number, event: Event): void
    {
        this.configLines[index].copies = Math.min(3, Math.max(1, Number((event.target as HTMLSelectElement).value) || 1));
    }

    move(index: number, step: number): void
    {
        const to = index + step;

        if (to < 0 || to >= this.configLines.length)
        {
            return;
        }

        const lines = [...this.configLines];

        [lines[index], lines[to]] = [lines[to], lines[index]];

        this.configLines = lines;
        this.cdr.detectChanges();
    }

    resetConfig(): void
    {
        this.set = STANDARD_SET.map(x => ({ ...x }));
        this.openConfig(this.printAfterConfig);
    }

    get configCount(): number
    {
        return this.configLines.filter(x => x.ticked).length;
    }

    closeConfig(): void
    {
        this.configOpen = false;
        this.printAfterConfig = false;
        this.cdr.detectChanges();
    }

    async applyConfig(): Promise<void>
    {
        const items = this.configLines.filter(x => x.ticked).map(x => ({ key:x.key, copies:x.copies }));

        if (items.length === 0)
        {
            this.toast.info('Document Set', 'Tick at least one document.');

            return;
        }

        this.set = items;

        const thenPrint = this.printAfterConfig;

        this.configOpen = false;
        this.printAfterConfig = false;

        if (this.rememberSet)
        {
            try
            {
                await firstValueFrom(this.service.savePrintSet(setText(items)));
            }
            catch (error)
            {
                this.toast.error('Document Set', this.errorText(error, 'The set could not be saved as your default.'));
            }
        }

        this.buildRows();

        if (thenPrint)
        {
            await this.printSelected();
        }

        this.cdr.detectChanges();
    }

    //===========================================================
    // Print all / Print again
    //===========================================================

    reasonOpen = false;

    reason = REASONS[0];

    remarks = '';

    private reprint = false;

    printAll(row: PrintRow | null = this.selected): void
    {
        if (!row)
        {
            return;
        }

        this.selectedId = row.chassis.MotorBikeUnitId;

        if (!this.canPrint)
        {
            this.toast.error('Print', 'You do not have the Print permission on Document Printing.');

            return;
        }

        if (!row.ready)
        {
            this.toast.error('Print', `The set is not complete : ${row.missing.join(', ')}.`);

            return;
        }

        // printed before : a reason first, then the set
        if (row.chassis.PrintCount > 0)
        {
            this.reason = REASONS[0];
            this.remarks = '';
            this.reasonOpen = true;
            this.cdr.detectChanges();

            return;
        }

        this.reprint = false;
        this.openConfig(true);
    }

    onReason(event: Event): void
    {
        this.reason = (event.target as HTMLSelectElement).value;
    }

    onRemarks(event: Event): void
    {
        this.remarks = (event.target as HTMLTextAreaElement).value;
    }

    closeReason(): void
    {
        this.reasonOpen = false;
        this.cdr.detectChanges();
    }

    continueReprint(): void
    {
        if (!this.remarks.trim())
        {
            this.toast.info('Print again', 'Write the remarks : what happened.');

            return;
        }

        this.reasonOpen = false;
        this.reprint = true;
        this.openConfig(true);
    }

    private async printSelected(): Promise<void>
    {
        const row = this.selected;

        if (!row)
        {
            return;
        }

        const c = row.chassis;

        // the set may have changed in the dialog : check again
        const fresh = this.rowOf(c);

        if (!fresh.ready)
        {
            this.toast.error('Print', `The set is not complete : ${fresh.missing.join(', ')}.`);

            return;
        }

        const documents =
            this.set.map(x => `${SET_TITLES[x.key]}${x.copies > 1 ? ` x${x.copies}` : ''}`).join(', ');

        this.busy = true;
        this.cdr.detectChanges();

        try
        {
            await firstValueFrom(
                this.service.addPrintLog(
                {
                    MotorBikeUnitId:c.MotorBikeUnitId,
                    Documents:documents,
                    Pages:0,
                    IsReprint:this.reprint,
                    Reason:this.reprint ? this.reason : '',
                    Remarks:this.reprint ? this.remarks.trim() : ''
                }));
        }
        catch (error)
        {
            this.busy = false;
            this.toast.error('Print', this.errorText(error, 'The print could not be recorded.'));
            this.cdr.detectChanges();

            return;
        }

        const signer = this.page.DefaultSignerId || this.page.Signers[0]?.UserProfileId || 0;

        const id =
            documentSetId(
                c.InvoicePublicId,
                c.SalesInvoiceLineId,
                this.set,
                {
                    purchase:c.HasMushak ? c.PurchasePublicId : '',
                    challan:c.HasChallan ? c.ChallanPublicId : '',
                    letter:this.brandOf(c.BrandId)?.CurrentLetterPublicId ?? '',
                    delivery:c.DeliveryPublicId,
                    signer
                });

        const problem = openDocumentSet(id);

        if (problem)
        {
            this.toast.info('Pop-up Blocked', problem);
        }

        this.reprint = false;
        this.busy = false;

        // the print count / last printed come from the server
        this.refresh();
    }

    //===========================================================
    // History : the printed sets
    //===========================================================

    historyOpen = false;

    historyItems: HistoryItem[] = [];

    openHistory(): void
    {
        this.historyItems = [];
        this.historyOpen = true;
        this.cdr.detectChanges();

        this.service
            .printLogs()
            .subscribe
            ({
                next:
                    rows =>
                    {
                        this.historyItems =
                            rows.map(
                                x =>
                                ({
                                    title:x.Title,
                                    description:x.Description,
                                    user:x.UserName,
                                    dateTime:x.DateTime,
                                    badge:x.Area,
                                    module:'Document Printing',
                                    activityType:x.Area,
                                    icon:x.Area === 'Reprint' ? 'fas fa-rotate-right' : 'fas fa-print',
                                    color:x.Area === 'Reprint' ? '#b45309' : '#2563eb'
                                }));

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.toast.error('History', this.errorText(error, 'The history could not be loaded.'));
                        this.cdr.detectChanges();
                    }
            });
    }

    closeHistory(): void
    {
        this.historyOpen = false;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Summary
    //===========================================================

    private summaryCache: { key:string; items:SummaryLineItem[] } = { key:'', items:[] };

    get summaryItems(): SummaryLineItem[]
    {
        const v =
        [
            String(this.tabCount('all')),
            String(this.tabCount('ready')),
            String(this.tabCount('incomplete')),
            String(this.tabCount('printed'))
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Sold chassis', value:v[0] },
                    { label:'Ready to print', value:v[1], share:false, icon:'fas fa-circle-check', tone:'ok' },
                    { label:'Incomplete', value:v[2], share:false, icon:'fas fa-triangle-exclamation', tone:'warn' },
                    { label:'Printed sets', value:v[3], share:false, icon:'fas fa-print' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
