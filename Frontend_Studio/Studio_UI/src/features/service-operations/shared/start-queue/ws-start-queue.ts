//===============================================================
// Waiting to Start (owner 2026-12-08)
//
// A job starts when BOTH its technician and its bay are free. The
// next waiting job does not start by itself : it is started here,
// with the button Start Now.
//
// Two looks of one list :
//   - the pop-up (Job Cards after Work Done, Job Card Assignment) :
//     the bays and the jobs that wait for their start;
//   - inline (Workshop Dashboard) : the card "Waiting to Start".
//===============================================================

import { ChangeDetectorRef, Component, EventEmitter, Injectable, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { AppProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';
import { FormModalComponent } from '../../../../shared/components/utilities/form-modal/form-modal';

import { WsService } from '../ws.service';
import { JobCard, JobCardStart, JobCardStartQueue, wsDateTime, wsDay, wsJobStatus } from '../ws.models';


//===============================================================
// Work Done was pressed on a job card : the list it goes back to
// opens the pop-up (the page of the job card is left by then)
//===============================================================

@Injectable({ providedIn:'root' })
export class WsStartQueueSignal
{
    // undefined : nothing to show; null : every service center
    private branch:
        number | null | undefined = undefined;

    ask(branchId: number | null):
        void
    {
        this.branch = branchId;
    }

    // told once
    take():
        number | null | undefined
    {
        const branch = this.branch;

        this.branch = undefined;

        return branch;
    }
}


@Component(
{
    selector:'ws-start-queue',
    standalone:true,
    imports:
    [
        CommonModule,
        FormModalComponent
    ],
    template:`
        @if (inline)
        {
            <section class="sq-card">

                <header class="sq-head">
                    <i class="fas fa-hourglass-half"></i>
                    <span>Waiting to Start</span>
                    <b>{{ jobs.length }}</b>
                    <button type="button" class="sq-refresh" title="Read again" (click)="load()"><i class="fas fa-rotate"></i></button>
                </header>

                <ng-container *ngTemplateOutlet="rows"></ng-container>

            </section>
        }
        @else
        {
            <!-- the pop-up : the shared operation modal (owner
                 2026-12-08 : bigger, the standard look) -->
            <app-form-modal
                [opened]="open"
                title="Waiting to Start"
                subtitle="A job starts when its technician and its bay are free. Start the next job when the technician takes it up."
                icon="fas fa-hourglass-half"
                width="1180px"
                [showSave]="false"
                cancelText="Close"
                [busy]="saving"
                [closeOnBackdrop]="false"
                (closed)="close()">

                <!-- the figures -->
                <div class="sq-figures">

                    <div class="sq-figure sq-figure-amber">
                        <i class="fas fa-hourglass-half"></i>
                        <span>Waiting to start</span>
                        <b>{{ jobs.length }}</b>
                    </div>

                    <div class="sq-figure sq-figure-green">
                        <i class="fas fa-play"></i>
                        <span>Can start now</span>
                        <b>{{ canStart }}</b>
                    </div>

                    <div class="sq-figure sq-figure-blue">
                        <i class="fas fa-warehouse"></i>
                        <span>Bays busy</span>
                        <b>{{ baysBusy }} <small>of {{ bays.length }}</small></b>
                    </div>

                    <div class="sq-figure sq-figure-slate">
                        <i class="fas fa-circle-check"></i>
                        <span>Bays free</span>
                        <b>{{ bays.length - baysBusy }}</b>
                    </div>

                </div>

                <!-- the bays -->
                @if (bays.length > 0)
                {
                    <div class="sq-section">
                        <i class="fas fa-warehouse"></i>
                        <span>Bay Status</span>
                    </div>

                    <div class="sq-bays">
                        @for (bay of bays; track bay.Label)
                        {
                            <div class="sq-bay" [class.sq-bay-busy]="bay.Value !== 'Free'" [class.sq-bay-queued]="!!bay.Hint">
                                <b>{{ bay.Label }}</b>
                                <span>{{ bay.Value === 'Free' ? 'Free' : bay.Value }}</span>
                                @if (bay.Hint) { <em>{{ bay.Hint }}</em> }
                            </div>
                        }
                    </div>
                }

                <!-- the jobs -->
                <div class="sq-section">
                    <i class="fas fa-list-check"></i>
                    <span>Jobs in the Queue</span>
                    <small>the oldest assignment first</small>
                </div>

                <!-- Change Bay (owner 2026-12-11) : the bays the picked
                     job can move to -->
                @if (moving)
                {
                    <div class="sq-move">

                        <span class="sq-move-text">Move <b>{{ moving.JobCardNo }}</b> from {{ moving.BayName || '-' }} to :</span>

                        <div class="sq-move-bays">
                            @for (bay of moveBays; track bay.id)
                            {
                                <button
                                    type="button"
                                    class="sq-move-bay"
                                    [class.sq-move-bay-busy]="!!bay.busy"
                                    [disabled]="saving"
                                    [attr.title]="bay.busy ? 'Busy : ' + bay.busy + '. The job will wait for it.' : 'Free'"
                                    (click)="moveTo(bay)">
                                    <b>{{ bay.name }}</b>
                                    <small>{{ bay.busy ? 'Busy' : 'Free' }}</small>
                                </button>
                            }
                        </div>

                        <button type="button" class="sq-move-cancel" [disabled]="saving" (click)="cancelMove()">Cancel</button>

                    </div>
                }

                <div class="sq-table-head">
                    <span>#</span>
                    <span>Job Card</span>
                    <span>Technician / Bay</span>
                    <span>Status</span>
                    <span>Start</span>
                </div>

                <ng-container *ngTemplateOutlet="rows"></ng-container>

            </app-form-modal>
        }

        <ng-template #rows>

            <div class="sq-rows appcore-scrollbar" [class.sq-rows-pop]="!inline">

                @for (job of jobs; track job.PublicId; let i = $index)
                {
                    <div class="sq-row" [class.sq-row-blocked]="!!job.Block">

                        <span class="sq-no">{{ i + 1 }}</span>

                        <div class="sq-job">
                            <b>{{ job.JobCardNo }}</b>
                            <span>{{ job.CustomerName || '-' }}{{ job.ModelName ? '  |  ' + job.ModelName : '' }}</span>
                        </div>

                        <div class="sq-who">
                            <span><i class="fas fa-user-gear"></i> {{ job.TechnicianName || '-' }}</span>
                            <span>
                                <i class="fas fa-warehouse"></i> {{ job.BayName || '-' }}
                                @if (!inline)
                                {
                                    <button type="button" class="sq-change" [disabled]="saving" (click)="askMove(job)">Change Bay</button>
                                }
                            </span>
                        </div>

                        <div class="sq-when">
                            <span>{{ statusText(job) }}</span>
                            <small>{{ job.AssignDate ? 'Assigned ' + day(job.AssignDate) : '' }}</small>
                        </div>

                        @if (job.Block)
                        {
                            <span class="sq-wait" [title]="'It waits : ' + job.Block"><i class="fas fa-clock"></i> Waits : {{ job.Block }}</span>
                        }
                        @else
                        {
                            <button type="button" class="sq-start" [disabled]="saving" (click)="start(job)">
                                <i class="fas fa-play"></i>
                                Start Now
                            </button>
                        }

                    </div>
                }
                @empty
                {
                    <div class="sq-empty">{{ loading ? 'Reading the waiting jobs...' : failed ? 'The waiting jobs could not be read.' : 'No job waits for its start.' }}</div>
                }

            </div>

        </ng-template>
    `,
    styles:
    [`
        :host
        {
            display: block;
        }

        /* the pop-up : centred on the page canvas (not under the sidebar) */
        :host ::ng-deep .form-modal-backdrop
        {
            padding-left: calc(var(--sidebar-current-width, 0px) + 16px);
        }

        /* the figures */
        .sq-figures
        {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 12px;
        }

        .sq-figure
        {
            display: grid;
            grid-template-columns: auto 1fr;
            align-items: center;
            gap: 2px 12px;
            padding: 12px 16px;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            background: #ffffff;
        }

        .sq-figure > i
        {
            grid-row: span 2;
            display: grid;
            place-items: center;
            width: 40px;
            height: 40px;
            border-radius: 12px;
            font-size: 16px;
        }

        .sq-figure > span
        {
            color: #64748b;
            font-size: 12.5px;
            font-weight: 600;
        }

        .sq-figure > b
        {
            color: #0f172a;
            font-size: 22px;
            line-height: 1.1;
        }

        .sq-figure > b > small
        {
            color: #94a3b8;
            font-size: 13px;
            font-weight: 600;
        }

        .sq-figure-amber > i { background: #fef3c7; color: #b45309; }
        .sq-figure-green > i { background: #dcfce7; color: #15803d; }
        .sq-figure-blue > i { background: #dbeafe; color: #1d4ed8; }
        .sq-figure-slate > i { background: #f1f5f9; color: #475569; }

        /* a section heading of the pop-up */
        .sq-section
        {
            display: flex;
            align-items: center;
            gap: 9px;
            margin-top: 4px;
            color: #1e293b;
            font-size: 14.5px;
            font-weight: 700;
        }

        .sq-section > i
        {
            color: #1e3a8a;
        }

        .sq-section > small
        {
            color: #94a3b8;
            font-size: 12px;
            font-weight: 500;
        }

        /* the head of the jobs table */
        .sq-table-head
        {
            display: grid;
            grid-template-columns: 34px minmax(0, 1.6fr) minmax(0, 1.2fr) minmax(0, 1fr) 260px;
            gap: 14px;
            padding: 9px 16px;
            border-radius: 10px;
            background: #eef2fb;
            color: #1e3a8a;
            font-size: 11.5px;
            font-weight: 700;
            letter-spacing: .06em;
            text-transform: uppercase;
        }

        .sq-table-head > :last-child
        {
            text-align: right;
        }

        .sq-card
        {
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding: 12px 14px;
            border: 1px solid #e3e9f3;
            border-radius: 14px;
            background: #ffffff;
            box-sizing: border-box;
        }

        .sq-head
        {
            display: flex;
            align-items: center;
            gap: 9px;
            color: #1e293b;
            font-size: 15px;
            font-weight: 700;
        }

        .sq-head > i
        {
            color: #d97706;
        }

        .sq-head > b
        {
            padding: 1px 9px;
            border-radius: 999px;
            background: #fef3c7;
            color: #92400e;
            font-size: 12px;
        }

        .sq-refresh
        {
            margin-left: auto;
            border: 0;
            background: transparent;
            color: #64748b;
            cursor: pointer;
        }

        /* the bays : a tile each */
        .sq-bays
        {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
            gap: 10px;
        }

        .sq-bay
        {
            display: flex;
            flex-direction: column;
            gap: 2px;
            padding: 9px 12px;
            border: 1px solid #bbf7d0;
            border-left: 4px solid #22c55e;
            border-radius: 10px;
            background: #f0fdf4;
            color: #166534;
            font-size: 12.5px;
        }

        .sq-bay > b
        {
            color: #0f172a;
            font-size: 13.5px;
        }

        .sq-bay > span
        {
            overflow: hidden;
            font-weight: 600;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .sq-bay > em
        {
            color: #b45309;
            font-size: 11.5px;
            font-style: normal;
            font-weight: 700;
        }

        .sq-bay-busy
        {
            border-color: #bfdbfe;
            border-left-color: #2563eb;
            background: #eff6ff;
            color: #1e40af;
        }

        .sq-bay-queued
        {
            border-left-color: #f59e0b;
        }

        .sq-rows
        {
            display: flex;
            flex-direction: column;
            gap: 8px;
            min-height: 0;
            overflow-y: auto;
        }

        /* the rows of the pop-up : bigger, the columns of its head */
        .sq-rows-pop
        {
            max-height: 38vh;
        }

        .sq-rows-pop .sq-row
        {
            grid-template-columns: 34px minmax(0, 1.6fr) minmax(0, 1.2fr) minmax(0, 1fr) 260px;
            gap: 14px;
            padding: 13px 16px;
            background: #ffffff;
        }

        .sq-rows-pop .sq-row-blocked
        {
            background: #fffbeb;
        }

        .sq-rows-pop .sq-job > b
        {
            font-size: 15px;
        }

        .sq-rows-pop .sq-job,
        .sq-rows-pop .sq-who,
        .sq-rows-pop .sq-when
        {
            font-size: 13.5px;
        }

        .sq-rows-pop .sq-start,
        .sq-rows-pop .sq-wait
        {
            justify-self: end;
        }

        .sq-rows-pop .sq-start
        {
            padding: 10px 20px;
            font-size: 14px;
        }

        .sq-row
        {
            display: grid;
            grid-template-columns: 28px minmax(0, 1.5fr) minmax(0, 1.2fr) minmax(0, 1fr) auto;
            align-items: center;
            gap: 12px;
            padding: 9px 12px;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            background: #f8fafc;
        }

        .sq-row-blocked
        {
            background: #fffbeb;
            border-color: #fde68a;
        }

        .sq-no
        {
            color: #94a3b8;
            font-size: 12px;
            font-weight: 700;
            text-align: center;
        }

        .sq-job,
        .sq-who,
        .sq-when
        {
            display: flex;
            flex-direction: column;
            gap: 2px;
            min-width: 0;
            font-size: 12.5px;
            color: #475569;
        }

        .sq-job > b
        {
            color: #1e293b;
            font-size: 13.5px;
        }

        .sq-job > span,
        .sq-who > span
        {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .sq-who i
        {
            width: 16px;
            color: #94a3b8;
        }

        .sq-when > small
        {
            color: #94a3b8;
        }

        .sq-wait
        {
            max-width: 250px;
            color: #92400e;
            font-size: 12px;
        }

        .sq-start
        {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 8px 14px;
            border: 0;
            border-radius: 10px;
            background: #16a34a;
            color: #ffffff;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
            white-space: nowrap;
        }

        .sq-start:disabled
        {
            opacity: .55;
            cursor: default;
        }

        /* Change Bay */
        .sq-change
        {
            margin-left: 8px;
            padding: 1px 9px;
            border: 1px solid #c7d2fe;
            border-radius: 999px;
            background: #eef2ff;
            color: #3730a3;
            font-size: 11.5px;
            font-weight: 700;
            cursor: pointer;
        }

        .sq-change:disabled,
        .sq-move-bay:disabled
        {
            opacity: .55;
            cursor: default;
        }

        .sq-move
        {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 14px;
            border: 1px solid #c7d2fe;
            border-radius: 12px;
            background: #f5f7ff;
        }

        .sq-move-text
        {
            flex: 0 0 auto;
            color: #334155;
            font-size: 13px;
        }

        .sq-move-bays
        {
            display: flex;
            flex: 1 1 auto;
            flex-wrap: wrap;
            gap: 8px;
            min-width: 0;
        }

        .sq-move-bay
        {
            display: inline-flex;
            align-items: baseline;
            gap: 6px;
            padding: 5px 12px;
            border: 1px solid #bbf7d0;
            border-radius: 999px;
            background: #f0fdf4;
            color: #166534;
            font-size: 12.5px;
            cursor: pointer;
        }

        .sq-move-bay > small
        {
            font-size: 11px;
            font-weight: 600;
        }

        .sq-move-bay-busy
        {
            border-color: #fde68a;
            background: #fffbeb;
            color: #92400e;
        }

        .sq-move-cancel
        {
            flex: 0 0 auto;
            padding: 5px 12px;
            border: 1px solid #e2e8f0;
            border-radius: 999px;
            background: #ffffff;
            color: #475569;
            font-size: 12.5px;
            font-weight: 600;
            cursor: pointer;
        }

        .sq-empty
        {
            padding: 14px;
            color: #94a3b8;
            font-size: 13px;
            text-align: center;
        }

        @media (max-width: 900px)
        {
            .sq-row,
            .sq-rows-pop .sq-row
            {
                grid-template-columns: minmax(0, 1fr);
            }

            .sq-table-head
            {
                display: none;
            }

            .sq-figures
            {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }

            .sq-no
            {
                display: none;
            }
        }
    `]
})
export class WsStartQueueComponent
implements OnInit
{
    private readonly ws = inject(WsService);

    private readonly toast = inject(ToastService);

    private readonly confirmDialog = inject(ConfirmDialogService);

    private readonly progress = inject(AppProgressService);

    private readonly cdr = inject(ChangeDetectorRef);

    // the card on a page (true), else the pop-up
    @Input()
    inline =
        false;

    // the service center (null : all of them)
    private center:
        number | null = null;

    @Input()
    set branchId(value: number | null | undefined)
    {
        const next = value ? Number(value) : null;

        const changed = next !== this.center;

        this.center = next;

        if (this.inline && changed && this.ready)
        {
            this.load();
        }
    }

    // a job was started : the page reads its list again
    @Output()
    readonly started =
        new EventEmitter<JobCard>();

    open =
        false;

    loading =
        false;

    failed =
        false;

    saving =
        false;

    private ready =
        false;

    private queue:
        JobCardStartQueue | null = null;

    get jobs():
        JobCardStart[]
    {
        return this.queue?.Jobs ?? [];
    }

    get bays()
    {
        return this.queue?.Bays ?? [];
    }

    // the figures of the pop-up
    get canStart():
        number
    {
        return this.jobs.filter(x => !x.Block).length;
    }

    get baysBusy():
        number
    {
        return this.bays.filter(x => x.Value !== 'Free').length;
    }

    ngOnInit():
        void
    {
        this.ready = true;

        if (this.inline)
        {
            this.load();
        }
    }

    // The pop-up. onlyIfAny (after Work Done) : it does not open
    // when no job waits.
    show(branchId: number | null | undefined, onlyIfAny = false):
        void
    {
        this.center = branchId ? Number(branchId) : null;

        this.load(() =>
        {
            this.open = !onlyIfAny || this.jobs.length > 0;
            this.cdr.detectChanges();
        });
    }

    close():
        void
    {
        this.open = false;
        this.cdr.detectChanges();
    }

    load(after?: () => void):
        void
    {
        this.loading = true;
        this.failed = false;
        this.cdr.detectChanges();

        this.ws.getStartQueue(this.center).subscribe(
        {
            next:queue =>
            {
                this.queue = queue;
                this.loading = false;
                this.cdr.detectChanges();

                after?.();
            },
            error:() =>
            {
                this.queue = null;
                this.loading = false;
                this.failed = true;
                this.cdr.detectChanges();

                after?.();
            }
        });
    }

    statusText(job: JobCardStart):
        string
    {
        return wsJobStatus(job.Status);
    }

    dateTime(value: string):
        string
    {
        return wsDateTime(value);
    }

    // the Assign Date of the job (not the moment of the entry)
    day(value: string):
        string
    {
        return wsDay(value);
    }

    //-----------------------------------------------------------
    // Change Bay (owner 2026-12-11) : a waiting job moves to another
    // bay of its service center. It is not started by this : Start
    // Now does that.
    //-----------------------------------------------------------

    moving:
        JobCardStart | null = null;

    get moveBays():
        { id: number | null; name: string; busy: string }[]
    {
        const job = this.moving;

        if (!job)
        {
            return [];
        }

        const bays =
            (this.queue?.BayOptions ?? [])
                .filter(x => !job.BranchId || x.BranchId === job.BranchId)
                .filter(x => x.Id !== job.WorkshopBayId)
                .map(x => ({ id:x.Id as number | null, name:x.Name, busy:x.Code ?? '' }));

        // free bays first
        bays.sort((a, b) => Number(!!a.busy) - Number(!!b.busy));

        return job.WorkshopBayId ? [...bays, { id:null, name:'Outside Bay', busy:'' }] : bays;
    }

    askMove(job: JobCardStart):
        void
    {
        this.moving = this.moving?.PublicId === job.PublicId ? null : job;
        this.cdr.detectChanges();
    }

    cancelMove():
        void
    {
        this.moving = null;
        this.cdr.detectChanges();
    }

    moveTo(bay: { id: number | null; name: string; busy: string }):
        void
    {
        const job = this.moving;

        if (!job || this.saving)
        {
            return;
        }

        this.confirmDialog.open(
            'Change Bay',
            `Move ${job.JobCardNo} from ${job.BayName || 'its bay'} to ${bay.name}?${bay.busy ? ' ' + bay.name + ' is busy with ' + bay.busy + ' : the job will wait for it.' : ''}`,
            () =>
            {
                this.saving = true;

                this.progress.show('Change Bay', `Moving ${job.JobCardNo} to ${bay.name}...`);

                this.ws.changeJobBay(job.PublicId, bay.id).subscribe(
                {
                    next:card =>
                        this.progress.finish(() =>
                        {
                            this.saving = false;
                            this.moving = null;

                            this.toast.success('Change Bay', `${card.JobCardNo} is in ${bay.name} now.`);

                            // the page reads its list again
                            this.started.emit(card);

                            this.load();
                        }),
                    error:error =>
                    {
                        this.saving = false;

                        this.progress.fail();

                        this.toast.error('Change Bay', error?.error?.message ?? 'The bay could not be changed.');

                        this.load();
                    }
                });
            },
            'Change Bay',
            'Cancel');
    }

    // Start Now : asked first
    start(job: JobCardStart):
        void
    {
        if (this.saving)
        {
            return;
        }

        this.confirmDialog.open(
            'Start Now',
            `Start the work of ${job.JobCardNo} now? ${job.TechnicianName || 'The technician'} takes it up${job.BayName ? ' (' + job.BayName + ')' : ''}; its time runs from now.`,
            () =>
            {
                this.saving = true;

                this.progress.show('Start', `Starting the work of ${job.JobCardNo}...`);

                this.ws.startJob(job.PublicId).subscribe(
                {
                    next:card =>
                        this.progress.finish(() =>
                        {
                            this.saving = false;

                            this.toast.success('Start', `${card.JobCardNo} : the work has started.`);

                            this.started.emit(card);

                            this.load();
                        }),
                    error:error =>
                    {
                        this.saving = false;

                        this.progress.fail();

                        this.toast.error('Start', error?.error?.message ?? 'The job could not be started.');

                        // somebody else may have started a job meanwhile
                        this.load();
                    }
                });
            },
            'Start Now',
            'Not Yet');
    }
}
