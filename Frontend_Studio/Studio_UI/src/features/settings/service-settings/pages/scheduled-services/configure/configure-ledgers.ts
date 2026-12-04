//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    OnDestroy,
    ChangeDetectorRef,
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

//===============================================================
// Shared Components
//===============================================================

import
{
    PageHeaderComponent
}
from '../../../../../../shared/components/layout/page-header/page-header';

import
{
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    WorkspaceArtComponent
}
from '../../../../../../shared/components/layout/workspace-art/workspace-art';

import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    ToastComponent
}
from '../../../../../../shared/components/utilities/toast/toast';

import
{
    ToastService
}
from '../../../../../../shared/components/utilities/toast/toast.service';

import
{
    ConfirmDialogService
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    ConfirmDialogComponent
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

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

//===============================================================
// Models / Services
//===============================================================

import
{
    ScheduledService
}
from '../../../models/scheduled-services.model';

import
{
    ScheduledServicesService
}
from '../../../services/scheduled-services.service';

//===============================================================
// Component
//
// CONFIGURE LEDGERS (owner 2026-12-04).
//
// Opened from the Scheduled Services list. A brand is picked and
// added; the page shows the ledgers that will be made for it (one
// income ledger per scheduled service that has none yet). Save
// (command center) makes them : Service Code + Income Ledger.
// The amounts are set on the Service Policy, not here.
//===============================================================

interface LedgerRow
extends ScheduledService
{
    AmountText:
        string;

    // false : no amount on the Service Policy, Save skips it
    CanCreate:
        boolean;

    // The codes Save will give (from the server, nothing saved)
    NewServiceCode:
        string;

    NewLedgerCode:
        string;
}

interface AddedBrand
{
    id:
        number;

    name:
        string;

    count:
        number;
}

@Component(
{
    selector:'configure-ledgers',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        CommandCenterComponent,
        PageCanvasComponent,
        WorkspaceArtComponent,
        SearchDropdownComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./configure-ledgers.html',

    styleUrls:
    [
        './configure-ledgers.css'
    ]
})

export class ConfigureLedgers
implements OnInit, OnDestroy
{
    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly scheduledServiceService =
        inject(ScheduledServicesService);

    private readonly toast =
        inject(ToastService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly progressDialog =
        inject(ProgressDialogService);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    private readonly cdr =
        inject(ChangeDetectorRef);

    //===========================================================
    // State
    //===========================================================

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

    isLoading:
        boolean =
        false;

    isSaving:
        boolean =
        false;

    // Every scheduled service that has no ledger yet
    private pending:
        LedgerRow[] =
        [];

    selectedBrandId:
        number | null =
        null;

    // The brands added with the Add button, in that order
    private addedIds:
        number[] =
        [];

    // Rebuilt by rebuild() : the template reads plain fields
    brandItems:
        any[] =
        [];

    addedBrands:
        AddedBrand[] =
        [];

    rows:
        LedgerRow[] =
        [];

    createCount:
        number =
        0;

    skipCount:
        number =
        0;

    brandSummary:
        string =
        '';

    // Why a brand cannot be done (e.g. no Scheduled Services sub
    // category); shown on its rows
    previewProblem:
        string =
        '';

    private previewSeq:
        number =
        0;

    get emptyTitle():
        string
    {
        return this.isLoading
            ? 'Loading...'
            : !this.pending.length
                ? 'Nothing to configure'
                : 'No brand added yet';
    }

    get emptyText():
        string
    {
        return this.isLoading
            ? ''
            : !this.pending.length
                ? 'Every scheduled service already has its ledger.'
                : 'Pick a brand above and press Add. Its ledgers come here.';
    }

    //===========================================================
    // What the page shows
    //===========================================================

    private ofBrand
    (
        id:
            number
    ):
        LedgerRow[]
    {
        return this.pending.filter(
            row =>
                Number(row.BrandManagementId) === id
        );
    }

    private rebuild():
        void
    {
        // Brands that still have pending services and are not added
        const brands =
            new Map<number, string>();

        this.pending.forEach(
            row =>
                brands.set(
                    Number(row.BrandManagementId),
                    row.BrandName
                )
        );

        this.brandItems =
            [...brands.entries()]
                .filter(
                    ([id]) =>
                        !this.addedIds.includes(id)
                )
                .map(
                    ([id, name]) =>
                    ({
                        label:
                            name,

                        value:
                            id
                    })
                )
                .sort(
                    (a, b) =>
                        a.label.localeCompare(b.label)
                );

        this.addedBrands =
            this.addedIds.map(
                id =>
                {
                    const own =
                        this.ofBrand(id);

                    return {
                        id,
                        name:
                            own[0]?.BrandName ?? '',
                        count:
                            own.length
                    };
                }
            );

        // The ledgers of the added brands
        this.rows =
            this.addedIds.flatMap(
                id =>
                    this.ofBrand(id)
            );

        this.createCount =
            this.rows.filter(row => row.CanCreate).length;

        this.skipCount =
            this.rows.length - this.createCount;

        this.brandSummary =
            this.addedBrands
                .map(brand => brand.name)
                .join(', ');

        this.cdr.detectChanges();
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        this.load();
    }

    ngOnDestroy():
        void
    {
        this.stopProgressTimer();

        this.progressDialog.close();
    }

    //===========================================================
    // Progress dialog on Save (owner 2026-12-05) : the bar moves
    // while the server works, fills on success, then closes
    //===========================================================

    private progressTimer:
        any =
        null;

    private progressValue:
        number =
        0;

    private progressStartedAt:
        number =
        0;

    private startProgress
    (
        title:
            string,

        message:
            string
    ):
        void
    {
        this.stopProgressTimer();

        this.progressValue =
            0;

        this.progressStartedAt =
            Date.now();

        this.progressDialog.show(
            title,
            message,
            false
        );

        this.progressTimer =
            setInterval(
                () =>
                {
                    // eases towards 90 until the server answers
                    this.progressValue =
                        Math.min(
                            90,
                            this.progressValue
                            +
                            Math.max(0.4, (90 - this.progressValue) * 0.08)
                        );

                    this.progressDialog.update(
                        Math.round(this.progressValue)
                    );
                },
                80
            );

        this.cdr.detectChanges();
    }

    private stopProgressTimer():
        void
    {
        if
        (
            this.progressTimer !== null
        )
        {
            clearInterval(
                this.progressTimer
            );

            this.progressTimer =
                null;
        }
    }

    // Shown for at least 900 ms, so it never only flashes
    private finishProgress
    (
        message:
            string,

        done:
            () => void
    ):
        void
    {
        const wait =
            Math.max(
                0,
                900 - (Date.now() - this.progressStartedAt)
            );

        setTimeout(
            () =>
            {
                this.stopProgressTimer();

                if
                (
                    message
                )
                {
                    this.progressDialog.update(
                        100,
                        message
                    );
                }

                setTimeout(
                    () =>
                    {
                        this.progressDialog.close();

                        done();
                    },
                    message
                        ? 500
                        : 0
                );
            },
            wait
        );
    }

    private load():
        void
    {
        this.isLoading =
            true;

        this.scheduledServiceService
            .getAll()
            .subscribe(
            {
                next:
                    response =>
                    {
                        this.pending =
                            (response ?? [])
                                .filter(
                                    (item: any) =>
                                        item.InPolicy !== false
                                        &&
                                        (
                                            !item.IsConfigured
                                            ||
                                            !item.IncomeLedgerCode
                                        )
                                )
                                .map(
                                    (item: any) =>
                                    {
                                        const amount =
                                            Number(
                                                item.ServiceType === 'Paid'
                                                    ? item.CustomerCharge
                                                    : item.BrandReimbursement
                                            )
                                            ||
                                            0;

                                        return {
                                            ...item,

                                            AmountText:
                                                amount > 0
                                                    ? amount.toFixed(2)
                                                    : '-',

                                            CanCreate:
                                                amount > 0,

                                            NewServiceCode:
                                                '',

                                            NewLedgerCode:
                                                ''
                                        } as LedgerRow;
                                    }
                                );

                        // a brand that is done leaves the page
                        this.addedIds =
                            this.addedIds.filter(
                                id =>
                                    this.ofBrand(id).length > 0
                            );

                        this.isLoading =
                            false;

                        this.rebuild();

                        this.loadCodes();
                    },

                error:
                    () =>
                    {
                        this.isLoading =
                            false;

                        this.toast.error(
                            'Configure Ledgers',
                            'The scheduled services could not be loaded.'
                        );

                        this.cdr.detectChanges();
                    }
            });
    }

    //===========================================================
    // Brand : pick, Add, remove
    //===========================================================

    onBrandChange
    (
        value:
            any
    ):
        void
    {
        this.selectedBrandId =
            Number(value) > 0
                ? Number(value)
                : null;

        this.cdr.detectChanges();
    }

    addBrand():
        void
    {
        if
        (
            !this.selectedBrandId
            ||
            this.addedIds.includes(this.selectedBrandId)
        )
        {
            return;
        }

        this.addedIds =
        [
            ...this.addedIds,
            this.selectedBrandId
        ];

        this.selectedBrandId =
            null;

        this.rebuild();

        this.loadCodes();
    }

    // The Service Code and Ledger Code each row will get : asked
    // from the server for the added brands (nothing is saved)
    private loadCodes():
        void
    {
        const seq =
            ++this.previewSeq;

        this.pending.forEach(
            row =>
            {
                row.NewServiceCode =
                    '';

                row.NewLedgerCode =
                    '';
            }
        );

        this.previewProblem =
            '';

        if
        (
            !this.addedIds.length
        )
        {
            this.cdr.detectChanges();

            return;
        }

        this.scheduledServiceService
            .createLedgers(
                [...this.addedIds],
                true
            )
            .subscribe(
            {
                next:
                    result =>
                    {
                        if
                        (
                            seq !== this.previewSeq
                        )
                        {
                            return;
                        }

                        const codes =
                            new Map(
                                result.Rows.map(
                                    row =>
                                        [row.PublicId.toLowerCase(), row] as const
                                )
                            );

                        this.pending.forEach(
                            row =>
                            {
                                const found =
                                    codes.get(
                                        String(row.PublicId ?? '').toLowerCase()
                                    );

                                row.NewServiceCode =
                                    found?.ServiceCode ?? '';

                                row.NewLedgerCode =
                                    found?.IncomeLedgerCode ?? '';
                            }
                        );

                        this.previewProblem =
                            result.Skipped
                                .filter(
                                    text =>
                                        !text.includes('no amount on the Service Policy')
                                )
                                .join(' ');

                        this.cdr.detectChanges();
                    },

                error:
                    () =>
                    {
                        if
                        (
                            seq === this.previewSeq
                        )
                        {
                            this.previewProblem =
                                'The codes could not be read.';

                            this.cdr.detectChanges();
                        }
                    }
            });
    }

    removeBrand
    (
        id:
            number
    ):
        void
    {
        this.addedIds =
            this.addedIds.filter(
                value =>
                    value !== id
            );

        this.rebuild();

        this.loadCodes();
    }

    //===========================================================
    // Clear / Back
    //===========================================================

    onClear():
        void
    {
        if
        (
            this.isSaving
        )
        {
            return;
        }

        this.addedIds =
            [];

        this.selectedBrandId =
            null;

        this.rebuild();
    }

    onBackToList():
        void
    {
        void this.router.navigate
        (
            [
                'list'
            ],
            {
                relativeTo:
                    this.route.parent
            }
        );
    }

    //===========================================================
    // Save : make the ledgers of the added brands
    //===========================================================

    onSave():
        void
    {
        if
        (
            this.isSaving
        )
        {
            return;
        }

        if
        (
            !this.addedIds.length
        )
        {
            this.toast.error(
                'Validation',
                'Pick a brand and press Add first.'
            );

            return;
        }

        if
        (
            !this.createCount
        )
        {
            this.toast.error(
                'Validation',
                'No ledger can be created : these services have no amount on the Service Policy.'
            );

            return;
        }

        this.confirmDialog.open(
            'Configure Ledgers',
            `Create ${this.createCount} income ledger(s) for ${this.brandSummary}?`,
            () =>
                setTimeout(
                    () =>
                        this.runSave()
                ),
            'Yes',
            'Cancel',
            'primary'
        );
    }

    private runSave():
        void
    {
        this.isSaving =
            true;

        const hadNoAmount =
            this.skipCount > 0;

        this.startProgress(
            'Configuring Ledgers',
            `Creating ${this.createCount} income ledger(s) for ${this.brandSummary}...`
        );

        this.scheduledServiceService
            .createLedgers(
                [...this.addedIds]
            )
            .subscribe(
            {
                next:
                    result =>
                    this.finishProgress(
                    result.Created > 0
                        ? `${result.Created} ledger(s) created.`
                        : '',
                    () =>
                    {
                        this.isSaving =
                            false;

                        if
                        (
                            result.Created > 0
                        )
                        {
                            this.toast.success(
                                'Configure Ledgers',
                                `${result.Created} ledger(s) created.`
                            );
                        }

                        // rows without an amount are shown already;
                        // anything else is said
                        const problems =
                            result.Skipped.filter(
                                text =>
                                    !text.includes('no amount on the Service Policy')
                            );

                        if
                        (
                            problems.length
                        )
                        {
                            this.toast.error(
                                'Not Created',
                                problems.slice(0, 3).join(' ')
                            );
                        }

                        if
                        (
                            result.Created > 0
                            &&
                            !problems.length
                            &&
                            !hadNoAmount
                        )
                        {
                            // all done : back to the list
                            setTimeout(
                                () =>
                                    this.onBackToList(),
                                900
                            );

                            return;
                        }

                        this.load();
                    }),

                error:
                    error =>
                    this.finishProgress(
                    '',
                    () =>
                    {
                        this.isSaving =
                            false;

                        this.toast.error(
                            'Configure Ledgers',
                            typeof error?.error === 'string'
                                ? error.error
                                : error?.error?.message
                                  ??
                                  'The ledgers could not be created.'
                        );

                        this.cdr.detectChanges();
                    })
            });
    }
}
