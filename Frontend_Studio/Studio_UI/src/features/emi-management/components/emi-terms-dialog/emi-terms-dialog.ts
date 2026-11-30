//===============================================================
// EMI Terms (pop-up of the Sales Invoice, In-House EMI)
//
// The terms of the company's own instalments, settled with the
// customer before the sale : the plan, the months and the down
// payment. The instalment, the interest and the schedule follow
// what is chosen (the same rule as the server : emiPlanRows).
//
// The plan's own rules (rate, penalty) are never changed here
// (owner 2026-11-25) : another rate is another EMI Plan.
//
// Apply gives the plan, the months and the agreed down payment
// back to the invoice; nothing is saved by the pop-up itself.
//===============================================================

import
{
    Component,
    EventEmitter,
    Input,
    OnChanges,
    Output,
    SimpleChanges,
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
    Router
}
from '@angular/router';

import { FormModalComponent } from '../../../../shared/components/utilities/form-modal/form-modal';
import { DropdownComponent } from '../../../../shared/components/controls/dropdown/dropdown';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';

import
{
    EmiPlan,
    EmiPlanRow,
    emiInterestText,
    emiPlanLeastDown,
    emiPlanMoney,
    emiPlanPenaltyText,
    emiPlanRows
}
from '../../models/emi-plans.model';

import
{
    packEmiPlanSchedule
}
from '../../print/emi-plan-schedule.print';

// What Apply gives back to the invoice
export interface EmiTermsResult
{
    PlanCode: string;
    Months: number;
    DownPayment: number;

    // 'Customer' / 'Company' (Sales Invoice - MB only; else 'Customer')
    RegistrationIn: string;
}

