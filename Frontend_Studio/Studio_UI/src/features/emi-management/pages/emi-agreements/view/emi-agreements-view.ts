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

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../shared/components/layout/page-canvas/page-canvas';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { TextboxComponent } from '../../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../../shared/components/controls/datepicker/datepicker';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    EmiAgreement,
    EmiAgreementInstalment,
    emiAgreementDate,
    emiAgreementMoney
}
from '../../../models/emi-agreements.model';

import
{
    emiInterestText,
    emiPlanInstalment
}
from '../../../models/emi-plans.model';

import
{
    emiClaimToDate,
    emiClaimToText
}
from '../../../models/emi-claim-sheets.model';

import
{
    EmiAgreementsService
}
from '../../../services/emi-agreements.service';

import
{
    openEmiAgreementPrint
}
from '../../../print/emi-agreement.print';

//===============================================================
// EMI Agreement View (EMI Management > In-House EMI)
//
// Left : the agreement (customer, invoice, plan and its rules,
// the figures). Right : the instalments, one row a month, with
// what is paid and what is late.
//
// A running agreement : Collect and Close Early open EMI
// Collections with the agreement chosen; Reschedule (pop-up) puts
// what is unpaid on new instalments.
//===============================================================

@Component(
{
    selector:'emi-agreements-view',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageCanvasComponent,
        CommandCenterComponent,
        TextboxComponent,
        DatepickerComponent,
        ToastComponent
    ],
    templateUrl:'./emi-agreements-view.html',
    styleUrl:'./emi-agreements-view.css'
})
export class EmiAgreementsView
implements OnInit
{
    private readonly service = inject(EmiAgreementsService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);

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

    loading =
        true;

    agreement:
        EmiAgreement | null = null;

    get interestText(): string
    {
        const a = this.agreement;

        return a ? emiInterestText(a) : '';
    }

    get penaltyText(): string
    {
        const a = this.agreement;

        if (!a || a.PenaltyType === 'None')
        {
            return 'No penalty';
        }

        const rule =
            a.PenaltyType === 'Fixed' && a.PenaltyRecurring ? `Tk ${this.money(a.PenaltyValue)} every month an installment is late`
                : a.PenaltyType === 'Fixed' ? `Tk ${this.money(a.PenaltyValue)} each late installment`
                : `${a.PenaltyValue}% of the unpaid installment for every started 30 days`;

        return a.GraceDays > 0 ? `${rule}, after ${a.GraceDays} days` : rule;
    }

    //===========================================================
    // The look (2026-11-25) : how far the agreement is paid, where
    // the money stands, the colour of each instalment
    //===========================================================

    // Collected of what the instalments come to (0 to 100)
    get paidPercent(): number
    {
        const a = this.agreement;

        if (!a || !(a.TotalPayable > 0))
        {
            return 0;
        }

        return Math.max(0, Math.min(100, Math.floor((a.Paid / a.TotalPayable) * 100)));
    }

    // The ring : the collected part of a circle of radius 34
    get ringDash(): string
    {
        const round = 2 * Math.PI * 34;

        return `${(round * this.paidPercent / 100).toFixed(2)} ${round.toFixed(2)}`;
    }

    // Not due yet : the balance without what is overdue
    get restAmount(): number
    {
        const a = this.agreement;

        return a ? Math.max(0, a.TotalPayable - a.Paid - a.OverdueAmount - a.InterestRebated) : 0;
    }

    // paid / part / late / off / due
    tone(row: EmiAgreementInstalment): string
    {
        return row.Status === 'Paid' ? 'paid'
            : row.Status === 'Cancelled' ? 'off'
            : row.DaysLate > 0 || row.Status === 'Overdue' ? 'late'
            : row.Status === 'Partly Paid' ? 'part'
            : 'due';
    }

    // The foot of the instalments
    get totals(): { Principal: number; Interest: number; Amount: number; Paid: number; Balance: number; Penalty: number }
    {
        const sum =
            { Principal:0, Interest:0, Amount:0, Paid:0, Balance:0, Penalty:0 };

        for (const row of this.agreement?.Instalments ?? [])
        {
            sum.Principal += row.Principal;
            sum.Interest += row.Interest;
            sum.Amount += row.Amount;
            sum.Paid += row.Paid;
            sum.Balance += row.Balance;
            sum.Penalty += row.PenaltyDue;
        }

        return sum;
    }

    money(value: number): string
    {
        return emiAgreementMoney(value);
    }

    date(value: string): string
    {
        return emiAgreementDate(value);
    }

    ngOnInit():
        void
    {
        this.load();
    }

    private load():
        void
    {
        const id =
            this.route.snapshot.paramMap.get('id') ?? '';

        this.service
            .getById(id)
            .subscribe(
            {
                next:agreement =>
                {
                    this.agreement = agreement;
                    this.loading = false;
                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The EMI agreement could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    // Running (Active / Overdue) : instalments can be collected
    get canCollect(): boolean
    {
        return !!this.agreement && (this.agreement.Status === 'Active' || this.agreement.Status === 'Overdue');
    }

    // The agreement on paper (shared Print Engine)
    print():
        void
    {
        if (!this.agreement)
        {
            return;
        }

        const problem =
            openEmiAgreementPrint(this.router, this.agreement.PublicId);

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    // EMI Collections, with this agreement chosen
    collect():
        void
    {
        if (this.agreement)
        {
            void this.router.navigate(
                ['/emi-management/in-house-emi/emi-collections/add'],
                { queryParams:{ agreement:this.agreement.PublicId } });
        }
    }

    // EMI Collections, Close Early, with this agreement chosen
    closeEarly():
        void
    {
        if (this.agreement)
        {
            void this.router.navigate(
                ['/emi-management/in-house-emi/emi-collections/add'],
                { queryParams:{ agreement:this.agreement.PublicId, close:1 } });
        }
    }

    //===========================================================
    // Reschedule (pop-up) : what is unpaid goes on new
    // instalments
    //===========================================================

    readonly asDate = emiClaimToDate;

    rescheduleOpen =
        false;

    isSaving =
        false;

    newMonthsText =
        '';

    newFirstDue =
        '';

    rescheduleReason =
        '';

    get newMonths(): number
    {
        return Math.floor(Number(this.newMonthsText) || 0);
    }

    // The new instalment, about (the server works it out on save)
    get newInstalmentText(): string
    {
        const a = this.agreement;

        if (!a || !(this.newMonths > 0))
        {
            return '';
        }

        return this.money(emiPlanInstalment(a.InterestMethod, a.InterestRate, a.PrincipalBalance, this.newMonths, a).instalment);
    }

    openReschedule():
        void
    {
        const a = this.agreement;

        if (!a || !this.canCollect)
        {
            return;
        }

        const today = emiClaimToText(new Date());

        this.newMonthsText = String(a.Instalments.filter(x => x.Balance > 0).length || 1);
        this.newFirstDue = a.NextDueDate && a.NextDueDate >= today ? a.NextDueDate : today;
        this.rescheduleReason = '';
        this.rescheduleOpen = true;
        this.cdr.detectChanges();
    }

    closeReschedule():
        void
    {
        this.rescheduleOpen = false;
        this.cdr.detectChanges();
    }

    onNewMonths(value: any):
        void
    {
        this.newMonthsText = String(value ?? '').replace(/[^0-9]/g, '');
        this.cdr.detectChanges();
    }

    onNewFirstDue(value: any):
        void
    {
        this.newFirstDue = emiClaimToText(value) || this.newFirstDue;
        this.cdr.detectChanges();
    }

    onRescheduleReason(value: any):
        void
    {
        this.rescheduleReason = String(value ?? '');
    }

    saveReschedule():
        void
    {
        const a = this.agreement;

        if (!a || this.isSaving)
        {
            return;
        }

        if (this.newMonths < 1 || this.newMonths > 120)
        {
            this.toast.error('Reschedule', 'The new installments must be 1 to 120.');
            return;
        }

        if (!this.newFirstDue)
        {
            this.toast.error('Reschedule', 'The first due date is required.');
            return;
        }

        const reason = this.rescheduleReason.trim();

        if (reason.length < 5)
        {
            this.toast.error('Reschedule', 'Write why the agreement is rescheduled (at least 5 characters).');
            return;
        }

        this.isSaving = true;
        this.cdr.detectChanges();

        this.service
            .reschedule(a.PublicId, this.newMonths, this.newFirstDue, reason)
            .subscribe(
            {
                next:() =>
                {
                    this.isSaving = false;
                    this.rescheduleOpen = false;
                    this.toast.success('Rescheduled', `${a.AgreementNo} : what was unpaid is on ${this.newMonths} new installment(s).`);
                    this.load();
                },

                error:error =>
                {
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The EMI agreement could not be rescheduled.');
                    this.cdr.detectChanges();
                }
            });
    }

    onBackToList():
        void
    {
        void this.router.navigate(['/emi-management/in-house-emi/emi-agreements/list'], { queryParams:{ tab:'amortization' } });
    }
}
