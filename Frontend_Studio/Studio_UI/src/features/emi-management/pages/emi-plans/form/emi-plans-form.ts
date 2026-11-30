//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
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

import
{
    forkJoin,
    of
}
from 'rxjs';

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../shared/components/layout/page-canvas/page-canvas';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { TextboxComponent } from '../../../../../shared/components/controls/textbox/textbox';
import { DropdownComponent } from '../../../../../shared/components/controls/dropdown/dropdown';
import { ToggleSwitchComponent } from '../../../../../shared/components/controls/toggle-switch/toggle-switch';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogService } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ConfirmDialogComponent } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ProgressDialogComponent } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { HrProgressService } from '../../../../human-resource-manangement/services/hr-progress.service';

import
{
    EMI_DOWN_TYPES,
    EMI_INTEREST_METHODS,
    EMI_LUMP_BASIS,
    EMI_PENALTY_TYPES,
    EmiPlan,
    EmiPlanRow,
    emiInterestText,
    emiPlanInstalment,
    emiPlanLeastDown,
    emiPlanRows,
    emiTaka,
    emiPlanMoney,
    emiPlanNumber,
    emptyEmiPlan
}
from '../../../models/emi-plans.model';

import { packEmiPlanSchedule } from '../../../print/emi-plan-schedule.print';

import
{
    EmiPlanNext,
    EmiPlansService
}
from '../../../services/emi-plans.service';

type NumberField =
    'InterestRate' | 'LumpBaseAmount' | 'LumpInterestAmount' | 'MinMonths' | 'MaxMonths' | 'MinDownPaymentPercent' | 'MinDownPaymentAmount' | 'PenaltyValue' | 'GraceDays' | 'RebatePercent';

const WHOLE_FIELDS: NumberField[] =
    ['MinMonths', 'MaxMonths', 'GraceDays'];

//===============================================================
// EMI Plans Form (EMI Management > EMI Setup)
//
// Left : the plan (code, status, name, remarks) and, under it,
// how the plan is used.
// Right : the rules in their own card : interest, months and down
// payment, late penalty; and an example worked out on a price
// typed there.
//===============================================================

