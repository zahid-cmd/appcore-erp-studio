//===============================================================
// Documents Portal : list (hand-written page, owner 2026-11-11 /
// 2026-11-22 : NEVER run Submenu / Code Sync for it)
//
// Documents handed to the customer or BRTA, kept in the database
// (PDF / JPG / PNG, 10 MB; a new upload replaces the old one).
// PER BRAND (owner 2026-11-23) : the Brand picker (All brands)
// filters every tab. Tabs :
//   Specimen Letters dated records per brand : Add Letter (brand,
//                    Effective From) makes the brand's new Default
//                    (open, <BRAND>-SSL-001) and closes its old one
//                    (Inactive, To = the new From). The Default
//                    serves that brand's chassis; older are history
//   Supplier 6.3     one per Purchase - MB (same file as on the
//                    purchase); its chassis = the purchase's units
//   Our 6.3          one per bike line of a saved Sales Invoice - MB,
//                    printed by the system (nothing uploaded)
//   A-Challans       one row per paid chassis of VAT Payment; the
//                    copy belongs to the challan (shared by its
//                    chassis; same file as VAT Payment)
//   By Chassis       sold chassis only, searched by chassis number;
//                    its brand's letter, supplier 6.3, our 6.3 and
//                    A-Challan, previewed : view / print / download
//                    / upload, and print / download all
// "Missing only" keeps the rows (chassis) that lack a document.
//===============================================================


//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    Injector,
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
    HttpClient,
    HttpErrorResponse
}
from '@angular/common/http';

import
{
    DomSanitizer,
    SafeHtml
}
from '@angular/platform-browser';

import
{
    DocumentsPortalPage,
    PortalBrand,
    PortalChassisRow,
    PortalFile,
    PortalKind,
    PortalOurMushakRow
}
from '../../../models/documents-portal.model';

import
{
    DocumentsPortalService
}
from '../../../services/documents-portal.service';

import
{
    PortalDocumentKind,
    loadOurMushak,
    openPortalDocument,
    ourMushakPageHtml,
    portalDocumentPreview
}
from '../../../print/portal-document.print';

import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    formatMoney
}
from '../../../../../../shared/components/accounting/accounting.models';

import
{
    PageHeaderComponent
}
from '../../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    SearchBoxComponent
}
from '../../../../../../shared/components/utilities/search-box/search-box';

import
{
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

import
{
    ListTableComponent,
    ListTableColumn,
    ListTableRowAction,
    ListTableRowActionEvent
}
from '../../../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent,
    SummaryLineItem
}
from '../../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../../shared/components/controls/pagination/pagination';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    DatepickerComponent
}
from '../../../../../../shared/components/controls/datepicker/datepicker';

import
{
    FileUploadDialogComponent,
    sizeText
}
from '../../../../../../shared/components/utilities/file-upload-dialog/file-upload-dialog';

import
{
    ProgressDialogComponent
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    ProgressRunner
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-runner';

import
{
    ToastService
}
from '../../../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../../../shared/components/utilities/toast/toast';

import
{
    CkdStatusDialogComponent
}
from '../../../../shared/ckd-status-dialog/ckd-status-dialog';

import
{
    HistoryDrawerComponent
}
from '../../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    HistoryItem
}
from '../../../../../../shared/components/utilities/history-drawer/history-drawer.model';


//===============================================================
// Rows
//===============================================================

// One document row (Mushak 6.3 / letter / A-Challan) for the table
interface DocRow
{
    RowKey: string;
    Kind: PortalDocumentKind;
    // the brands it belongs to (filter) and their names
    BrandIds: number[];
    BrandText: string;
    // our 6.3 / A-Challan rows : the chassis
    ChassisNo: string;
    ModelText: string;
    CustomerText: string;
    InvoiceNo: string;
    ValueText: string;
    VatText: string;
    PublicId: string;
    // what the document is for (purchase no. / supplier / challan)
    Title: string;
    Sub: string;
    SupplierText: string;
    SupplierCode: string;
    // specimen letters
    LetterNo: string;
    FromText: string;
    ToText: string;
    Status: string;
    Remarks: string;
    MushakText: string;
    MushakDateText: string;
    PaymentNo: string;
    ChallanNo: string;
    DateText: string;
    ChassisCount: number;
    AmountText: string;
    File: PortalFile;
    FileText: string;
    UploadedText: string;
    StateText: string;
    Search: string;
    // its chassis (hover card) : 'chassis · model · customer'
    ChassisList: string[];
}

// One document of a chassis (By Chassis cards)
interface ChassisDoc
{
    Kind: PortalDocumentKind;
    Title: string;
    Source: string;
    PublicId: string;
    Needed: boolean;
    Has: boolean;
    State: string;
    // the letter is added on the Specimen Letters tab, not replaced
    CanUpload: boolean;
}

// A card's first-page picture
interface CardPreview
{
    state: 'loading' | 'ok' | 'fail';
    src: string;
    pages: number;
    landscape: boolean;
    // our 6.3 : the real A4 page, drawn small
    html: SafeHtml | null;
}

type TabId = 'letter' | 'mushak' | 'our' | 'challan' | 'form17' | 'chassis';

const TAB_IDS: TabId[] = ['letter', 'mushak', 'our', 'challan', 'form17', 'chassis'];

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The chassis list shows at most this many at once (search narrows it)
const CHASSIS_LIMIT = 300;


@Component(
{
    selector:'documents-portal-list',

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
        ControlTabsComponent,
        SummaryLineComponent,
        SearchDropdownComponent,
        FileUploadDialogComponent,
        DatepickerComponent,
        ProgressDialogComponent,
        CkdStatusDialogComponent,
        HistoryDrawerComponent,
        ToastComponent
    ],

    templateUrl:'./documents-portal-list.html',

    styleUrl:'./documents-portal-list.css'
})

