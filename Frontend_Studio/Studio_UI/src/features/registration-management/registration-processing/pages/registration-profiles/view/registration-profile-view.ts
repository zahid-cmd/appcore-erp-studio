//===============================================================
// Imports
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
from '../../../../../../shared/components/layout/page-header/page-header';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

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
    ConfirmDialogComponent
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    formatMoney
}
from '../../../../../../shared/components/accounting/accounting.models';

import
{
    REGISTRATION_STAGE_NAMES,
    RegistrationProfileDetail,
    RegistrationProfilePayment
}
from '../../../models/registration-profiles.model';

import
{
    regPayDay
}
from '../../../models/registration-payments.model';

import
{
    RegistrationProfilesService
}
from '../../../services/registration-profiles.service';

import
{
    openRegistrationProfilePrint
}
from '../../../print/registration-profile.print';

import
{
    openDeliveryAcknowledgementPrint
}
from '../../../print/delivery-acknowledgement.print';


//===============================================================
// Registration Profile : full page view (hand-written page, NO
// Code Synchronization; owner 2026-11-23). Three sections, from
// the sale to the delivery of the Registration Acknowledgement
// Slip :
//   Sale                     customer, bike, invoice, what was
//                            charged
//   Registration Processing  the payments, Registration Completed
//                            (with its Journal Voucher)
//   Delivery                 the Delivery Acknowledgement
// Read only : the steps are done on the list (row buttons) and on
// Registration Payments. Print : the Print Engine.
//===============================================================

@Component(
{
    selector:'registration-profile-view',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageCanvasComponent,
        CommandCenterComponent,
        ConfirmDialogComponent,
        ToastComponent
    ],

    templateUrl:'./registration-profile-view.html',

    styleUrl:'./registration-profile-view.css'
})

export class RegistrationProfileView
    implements OnInit
{
    private readonly service =
        inject(RegistrationProfilesService);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    private readonly toast =
        inject(ToastService);

    private readonly confirm =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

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

    loading:
        boolean =
        true;

    record:
        RegistrationProfileDetail | null =
        null;

    private publicId:
        string =
        '';

    //===========================================================
    // Display helpers
    //===========================================================

    // The page header carries no number (owner 2026-11-29) : the
    // profile number is shown on the band of the page
    get title():
        string
    {
        return 'Registration Profile';
    }

    // The band's colour : late, cancelled, delivered or on its way
    get heroTone():
        string
    {
        const p = this.record?.Profile;

        if (!p)
        {
            return '';
        }

        return p.Status === 'Cancelled' ? 'off' : p.Status === 'Delivered' ? 'done' : p.Overdue ? 'bad' : '';
    }

    // The six steps, from the sale to the delivery : how many are done
    get doneCount():
        number
    {
        const r = this.record;

        if (!r)
        {
            return 0;
        }

        return 1
            + (this.payment('Fees') ? 1 : 0)
            + (this.payment('Tips') ? 1 : 0)
            + (r.Completion ? 1 : 0)
            + (this.payment('Commission') ? 1 : 0)
            + (r.Delivery ? 1 : 0);
    }

    get donePercent():
        number
    {
        return Math.round(this.doneCount * 100 / 6);
    }

    // The ring : r = 34, the full circle 213.6
    get ringDash():
        string
    {
        const full = 2 * Math.PI * 34;

        return `${(full * this.doneCount / 6).toFixed(1)} ${full.toFixed(1)}`;
    }

    get statusText():
        string
    {
        const key =
            this.record?.Profile.Status ?? '';

        return REGISTRATION_STAGE_NAMES[key] || key;
    }

    day
    (
        value:
            string
    ):
        string
    {
        return regPayDay(value) || '-';
    }

    money
    (
        value:
            number
    ):
        string
    {
        return formatMoney(Number(value) || 0);
    }

    // The payment of a type (Fees / Tips / Commission); null : not paid
    payment
    (
        type:
            string
    ):
        RegistrationProfilePayment | null
    {
        return this.record?.Payments.find(x => x.PaymentType === type) ?? null;
    }

    //===========================================================
    // Load
    //===========================================================

    ngOnInit():
        void
    {
        this.publicId =
            this.route.snapshot.paramMap.get('id') ?? '';

        this.load();
    }

    // In the name of the company (In-House EMI), the EMI fully paid :
    // the transfer to the customer is done
    confirmTransfer():
        void
    {
        const p = this.record?.Profile;

        if (!p || !p.TransferDue)
        {
            return;
        }

        this.confirm.open(
            'Transferred to the Customer',
            `${p.ProfileNo} : the EMI of ${p.CustomerName} is fully paid. Mark the bike as transferred from the company's name to the customer? This cannot be taken back here.`,
            () =>
                this.service
                    .customerTransfer(p.PublicId)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.toast.success('Registration Profile', `${p.ProfileNo} : transferred to the customer.`);

                                this.load();
                            },
                        error:
                            error =>
                                this.toast.error('Registration Profile', error?.error?.message || 'The transfer could not be marked.')
                    }),
            'Transferred',
            'Close',
            'primary'
        );
    }

    load():
        void
    {
        this.loading =
            true;

        this.cdr.detectChanges();

        this.service
            .getDetail(this.publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    result =>
                    {
                        this.loading =
                            false;

                        this.record =
                            result;

                        this.cdr.detectChanges();
                    },

                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.record =
                            null;

                        this.toast.error(
                            'Registration Profile',
                            error?.error?.message || 'The registration profile could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    //===========================================================
    // Commands
    //===========================================================

    goToList():
        void
    {
        void this.router.navigate(['../../list'], { relativeTo:this.route });
    }

    print():
        void
    {
        if
        (
            !this.record
        )
        {
            return;
        }

        const blocked =
            openRegistrationProfilePrint(this.router, this.record.Profile.PublicId);

        if
        (
            blocked
        )
        {
            this.toast.error('Registration Profile', blocked);
        }
    }

    printDelivery():
        void
    {
        if
        (
            !this.record?.Delivery
        )
        {
            return;
        }

        const blocked =
            openDeliveryAcknowledgementPrint(this.router, this.record.Delivery.PublicId);

        if
        (
            blocked
        )
        {
            this.toast.error('Registration Profile', blocked);
        }
    }
}