@Component(
{
    selector:'emi-plans-form',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageCanvasComponent,
        CommandCenterComponent,
        TextboxComponent,
        DropdownComponent,
        ToggleSwitchComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./emi-plans-form.html',
    styleUrl:'./emi-plans-form.css'
})
export class EmiPlansForm
implements OnInit
{
    private readonly service = inject(EmiPlansService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progressDialog = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);

    // The canvas keeps the height every page has; only the empty
    // footer strip goes (no scrolling, no blank band)
    readonly canvasConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:false,
        reserveFooterSpace:false,
        bodyScrollable:true,
        fixedHeight:true
    };

    readonly statusItems =
    [
        { label:'Active', value:true },
        { label:'Inactive', value:false }
    ];

    readonly methodItems = EMI_INTEREST_METHODS;
    readonly penaltyItems = EMI_PENALTY_TYPES;
    readonly downItems = EMI_DOWN_TYPES;
    readonly lumpBasisItems = EMI_LUMP_BASIS;

    mode:
        'add' | 'edit' | 'view' =
        'add';

    entityId =
        '';

    entity:
        EmiPlan =
        emptyEmiPlan();

    // The example : a price and the months (0 = the most months of
    // the plan)
    examplePrice =
        100000;

    exampleMonthsTyped =
        0;

    isSaving =
        false;

    hasChanges =
        false;

    loading =
        false;

    private initialJson =
        '';

    get isViewMode(): boolean
    {
        return this.mode === 'view';
    }

    get pageTitle(): string
    {
        return this.mode === 'add'
            ? 'EMI Plan'
            : this.mode === 'edit'
                ? 'Update EMI Plan'
                : 'View EMI Plan';
    }

    get saveButtonText(): string
    {
        return this.mode === 'edit' ? 'Update' : 'Save';
    }

    // Add : the code and the name follow the interest method
    // (EPF-001 "Plan 1 - Flat Rate"). A saved plan keeps its code,
    // so its method is locked.
    private nextByMethod:
        EmiPlanNext[] = [];

    // The name the page filled in itself ('' : the user typed one)
    private autoName =
        '';

    get isMethodLocked(): boolean
    {
        return this.isViewMode || this.mode === 'edit';
    }

    private applyNext(force: boolean):
        void
    {
        if (this.mode !== 'add')
        {
            return;
        }

        const next =
            this.nextByMethod.find(x => x.InterestMethod === this.entity.InterestMethod);

        if (!next)
        {
            return;
        }

        this.entity.Code = next.Code;

        // the name follows, unless the user typed his own
        if (force || !this.entity.Name.trim() || this.entity.Name === this.autoName)
        {
            this.entity.Name = next.Name;
            this.autoName = next.Name;
        }
    }

    get hasInterest(): boolean
    {
        return this.entity.InterestMethod !== 'None';
    }

    // Lump sum : a fixed Tk a month for each base amount
    get isLump(): boolean
    {
        return this.entity.InterestMethod === 'LumpSum';
    }

    // Beside "Interest" in the example and on the schedule
    get interestNote(): string
    {
        return emiInterestText(this.entity);
    }

    // 100,000 in a box ('' when nothing is typed)
    lumpBox(value: number): string
    {
        return value > 0 ? value.toLocaleString('en-US', { maximumFractionDigits:2 }) : '';
    }

    get isDownFixed(): boolean
    {
        return this.entity.DownPaymentType === 'Fixed';
    }

    // Beside "Down payment" in the example
    get exampleDownNote(): string
    {
        return this.isDownFixed
            ? 'fixed by the plan'
            : `${this.number(this.entity.MinDownPaymentPercent)}% of the price`;
    }

    get hasPenalty(): boolean
    {
        return this.entity.PenaltyType !== 'None';
    }

    get penaltyLabel(): string
    {
        return this.entity.PenaltyType === 'Percent' ? 'Penalty (% a month)'
            : this.entity.PenaltyRecurring ? 'Penalty (Tk each month late)'
            : 'Penalty (Tk each late installment)';
    }

    // Under the title "Late Penalty"
    get penaltyFormula(): string
    {
        return this.entity.PenaltyType === 'Fixed' && this.entity.PenaltyRecurring
            ? 'Added for every month an installment stays late : every 30 days is a month, the grace days of the running month are free'
            : 'Added to an installment that is paid late';
    }

    // Recurring (owner 2026-11-29) : only with a fixed penalty
    onRecurring(value: any):
        void
    {
        this.entity.PenaltyRecurring = !!value;

        this.changed();
    }

    // The interest, in words
    get interestFormula(): string
    {
        return this.entity.InterestMethod === 'Flat' ? 'On the whole financed amount, for the whole time'
            : this.entity.InterestMethod === 'Reducing' ? 'Only on what is still unpaid each month'
            : !this.isLump ? 'The financed amount is only divided into installments'
            : this.entity.LumpBasis === 'FullSlab' ? 'A fixed Tk a month for each base amount; a part of a base counts as a full base'
            : 'A fixed Tk a month for each base amount, in proportion to the financed amount';
    }

    //-----------------------------------------------------------
    // The example
    //-----------------------------------------------------------

    // The price box : 100,000 (with commas)
    get examplePriceInput(): string
    {
        return this.examplePrice > 0
            ? this.examplePrice.toLocaleString('en-US', { maximumFractionDigits:2 })
            : '';
    }

    get exampleMonths(): number
    {
        const e = this.entity;

        const months = this.exampleMonthsTyped || e.MaxMonths;

        return Math.min(Math.max(months, e.MinMonths || 1), e.MaxMonths || months);
    }

    private get exampleDown(): number
    {
        return Math.min(this.examplePrice, emiPlanLeastDown(this.entity, this.examplePrice));
    }

    private get exampleFinanced(): number
    {
        return Math.max(0, this.examplePrice - this.exampleDown);
    }

    private get exampleResult(): { instalment: number; interest: number; last: number }
    {
        return emiPlanInstalment(this.entity.InterestMethod, this.entity.InterestRate, this.exampleFinanced, this.exampleMonths, this.entity);
    }

    get exampleDownText(): string
    {
        return this.money(this.exampleDown);
    }

    get exampleFinancedText(): string
    {
        return this.money(this.exampleFinanced);
    }

    get exampleInterestText(): string
    {
        return this.money(this.exampleResult.interest);
    }

    get exampleInstalmentText(): string
    {
        return this.money(this.exampleResult.instalment);
    }

    //-----------------------------------------------------------
    // The amortization schedule of the example (pop-up; nothing of
    // it is saved)
    //-----------------------------------------------------------

    scheduleOpen =
        false;

    scheduleRows:
        EmiPlanRow[] = [];

    scheduleTotals =
        { principal:0, interest:0, amount:0 };

    get scheduleNote(): string
    {
        return `Tk ${this.money(this.exampleFinanced)} financed in ${this.exampleMonths} months, ${this.interestNote}`;
    }

    // Flat rate 10% a year : 8,000.00
    get scheduleInterestText(): string
    {
        return this.hasInterest
            ? `${this.money(this.scheduleTotals.interest)}  (${this.isLump ? 'Fixed interest' : `${this.entity.InterestMethod} ${this.number(this.entity.InterestRate)}%`})`
            : 'No interest';
    }

    openSchedule():
        void
    {
        const rows =
            emiPlanRows(this.entity.InterestMethod, this.entity.InterestRate, this.exampleFinanced, this.exampleMonths, this.entity);

        if (rows.length === 0)
        {
            this.toast.error('Schedule', 'Type a price and the months in the preview first (the price must be more than the down payment).');

            return;
        }

        const sum =
            (pick: (row: EmiPlanRow) => number): number =>
                Math.round(rows.reduce((total, row) => total + pick(row), 0) * 100) / 100;

        this.scheduleRows = rows;

        this.scheduleTotals =
        {
            principal:sum(x => x.Principal),
            interest:sum(x => x.Interest),
            amount:sum(x => x.Amount)
        };

        this.scheduleOpen = true;

        this.cdr.detectChanges();
    }

    // The schedule with the plan's particulars on paper (shared
    // Print Engine), to show the customer before the sale
    printSchedule():
        void
    {
        const e = this.entity;

        const id =
            packEmiPlanSchedule(
            {
                Code:e.Code,
                Name:e.Name,
                InterestMethod:e.InterestMethod,
                InterestRate:e.InterestRate,
                LumpBaseAmount:e.LumpBaseAmount,
                LumpInterestAmount:e.LumpInterestAmount,
                LumpBasis:e.LumpBasis,
                Price:this.examplePrice,
                DownPayment:this.examplePrice - this.exampleFinanced,
                DownNote:this.exampleDownNote,
                Months:this.exampleMonths,
                PenaltyType:e.PenaltyType,
                PenaltyRecurring:!!e.PenaltyRecurring,
                PenaltyValue:e.PenaltyValue,
                GraceDays:e.GraceDays,
                RebatePercent:e.RebatePercent
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(['/print-viewer', 'emi-plan-schedule', id], { queryParams:{ doc:'all' } }));

        // Not "noopener" : the new tab keeps this session's login
        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print Failed', 'The browser blocked the new tab. Allow pop-ups for this site.');
        }
    }

    closeSchedule():
        void
    {
        this.scheduleOpen = false;

        this.cdr.detectChanges();
    }

    // The last instalment, when it is lower than the others
    get exampleLastDiffers(): boolean
    {
        const r = this.exampleResult;

        return this.exampleMonths > 1 && r.last !== r.instalment;
    }

    get exampleLastText(): string
    {
        return this.money(this.exampleResult.last);
    }

    get exampleTotalText(): string
    {
        // (no interest : the last instalment is what is left)
        return this.money(this.exampleDown + this.exampleFinanced + this.exampleResult.interest);
    }

    // One late instalment, 30 days after the grace days
    get examplePenaltyText(): string
    {
        const e = this.entity;

        return this.money(
            e.PenaltyType === 'Fixed' ? emiTaka(e.PenaltyValue)
            : e.PenaltyType === 'Percent' ? emiTaka(this.exampleResult.instalment * e.PenaltyValue / 100)
            : 0);
    }

    money(value: number): string
    {
        return emiPlanMoney(value);
    }

    number(value: number): string
    {
        return emiPlanNumber(value);
    }


    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/') ? 'view' : url.includes('/edit/') ? 'edit' : 'add';

        this.entityId =
            this.route.snapshot.paramMap.get('id') ?? '';

        this.loading = true;

        forkJoin(
        {
            next:this.entityId ? of([] as EmiPlanNext[]) : this.service.getNext(),
            plan:this.entityId ? this.service.getById(this.entityId) : of(null)
        })
        .subscribe(
        {
            next:({ next, plan }) =>
            {
                if (plan)
                {
                    this.entity = plan;
                }
                else
                {
                    this.nextByMethod = next;
                    this.applyNext(true);
                }

                this.loading = false;
                this.setInitialState();
            },

            error:error =>
            {
                this.loading = false;
                this.toast.error('Error', error?.error?.message ?? 'The EMI plan could not be loaded.');
                this.cdr.detectChanges();
            }
        });
    }

    private setInitialState():
        void
    {
        this.initialJson = JSON.stringify(this.entity);
        this.hasChanges = false;
        this.cdr.detectChanges();
    }

    changed():
        void
    {
        this.hasChanges = JSON.stringify(this.entity) !== this.initialJson;
        this.cdr.detectChanges();
    }


    //===========================================================
    // Fields
    //===========================================================

    onText(field: 'Name' | 'Remarks', value: any):
        void
    {
        this.entity[field] = String(value ?? '');
        this.changed();
    }

    onStatus(value: any):
        void
    {
        this.entity.IsActive = value === true || value === 'true';
        this.changed();
    }

    onSelect(field: 'InterestMethod' | 'PenaltyType' | 'DownPaymentType' | 'LumpBasis', value: any):
        void
    {
        this.entity[field] = String(value ?? '');

        if (field === 'InterestMethod')
        {
            this.applyNext(false);
        }

        // percent OR fixed, never both
        if (this.isDownFixed)
        {
            this.entity.MinDownPaymentPercent = 0;
        }
        else
        {
            this.entity.MinDownPaymentAmount = 0;
        }

        if (!this.hasInterest)
        {
            this.entity.InterestRate = 0;
            this.entity.RebatePercent = 100;
        }

        // a rate OR a lump sum, never both
        if (this.isLump)
        {
            this.entity.InterestRate = 0;
        }
        else
        {
            this.entity.LumpBaseAmount = 0;
            this.entity.LumpInterestAmount = 0;
            this.entity.LumpBasis = 'Proportionate';
        }

        if (!this.hasPenalty)
        {
            this.entity.PenaltyValue = 0;
            this.entity.GraceDays = 0;
        }

        if (this.entity.PenaltyType !== 'Fixed')
        {
            this.entity.PenaltyRecurring = false;
        }

        this.changed();
    }

    onNumber(field: NumberField, value: any):
        void
    {
        const number =
            Number(String(value ?? '').replace(/,/g, ''));

        const clean =
            Number.isFinite(number) && number > 0 ? number : 0;

        this.entity[field] =
            WHOLE_FIELDS.includes(field) ? Math.round(clean)
            : field === 'InterestRate' ? Math.round(clean * 1000) / 1000
            : Math.round(clean * 100) / 100;

        this.changed();
    }

    onExample(field: 'examplePrice' | 'exampleMonthsTyped', event: Event):
        void
    {
        const number =
            Number(String((event.target as HTMLInputElement).value ?? '').replace(/,/g, ''));

        const clean =
            Number.isFinite(number) && number > 0 ? number : 0;

        this[field] = field === 'exampleMonthsTyped' ? Math.round(clean) : clean;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Save / Clear / Back
    //===========================================================

    private validate():
        string
    {
        const e =
            this.entity;

        if (!e.Name.trim())
        {
            return 'Type the plan name.';
        }

        if (this.hasInterest && !this.isLump && !(e.InterestRate > 0 && e.InterestRate <= 100))
        {
            return 'The interest rate must be more than 0 and no more than 100 percent a year (or choose No interest).';
        }

        if (this.isLump && !(e.LumpBaseAmount > 0))
        {
            return 'Type the base amount (Tk) of the fixed interest.';
        }

        if (this.isLump && !(e.LumpInterestAmount > 0))
        {
            return 'Type the interest (Tk a month) of one base amount.';
        }

        if (this.isLump && e.LumpInterestAmount >= e.LumpBaseAmount)
        {
            return 'The interest of a month must be less than the base amount.';
        }

        if (e.MinMonths < 1 || e.MaxMonths > 120 || e.MinMonths > e.MaxMonths)
        {
            return 'The months must be 1 to 120, and the least cannot be more than the most.';
        }

        if (!this.isDownFixed && (e.MinDownPaymentPercent < 0 || e.MinDownPaymentPercent >= 100))
        {
            return 'The least down payment must be under 100 percent.';
        }

        if (this.isDownFixed && e.MinDownPaymentAmount < 0)
        {
            return 'The least down payment (Tk) cannot be less than 0.';
        }

        if (this.hasPenalty && !(e.PenaltyValue > 0))
        {
            return e.PenaltyType === 'Fixed'
                ? 'Type the penalty (Tk for each late installment).'
                : 'Type the penalty (percent a month).';
        }

        if (e.PenaltyType === 'Percent' && e.PenaltyValue > 100)
        {
            return 'The penalty cannot be more than 100 percent a month.';
        }

        if (this.hasPenalty && e.GraceDays > 90)
        {
            return 'The grace days must be 0 to 90.';
        }

        if (this.hasInterest && e.RebatePercent > 100)
        {
            return 'The early closing rebate must be 0 to 100 percent.';
        }

        return '';
    }

    onSave():
        void
    {
        if (this.isSaving || this.isViewMode)
        {
            return;
        }

        const problem =
            this.validate();

        if (problem)
        {
            this.toast.error('Validation', problem);
            return;
        }

        this.isSaving = true;
        this.progressDialog.show('Saving', 'Saving the EMI plan...', false);

        const done =
            (message: string) =>
            {
                this.progressDialog.finish(() =>
                {
                    this.isSaving = false;
                    this.setInitialState();
                    this.toast.success('Success', message);
                    this.goToList();
                });
            };

        const fail =
            (error: any) =>
            {
                this.progressDialog.fail();
                this.isSaving = false;
                this.toast.error('Error', error?.error?.message ?? 'The EMI plan could not be saved.');
                this.cdr.detectChanges();
            };

        if (this.mode === 'edit')
        {
            this.service
                .update(this.entityId, this.entity)
                .subscribe({ next:() => done(`${this.entity.Code} updated.`), error:fail });
        }
        else
        {
            this.service
                .create(this.entity)
                .subscribe({ next:p => done(`${p.Code} created.`), error:fail });
        }
    }

    onClear():
        void
    {
        if (this.isViewMode)
        {
            return;
        }

        this.confirmDialog.open(
            'Clear Form',
            'Clear every field of the form?',
            () =>
            {
                const kept = this.entity;

                this.entity = emptyEmiPlan();
                this.entity.Code = kept.Code;
                this.entity.PublicId = kept.PublicId;
                this.entity.EmiPlanId = kept.EmiPlanId;

                // a saved plan keeps its method; a new one is Flat
                // again, with its code and name
                if (this.mode === 'add')
                {
                    this.applyNext(true);
                }
                else
                {
                    this.entity.InterestMethod = kept.InterestMethod;
                }

                this.changed();
            },
            'Clear',
            'Cancel',
            'primary');
    }

    private goToList():
        void
    {
        void this.router.navigate(['/emi-management/emi-setup/emi-plans/list']);
    }

    onBackToList():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        if (!this.hasChanges || this.isViewMode)
        {
            this.goToList();
            return;
        }

        this.confirmDialog.open(
            'Cancel Changes',
            'Any unsaved changes will be lost. Do you want to leave this page?',
            () => this.goToList(),
            'Leave',
            'Stay',
            'primary');
    }
}
