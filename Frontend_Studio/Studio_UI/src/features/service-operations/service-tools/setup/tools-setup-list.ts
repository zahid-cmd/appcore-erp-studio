//===============================================================
// Tools Setup (Service Operations > Service Tools; owner
// 2026-12-14). Hand-written, NO Code Sync.
//
// Tools Master    : the tools, kept like Accessories (part no,
//                   unit, photo) ; purchases pick them from the
//                   product shelf (owner 2026-12-15 : first tab).
// Tool Categories : with Fixed Assets in use, each is a dedicated
//                   asset group (PPE / ACD ledgers) depreciated
//                   over its life in months ; without, plain.
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    DestroyRef,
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
    HistoryDrawerComponent
}
from '../../../../shared/components/utilities/history-drawer/history-drawer';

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
    TOOLS_SETUP_ICON,
    TOOLS_SETUP_TITLE,
    ToolCategory,
    ToolSetupData,
    ToolType,
    messageOf
}
from '../service-tools.model';

import
{
    ServiceToolsService
}
from '../service-tools.service';


type SetupTab =
    'categories' | 'types';

interface CategoryRow
    extends ToolCategory
{
    CodeNote:string;
    LifeText:string;
    LedgerText:string;
    LedgerNote:string;
    TypesText:string;
    Status:string;
}

interface TypeRow
    extends ToolType
{
    NameNote:string;
    ImageUrl:string;
    PartText:string;
    ModeText:string;
    ToolsText:string;
    Status:string;
}

const TABS:
    ControlTab[] =
[
    { id:'types', label:'Tools Master' },
    { id:'categories', label:'Tool Categories' }
];


