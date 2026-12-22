//===============================================================
// Holder form (Service Operations > Service Tools > Tool Register
// > Holders; owner 2026-12-13). Hand-written, NO Code Sync.
//
// Add : an extra toolbox, a technician's kit or a shared pool
//       (two or more bays sharing tools; a custodian chosen per
//       pool). The tool room, the bays and their toolboxes come by
//       themselves.
// Edit: any holder. A bay takes its first technician here ; after
//       that it changes hands only by a handover count.
//===============================================================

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
    HOLDER_ICONS,
    ToolHolder,
    ToolHolderSave,
    ToolHolderType,
    ToolSetup,
    messageOf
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

const ADD_TYPES:
    Option[] =
[
    { label:'Extra Toolbox', value:'BOX' },
    { label:'Technician\'s Kit', value:'TECH' },
    { label:'Shared Pool (bays sharing tools)', value:'POOL' }
];

const ACTIVE_ITEMS:
    Option[] =
[
    { label:'Active', value:true },
    { label:'Inactive', value:false }
];


@Component
({
    selector:'app-holder-form',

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
        CommandCenterComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./holder-form.html',

    styleUrl:'./holder-form.css'
})
export class HolderForm
    implements OnInit, OnDestroy
{
    private readonly progressDialog =
        inject(ProgressDialogService);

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

    readonly addTypes =
        ADD_TYPES;

    readonly activeItems =
        ACTIVE_ITEMS;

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
        [{ id:'holder', label:'Holder' }];

    mode:
        'add' | 'edit' | 'view' =
        'add';

    private publicId =
        '';

    setup:
        ToolSetup | null =
        null;

    holder:
        ToolHolder | null =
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

    centreItems:
        Option[] =
        [];

    technicianItems:
        Option[] =
        [];

    employeeItems:
        Option[] =
        [];

    bays:
        Option[] =
        [];

    // the fields
    holderType:
        ToolHolderType =
        'BOX';

    branchId:
        number | null =
        null;

    name =
        '';

    technicianId:
        number | null =
        null;

    custodianId:
        number | null =
        null;

    members:
        number[] =
        [];

    remarks =
        '';

    isActive =
        true;


    ngOnInit():
        void
    {
        this.publicId =
            String(this.route.snapshot.paramMap.get('id') ?? '').trim();

        const viewing =
            this.route.snapshot.data?.['mode'] === 'view';

        this.mode =
            !this.publicId ? 'add' : viewing ? 'view' : 'edit';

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

    get locked():
        boolean
    {
        return this.saving || this.mode === 'view';
    }

    get icon():
        string
    {
        return HOLDER_ICONS[this.holderType] ?? 'fas fa-toolbox';
    }

    get pageTitle():
        string
    {
        return this.mode === 'add' ? 'Add Holder' : this.mode === 'view' ? 'View Holder' : 'Edit Holder';
    }

    get typeText():
        string
    {
        return this.holder?.HolderTypeText
            ?? ADD_TYPES.find(t => t.value === this.holderType)?.label
            ?? this.holderType;
    }

    // a bay's own box : it follows the bay
    get isBayBox():
        boolean
    {
        return this.holderType === 'BOX' && Number(this.holder?.WorkshopBayId) > 0;
    }

    get isSystem():
        boolean
    {
        return !!this.holder?.IsSystem;
    }

    // a bay's toolbox with a technician : changes by a handover count
    // only (a bay is not a holder ; owner 2026-12-18)
    get bayTaken():
        boolean
    {
        return this.isBayBox && Number(this.holder?.WorkshopTechnicianId) > 0;
    }

    get showCustodian():
        boolean
    {
        return this.holderType === 'POOL' || this.holderType === 'ROOM' || (this.holderType === 'BOX' && !this.isBayBox);
    }

    isMember
    (
        id:
            number
    ):
        boolean
    {
        return this.members.includes(Number(id));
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

                        this.employeeItems =
                            (setup?.Employees ?? []).map(e => ({ label:e.Name, value:Number(e.Id), code:e.Code }));

                        if (this.publicId)
                        {
                            const found =
                                (setup?.Holders ?? []).find(h => String(h.PublicId).toLowerCase() === this.publicId.toLowerCase());

                            if (!found)
                            {
                                this.loading =
                                    false;

                                this.error =
                                    'The holder was not found (it may have been deleted).';

                                this.cdr.detectChanges();

                                return;
                            }

                            this.apply(found);
                        }
                        else
                        {
                            this.branchId =
                                Number(this.route.snapshot.queryParamMap.get('branch'))
                                || (this.centreItems.length === 1 ? Number(this.centreItems[0].value) : null);

                            this.buildPickers();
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
                            messageOf(error, 'The holders could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private apply
    (
        h:
            ToolHolder
    ):
        void
    {
        this.holder =
            h;

        this.holderType =
            h.HolderType;

        this.branchId =
            Number(h.BranchId) || null;

        this.name =
            h.Name ?? '';

        this.technicianId =
            Number(h.WorkshopTechnicianId) || null;

        this.custodianId =
            Number(h.CustodianEmployeeId) || null;

        this.members =
            (h.MemberBayIds ?? []).map(Number);

        this.remarks =
            h.Remarks ?? '';

        this.isActive =
            !!h.IsActive;

        this.buildPickers();
    }

    // the centre's technicians and bays
    private buildPickers():
        void
    {
        const id =
            Number(this.branchId) || 0;

        this.technicianItems =
            (this.setup?.Technicians ?? [])
                .filter(t => Number(t.BranchId) === id || Number(t.Id) === Number(this.technicianId))
                .map(t => ({ label:t.Name, value:Number(t.Id), code:t.Code }));

        this.bays =
            (this.setup?.Bays ?? [])
                .filter(b => Number(b.BranchId) === id)
                .map(b => ({ label:b.Name, value:Number(b.Id) }));

        this.members =
            this.members.filter(m => this.bays.some(b => Number(b.value) === m));
    }

    private state():
        string
    {
        return JSON.stringify
        ([
            this.holderType, this.branchId, this.name, this.technicianId, this.custodianId,
            [...this.members].sort(), this.remarks, this.isActive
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

    private check():
        void
    {
        this.hasChanges =
            this.state() !== this.original;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Fields
    //===========================================================

    onType
    (
        value:
            any
    ):
        void
    {
        const type =
            String(value ?? 'BOX') as ToolHolderType;

        this.holderType =
            type === 'TECH' || type === 'POOL' ? type : 'BOX';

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

        this.technicianId =
            null;

        this.buildPickers();

        this.check();
    }

    onName(value: any): void { this.name = String(value ?? ''); this.check(); }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); this.check(); }

    onTechnician(value: any): void { this.technicianId = Number(value) || null; this.check(); }

    onCustodian(value: any): void { this.custodianId = Number(value) || null; this.check(); }

    onActive(value: any): void { this.isActive = value === true || value === 'true'; this.check(); }

    toggleMember
    (
        id:
            number
    ):
        void
    {
        if (this.locked)
        {
            return;
        }

        const n =
            Number(id);

        this.members =
            this.members.includes(n)
                ? this.members.filter(m => m !== n)
                : [...this.members, n];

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
            !this.branchId
                ? 'Choose the service centre.'
                : this.holderType === 'TECH' && !this.technicianId
                    ? 'Choose the technician.'
                    : this.holderType === 'POOL' && this.members.length < 2
                        ? 'A shared pool needs two or more bays.'
                        : this.holderType === 'POOL' && !this.custodianId
                            ? 'Choose the pool\'s custodian.'
                            : (this.holderType !== 'TECH' && this.holderType !== 'BAY' && !this.name.trim() ? 'Give the name.' : '');

        if (problem)
        {
            this.toast.warning('Check The Form', problem);

            return;
        }

        const input:
            ToolHolderSave =
        {
            HolderType:this.holderType,
            BranchId:Number(this.branchId) || 0,
            Name:this.name.trim(),
            WorkshopTechnicianId:Number(this.technicianId) || 0,
            CustodianEmployeeId:Number(this.custodianId) || 0,
            MemberBayIds:[...this.members],
            Remarks:this.remarks.trim(),
            IsActive:this.isActive
        };

        const editing =
            this.mode === 'edit' && !!this.holder;

        const label =
            this.name.trim() || this.typeText;

        this.startProgress
        (
            editing ? 'Updating Holder' : 'Saving Holder',
            `Please wait while ${label} is being ${editing ? 'updated' : 'saved'}...`
        );

        const call =
            editing && this.holder
                ? this.service.updateHolder(this.holder.PublicId, input)
                : this.service.createHolder(input);

        this.withMinimumDuration(call)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            editing ? 'Holder updated.' : 'Holder saved.',
                            () =>
                            {
                                this.toast.success(
                                    editing ? 'Update Successful' : 'Save Successful',
                                    `${saved?.Name ?? label} ${editing ? 'updated' : 'saved'}.`);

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
                                    messageOf(error, 'The holder could not be saved.'))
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

        if (this.holder)
        {
            this.apply(this.holder);
        }
        else
        {
            this.holderType = 'BOX';
            this.name = '';
            this.technicianId = null;
            this.custodianId = null;
            this.members = [];
            this.remarks = '';
            this.isActive = true;
        }

        this.snapshot();
    }

    // back to the list's Holders tab
    // view mode : open the same holder for editing
    onEditHolder():
        void
    {
        void this.router.navigate(['../../edit', this.publicId], { relativeTo:this.route });
    }

    onBackToList():
        void
    {
        const path =
            this.router.url.split(/[?#]/)[0];

        const list =
            path.replace(/\/holders\/(add|edit\/[^/]+)\/?$/i, '/list');

        if (list === path)
        {
            void this.router.navigate(['list'], { relativeTo:this.route.parent, queryParams:{ tab:'holders' } });

            return;
        }

        void this.router.navigateByUrl(`${list}?tab=holders`, { replaceUrl:true });
    }
}
