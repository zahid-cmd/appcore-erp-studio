//===============================================================
// Tool count form (Service Operations > Service Tools > Tool
// Counts; owner 2026-12-13). Hand-written, NO Code Sync.
//
// New count : what is counted (a holder, a bay with its toolbox,
//             or the whole service centre), the register's tools
//             load with their quantity ; enter what was found and
//             what is damaged. HANDOVER : a bay goes from its
//             technician (giver) to another (receiver).
// Saving updates the register (a single tool not found : Lost ;
// a counted item : the found quantity ; damaged : condition
// Damaged) and, for a handover, the bay's technician.
// View : the count, Print the sheet, Mark Signed.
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
    ConfirmDialogComponent
}
from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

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
    TOOL_COUNTS_ICON,
    ToolCount,
    ToolCountJournal,
    ToolCountLine,
    ToolCountSave,
    ToolCountSetup,
    ToolCountType,
    ToolHolder,
    amountText,
    dateText,
    isoDate,
    messageOf
}
from '../service-tools.model';

import
{
    ServiceToolsService
}
from '../service-tools.service';

import
{
    SERVICE_TOOLS_PRINT_KEY,
    saveServiceToolsPrintRequest
}
from '../service-tools.print';


interface Option
{
    label:string;
    value:any;
    code?:string;
}

const TYPE_ITEMS:
    Option[] =
[
    { label:'Periodic count', value:'PERIODIC' },
    { label:'Bay handover', value:'HANDOVER' }
];