export class DocumentsPortalList
    implements OnInit
{
    private readonly service =
        inject(DocumentsPortalService);

    private readonly toast =
        inject(ToastService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly injector =
        inject(Injector);

    private readonly sanitizer =
        inject(DomSanitizer);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );


    loading = false;

    loadFailed = false;

    page: DocumentsPortalPage =
        { Brands:[], Mushak:[], Letters:[], OurMushak:[], Challans:[], Chassis:[], Today:'', Signers:[], DefaultSignerId:0 };

    // 0 = all brands
    brandFilter = 0;

    brandItems: { label:string; value:number }[] = [{ label:'All brands', value:0 }];

    private docRows: DocRow[] = [];

    filteredRows: DocRow[] = [];

    pagedRows: DocRow[] = [];

    chassisShown: PortalChassisRow[] = [];

    chassisTotal = 0;

    selectedChassisId = 0;

    searchText = '';

    // By Chassis : the left pane's own search (chassis number only)
    chassisSearch = '';

    selectedTab: TabId = 'letter';

    //===========================================================
    // History drawer (command center, right) : every tab's
    // actions, newest first
    //===========================================================

    historyOpen = false;

    historyItems: HistoryItem[] = [];

    private static readonly historyLook: Record<string, { icon: string; color: string }> =
    {
        'Specimen Letters':{ icon:'fas fa-file-signature', color:'#2563eb' },
        'Supplier Mushak 6.3':{ icon:'fas fa-file-invoice', color:'#7c3aed' },
        'A-Challans':{ icon:'fas fa-receipt', color:'#0f766e' },
        'CKD':{ icon:'fas fa-box-archive', color:'#b45309' }
    };

    openHistory(): void
    {
        this.historyItems = [];
        this.historyOpen = true;
        this.cdr.detectChanges();

        this.service
            .history()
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
                                    module:x.Area,
                                    activityType:x.Area,
                                    icon:DocumentsPortalList.historyLook[x.Area]?.icon ?? 'fas fa-clock-rotate-left',
                                    color:DocumentsPortalList.historyLook[x.Area]?.color ?? '#475569'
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

    missingOnly = false;

    currentPage = 1;

    pageSize = 10;

    readonly tabs: ControlTab[] =
    [
        { id:'letter', label:'Specimen Letters' },
        { id:'mushak', label:'Supplier Mushak 6.3' },
        { id:'our', label:'Our Mushak 6.3' },
        { id:'challan', label:'A-Challans' },
        { id:'form17', label:'BRTA Form-17' },
        { id:'chassis', label:'By Chassis' }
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

    private readonly mushakColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Purchase - MB', field:'Title', width:'210px', align:'left', sortable:true, subField:'DateText' },
        { header:'Brand', field:'BrandText', width:'120px', align:'left', sortable:true },
        { header:'Supplier', field:'SupplierText', width:'220px', align:'left', sortable:true, subField:'SupplierCode' },
        { header:'Mushak 6.3 No', field:'MushakText', width:'170px', align:'left', sortable:true, subField:'MushakDateText' },
        { header:'Chassis', field:'ChassisCount', width:'90px', align:'center', sortable:true },
        { header:'File', field:'FileText', width:'240px', align:'left', sortable:true, subField:'UploadedText' },
        { header:'State', field:'StateText', type:'status', width:'110px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'130px', align:'center' }
    ];

    private readonly letterColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Brand', field:'BrandText', width:'130px', align:'left', sortable:true },
        { header:'Letter No', field:'LetterNo', width:'160px', align:'left', sortable:true },
        { header:'Effective From', field:'FromText', width:'140px', align:'center', sortable:true },
        { header:'Effective To', field:'ToText', width:'140px', align:'center', sortable:true },
        { header:'Status', field:'Status', type:'status', width:'110px', align:'center', sortable:true },
        { header:'Letter File', field:'FileText', width:'260px', align:'left', sortable:true, subField:'UploadedText' },
        { header:'Remarks', field:'Remarks', width:'220px', align:'left', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'110px', align:'center' }
    ];

    // one row per paid chassis
    private readonly challanColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Brand', field:'BrandText', width:'110px', align:'left', sortable:true },
        { header:'Chassis', field:'ChassisNo', width:'190px', align:'left', sortable:true, subField:'ModelText' },
        { header:'Sale', field:'InvoiceNo', width:'200px', align:'left', sortable:true, subField:'CustomerText' },
        { header:'VAT Payment', field:'PaymentNo', width:'140px', align:'left', sortable:true },
        { header:'Challan No', field:'ChallanNo', width:'150px', align:'left', sortable:true, subField:'DateText' },
        { header:'VAT Payable', field:'AmountText', width:'120px', align:'right', sortable:true },
        { header:'Challan Copy', field:'FileText', width:'220px', align:'left', sortable:true, subField:'UploadedText' },
        { header:'State', field:'StateText', type:'status', width:'100px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'130px', align:'center' }
    ];

    // our 6.3 : one row per bike line of a saved sale
    private readonly ourColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'6.3 No', field:'InvoiceNo', width:'230px', align:'left', sortable:true, subField:'DateText' },
        { header:'Brand', field:'BrandText', width:'110px', align:'left', sortable:true },
        { header:'Chassis', field:'ChassisNo', width:'190px', align:'left', sortable:true, subField:'ModelText' },
        { header:'Customer', field:'CustomerText', width:'200px', align:'left', sortable:true },
        { header:'Value', field:'ValueText', width:'120px', align:'right', sortable:true },
        { header:'VAT', field:'VatText', width:'110px', align:'right', sortable:true },
        { header:'Total', field:'AmountText', width:'120px', align:'right', sortable:true },
        { header:'Sale Status', field:'Status', type:'status', width:'110px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
    ];

    // BRTA Form-17 (2026-11-24) : every sold chassis; full data for a
    // Registration File (or the switch ON), else chassis + engine only
    private readonly form17Columns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Registration', field:'Title', width:'210px', align:'left', sortable:true, subField:'Sub' },
        { header:'Brand', field:'BrandText', width:'100px', align:'left', sortable:true },
        { header:'Chassis', field:'ChassisNo', width:'190px', align:'left', sortable:true, subField:'ModelText' },
        { header:'Owner', field:'CustomerText', width:'200px', align:'left', sortable:true, subField:'InvoiceNo' },
        { header:'Fill', field:'FileText', width:'150px', align:'left', sortable:true },
        { header:'Missing', field:'Remarks', width:'230px', align:'left', sortable:true },
        { header:'State', field:'StateText', type:'status', width:'120px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'110px', align:'center' }
    ];

    columns: ListTableColumn[] = this.letterColumns;

    readonly rowActions: ListTableRowAction[] =
    [
        // letters are never replaced (Add Letter makes a new one); our
        // 6.3 is printed, never uploaded
        { key:'upload', icon:'fas fa-file-arrow-up', title:'Upload / replace the file', tone:'primary', visible:(r: DocRow) => r.Kind === 'mushak' || r.Kind === 'challan' },
        // a brand's Default letter : Replace = a new letter (the old one
        // stays as Inactive history)
        { key:'replace-letter', icon:'fas fa-file-arrow-up', title:'Replace : add the brand\'s new letter', tone:'primary', visible:(r: DocRow) => r.Kind === 'letter' && r.Status === 'Default' },
        // read only (owner 2026-11-23) : view in the Print Viewer, no
        // print and no download from this page
        { key:'view', icon:'fas fa-eye', title:'View', tone:'default', visible:(r: DocRow) => r.File.HasFile || r.Kind === 'our' || r.Kind === 'form17' },
        { key:'view-owner', icon:'fas fa-id-card', title:'View the owner\'s sheet', tone:'default', visible:(r: DocRow) => r.Kind === 'form17' }
    ];

    readonly tableActions =
        { view:false, edit:false, delete:false };


    //===========================================================
    // Helpers
    //===========================================================

    private dateText(value: string): string
    {
        if (!/^\d{4}-\d{2}-\d{2}/.test(value || ''))
        {
            return value ? value : '';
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

    private fileText(file: PortalFile): string
    {
        return file.HasFile ? `${file.FileName} · ${sizeText(file.Length)}` : 'Missing';
    }

    private brandOf(id: number): PortalBrand | null
    {
        return this.page.Brands.find(x => x.BrandId === id) ?? null;
    }

    // A chassis uses its brand's current (Default) letter
    private hasLetter(brandId: number): boolean
    {
        return !!this.brandOf(brandId)?.CurrentLetterPublicId;
    }

    // our 6.3 : there once the sale is saved (one per bike, or the
    // whole invoice when the customer is corporate)
    private hasOur(c: PortalChassisRow): boolean
    {
        return !!c.OurMushakId;
    }

    private complete(c: PortalChassisRow): boolean
    {
        return c.HasMushak && c.HasChallan && this.hasLetter(c.BrandId) && this.hasOur(c);
    }

    countText(c: PortalChassisRow): string
    {
        const have =
            (this.hasLetter(c.BrandId) ? 1 : 0) + (c.HasMushak ? 1 : 0) + (this.hasOur(c) ? 1 : 0) + (c.HasChallan ? 1 : 0);

        return `${have} / 4`;
    }

    private inBrand(ids: number[]): boolean
    {
        return this.brandFilter === 0 || ids.includes(this.brandFilter);
    }

    isComplete(c: PortalChassisRow): boolean
    {
        return this.complete(c);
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

                        this.page = page;

                        this.brandItems =
                            [{ label:'All brands', value:0 }, ...page.Brands.map(b => ({ label:b.BrandName, value:b.BrandId }))];

                        if (this.brandFilter && !page.Brands.some(b => b.BrandId === this.brandFilter))
                        {
                            this.brandFilter = 0;
                        }

                        this.previews.clear();

                        this.buildRows();

                        this.applyFilters();
                    },
                error:
                    error =>
                    {
                        this.loading = false;

                        this.loadFailed = true;

                        this.applyFilters();

                        this.toast.error('Load Failed', this.errorText(error, 'The documents could not be loaded.'));
                    }
            });
    }

    private buildRows(): void
    {
        const state = (f: PortalFile) => f.HasFile ? 'Attached' : 'Missing';

        const uploaded = (f: PortalFile) => f.HasFile ? `Uploaded ${this.dateText(f.UploadedDate)}` : '';

        // The chassis of each purchase / challan (hover card, and a
        // chassis search finds its documents)
        const byPurchase = new Map<string, PortalChassisRow[]>();

        const byChallan = new Map<string, PortalChassisRow[]>();

        const add = (map: Map<string, PortalChassisRow[]>, key: string, row: PortalChassisRow) =>
        {
            if (key)
            {
                map.set(key, [...(map.get(key) ?? []), row]);
            }
        };

        this.page.Chassis.forEach(
            c =>
            {
                add(byPurchase, c.PurchasePublicId, c);
                add(byChallan, c.ChallanPublicId, c);
            });

        const lines = (rows: PortalChassisRow[] | undefined) =>
            (rows ?? []).map(c => [c.ChassisNo, c.ModelName, c.CustomerName].filter(v => !!v).join(' · '));

        const nos = (rows: PortalChassisRow[] | undefined) =>
            (rows ?? []).map(c => `${c.ChassisNo} ${c.EngineNo}`).join(' ');

        const base =
        {
            SupplierText:'', SupplierCode:'', LetterNo:'', FromText:'', ToText:'', Status:'', Remarks:'',
            MushakText:'', MushakDateText:'', PaymentNo:'', ChallanNo:'',
            DateText:'', ChassisCount:0, AmountText:'', Sub:'',
            BrandIds:[] as number[], BrandText:'', ChassisNo:'', ModelText:'', CustomerText:'', InvoiceNo:'', ValueText:'', VatText:''
        };

        // our 6.3 is printed : always "there"
        const printed: PortalFile = { HasFile:true, FileName:'', Length:0, UploadedDate:'' };

        this.docRows =
        [
            ...this.page.Mushak.map
            (
                x =>
                ({
                    ...base,
                    RowKey:`m${x.PublicId}`,
                    Kind:'mushak' as PortalDocumentKind,
                    PublicId:x.PublicId,
                    BrandIds:x.BrandIds,
                    BrandText:x.BrandNames || '-',
                    Title:x.PurchaseNo,
                    DateText:this.dateText(x.PurchaseDate),
                    SupplierText:x.SupplierName,
                    SupplierCode:x.SupplierCode,
                    MushakText:x.MushakNo || '-',
                    MushakDateText:this.dateText(x.MushakDate),
                    ChassisCount:x.ChassisCount,
                    File:x.File,
                    FileText:this.fileText(x.File),
                    UploadedText:uploaded(x.File),
                    StateText:state(x.File),
                    ChassisList:lines(byPurchase.get(x.PublicId)),
                    Search:[x.PurchaseNo, x.SupplierName, x.SupplierCode, x.MushakNo, x.BrandNames, x.File.FileName, nos(byPurchase.get(x.PublicId))].join(' ').toLowerCase()
                })
            ),
            ...this.page.Letters.map
            (
                x =>
                ({
                    ...base,
                    RowKey:`l${x.PublicId}`,
                    Kind:'letter' as PortalDocumentKind,
                    PublicId:x.PublicId,
                    BrandIds:[x.BrandId],
                    BrandText:x.BrandName || '-',
                    Title:`Specimen Letter ${x.LetterNo}`,
                    LetterNo:x.LetterNo,
                    FromText:this.dateText(x.EffectiveFrom),
                    ToText:x.EffectiveTo ? this.dateText(x.EffectiveTo) : 'Open',
                    Status:x.Status,
                    Remarks:x.Remarks || '-',
                    File:x.File,
                    FileText:this.fileText(x.File),
                    UploadedText:uploaded(x.File),
                    StateText:state(x.File),
                    // per brand : no chassis list
                    ChassisList:[],
                    Search:[x.BrandName, x.LetterNo, x.Status, x.Remarks, x.EffectiveFrom, x.EffectiveTo, x.File.FileName].join(' ').toLowerCase()
                })
            ),
            ...this.page.OurMushak.map
            (
                (x: PortalOurMushakRow) =>
                ({
                    ...base,
                    RowKey:`o${x.OurMushakId}`,
                    Kind:'our' as PortalDocumentKind,
                    PublicId:x.OurMushakId,
                    BrandIds:[x.BrandId],
                    BrandText:x.BrandName || '-',
                    Title:`Mushak 6.3 ${x.MushakNo}`,
                    InvoiceNo:x.MushakNo,
                    DateText:this.dateText(x.InvoiceDate),
                    ChassisNo:x.ChassisNo,
                    ModelText:x.ModelName,
                    CustomerText:x.CustomerName,
                    ValueText:formatMoney(x.Value),
                    VatText:formatMoney(x.Vat),
                    AmountText:formatMoney(x.Total),
                    Status:x.Status,
                    File:printed,
                    FileText:'Printed by the system',
                    UploadedText:'',
                    StateText:'Prepared',
                    ChassisList:[],
                    Search:[x.MushakNo, x.InvoiceNo, x.BrandName, x.ChassisNo, x.EngineNo, x.ModelName, x.CustomerName, x.CustomerCode, x.Status].join(' ').toLowerCase()
                })
            ),
            ...this.page.Challans.map
            (
                x =>
                ({
                    ...base,
                    RowKey:`c${x.PublicId}_${x.ChassisNo}`,
                    Kind:'challan' as PortalDocumentKind,
                    PublicId:x.PublicId,
                    BrandIds:[x.BrandId],
                    BrandText:x.BrandName || '-',
                    Title:`${x.PaymentNo} · A-Challan ${x.ChallanNo}`,
                    ChassisNo:x.ChassisNo,
                    ModelText:x.ModelName,
                    InvoiceNo:x.InvoiceNo,
                    CustomerText:x.CustomerName,
                    PaymentNo:x.PaymentNo,
                    ChallanNo:x.ChallanNo,
                    DateText:this.dateText(x.ChallanDate),
                    ChassisCount:x.ChassisCount,
                    AmountText:formatMoney(x.VatPayable),
                    File:x.File,
                    FileText:this.fileText(x.File),
                    UploadedText:uploaded(x.File),
                    StateText:state(x.File),
                    ChassisList:lines(byChallan.get(x.PublicId)),
                    Search:[x.BrandName, x.ChassisNo, x.ModelName, x.InvoiceNo, x.CustomerName, x.PaymentNo, x.ChallanNo, x.File.FileName].join(' ').toLowerCase()
                })
            ),
            // BRTA Form-17 : one row per sold chassis
            ...this.page.Chassis
                .filter(x => !!x.InvoiceNo && !!x.InvoicePublicId && x.SalesInvoiceLineId > 0)
                .map
                (
                    x =>
                    ({
                        ...base,
                        RowKey:`f${x.MotorBikeUnitId}`,
                        Kind:'form17' as PortalDocumentKind,
                        PublicId:`${x.InvoicePublicId}_${x.SalesInvoiceLineId}`,
                        BrandIds:[x.BrandId],
                        BrandText:x.BrandName || '-',
                        Title:x.RegistrationProfileNo || 'Customer registers',
                        Sub:x.RegistrationProfileNo ? (x.RegistrationStatus || 'Registration File') : (x.Form17Full ? 'Full data (switch ON)' : ''),
                        ChassisNo:x.ChassisNo,
                        ModelText:x.ModelName,
                        CustomerText:x.CustomerName,
                        InvoiceNo:x.InvoiceNo,
                        // complete = "has file" (Missing only filter)
                        File:{ HasFile:!x.Form17Missing, FileName:'', Length:0, UploadedDate:'' },
                        FileText:x.Form17Full ? 'Full data' : 'Chassis + engine only',
                        UploadedText:'',
                        Remarks:x.Form17Missing || '-',
                        StateText:x.Form17Missing ? 'Data missing' : 'Complete',
                        ChassisList:[],
                        Search:[x.RegistrationProfileNo, x.BrandName, x.ChassisNo, x.EngineNo, x.ModelName, x.CustomerName, x.InvoiceNo, x.Form17Missing].join(' ').toLowerCase()
                    })
                )
        ];
    }


    //===========================================================
    // Filters, paging, sort
    //===========================================================

    get totalRecords(): number
    {
        return this.selectedTab === 'chassis' ? this.chassisTotal : this.filteredRows.length;
    }

    private applyFilters(): void
    {
        this.hoverCard = null;

        const text = this.searchText.trim().toLowerCase();

        if (this.selectedTab === 'chassis')
        {
            // sold chassis only; searched by the chassis number alone
            const chassisText = this.chassisSearch.trim().toLowerCase();

            const rows =
                this.page.Chassis
                    .filter(x => !!x.InvoiceNo)
                    .filter(x => this.inBrand([x.BrandId]))
                    .filter(x => !this.missingOnly || !this.complete(x))
                    .filter(x => !chassisText || x.ChassisNo.toLowerCase().includes(chassisText));

            this.chassisTotal = rows.length;

            this.chassisShown = rows.slice(0, CHASSIS_LIMIT);

            if (!this.chassisShown.some(x => x.MotorBikeUnitId === this.selectedChassisId))
            {
                this.selectedChassisId = this.chassisShown[0]?.MotorBikeUnitId ?? 0;
            }

            this.loadPreviews();

            this.cdr.detectChanges();

            return;
        }

        this.filteredRows =
            this.docRows
                .filter(x => x.Kind === this.selectedTab)
                .filter(x => this.inBrand(x.BrandIds))
                .filter(x => !this.missingOnly || !x.File.HasFile)
                .filter(x => !text || x.Search.includes(text));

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

    onChassisSearch(event: Event): void
    {
        this.chassisSearch = (event.target as HTMLInputElement)?.value ?? '';
        this.applyFilters();
    }

    clearChassisSearch(): void
    {
        this.chassisSearch = '';
        this.applyFilters();
    }

    onBrandChange(value: any): void
    {
        this.brandFilter = Number(value) || 0;
        this.currentPage = 1;
        this.applyFilters();
    }

    onTabChange(value: string): void
    {
        this.selectedTab = (TAB_IDS.includes(value as TabId) ? value : 'letter') as TabId;

        this.columns =
            this.selectedTab === 'letter'
                ? this.letterColumns
                : this.selectedTab === 'challan'
                    ? this.challanColumns
                    : this.selectedTab === 'our'
                        ? this.ourColumns
                        : this.selectedTab === 'form17'
                            ? this.form17Columns
                            : this.mushakColumns;

        this.currentPage = 1;
        this.applyFilters();
    }

    onMissingOnly(event: Event): void
    {
        this.missingOnly = !!(event.target as HTMLInputElement)?.checked;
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
        const direction = event.direction === 'asc' ? 1 : -1;

        const field = event.field;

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


    //===========================================================
    // Row actions
    //===========================================================

    onRowAction(event: ListTableRowActionEvent): void
    {
        const row = event.row as DocRow;

        switch (event.key)
        {
            case 'upload':
                this.openUpload(row.Kind, row.PublicId, row.Title, row.File.HasFile ? row.FileText : '');
                break;

            case 'replace-letter':
                this.openAddLetter(row.BrandIds[0] ?? 0);
                break;

            case 'view':
                this.open(row.Kind, row.PublicId);
                break;

            case 'view-owner':
                this.open('owner', row.PublicId);
                break;
        }
    }


    //===========================================================
    // View / print / download
    //===========================================================

    // Read only : every document opens in the Print Viewer in view
    // mode (no Print, PDF or Excel there, nothing to download here)
    open(kind: PortalDocumentKind, publicId: string): void
    {
        if (!publicId)
        {
            return;
        }

        // Our 6.3 : signed by a Document Signing Authority (asked when
        // there are several and the user is not one)
        if (kind === 'our')
        {
            this.openOur(publicId);

            return;
        }

        if (!openPortalDocument(kind, publicId))
        {
            this.toast.info('Pop-up Blocked', 'Allow pop-ups for this site to view documents.');
        }
    }


    //===========================================================
    // Our 6.3 : who signs (Document Signing Authority)
    //===========================================================

    signerPickOpen = false;

    signerPickId = 0;

    private signerPickFor = '';

    private openOur(id: string): void
    {
        // Locked : a credit sale whose customer still owes
        const locked =
            this.page.OurMushak.find(x => x.OurMushakId === id && x.Locked);

        if (locked)
        {
            this.toast.error('Locked', `Chassis ${locked.ChassisNo} is locked : the customer still has a due on the sale. Its documents are printed once the due is collected.`);

            return;
        }

        const signers = this.page.Signers;

        if (signers.length > 1 && !this.page.DefaultSignerId)
        {
            this.signerPickFor = id;
            this.signerPickId = signers[0].UserProfileId;
            this.signerPickOpen = true;
            this.cdr.detectChanges();

            return;
        }

        const signer = this.page.DefaultSignerId || signers[0]?.UserProfileId || 0;

        if (signers.length === 0)
        {
            this.toast.info('Mushak 6.3', 'No Document Signing Authority yet : the name and designation print blank (set it on User Profiles).');
        }

        this.openOurWith(id, signer);
    }

    private openOurWith(id: string, signerId: number): void
    {
        if (!openPortalDocument('our', signerId > 0 ? `${id}_${signerId}` : id))
        {
            this.toast.info('Pop-up Blocked', 'Allow pop-ups for this site to view or print documents.');
        }
    }

    onSignerPick(event: Event): void
    {
        this.signerPickId = Number((event.target as HTMLSelectElement)?.value) || 0;
    }

    confirmSigner(): void
    {
        this.signerPickOpen = false;
        this.openOurWith(this.signerPickFor, this.signerPickId);
        this.cdr.detectChanges();
    }

    cancelSigner(): void
    {
        this.signerPickOpen = false;
        this.cdr.detectChanges();
    }


    //===========================================================
    // By Chassis
    //===========================================================

    selectChassis(row: PortalChassisRow): void
    {
        this.selectedChassisId = row.MotorBikeUnitId;

        this.loadPreviews();

        this.cdr.detectChanges();
    }

    // CKD documents of the selected chassis (the pop-up)
    ckdOpen = false;

    openCkd(): void
    {
        if (!this.selectedChassis)
        {
            return;
        }

        this.ckdOpen = true;

        this.cdr.detectChanges();
    }

    closeCkd(): void
    {
        this.ckdOpen = false;

        this.cdr.detectChanges();
    }

    onCkdSaved(status: string): void
    {
        const chassisNo = this.selectedChassis?.ChassisNo ?? '';

        this.ckdOpen = false;

        this.toast.success('CKD Documents', `Chassis ${chassisNo} : CKD documents ${status}.`);

        this.load();
    }

    get selectedChassis(): PortalChassisRow | null
    {
        return this.chassisShown.find(x => x.MotorBikeUnitId === this.selectedChassisId) ?? null;
    }

    private docsCache: { key:string; docs:ChassisDoc[] } = { key:'', docs:[] };

    get chassisDocs(): ChassisDoc[]
    {
        const c = this.selectedChassis;

        if (!c)
        {
            return [];
        }

        const brand = this.brandOf(c.BrandId);

        const key = JSON.stringify(c) + JSON.stringify(brand);

        if (this.docsCache.key === key)
        {
            return this.docsCache.docs;
        }

        const letter = !!brand?.CurrentLetterPublicId;

        this.docsCache =
        {
            key,
            docs:
            [
                {
                    Kind:'letter',
                    Title:'Specimen Letter',
                    Source:letter
                        ? `${brand!.BrandName} current : ${brand!.CurrentLetterNo} · from ${this.dateText(brand!.CurrentLetterFrom)}`
                        : brand ? `No ${brand.BrandName} specimen letter yet` : 'The chassis has no brand (check its model)',
                    PublicId:brand?.CurrentLetterPublicId ?? '',
                    Needed:true,
                    Has:letter,
                    State:letter ? 'Attached' : 'Missing : add it',
                    CanUpload:false
                },
                {
                    Kind:'mushak',
                    Title:'Supplier Mushak 6.3',
                    Source:c.PurchasePublicId ? `From its purchase : ${c.PurchaseNo}` : 'No Purchase - MB (opening stock)',
                    PublicId:c.PurchasePublicId,
                    Needed:!!c.PurchasePublicId,
                    Has:c.HasMushak,
                    State:c.HasMushak ? 'Attached' : c.PurchasePublicId ? 'Missing : upload it' : 'Not available',
                    CanUpload:!!c.PurchasePublicId
                },
                {
                    Kind:'our',
                    Title:'Our Mushak 6.3',
                    Source:this.hasOur(c)
                        ? `Prepared on sale save : ${this.chassisOur?.MushakNo || c.InvoiceNo}`
                        : 'Not sold yet',
                    PublicId:c.OurMushakId,
                    Needed:true,
                    Has:this.hasOur(c),
                    State:this.hasOur(c) ? 'Printed by the system' : 'Not sold yet',
                    CanUpload:false
                },
                {
                    Kind:'challan',
                    Title:'A-Challan',
                    Source:c.ChallanPublicId ? `From VAT Payment : ${c.PaymentNo} · ${c.ChallanNo}` : c.InvoiceNo ? 'VAT not paid yet (VAT Payment)' : 'Not sold yet',
                    PublicId:c.ChallanPublicId,
                    Needed:!!c.ChallanPublicId,
                    Has:c.HasChallan,
                    State:c.HasChallan ? 'Attached' : c.ChallanPublicId ? 'Missing : upload the copy' : 'No challan yet',
                    CanUpload:!!c.ChallanPublicId
                }
            ]
        };

        return this.docsCache.docs;
    }

    get chassisReadyCount(): number
    {
        return this.chassisDocs.filter(x => x.Has).length;
    }

    // Our 6.3 of the chosen chassis (its card's summary)
    get chassisOur(): PortalOurMushakRow | null
    {
        const c = this.selectedChassis;

        return c ? this.page.OurMushak.find(x => x.OurMushakId === c.OurMushakId) ?? null : null;
    }

    money(value: number): string
    {
        return formatMoney(value);
    }

    uploadDoc(doc: ChassisDoc): void
    {
        if (doc.Kind === 'letter')
        {
            this.openAddLetter(this.selectedChassis?.BrandId ?? 0);

            return;
        }

        if (doc.Kind === 'our')
        {
            return;
        }

        this.openUpload(doc.Kind, doc.PublicId, `${doc.Title} · ${doc.Source}`, doc.Has ? 'the current file' : '');
    }


    //===========================================================
    // By Chassis : previews of the attached documents (first page;
    // cached by kind + public id, dropped on reload)
    //===========================================================

    private previews = new Map<string, CardPreview>();

    preview(doc: ChassisDoc): CardPreview | null
    {
        return doc.Has && doc.PublicId ? this.previews.get(`${doc.Kind}_${doc.PublicId}`) ?? null : null;
    }

    private loadPreviews(): void
    {
        if (this.selectedTab !== 'chassis')
        {
            return;
        }

        this.chassisDocs
            .filter(d => d.Has && d.PublicId)
            .forEach(
                d =>
                {
                    const key = `${d.Kind}_${d.PublicId}`;

                    if (this.previews.has(key))
                    {
                        return;
                    }

                    const entry: CardPreview = { state:'loading', src:'', pages:0, landscape:false, html:null };

                    this.previews.set(key, entry);

                    // our 6.3 : printed by the system, the same page as
                    // the Print Viewer (signer as when it is opened)
                    if (d.Kind === 'our')
                    {
                        const match = /^([0-9a-f-]{36})_(\d+)/i.exec(d.PublicId);

                        if (!match)
                        {
                            entry.state = 'fail';

                            return;
                        }

                        const signer = this.page.DefaultSignerId || this.page.Signers[0]?.UserProfileId || 0;

                        loadOurMushak(this.injector.get(HttpClient), match[1], match[2], signer)
                            .then(
                                x =>
                                {
                                    entry.html = this.sanitizer.bypassSecurityTrustHtml(ourMushakPageHtml(x));
                                    entry.state = 'ok';
                                })
                            .catch(() => entry.state = 'fail')
                            .finally(() => this.cdr.detectChanges());

                        return;
                    }

                    this.service
                        .download(d.Kind as PortalKind, d.PublicId)
                        .subscribe
                        ({
                            next:
                                blob =>
                                {
                                    portalDocumentPreview(blob)
                                        .then(
                                            p =>
                                            {
                                                entry.state = p.src ? 'ok' : 'fail';
                                                entry.src = p.src;
                                                entry.pages = p.pageCount;
                                                entry.landscape = p.landscape;
                                            })
                                        .catch(() => entry.state = 'fail')
                                        .finally(() => this.cdr.detectChanges());
                                },
                            error:
                                () =>
                                {
                                    entry.state = 'fail';
                                    this.cdr.detectChanges();
                                }
                        });
                });
    }


    //===========================================================
    // Upload (shared dialog)
    //===========================================================

    uploadOpen = false;

    uploadTitle = '';

    uploadSubtitle = '';

    uploadCurrent = '';

    uploadError = '';

    // the file saved now (preview in the uploader)
    uploadSaved: Blob | null = null;

    // '' = free; a text = the copy is printed and locked
    uploadLocked = '';

    private uploadKind: PortalKind = 'mushak';

    private uploadId = '';

    private openUpload(kind: PortalDocumentKind, publicId: string, subtitle: string, current: string): void
    {
        if (!publicId)
        {
            return;
        }

        // printed by the system : nothing to upload
        if (kind === 'our' || kind === 'form17' || kind === 'owner')
        {
            return;
        }

        this.uploadKind = kind;
        this.uploadId = publicId;
        this.uploadTitle = kind === 'mushak' ? 'Upload Supplier Mushak 6.3' : kind === 'letter' ? 'Upload Specimen Letter' : 'Upload A-Challan Copy';
        this.uploadSubtitle = subtitle;
        this.uploadCurrent = current ? `Now : ${current} · a new upload replaces it` : '';
        this.uploadError = '';
        this.letterMode = false;
        this.uploadSaved = null;
        this.uploadLocked = '';
        this.uploadOpen = true;
        this.cdr.detectChanges();

        // the copy saved now is shown in the preview
        if (current)
        {
            // printed in a document set : locked (switch OFF)
            if (kind === 'mushak' || kind === 'challan')
            {
                this.service
                    .copyLocked(kind, publicId)
                    .subscribe(
                    {
                        next:(locked) =>
                        {
                            if (locked && this.uploadOpen && !this.letterMode && this.uploadId === publicId && this.uploadKind === kind)
                            {
                                this.uploadLocked =
                                    kind === 'mushak'
                                        ? 'This Mushak 6.3 is printed in a document set : it cannot be replaced. An admin opens it with the switch Allow Mushak 6.3 Re-upload After Print.'
                                        : 'This challan copy is printed in a document set : it cannot be replaced. An admin opens it with the switch Allow VAT Challan Re-upload After Print.';
                                this.uploadCurrent = `${current} · printed · locked`;
                                this.cdr.detectChanges();
                            }
                        },
                        error:() => undefined
                    });
            }

            this.service
                .download(kind, publicId)
                .subscribe(
                {
                    next:(blob) =>
                    {
                        if (this.uploadOpen && !this.letterMode && this.uploadId === publicId && this.uploadKind === kind)
                        {
                            this.uploadSaved = blob;
                            this.cdr.detectChanges();
                        }
                    },
                    error:() => undefined
                });
        }
    }

    closeUpload(): void
    {
        this.uploadOpen = false;
        this.letterMode = false;
        this.uploadSaved = null;
        this.uploadLocked = '';
        this.cdr.detectChanges();
    }

    onUpload(file: File): void
    {
        if (this.letterMode)
        {
            this.saveLetter(file);

            return;
        }

        this.progress
            .run<any>(
                'Saving Document',
                `Please wait while ${file.name} is saved...`,
                'Document saved.',
                this.service.upload(this.uploadKind, this.uploadId, file))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.uploadOpen = false;

                        this.toast.success('Document Saved', `${this.uploadTitle.replace('Upload ', '')} : ${file.name}.`);

                        this.previews.clear();

                        this.load();
                    },
                error:
                    error =>
                    {
                        this.uploadError = this.errorText(error, 'The document could not be saved.');
                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // Add Letter (same dialog + Effective From / Remarks)
    //===========================================================

    letterMode = false;

    letterBrandId = 0;

    letterFrom = '';

    letterRemarks = '';

    get letterBrand(): PortalBrand | null
    {
        return this.brandOf(this.letterBrandId);
    }

    // the brand's current Default (it closes on the new letter's From)
    get letterPrevious(): string
    {
        const b = this.letterBrand;

        return b?.CurrentLetterPublicId ? `${b.CurrentLetterNo} (from ${this.dateText(b.CurrentLetterFrom)})` : '';
    }

    // '' = fine
    get letterIssue(): string
    {
        const from = this.letterFrom;

        const b = this.letterBrand;

        if (!b)
        {
            return 'Choose the brand of the letter.';
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(from))
        {
            return 'Give the Effective From date.';
        }

        if (this.page.Today && from > this.page.Today)
        {
            return 'Effective From cannot be in the future.';
        }

        if (b.CurrentLetterPublicId && from <= b.CurrentLetterFrom)
        {
            return `Effective From must be after ${this.dateText(b.CurrentLetterFrom)} (the start of ${b.CurrentLetterNo}).`;
        }

        return '';
    }

    // the dialog's "Now : ..." line for the chosen brand
    private letterCurrentText(): string
    {
        const b = this.letterBrand;

        if (!b)
        {
            return '';
        }

        return b.CurrentLetterPublicId
            ? `New : ${b.NextLetterNo} · ${b.BrandName} now : ${this.letterPrevious} · it turns Inactive, closing on the new From date`
            : `New : ${b.NextLetterNo} · the first ${b.BrandName} letter`;
    }

    onLetterBrand(event: Event): void
    {
        this.letterBrandId = Number((event.target as HTMLSelectElement)?.value) || 0;
        this.uploadCurrent = this.letterCurrentText();
        this.cdr.detectChanges();
    }

    private todayText(): string
    {
        if (this.page.Today)
        {
            return this.page.Today;
        }

        const d = new Date();

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    openAddLetter(brandId = 0): void
    {
        if (this.page.Brands.length === 0)
        {
            this.toast.info('Specimen Letter', 'Add a motor bike brand in Brand Management first.');

            return;
        }

        this.letterMode = true;
        this.letterBrandId =
            [brandId, this.brandFilter, this.page.Brands.length === 1 ? this.page.Brands[0].BrandId : 0]
                .find(id => id > 0 && this.page.Brands.some(b => b.BrandId === id)) ?? 0;
        this.letterFrom = this.todayText();
        this.letterRemarks = '';
        this.uploadKind = 'letter';
        this.uploadId = '';
        this.uploadTitle = 'Add Specimen Letter';
        this.uploadSubtitle = 'Per brand : the new letter becomes the brand\'s Default for every chassis of the brand';
        this.uploadCurrent = this.letterCurrentText();
        this.uploadError = '';
        this.uploadOpen = true;
        this.cdr.detectChanges();
    }

    // The shared date picker works with Date; the API takes yyyy-MM-dd
    private static toDate(text: string): Date
    {
        const [y, m, d] = (text || '').split('-').map(Number);

        return y && m && d ? new Date(y, m - 1, d) : new Date();
    }

    private static toText(date: Date): string
    {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    get letterFromDate(): Date
    {
        if (this.letterFromCache.text !== this.letterFrom)
        {
            this.letterFromCache = { text:this.letterFrom, date:DocumentsPortalList.toDate(this.letterFrom) };
        }

        return this.letterFromCache.date;
    }

    private letterFromCache: { text:string; date:Date } = { text:'', date:new Date() };

    get todayDate(): Date
    {
        if (this.todayCache.text !== this.todayText())
        {
            this.todayCache = { text:this.todayText(), date:DocumentsPortalList.toDate(this.todayText()) };
        }

        return this.todayCache.date;
    }

    private todayCache: { text:string; date:Date } = { text:'', date:new Date() };

    onLetterFrom(date: Date | null): void
    {
        this.letterFrom = date ? DocumentsPortalList.toText(date) : '';
        this.cdr.detectChanges();
    }

    onLetterRemarks(event: Event): void
    {
        this.letterRemarks = (event.target as HTMLInputElement)?.value ?? '';
    }

    private saveLetter(file: File): void
    {
        if (this.letterIssue)
        {
            this.uploadError = this.letterIssue;
            this.cdr.detectChanges();

            return;
        }

        this.progress
            .run<any>(
                'Saving Specimen Letter',
                `Please wait while ${file.name} is saved...`,
                'Specimen letter saved.',
                this.service.addLetter(this.letterBrandId, file, this.letterFrom, this.letterRemarks.trim()))
            .subscribe
            ({
                next:
                    letter =>
                    {
                        this.uploadOpen = false;
                        this.letterMode = false;

                        this.toast.success('Specimen Letter Added', `${letter?.LetterNo || 'The letter'} is ${letter?.BrandName || 'the brand'}'s Default from ${this.dateText(this.letterFrom)}.`);

                        this.previews.clear();

                        this.load();
                    },
                error:
                    error =>
                    {
                        this.uploadError = this.errorText(error, 'The specimen letter could not be saved.');
                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // Hover card : the chassis of the row under the mouse
    //===========================================================

    hoverCard: { top:number; left:number; title:string; sub:string; lines:string[]; more:number } | null = null;

    private static readonly HOVER_MAX = 30;

    onRowHover(event: { row:any; rect:DOMRect } | null): void
    {
        const row = event?.row as DocRow | undefined;

        // letters (per brand) and our 6.3 (one chassis) : no card
        if (!event || !row || row.Kind === 'letter' || row.Kind === 'our')
        {
            if (this.hoverCard)
            {
                this.hoverCard = null;
                this.cdr.detectChanges();
            }

            return;
        }

        const lines = row.ChassisList ?? [];

        const shown = lines.slice(0, DocumentsPortalList.HOVER_MAX);

        // under the row, or above it near the bottom of the screen
        const height = 64 + Math.max(1, shown.length) * 22 + (lines.length > shown.length ? 22 : 0);

        const below = event.rect.bottom + 6 + height < window.innerHeight;

        this.hoverCard =
        {
            top:below ? event.rect.bottom + 6 : Math.max(8, event.rect.top - 6 - height),
            left:Math.min(event.rect.left + event.rect.width * 0.38, window.innerWidth - 440),
            title:row.Kind === 'mushak' ? row.Title : row.Kind === 'challan' ? `${row.PaymentNo} · A-Challan ${row.ChallanNo}` : row.Title,
            sub:row.Kind === 'challan' ? `${lines.length} chassis on this challan (one copy for all)` : `${lines.length} chassis`,
            lines:shown,
            more:lines.length - shown.length
        };

        this.cdr.detectChanges();
    }


    //===========================================================
    // Summary Line (cached, so the binding keeps its reference)
    //===========================================================

    private summaryCache: { key:string; items:SummaryLineItem[] } = { key:'', items:[] };

    get summaryItems(): SummaryLineItem[]
    {
        // the chosen brand only (All brands = every row)
        const mushak = this.page.Mushak.filter(x => this.inBrand(x.BrandIds));

        const sold = this.page.Chassis.filter(x => !!x.InvoiceNo && this.inBrand([x.BrandId]));

        const brands = this.page.Brands.filter(x => this.brandFilter === 0 || x.BrandId === this.brandFilter);

        // one copy per challan
        const challans =
            [...new Map(this.page.Challans.filter(x => this.inBrand([x.BrandId])).map(x => [x.PublicId, x])).values()];

        const v: string[] =
        [
            String(sold.length),
            String(sold.filter(x => this.complete(x)).length),
            `${brands.filter(x => !!x.CurrentLetterPublicId).length} / ${brands.length}`,
            `${mushak.filter(x => x.File.HasFile).length} / ${mushak.length}`,
            `${challans.filter(x => x.File.HasFile).length} / ${challans.length}`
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
                    { label:'All 4 documents', value:v[1], tone:'ok' },
                    { label:'Brands with a letter', value:v[2], share:false, icon:'fas fa-file-signature' },
                    { label:'Supplier 6.3 uploaded', value:v[3], share:false, icon:'fas fa-file-invoice' },
                    { label:'A-Challan copies', value:v[4], share:false, icon:'fas fa-receipt' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
