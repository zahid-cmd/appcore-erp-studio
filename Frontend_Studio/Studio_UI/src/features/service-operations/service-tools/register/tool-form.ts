//===============================================================
// Tool form (Service Operations > Service Tools > Tool Register;
// owner 2026-12-13). Hand-written, NO Code Sync.
//
// One tool : a single tool (one, with a serial) or a counted item
// (a quantity), where it is kept (its holder), its condition and
// status, an optional Fixed Asset and the next calibration date.
// Moving a tool is changing its holder ; the history keeps every
// change. Modes : add / edit / view.
//===============================================================

import
{
    NotePadComponent
}
from '../../../../shared/components/controls/note-pad/note-pad';

import
{
    ChangeDetectorRef,
    Component,
    DestroyRef,
    OnDestroy,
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
    Observable,
    catchError,
    defer,
    delayWhen,
    switchMap,
    throwError,
    timer
}
from 'rxjs';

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
    StepTabsComponent,
    StepTabsStep
}
from '../../../../shared/components/layout/step-tabs/step-tabs';

import
{
    WorkspaceArtComponent
}
from '../../../../shared/components/layout/workspace-art/workspace-art';

import
{
    OrbitLoaderComponent
}
from '../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    SearchDropdownComponent
}
from '../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    TextboxComponent
}
from '../../../../shared/components/controls/textbox/textbox';

import
{
    DatepickerComponent
}
from '../../../../shared/components/controls/datepicker/datepicker';

import
{
    CommandCenterComponent
}
from '../../../../shared/components/utilities/command-center/command-center';

import
{
    ProgressDialogComponent
}
from '../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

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
    TOOL_CONDITIONS,
    TOOL_REGISTER_ICON,
    TOOL_STATUSES,
    Tool,
    ToolHistory,
    ToolSave,
    ToolSetup,
    ToolTrackMode,
    amountText,
    dateText,
    dateTimeText,
    isoDate,
    messageOf,
    toDate
}
from '../service-tools.model';

import
{
    ServiceToolsService
}
from '../service-tools.service';


interface Option
{
    label:string;
    value:any;
    code?:string;
}

const MODE_ITEMS:
    Option[] =
[
    { label:'Single tool (one, with a serial)', value:'SINGLE' },
    { label:'Counted item (a quantity)', value:'COUNT' }
];