@Component
({
    selector:'app-tools-setup-list',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        ConfirmDialogComponent,
        HistoryDrawerComponent,
        ToastComponent
    ],

    templateUrl:'./tools-setup-list.html',

    styleUrl:'./tools-setup-list.css'
})
export class ToolsSetupList
    implements OnInit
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
        TOOLS_SETUP_TITLE;

    readonly icon =
        TOOLS_SETUP_ICON;

    readonly tabs =
        TABS;

    tab:
        SetupTab =
        'types';

    setup:
        ToolSetupData | null =
        null;

    searchText =
        '';

    categoryRows:
        CategoryRow[] =
        [];

    typeRows:
        TypeRow[] =
        [];

    loading =
        true;

    loadFailed =
        false;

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

    readonly categoryColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Category', field:'Name', subField:'CodeNote', align:'left' },
        { header:'Depreciated Over', field:'LifeText', width:'170px', align:'center' },
        { header:'Ledgers (Fixed Assets)', field:'LedgerText', subField:'LedgerNote', width:'300px', align:'left', priority:2 },
        { header:'Tools', field:'TypesText', width:'90px', align:'center' },
        { header:'Status', field:'Status', type:'status', width:'120px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'140px', align:'center' }
    ];

    readonly typeColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Photo', field:'ImageUrl', type:'image', width:'70px', align:'center' },
        { header:'Code', field:'Code', subField:'PartText', width:'150px', align:'left' },
        { header:'Tool', field:'Name', subField:'NameNote', align:'left' },
        { header:'Category', field:'CategoryName', width:'200px', align:'left' },
        { header:'Unit', field:'Unit', width:'80px', align:'center' },
        { header:'One By One', field:'ModeText', width:'110px', align:'center' },
        { header:'Allocatable', field:'AllocText', width:'110px', align:'center' },
        { header:'In Register', field:'ToolsText', width:'110px', align:'center', priority:2 },
        { header:'Status', field:'Status', type:'status', width:'110px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'140px', align:'center' }
    ];

    readonly actions =
        { view:false, edit:true, delete:true };


    ngOnInit():
        void
    {
        if (String(this.route.snapshot.queryParamMap.get('tab') ?? '') === 'categories')
        {
            this.tab =
                'categories';
        }

        this.load();
    }


    get faInUse():
        boolean
    {
        return !!this.setup?.FixedAssetsInUse;
    }

    get footNote():
        string
    {
        if (this.tab === 'types')
        {
            return 'Tool Purchases pick these tools from the product shelf ; each tool\'s category decides how it is booked.';
        }

        return this.faInUse
            ? 'Each category is an asset group of Fixed Assets : its tools are asset cards depreciated straight line over its life in months.'
            : 'Fixed Assets is not in use : a purchase books one voucher (Posting Setup : Service Tools - Workshop Tools), no depreciation.';
    }


    load():
        void
    {
        this.loading =
            true;

        this.loadFailed =
            false;

        this.cdr.detectChanges();

        this.service
            .getToolsSetup()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    setup =>
                    {
                        this.setup =
                            setup;

                        this.build();

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.loadFailed =
                            true;

                        this.toast.error('Load Failed', messageOf(error, 'The tools setup could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }

    private build():
        void
    {
        const text =
            this.searchText.trim().toLowerCase();

        const fa =
            this.faInUse;

        this.categoryRows =
            (this.setup?.Categories ?? [])
                .filter(c => !text || c.Name.toLowerCase().includes(text) || c.Code.toLowerCase().includes(text))
                .map
                (
                    c =>
                    ({
                        ...c,
                        CodeNote:fa && c.AssetGroupCode ? `${c.Code} · asset group ${c.AssetGroupCode}` : c.Code,
                        LifeText:fa ? (c.LifeMonths > 0 ? `${c.LifeMonths} month(s)` : (c.RuleText || '-')) : 'Not depreciated',
                        LedgerText:fa ? (c.CostLedgerCode || '-') : '-',
                        LedgerNote:fa && c.AccumLedgerCode ? `Depreciation ${c.AccumLedgerCode}` : '',
                        TypesText:String(c.ToolTypeCount || 0),
                        Status:c.IsActive ? 'Active' : 'Inactive'
                    })
                );

        this.typeRows =
            (this.setup?.Types ?? [])
                .filter
                (
                    t =>
                        !text
                        || t.Name.toLowerCase().includes(text)
                        || t.Code.toLowerCase().includes(text)
                        || (t.PartNumber ?? '').toLowerCase().includes(text)
                        || t.CategoryName.toLowerCase().includes(text)
                        || (t.BrandName ?? '').toLowerCase().includes(text)
                )
                .map
                (
                    t =>
                    ({
                        ...t,
                        NameNote:t.BrandName ? `${t.BrandName} only` : '',
                        ImageUrl:this.service.imageUrl(t.ImagePath),
                        PartText:t.PartNumber ? `Part ${t.PartNumber}` : '',
                        Unit:t.Unit || 'Pcs',
                        ModeText:t.TrackMode === 'COUNT' ? 'No' : 'Yes',
                        AllocText:t.IsAllocatable === false ? 'No' : 'Yes',
                        ToolsText:String(t.ToolCount || 0),
                        Status:t.IsActive ? 'Active' : 'Inactive'
                    })
                );
    }

    onSearch
    (
        value:
            string
    ):
        void
    {
        this.searchText =
            value ?? '';

        this.build();

        this.cdr.detectChanges();
    }

    onTab
    (
        id:
            string
    ):
        void
    {
        this.tab =
            id === 'categories' ? 'categories' : 'types';

        this.searchText =
            '';

        this.build();

        void this.router.navigate([], { relativeTo:this.route, queryParams:{ tab:this.tab === 'categories' ? 'categories' : null }, replaceUrl:true });

        this.cdr.detectChanges();
    }

    add():
        void
    {
        if (this.tab === 'types' && (this.setup?.Categories ?? []).length === 0)
        {
            this.toast.warning('No Category', 'Add a tool category first.');

            return;
        }

        void this.router.navigate([this.tab, 'add'], { relativeTo:this.route.parent });
    }

    editCategory(row: ToolCategory): void
    {
        void this.router.navigate(['categories', 'edit', row.PublicId], { relativeTo:this.route.parent });
    }

    editType(row: ToolType): void
    {
        void this.router.navigate(['types', 'edit', row.PublicId], { relativeTo:this.route.parent });
    }

    deleteCategory
    (
        row:
            ToolCategory
    ):
        void
    {
        this.confirmDialog.open
        (
            'Delete Category',
            `Delete ${row.Name}?${row.FaCategoryId ? ' Its asset group stays in Fixed Assets with its ledgers.' : ''}`,
            ():
                void =>
            {
                this.service
                    .deleteCategory(row.PublicId)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Delete Successful', `${row.Name} deleted.`);

                                this.load();
                            },
                        error:
                            error =>
                                this.toast.error('Delete Failed', messageOf(error, 'The category could not be deleted.'))
                    });
            }
        );
    }

    //===========================================================
    // Restore : the most recently deleted tool / category
    //===========================================================

    restore():
        void
    {
        const what =
            this.tab === 'categories' ? 'tool category' : 'tool';

        this.confirmDialog.open
        (
            this.tab === 'categories' ? 'Restore Tool Category' : 'Restore Tool',
            `Are you sure you want to restore the most recently deleted ${what}?`,
            ():
                void =>
            {
                this.service
                    .restoreTools(this.tab)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            (saved: any) =>
                            {
                                this.toast.success('Restore Successful', `${saved?.Code ?? ''} ${saved?.Name ?? ''} restored.`.trim());

                                this.load();
                            },
                        error:
                            error =>
                            {
                                if (error?.status === 404)
                                {
                                    this.toast.info('No Data to Restore', `There is no deleted ${what} to restore.`);

                                    return;
                                }

                                this.toast.error('Restore Failed', messageOf(error, `The ${what} could not be restored.`));
                            }
                    });
            },
            'Restore',
            'Cancel',
            'primary'
        );
    }


    //===========================================================
    // History (the drawer)
    //===========================================================

    historyOpened =
        false;

    historyTitle =
        '';

    historyItems:
        any[] =
        [];

    openHistory():
        void
    {
        this.service
            .getToolsSetupHistory(this.tab)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    rows =>
                    {
                        this.historyItems =
                            (rows ?? []).map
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

                        this.historyTitle =
                            this.tab === 'categories' ? 'Tool Categories History' : 'Tools Master History';

                        this.historyOpened =
                            true;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                        this.toast.error('History', messageOf(error, 'The history could not be loaded.'))
            });
    }

    closeHistory():
        void
    {
        this.historyOpened =
            false;

        this.cdr.detectChanges();
    }

    deleteType
    (
        row:
            ToolType
    ):
        void
    {
        this.confirmDialog.open
        (
            'Delete Tool',
            `Delete ${row.Code} ${row.Name}?`,
            ():
                void =>
            {
                this.service
                    .deleteType(row.PublicId)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Delete Successful', `${row.Name} deleted.`);

                                this.load();
                            },
                        error:
                            error =>
                                this.toast.error('Delete Failed', messageOf(error, 'The tool type could not be deleted.'))
                    });
            }
        );
    }
}