@Component
({
    selector:'app-tool-count-form',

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
        DatepickerComponent,
        CommandCenterComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./tool-count-form.html',

    styleUrl:'./tool-count-form.css'
})
export class ToolCountForm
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

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly icon =
        TOOL_COUNTS_ICON;

    readonly typeItems =
        TYPE_ITEMS;

    readonly today =
        new Date();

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
        [{ id:'count', label:'Count' }, { id:'tools', label:'Tools' }, { id:'journal', label:'Journal' }];

    // the step shown : the count, or its tools (a saved count opens
    // on its tools)
    step:
        'count' | 'tools' | 'journal' =
        'count';

    onStep(id: any): void
    {
        this.step =
            id === 'tools' || id === 'journal' ? id : 'count';

        if (this.step === 'journal')
        {
            this.loadJournal();
        }

        this.cdr.detectChanges();
    }

    //-----------------------------------------------------------
    // Journal (owner 2026-12-19) : what the shorts post. A tool on
    // a Fixed Assets card is written off as Lost when the sheet is
    // marked signed ; any other tool was expensed when bought
    //-----------------------------------------------------------

    readonly amountText =
        amountText;

    journal:
        ToolCountJournal | null =
        null;

    journalLoading =
        false;

    journalError =
        '';

    private journalSeq =
        0;

    loadJournal():
        void
    {
        const seq =
            ++this.journalSeq;

        this.journalError =
            '';

        // a new count : nothing to work out before the tools load
        if (!this.count && this.lines.length === 0)
        {
            this.journal =
                null;

            return;
        }

        this.journalLoading =
            true;

        this.cdr.detectChanges();

        const ask =
            this.count
                ? this.service.getCountJournal(this.count.PublicId)
                : this.service.previewCountJournal(this.lines.map(l => ({ ServiceToolId:Number(l.ServiceToolId), ExpectedQty:Number(l.ExpectedQty) || 0, FoundQty:Number(l.FoundQty) || 0 })));

        ask
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    j =>
                    {
                        if (seq !== this.journalSeq)
                        {
                            return;
                        }

                        this.journal =
                            j;

                        this.journalLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        if (seq !== this.journalSeq)
                        {
                            return;
                        }

                        this.journal =
                            null;

                        this.journalError =
                            messageOf(error, 'The journal could not be worked out.');

                        this.journalLoading =
                            false;

                        this.cdr.detectChanges();
                    }
            });
    }

    journalDebit(e: { Lines:{ Side:string; Amount:number }[] }): number
    {
        return (e.Lines ?? []).filter(l => l.Side === 'Debit').reduce((s, l) => s + (Number(l.Amount) || 0), 0);
    }

    mode:
        'add' | 'view' =
        'add';

    private publicId =
        '';

    setup:
        ToolCountSetup | null =
        null;

    count:
        ToolCount | null =
        null;

    loading =
        true;

    error =
        '';

    saving =
        false;

    linesLoading =
        false;

    linesError =
        '';

    centreItems:
        Option[] =
        [];

    holderItems:
        Option[] =
        [];

    receiverItems:
        Option[] =
        [];

    // the fields
    countType:
        ToolCountType =
        'PERIODIC';

    branchId:
        number | null =
        null;

    // -1 : the whole centre ; null : not chosen
    holderId:
        number | null =
        null;

    receiverId:
        number | null =
        null;

    countDate:
        Date =
        new Date();

    remarks =
        '';

    lines:
        ToolCountLine[] =
        [];

    readonly dateText =
        dateText;


    ngOnInit():
        void
    {
        this.publicId =
            String(this.route.snapshot.paramMap.get('id') ?? '').trim();

        this.mode =
            this.publicId ? 'view' : 'add';

        const asked =
            String(this.route.snapshot.queryParamMap.get('step') ?? '');

        this.step =
            !this.publicId ? 'count' : asked === 'journal' || asked === 'count' ? asked : 'tools';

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

    get handover():
        boolean
    {
        return this.countType === 'HANDOVER';
    }

    get pageTitle():
        string
    {
        return this.isViewMode
            ? (this.count?.CountType === 'HANDOVER' ? 'Bay Handover' : 'Tool Count')
            : 'New Count';
    }

    get holder():
        ToolHolder | null
    {
        return (this.setup?.Holders ?? []).find(h => Number(h.ToolHolderId) === Number(this.holderId)) ?? null;
    }

    get giverText():
        string
    {
        if (this.count)
        {
            return this.count.GiverName;
        }

        return this.holder?.TechnicianName ?? '';
    }

    get receiverText():
        string
    {
        if (this.count)
        {
            return this.count.ReceiverName;
        }

        return this.receiverItems.find(r => Number(r.value) === Number(this.receiverId))?.label ?? '';
    }

    get whatText():
        string
    {
        if (this.count)
        {
            return this.count.HolderName;
        }

        return this.holderItems.find(h => Number(h.value) === Number(this.holderId))?.label ?? '';
    }

    get expectedTotal():
        number
    {
        return this.lines.reduce((s, l) => s + (Number(l.ExpectedQty) || 0), 0);
    }

    get foundTotal():
        number
    {
        return this.lines.reduce((s, l) => s + (Number(l.FoundQty) || 0), 0);
    }

    get shortTotal():
        number
    {
        return this.lines.reduce((s, l) => s + this.shortOf(l), 0);
    }

    get damagedTotal():
        number
    {
        return this.lines.reduce((s, l) => s + (Number(l.DamagedQty) || 0), 0);
    }

    shortOf
    (
        l:
            ToolCountLine
    ):
        number
    {
        return Math.max(0, (Number(l.ExpectedQty) || 0) - (Number(l.FoundQty) || 0));
    }

    // a holder line : where the next rows are kept
    isNewHolder
    (
        index:
            number
    ):
        boolean
    {
        return index === 0 || this.lines[index - 1].ToolHolderId !== this.lines[index].ToolHolderId;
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
            .getCountSetup()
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

                        if (this.publicId)
                        {
                            this.loadCount();

                            return;
                        }

                        const query =
                            this.route.snapshot.queryParamMap;

                        this.branchId =
                            Number(query.get('branch')) || (this.centreItems.length === 1 ? Number(this.centreItems[0].value) : null);

                        this.buildPickers();

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.error =
                            messageOf(error, 'The tool counts could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private loadCount():
        void
    {
        this.service
            .getCount(this.publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    count =>
                    {
                        this.apply(count);

                        if (this.step === 'journal')
                        {
                            this.loadJournal();
                        }

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.error =
                            messageOf(error, 'The count could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private apply
    (
        count:
            ToolCount
    ):
        void
    {
        this.count =
            count;

        this.countType =
            count.CountType === 'HANDOVER' ? 'HANDOVER' : 'PERIODIC';

        this.branchId =
            Number(count.BranchId) || null;

        this.holderId =
            Number(count.ToolHolderId) || -1;

        this.receiverId =
            Number(count.ReceiverTechnicianId) || null;

        this.countDate =
            new Date(`${String(count.CountDate).substring(0, 10)}T00:00:00`);

        this.remarks =
            count.Remarks ?? '';

        this.lines =
            count.Lines ?? [];
    }

    // what can be counted in the centre ; a handover : its bays
    private buildPickers():
        void
    {
        const id =
            Number(this.branchId) || 0;

        const holders =
            (this.setup?.Holders ?? [])
                .filter(h => Number(h.BranchId) === id);

        this.holderItems =
            this.handover
                ? holders
                    .filter(h => h.HolderType === 'BOX' && Number(h.WorkshopBayId) > 0)
                    .map(h => ({ label:h.Name, value:Number(h.ToolHolderId), code:h.TechnicianName || 'No technician yet' }))
                :
                [
                    { label:'Whole service centre', value:-1, code:'Every holder' },
                    ...holders.map(h => ({ label:h.Name, value:Number(h.ToolHolderId), code:h.HolderTypeText }))
                ];

        if (this.holderId !== null && !this.holderItems.some(h => Number(h.value) === Number(this.holderId)))
        {
            this.holderId =
                null;

            this.lines =
                [];
        }

        const giver =
            Number(this.holder?.WorkshopTechnicianId) || 0;

        this.receiverItems =
            (this.setup?.Technicians ?? [])
                .filter(t => Number(t.BranchId) === id && Number(t.Id) !== giver)
                .map(t => ({ label:t.Name, value:Number(t.Id), code:t.Code }));

        if (this.receiverId && !this.receiverItems.some(r => Number(r.value) === Number(this.receiverId)))
        {
            this.receiverId =
                null;
        }
    }

    private loadLines():
        void
    {
        if (!this.branchId || this.holderId === null)
        {
            this.lines =
                [];

            return;
        }

        this.linesLoading =
            true;

        this.linesError =
            '';

        this.cdr.detectChanges();

        this.service
            .getCountLines(Number(this.branchId), Math.max(0, Number(this.holderId) || 0))
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    lines =>
                    {
                        this.lines =
                            (lines ?? []).map(l => ({ ...l, FoundQty:Number(l.ExpectedQty) || 0, DamagedQty:0, Note:'' }));

                        this.linesLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.linesLoading =
                            false;

                        this.linesError =
                            messageOf(error, 'The tools could not be loaded.');

                        this.lines =
                            [];

                        this.cdr.detectChanges();
                    }
            });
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
        this.countType =
            value === 'HANDOVER' ? 'HANDOVER' : 'PERIODIC';

        this.holderId =
            null;

        this.receiverId =
            null;

        this.lines =
            [];

        this.buildPickers();

        this.cdr.detectChanges();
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

        this.holderId =
            null;

        this.lines =
            [];

        this.buildPickers();

        this.cdr.detectChanges();
    }

    onHolder
    (
        value:
            any
    ):
        void
    {
        // -1 : the whole service centre
        const n =
            Number(value);

        this.holderId =
            value === null || value === undefined || value === '' || !isFinite(n) || n === 0 ? null : n;

        this.buildPickers();

        this.loadLines();
    }

    onReceiver(value: any): void { this.receiverId = Number(value) || null; this.cdr.detectChanges(); }

    onDate(value: any): void { if (value instanceof Date) { this.countDate = value; } this.cdr.detectChanges(); }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); }

    onFound
    (
        line:
            ToolCountLine,
        value:
            any
    ):
        void
    {
        const max =
            line.TrackMode === 'SINGLE' ? 1 : 100000;

        const n =
            Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));

        line.FoundQty =
            n;

        if (line.DamagedQty > n)
        {
            line.DamagedQty =
                n;
        }

        this.cdr.detectChanges();
    }

    onDamaged
    (
        line:
            ToolCountLine,
        value:
            any
    ):
        void
    {
        line.DamagedQty =
            Math.min(Number(line.FoundQty) || 0, Math.max(0, Math.floor(Number(value) || 0)));

        this.cdr.detectChanges();
    }

    onNote
    (
        line:
            ToolCountLine,
        value:
            any
    ):
        void
    {
        line.Note =
            String(value ?? '').substring(0, 300);
    }

    // every tool found as the register says
    allFound():
        void
    {
        for (const l of this.lines)
        {
            l.FoundQty =
                Number(l.ExpectedQty) || 0;

            l.DamagedQty =
                0;
        }

        this.cdr.detectChanges();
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

        const problem =
            !this.branchId
                ? 'Choose the service centre.'
                : this.holderId === null
                    ? (this.handover ? 'Choose the bay handed over.' : 'Choose what is counted.')
                    : this.handover && !this.holder?.WorkshopTechnicianId
                        ? 'The bay has no technician yet : set the first one in Tool Register > Holders.'
                        : this.handover && !this.receiverId
                            ? 'Choose the receiver.'
                            : this.lines.length === 0
                                ? 'There is no tool to count here.'
                                : '';

        if (problem)
        {
            this.toast.warning('Check The Form', problem);

            return;
        }

        const short =
            this.shortTotal;

        const go =
            ():
                void =>
            {
                this.save();
            };

        // the register changes : said before it is done
        this.confirmDialog.open
        (
            this.handover ? 'Save The Handover' : 'Save The Count',
            (short > 0
                ? `${short} short : a single tool not found becomes Lost, a counted item takes the found quantity. `
                : 'Every tool is found. ')
            + (this.handover ? `${this.whatText} goes from ${this.giverText} to ${this.receiverText}. ` : '')
            + 'Print the sheet for the signatures after saving.',
            go,
            'Save Count',
            'Cancel',
            'primary'
        );
    }

    private save():
        void
    {
        const input:
            ToolCountSave =
        {
            CountType:this.countType,
            CountDate:isoDate(this.countDate),
            BranchId:Number(this.branchId) || 0,
            ToolHolderId:Math.max(0, Number(this.holderId) || 0),
            ReceiverTechnicianId:this.handover ? Number(this.receiverId) || 0 : 0,
            Remarks:this.remarks.trim(),
            Lines:this.lines.map
            (
                l =>
                ({
                    ServiceToolId:l.ServiceToolId,
                    FoundQty:Number(l.FoundQty) || 0,
                    DamagedQty:Number(l.DamagedQty) || 0,
                    Note:(l.Note ?? '').trim()
                })
            )
        };

        this.startProgress
        (
            this.handover ? 'Saving Handover' : 'Saving Count',
            `Please wait while the ${this.handover ? 'handover of ' + this.whatText : 'count of ' + this.whatText} is being saved...`
        );

        this.withMinimumDuration(this.service.createCount(input))
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            this.handover ? 'Handover saved.' : 'Count saved.',
                            () =>
                            {
                                this.toast.success(
                                    'Save Successful',
                                    `${saved?.CountNo ?? 'The count'} saved. Print its sheet from the list for the signatures.`);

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
                                this.toast.error('Save Failed', messageOf(error, 'The count could not be saved.'))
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

        this.countType = 'PERIODIC';
        this.holderId = null;
        this.receiverId = null;
        this.countDate = new Date();
        this.remarks = '';
        this.lines = [];

        this.buildPickers();

        this.cdr.detectChanges();
    }


    //===========================================================
    // View : print, signed
    //===========================================================

    onPrint():
        void
    {
        if (!this.count)
        {
            return;
        }

        if (this.setup && !this.setup.CanPrint)
        {
            this.toast.error('Not Allowed', 'You do not have the "Print" permission on Tool Counts.');

            return;
        }

        const token =
            saveServiceToolsPrintRequest
            ({
                search:'',
                branchId:0,
                holderId:0,
                status:'',
                due:false,
                countId:this.count.PublicId
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', SERVICE_TOOLS_PRINT_KEY, token],
                    {
                        queryParams:
                        {
                            doc:'tool-count'
                        }
                    }
                )
            );

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print Failed', 'The browser blocked the print tab. Allow pop-ups for this site.');
        }
    }

    // undo the signing (owner 2026-12-19) : Fixed Assets deletes the
    // disposals the signing made ; the count is "not signed" again
    unsignReason =
        '';

    onUnsign():
        void
    {
        const count =
            this.count;

        if (!count || !count.IsSigned)
        {
            return;
        }

        if (this.setup && !this.setup.CanUpdate)
        {
            this.toast.error('Not Allowed', 'You do not have the "Update" permission on Tool Counts.');

            return;
        }

        if (!String(this.unsignReason ?? '').trim())
        {
            this.step =
                'count';

            this.toast.warning('Check The Form', 'Write why the count is unsigned (Count tab).');

            this.cdr.detectChanges();

            return;
        }

        this.confirmDialog.open
        (
            'Unsign Count',
            `Unsign ${count.CountNo}? Fixed Assets deletes the asset disposals of its shorts : the vouchers are cancelled and the quantities go back on the cards. The register stays as counted ; signing again posts again.`,
            ():
                void =>
            {
                this.service
                    .unsignCount(count.PublicId, String(this.unsignReason).trim())
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            updated =>
                            {
                                this.apply(updated);

                                this.unsignReason =
                                    '';

                                this.toast.success('Update Successful', `${count.CountNo} unsigned : its asset disposals are deleted.`);

                                if (this.step === 'journal')
                                {
                                    this.loadJournal();
                                }

                                this.cdr.detectChanges();
                            },
                        error:
                            error =>
                            {
                                this.toast.error('Update Failed', messageOf(error, 'The count could not be unsigned.'));

                                if (this.step === 'journal')
                                {
                                    this.loadJournal();
                                }
                            }
                    });
            },
            'Unsign',
            'Cancel',
            'primary'
        );
    }

    onSigned():
        void
    {
        const count =
            this.count;

        if (!count || count.IsSigned)
        {
            return;
        }

        if (this.setup && !this.setup.CanUpdate)
        {
            this.toast.error('Not Allowed', 'You do not have the "Update" permission on Tool Counts.');

            return;
        }

        this.confirmDialog.open
        (
            'Mark Signed',
            `Has the printed sheet of ${count.CountNo} come back signed? It is marked signed today, and the shorts on Fixed Assets cards are written off as Lost (see the Journal tab).`,
            ():
                void =>
            {
                this.service
                    .markSigned(count.PublicId, isoDate(new Date()))
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            updated =>
                            {
                                this.apply(updated);

                                this.toast.success('Update Successful', `${count.CountNo} marked signed.`);

                                if (this.step === 'journal')
                                {
                                    this.loadJournal();
                                }

                                this.cdr.detectChanges();
                            },
                        error:
                            error =>
                            {
                                this.toast.error('Update Failed', messageOf(error, 'The count could not be marked signed.'));
                            }
                    });
            },
            'Mark Signed',
            'Cancel',
            'primary'
        );
    }

    onBackToList():
        void
    {
        const path =
            this.router.url.split(/[?#]/)[0];

        const list =
            path.replace(/\/(add|view\/[^/]+)\/?$/i, '/list');

        if (list === path)
        {
            void this.router.navigate(['list'], { relativeTo:this.route.parent });

            return;
        }

        void this.router.navigateByUrl(list, { replaceUrl:true });
    }
}