@Component
({
    selector:'app-tool-form',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        StepTabsComponent,
        WorkspaceArtComponent,
        OrbitLoaderComponent,
        SearchDropdownComponent,
        TextboxComponent,
        NotePadComponent,
        DatepickerComponent,
        CommandCenterComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./tool-form.html',

    styleUrl:'./tool-form.css'
})
export class ToolForm
    implements OnInit, OnDestroy
{
    private readonly progressDialog =
        inject(ProgressDialogService);

    // the progress dialog : as every form's Save
    private readonly MIN_PROGRESS_MS =
        5000;

    private readonly PROGRESS_TICK_MS =
        100;

    private readonly PROGRESS_CEILING =
        90;

    private readonly PROGRESS_COMPLETE_HOLD_MS =
        600;

    private progressTimer?:
        number;

    private progressValue =
        0;

    private readonly service =
        inject(ServiceToolsService);

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly toast =
        inject(ToastService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly icon =
        TOOL_REGISTER_ICON;

    readonly modeItems =
        MODE_ITEMS;

    readonly conditionItems:
        Option[] =
        TOOL_CONDITIONS.map(c => ({ label:c, value:c }));

    readonly statusItems:
        Option[] =
        TOOL_STATUSES.map(s => ({ label:s, value:s }));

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

    readonly steps:
        StepTabsStep[] =
        [{ id:'tool', label:'Tool' }];

    mode:
        'add' | 'edit' | 'view' =
        'add';

    private publicId =
        '';

    setup:
        ToolSetup | null =
        null;

    tool:
        Tool | null =
        null;

    loading =
        true;

    error =
        '';

    saving =
        false;

    hasChanges =
        false;

    private original =
        '';

    // the pickers
    centreItems:
        Option[] =
        [];

    holderItems:
        Option[] =
        [];

    assetItems:
        Option[] =
        [];

    // the catalogue (Tools Setup)
    typeItems:
        Option[] =
        [];

    toolTypeId:
        number | null =
        null;

    // the fields
    name =
        '';

    category =
        '';

    trackMode:
        ToolTrackMode =
        'SINGLE';

    // where it is kept (free text, e.g. Cabinet 2 · Shelf B)
    storagePlace =
        '';

    serialNo =
        '';

    quantity =
        1;

    branchId:
        number | null =
        null;

    holderId:
        number | null =
        null;

    condition =
        'Good';

    status =
        'In Use';

    faAssetId:
        number | null =
        null;

    calibration:
        Date | null =
        null;

    remarks =
        '';

    // why it moved / changed (the history)
    note =
        '';

    // template helpers
    readonly amountText =
        amountText;

    readonly dateText =
        dateText;

    readonly dateTimeText =
        dateTimeText;


    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.publicId =
            String(this.route.snapshot.paramMap.get('id') ?? '').trim();

        this.mode =
            url.includes('/view/') ? 'view' : (this.publicId ? 'edit' : 'add');

        this.load();
    }


    ngOnDestroy():
        void
    {
        this.clearProgressTimer();

        if (this.saving)
        {
            this.progressDialog.close();
        }
    }


    //===========================================================
    // Texts
    //===========================================================

    get isViewMode():
        boolean
    {
        return this.mode === 'view';
    }

    get locked():
        boolean
    {
        return this.isViewMode || this.saving;
    }

    get pageTitle():
        string
    {
        return this.mode === 'add' ? 'Add Tool' : (this.mode === 'edit' ? 'Edit Tool' : 'View Tool');
    }

    get saveButtonText():
        string
    {
        return this.mode === 'edit' ? 'Update' : 'Save';
    }

    get categoryHint():
        string
    {
        return (this.setup?.Categories ?? []).slice(0, 6).join(' / ');
    }

    get holderText():
        string
    {
        return this.holderItems.find(h => Number(h.value) === Number(this.holderId))?.label ?? '';
    }

    get responsibleText():
        string
    {
        const h =
            (this.setup?.Holders ?? []).find(x => Number(x.ToolHolderId) === Number(this.holderId));

        return h?.ResponsibleName ?? '';
    }

    get assetText():
        string
    {
        const a =
            (this.setup?.Assets ?? []).find(x => Number(x.FaAssetId) === Number(this.faAssetId));

        return a ? `${a.AssetNo} · book value ${amountText(a.BookValue)} · ${a.Status}` : '';
    }

    get calibrationText():
        string
    {
        return dateText(isoDate(this.calibration));
    }

    get moved():
        boolean
    {
        return !!this.tool && Number(this.tool.ToolHolderId) !== Number(this.holderId);
    }

    get history():
        ToolHistory[]
    {
        return (this.tool?.History ?? []).slice(0, 8);
    }

    historyText
    (
        h:
            ToolHistory
    ):
        string
    {
        const parts:
            string[] =
            [];

        if (h.Action === 'Moved' && h.OldHolderName !== h.NewHolderName)
        {
            parts.push(`${h.OldHolderName || '-'} → ${h.NewHolderName || '-'}`);
        }

        if (h.OldQty !== h.NewQty && h.Action !== 'Created' && h.Action !== 'Deleted')
        {
            parts.push(`qty ${h.OldQty} → ${h.NewQty}`);
        }

        if (h.OldStatus && h.NewStatus && h.OldStatus !== h.NewStatus)
        {
            parts.push(`${h.OldStatus} → ${h.NewStatus}`);
        }

        if (h.Action === 'Created' && h.NewHolderName)
        {
            parts.push(`in ${h.NewHolderName}`);
        }

        if (h.Note)
        {
            parts.push(h.Note);
        }

        return parts.join(' · ');
    }


    //===========================================================
    // Progress dialog
    //===========================================================

    private startProgress
    (
        title:
            string,
        message:
            string
    ):
        void
    {
        this.saving =
            true;

        this.progressValue =
            0;

        this.progressDialog.show(title, message, false);

        this.clearProgressTimer();

        this.progressTimer =
            window.setInterval
            (
                () =>
                {
                    const step =
                        Math.max(0.4, (this.PROGRESS_CEILING - this.progressValue) * 0.05);

                    this.progressValue =
                        Math.min(this.PROGRESS_CEILING, this.progressValue + step);

                    this.progressDialog.update(Math.round(this.progressValue));
                },
                this.PROGRESS_TICK_MS
            );

        this.cdr.detectChanges();
    }

    private completeProgress
    (
        message:
            string,
        done:
            () => void
    ):
        void
    {
        this.clearProgressTimer();

        this.progressDialog.update(100, message);

        window.setTimeout
        (
            () =>
            {
                this.progressDialog.close();

                this.saving =
                    false;

                this.cdr.detectChanges();

                done();
            },
            this.PROGRESS_COMPLETE_HOLD_MS
        );
    }

    private failProgress
    (
        done:
            () => void
    ):
        void
    {
        this.clearProgressTimer();

        this.progressDialog.close();

        this.saving =
            false;

        this.cdr.detectChanges();

        done();
    }

    private clearProgressTimer():
        void
    {
        if (this.progressTimer)
        {
            clearInterval(this.progressTimer);

            this.progressTimer =
                undefined;
        }
    }

    private withMinimumDuration<T>
    (
        source$:
            Observable<T>
    ):
        Observable<T>
    {
        return defer
        (
            () =>
            {
                const startedAt =
                    Date.now();

                const remaining =
                    (): number => Math.max(0, this.MIN_PROGRESS_MS - (Date.now() - startedAt));

                return source$.pipe
                (
                    delayWhen(() => timer(remaining())),
                    catchError(error => timer(remaining()).pipe(switchMap(() => throwError(() => error))))
                );
            }
        );
    }


    //===========================================================
    // Load
    //===========================================================

    private load():
        void
    {
        this.loading =
            true;

        this.error =
            '';

        this.cdr.detectChanges();

        this.service
            .getSetup()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    setup =>
                    {
                        this.setup =
                            setup;

                        this.centreItems =
                            (setup?.Centres ?? []).map(c => ({ label:c.Name, value:Number(c.Id) }));

                        this.typeItems =
                            (setup?.ToolTypes ?? []).map(t => ({ label:t.Name, value:Number(t.ToolTypeId), code:t.CategoryName }));

                        if (this.publicId)
                        {
                            this.loadTool();

                            return;
                        }

                        // a new tool : the list's centre / holder
                        const query =
                            this.route.snapshot.queryParamMap;

                        this.branchId =
                            Number(query.get('branch')) || (this.centreItems.length === 1 ? Number(this.centreItems[0].value) : null);

                        this.buildPickers();

                        const holder =
                            Number(query.get('holder')) || null;

                        if (holder && this.holderItems.some(h => Number(h.value) === holder))
                        {
                            this.holderId =
                                holder;
                        }

                        this.loading =
                            false;

                        this.snapshot();
                    },
                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.error =
                            messageOf(error, 'The tool register could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private loadTool():
        void
    {
        this.service
            .get(this.publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    tool =>
                    {
                        this.apply(tool);

                        this.loading =
                            false;

                        this.snapshot();
                    },
                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.error =
                            messageOf(error, 'The tool could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private apply
    (
        tool:
            Tool
    ):
        void
    {
        this.tool =
            tool;

        this.name =
            tool.Name ?? '';

        this.toolTypeId =
            Number(tool.ToolTypeId) || null;

        this.category =
            tool.Category ?? '';

        this.trackMode =
            tool.TrackMode === 'COUNT' ? 'COUNT' : 'SINGLE';

        this.serialNo =
            tool.SerialNo ?? '';

        this.storagePlace =
            tool.StoragePlace ?? '';

        this.quantity =
            Number(tool.Quantity) || 0;

        this.branchId =
            Number(tool.BranchId) || null;

        this.holderId =
            Number(tool.ToolHolderId) || null;

        this.condition =
            tool.Condition || 'Good';

        // Retired by Fixed Assets shows Retired ; the saved status
        // is kept unless changed here
        this.status =
            tool.Status || 'In Use';

        this.faAssetId =
            Number(tool.FaAssetId) || null;

        this.calibration =
            toDate(tool.NextCalibrationDate);

        this.remarks =
            tool.Remarks ?? '';

        this.note =
            '';

        this.buildPickers();
    }

    // the holders and the assets of the chosen centre
    private buildPickers():
        void
    {
        const id =
            Number(this.branchId) || 0;

        this.holderItems =
            (this.setup?.Holders ?? [])
                .filter(h => Number(h.BranchId) === id && (h.IsActive || Number(h.ToolHolderId) === Number(this.tool?.ToolHolderId)))
                .map(h => ({ label:h.Name, value:Number(h.ToolHolderId), code:h.HolderTypeText }));

        if (this.holderId && !this.holderItems.some(h => Number(h.value) === Number(this.holderId)))
        {
            this.holderId =
                null;
        }

        this.assetItems =
        [
            { label:'Not capitalised', value:0, code:'' },
            ...(this.setup?.Assets ?? [])
                .filter(a => !id || Number(a.BranchId) === id || Number(a.FaAssetId) === Number(this.tool?.FaAssetId))
                .map(a => ({ label:`${a.AssetNo} · ${a.Name}`, value:Number(a.FaAssetId), code:a.Status }))
        ];
    }

    private state():
        string
    {
        return JSON.stringify
        ([
            this.toolTypeId, this.name, this.category, this.trackMode, this.serialNo, this.storagePlace, this.quantity, this.branchId, this.holderId,
            this.condition, this.status, this.faAssetId, isoDate(this.calibration), this.remarks, this.note
        ]);
    }

    private snapshot():
        void
    {
        this.original =
            this.state();

        this.hasChanges =
            false;

        this.cdr.detectChanges();
    }

    check():
        void
    {
        this.hasChanges =
            this.state() !== this.original;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Fields
    //===========================================================

    onName(value: any): void { this.name = String(value ?? ''); this.check(); }

    // a tool type of the catalogue : its name, category and single /
    // counted (a saved tool keeps its own kind)
    onType
    (
        value:
            any
    ):
        void
    {
        this.toolTypeId =
            Number(value) || null;

        const type =
            (this.setup?.ToolTypes ?? []).find(t => Number(t.ToolTypeId) === Number(this.toolTypeId));

        if (type)
        {
            this.name = type.Name;
            this.category = type.CategoryName;

            if (this.mode === 'add')
            {
                this.trackMode = type.TrackMode === 'COUNT' ? 'COUNT' : 'SINGLE';
                this.quantity = this.trackMode === 'SINGLE' ? 1 : Math.max(1, this.quantity);
            }
        }

        this.check();
    }

    onCategory(value: any): void { this.category = String(value ?? ''); this.check(); }

    onSerial(value: any): void { this.serialNo = String(value ?? ''); this.check(); }

    onPlace(value: any): void { this.storagePlace = String(value ?? ''); this.check(); }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); this.check(); }

    onNote(value: any): void { this.note = String(value ?? ''); this.check(); }

    onCondition(value: any): void { this.condition = String(value ?? 'Good'); this.check(); }

    onStatus(value: any): void { this.status = String(value ?? 'In Use'); this.check(); }

    onAsset(value: any): void { this.faAssetId = Number(value) || null; this.check(); }

    onHolder(value: any): void { this.holderId = Number(value) || null; this.check(); }

    onCalibration(value: any): void { this.calibration = value instanceof Date ? value : null; this.check(); }

    onQuantity
    (
        value:
            any
    ):
        void
    {
        const n =
            Math.floor(Number(value));

        this.quantity =
            isFinite(n) && n >= 0 ? n : 0;

        this.check();
    }

    onMode
    (
        value:
            any
    ):
        void
    {
        this.trackMode =
            value === 'COUNT' ? 'COUNT' : 'SINGLE';

        if (this.trackMode === 'SINGLE')
        {
            this.quantity =
                1;
        }
        else
        {
            this.serialNo =
                '';
        }

        this.check();
    }

    onCentre
    (
        value:
            any
    ):
        void
    {
        this.branchId =
            Number(value) || null;

        this.buildPickers();

        this.check();
    }


    //===========================================================
    // Save
    //===========================================================

    onSave():
        void
    {
        if (this.locked)
        {
            return;
        }

        if (this.mode === 'edit' && !this.hasChanges)
        {
            this.toast.info('Nothing To Save', 'Nothing has been changed.');

            return;
        }

        const problem =
            !this.name.trim()
                ? 'Give the tool\'s name.'
                : !this.branchId
                    ? 'Choose the service centre.'
                    : !this.holderId
                        ? 'Choose where the tool is kept.'
                        : (this.trackMode === 'COUNT' && this.mode === 'add' && this.quantity < 1 ? 'Give how many there are.' : '');

        if (problem)
        {
            this.toast.warning('Check The Form', problem);

            return;
        }

        const input:
            ToolSave =
        {
            Name:this.name.trim(),
            Category:this.category.trim(),
            TrackMode:this.trackMode,
            SerialNo:this.trackMode === 'SINGLE' ? this.serialNo.trim() : '',
            StoragePlace:this.storagePlace.trim(),
            Quantity:this.trackMode === 'SINGLE' ? 1 : this.quantity,
            BranchId:Number(this.branchId) || 0,
            ToolHolderId:Number(this.holderId) || 0,
            Condition:this.condition,
            Status:this.status,
            FaAssetId:Number(this.faAssetId) || 0,
            NextCalibrationDate:this.calibration ? isoDate(this.calibration) : null,
            Remarks:this.remarks.trim(),
            Note:this.note.trim(),
            ToolTypeId:Number(this.toolTypeId) || 0
        };

        const editing =
            this.mode === 'edit' && !!this.tool;

        this.startProgress
        (
            editing ? 'Updating Tool' : 'Saving Tool',
            `Please wait while ${input.Name} is being ${editing ? 'updated' : 'saved'}...`
        );

        const call =
            editing && this.tool
                ? this.service.update(this.tool.PublicId, input)
                : this.service.create(input);

        this.withMinimumDuration(call)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            editing ? 'Tool updated.' : 'Tool saved.',
                            () =>
                            {
                                this.toast.success(
                                    editing ? 'Update Successful' : 'Save Successful',
                                    `${saved?.ToolNo ?? 'The tool'} ${saved?.Name ?? ''} ${editing ? 'updated' : 'saved'}.`);

                                this.hasChanges =
                                    false;

                                this.onBackToList();
                            }
                        );
                    },
                error:
                    error =>
                    {
                        this.failProgress
                        (
                            () =>
                                this.toast.error(
                                    editing ? 'Update Failed' : 'Save Failed',
                                    messageOf(error, 'The tool could not be saved.'))
                        );
                    }
            });
    }

    onClear():
        void
    {
        if (this.locked)
        {
            return;
        }

        if (this.tool)
        {
            this.apply(this.tool);
        }
        else
        {
            this.toolTypeId = null;
            this.name = '';
            this.category = '';
            this.trackMode = 'SINGLE';
            this.serialNo = '';
            this.storagePlace = '';
            this.quantity = 1;
            this.holderId = null;
            this.condition = 'Good';
            this.status = 'In Use';
            this.faAssetId = null;
            this.calibration = null;
            this.remarks = '';
            this.note = '';

            this.buildPickers();
        }

        this.snapshot();
    }

    // back to the list : the url's own path, the add / edit / view
    // part becomes list
    onBackToList():
        void
    {
        const path =
            this.router.url.split(/[?#]/)[0];

        const list =
            path.replace(/\/(add|edit\/[^/]+|view\/[^/]+)\/?$/i, '/list');

        if (list === path)
        {
            void this.router.navigate(['list'], { relativeTo:this.route.parent });

            return;
        }

        void this.router.navigateByUrl(list, { replaceUrl:true });
    }

    onEdit():
        void
    {
        if (this.tool)
        {
            void this.router.navigate(['edit', this.tool.PublicId], { relativeTo:this.route.parent });
        }
    }
}