@Component(
{
    selector:'app-emi-terms-dialog',
    standalone:true,
    imports:
    [
        CommonModule,
        FormModalComponent,
        DropdownComponent,
        TextboxComponent
    ],
    templateUrl:'./emi-terms-dialog.html',
    styleUrl:'./emi-terms-dialog.css'
})
export class EmiTermsDialogComponent
implements OnChanges
{
    private readonly router = inject(Router);

    //===========================================================
    // Inputs / outputs
    //===========================================================

    @Input()
    opened =
        false;

    // The EMI plans (the inactive ones are left out, but the one
    // of the invoice)
    @Input()
    plans:
        EmiPlan[] = [];

    // What the invoice holds now
    @Input()
    planCode =
        '';

    @Input()
    months =
        0;

    // The invoice total and what is already taken on Checkout
    @Input()
    total =
        0;

    @Input()
    paid =
        0;

    // For the paper shown to the customer (may be empty)
    @Input()
    customerName =
        '';

    @Input()
    customerPhone =
        '';

    @Input()
    modelName =
        '';

    // Registration in the name of (owner 2026-11-26; Sales Invoice -
    // MB only) : 'Customer' - it waits until the EMI is paid;
    // 'Company' - it starts at once, and the registration is
    // mandatory on the invoice
    @Input()
    showRegistration =
        false;

    @Input()
    registrationIn =
        'Customer';

    // the invoice has its registration already
    @Input()
    hasRegistration =
        false;

    @Output()
    apply =
        new EventEmitter<EmiTermsResult>();

    @Output()
    closed =
        new EventEmitter<void>();

    //===========================================================
    // State
    //===========================================================

    code =
        '';

    monthCount =
        0;

    down =
        0;

    regIn =
        'Customer';

    readonly regInItems =
        [
            { label:'Customer (after the EMI is paid)', value:'Customer' },
            { label:'Company (registration starts now)', value:'Company' }
        ];

    get regInNote(): string
    {
        return this.regIn === 'Company'
            ? (this.hasRegistration
                ? 'The bike is registered in the name of the company now; it is transferred to the customer after the last installment. The registration is charged on the invoice.'
                : 'The bike is registered in the name of the company now. Add the registration on the invoice (Registration button) : the invoice cannot be saved without it.')
            : 'The registration waits until the EMI is fully paid.';
    }

    onRegIn(value: string | number | null): void
    {
        this.regIn = value === 'Company' ? 'Company' : 'Customer';
    }

    ngOnChanges(changes: SimpleChanges):
        void
    {
        // a fresh start every time the pop-up opens
        if (changes['opened'] && this.opened)
        {
            this.code = this.planCode || (this.planItems[0]?.value ?? '');
            this.regIn = this.showRegistration && this.registrationIn === 'Company' ? 'Company' : 'Customer';
            this.monthCount = this.months;
            this.fitMonths();
            this.down = Math.min(this.total, Math.max(this.leastDown, this.round2(this.paid)));
        }
    }

    //===========================================================
    // The plan
    //===========================================================

    get planItems(): { label: string; value: string }[]
    {
        return this.plans
            .filter(x => x.IsActive || x.Code === this.planCode)
            .map(x => ({ label:`${x.Code} - ${x.Name}`, value:x.Code }));
    }

    get plan(): EmiPlan | null
    {
        return this.plans.find(x => x.Code === this.code) ?? null;
    }

    get monthItems(): { label: string; value: number }[]
    {
        const plan = this.plan;

        const items: { label: string; value: number }[] = [];

        for (let m = plan?.MinMonths ?? 0; plan && m <= plan.MaxMonths; m++)
        {
            items.push({ label:`${m} months`, value:m });
        }

        return items;
    }

    private fitMonths():
        void
    {
        const plan = this.plan;

        if (plan && (this.monthCount < plan.MinMonths || this.monthCount > plan.MaxMonths))
        {
            this.monthCount = plan.MaxMonths;
        }
    }

    onPlan(value: any):
        void
    {
        this.code = String(value ?? '');

        this.fitMonths();

        // another plan : the down payment starts again at its least
        // (or what is already taken on Checkout, when that is more)
        this.down = Math.min(this.total, Math.max(this.leastDown, this.round2(this.paid)));
    }

    onMonths(value: any):
        void
    {
        this.monthCount = Math.round(Number(value) || 0);
    }

    onDown(value: any):
        void
    {
        const number =
            Number(String(value ?? '').replace(/,/g, ''));

        this.down =
            Number.isFinite(number) && number > 0 ? this.round2(number) : 0;
    }

    //===========================================================
    // The figures
    //===========================================================

    private round2(value: number): number
    {
        return Math.round((Number(value) || 0) * 100) / 100;
    }

    money(value: number): string
    {
        return emiPlanMoney(value);
    }

    get downBox(): string
    {
        return this.down > 0 ? this.down.toLocaleString('en-US', { maximumFractionDigits:2 }) : '';
    }

    get leastDown(): number
    {
        return this.round2(emiPlanLeastDown(this.plan, this.total));
    }

    get financed(): number
    {
        return Math.max(0, this.round2(this.total - this.down));
    }

    get rows(): EmiPlanRow[]
    {
        const plan = this.plan;

        return plan && !this.problem && !this.noTotal
            ? emiPlanRows(plan.InterestMethod, plan.InterestRate, this.financed, this.monthCount, plan)
            : [];
    }

    get interest(): number
    {
        return this.round2(this.rows.reduce((sum, x) => sum + x.Interest, 0));
    }

    get instalment(): number
    {
        return this.rows[0]?.Amount ?? 0;
    }

    get last(): number
    {
        const rows = this.rows;

        return rows.length > 0 ? rows[rows.length - 1].Amount : 0;
    }

    get lastDiffers(): boolean
    {
        return this.rows.length > 1 && this.last !== this.instalment;
    }

    // Down payment + every instalment
    get paysInAll(): number
    {
        return this.round2(this.down + this.financed + this.interest);
    }

    get interestNote(): string
    {
        return this.plan ? emiInterestText(this.plan) : '';
    }

    get penaltyNote(): string
    {
        const plan = this.plan;

        return !plan ? ''
            : plan.PenaltyType === 'None' ? 'No late penalty'
            : `Late penalty ${emiPlanPenaltyText(plan)}${plan.GraceDays > 0 ? `, after ${plan.GraceDays} day(s) of grace` : ''}`;
    }

    // The invoice has no items yet : no figures to show
    get noTotal(): boolean
    {
        return !(this.total > 0);
    }

    // What stops Apply ('' : nothing)
    get problem(): string
    {
        const plan = this.plan;

        if (!plan)
        {
            return 'Choose the EMI plan.';
        }

        if (!(this.monthCount > 0))
        {
            return 'Choose the months.';
        }

        // no items yet : the plan and the months can still be set
        if (this.noTotal)
        {
            return '';
        }

        if (this.down < this.leastDown)
        {
            return `This plan needs a down payment of Tk ${this.money(this.leastDown)} or more.`;
        }

        if (this.down >= this.total)
        {
            return 'Nothing is left to finance : the down payment must be less than the invoice total.';
        }

        return '';
    }

    //===========================================================
    // Actions
    //===========================================================

    // The schedule on paper (shared Print Engine), to show the
    // customer before the sale
    print():
        void
    {
        const plan = this.plan;

        if (!plan || this.problem || this.noTotal)
        {
            return;
        }

        const id =
            packEmiPlanSchedule(
            {
                Code:plan.Code,
                Name:plan.Name,
                Customer:this.customerName,
                Phone:this.customerPhone,
                Model:this.modelName,
                InterestMethod:plan.InterestMethod,
                InterestRate:plan.InterestRate,
                LumpBaseAmount:plan.LumpBaseAmount,
                LumpInterestAmount:plan.LumpInterestAmount,
                LumpBasis:plan.LumpBasis,
                Price:this.total,
                DownPayment:this.down,
                DownNote:'agreed with the customer',
                Months:this.monthCount,
                PenaltyType:plan.PenaltyType,
                PenaltyRecurring:!!plan.PenaltyRecurring,
                PenaltyValue:plan.PenaltyValue,
                GraceDays:plan.GraceDays,
                RebatePercent:plan.RebatePercent
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(['/print-viewer', 'emi-plan-schedule', id], { queryParams:{ doc:'all' } }));

        // Not "noopener" : the new tab keeps this session's login
        window.open(url, '_blank');
    }

    onApply():
        void
    {
        if (this.problem)
        {
            return;
        }

        this.apply.emit(
        {
            PlanCode:this.code,
            Months:this.monthCount,
            DownPayment:this.down,
            RegistrationIn:this.showRegistration ? this.regIn : 'Customer'
        });
    }

    onClosed():
        void
    {
        this.closed.emit();
    }
}
