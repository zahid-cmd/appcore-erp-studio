//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    DestroyRef,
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

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';

import
{
    emiClaimDay,
    emiClaimMoney
}
from '../../models/emi-claim-sheets.model';

import
{
    EmiDashboard,
    EmiDashboardService
}
from '../../services/emi-dashboard.service';

interface Tile
{
    label: string;
    value: string;
    note: string;
    icon: string;
    tone: '' | 'ok' | 'bad' | 'warn';

    // The page the tile opens ('' : none)
    link: string;
}

const IN_HOUSE =
    '/emi-management/in-house-emi';

//===============================================================
// EMI Dashboard (EMI Management > EMI Control, hand-written page,
// NO Code Sync). Read only.
//
//   In-House EMI   the running agreements, what is overdue, what
//                  falls due this month, what was collected this
//                  month
//   EMI claims     what the suppliers still owe on the claim
//                  sheets
//   two lists      the overdue agreements (the oldest first) and
//                  the instalments due in the next 7 days; a row
//                  opens its agreement
//===============================================================

@Component(
{
    selector:'emi-dashboard',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        CommandCenterComponent,
        ToastComponent
    ],
    templateUrl:'./emi-dashboard.html',
    styleUrl:'./emi-dashboard.css'
})
export class EmiDashboardPage
implements OnInit
{
    private readonly service = inject(EmiDashboardService);
    private readonly router = inject(Router);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    loading =
        false;

    data:
        EmiDashboard | null = null;

    inHouse:
        Tile[] = [];

    claims:
        Tile[] = [];

    money(value: number): string
    {
        return emiClaimMoney(value);
    }

    day(value: string): string
    {
        return emiClaimDay(value);
    }

    ngOnInit():
        void
    {
        this.load();
    }

    load():
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .get()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:data =>
                {
                    this.data = data;
                    this.setTiles(data);
                    this.loading = false;
                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The EMI dashboard could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private setTiles(d: EmiDashboard):
        void
    {
        const count =
            (value: number): string => value.toLocaleString('en-US');

        const tk =
            (value: number): string => `Tk ${emiClaimMoney(value)}`;

        this.inHouse =
        [
            {
                label:'Running Agreements',
                value:count(d.RunningAgreements),
                note:`${count(d.ClosedAgreements)} closed`,
                icon:'fas fa-file-contract',
                tone:'',
                link:`${IN_HOUSE}/emi-agreements/list`
            },
            {
                label:'Balance to Collect',
                value:tk(d.Balance),
                note:'principal and interest left',
                icon:'fas fa-coins',
                tone:'',
                link:`${IN_HOUSE}/emi-agreements/list`
            },
            {
                label:'Overdue',
                value:tk(d.OverdueAmount),
                note:`${count(d.OverdueAgreements)} agreement(s), ${count(d.OverdueInstalments)} installment(s)`,
                icon:'fas fa-triangle-exclamation',
                tone:d.OverdueAmount > 0 ? 'bad' : 'ok',
                link:`${IN_HOUSE}/emi-agreements/list`
            },
            {
                label:'Late Penalty Due',
                value:tk(d.PenaltyDue),
                note:'as of today, not collected',
                icon:'fas fa-clock',
                tone:d.PenaltyDue > 0 ? 'warn' : '',
                link:''
            },
            {
                label:'Due This Month',
                value:tk(d.DueThisMonth),
                note:`${count(d.DueThisMonthCount)} unpaid installment(s)`,
                icon:'fas fa-calendar-days',
                tone:'',
                link:''
            },
            {
                label:'Collected This Month',
                value:tk(d.CollectedThisMonth),
                note:`${count(d.CollectionsThisMonth)} collection(s); interest ${emiClaimMoney(d.InterestThisMonth)}, penalty ${emiClaimMoney(d.PenaltyThisMonth)}`,
                icon:'fas fa-hand-holding-dollar',
                tone:'ok',
                link:`${IN_HOUSE}/emi-collections/list`
            }
        ];

        this.claims =
        [
            {
                label:'EMI Claims to Receive',
                value:tk(d.ClaimsToReceive),
                note:`${count(d.ClaimsToReceiveCount)} approved claim sheet(s)`,
                icon:'fas fa-building-columns',
                tone:d.ClaimsToReceive > 0 ? 'warn' : '',
                link:'/emi-management/emi-claims/emi-claim-collections/list'
            },
            {
                label:'EMI Claims Waiting Approval',
                value:tk(d.ClaimsWaiting),
                note:`${count(d.ClaimsWaitingCount)} submitted claim sheet(s)`,
                icon:'fas fa-hourglass-half',
                tone:'',
                link:'/emi-management/emi-claims/emi-claim-sheets/list'
            }
        ];
    }

    open(tile: Tile):
        void
    {
        if (tile.link)
        {
            void this.router.navigateByUrl(tile.link);
        }
    }

    openAgreement(publicId: string):
        void
    {
        void this.router.navigate([`${IN_HOUSE}/emi-agreements/view`, publicId]);
    }
}
