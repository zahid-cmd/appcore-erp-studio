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
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { BankSetupService } from '../../../../settings/account-settings/services/bank-setup.service';
import { OrbitLoaderComponent } from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { ProgressDialogComponent } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { ProgressDialogService } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';
import { ProgressRunner } from '../../../../../shared/components/utilities/progress-dialog/progress-runner';
import { ConfirmDialogComponent } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    EMI_CHEQUE_STATUSES,
    EMI_CHEQUE_TYPES,
    EmiAgreementCheque,
    EmiAgreementPaper,
    EmiAgreementPaperFields,
    EmiChequeStatus,
    EmiChequeType,
    emiChequeStatusText
}
from '../../../models/emi-agreement-papers.model';

import
{
    emiAgreementDate,
    emiAgreementMoney
}
from '../../../models/emi-agreements.model';

import
{
    emiClaimToDate,
    emiClaimToText
}
from '../../../models/emi-claim-sheets.model';

import
{
    EmiAgreementPapersService
}
from '../../../services/emi-agreement-papers.service';

import
{
    EMI_PAPER_DOC,
    EMI_PAPER_SCHEDULE_DOC,
    openEmiAgreementPaperPrint
}
from '../../../print/emi-agreement-paper.print';

// The typed fields that are plain text
type TextField =
    Exclude<keyof EmiAgreementPaperFields, 'Cheques'>;

// A cheque on the form : its amount as typed
type ChequeRow =
    EmiAgreementCheque
    &
    {
        AmountText: string;
    };

//===============================================================
// EMI Agreement Paper (EMI Agreements > tab "Agreement")
//
// The paper of an In-House EMI sale : printed in Bangla on stamp
// papers and signed.
//
// Four steps with Back / Next (owner 2026-11-26) :
//   1  the customer's details as on the paper
//   2  the guarantor
//   3  the three witnesses
//   4  the cheques taken as security, each with its status
//      (In hand / Returned / Deposited / Bounced)
// Left of them : the sale (read only) and the list of steps.
//
// Not saved yet : the customer's details come from the customer
// profile, the witnesses from the last paper of the branch. Who
// signs for the company is set by branch on EMI Configuration >
// Agreement Paper. Print needs a saved paper.
//===============================================================

@Component(
{
    selector:'emi-agreement-paper',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageCanvasComponent,
        CommandCenterComponent,
        TextboxComponent,
        DatepickerComponent,
        SearchDropdownComponent,
        OrbitLoaderComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./emi-agreement-paper.html',
    styleUrl:'./emi-agreement-paper.css'
})
export class EmiAgreementPaperPage
implements OnInit
{
    private readonly service = inject(EmiAgreementPapersService);
    private readonly banksService = inject(BankSetupService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly confirmDialog = inject(ConfirmDialogService);

    // The shared progress dialog around Save / Update
    private readonly progress =
        new ProgressRunner(inject(ProgressDialogService), () => this.cdr.detectChanges());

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

    readonly chequeTypes = EMI_CHEQUE_TYPES;
    readonly chequeStatuses = EMI_CHEQUE_STATUSES;
    readonly statusText = emiChequeStatusText;
    readonly asDate = emiClaimToDate;

    loading =
        true;

    saving =
        false;

    // Something typed and not saved
    dirty =
        false;

    // Step "Cheques" : which cheques the Add button puts in
    readonly addTypes: { label: string; value: string }[] =
        [
            { label:'All Types', value:'All' },
            { label:'Total Amount Check', value:'Total' },
            { label:'Installment Checks', value:'Instalment' },
            { label:'Blank Open Dated Check', value:'Blank' }
        ];

    addType =
        'All';

    // The banks of Bank Setup (active ones), by name : a check
    // keeps the name of its bank
    private banks:
        string[] = [];

    bankItems: { label: string; value: string }[] = [];

    // The slips opened with their pencil (a slip is read only
    // until then; 'cheques' is the cheque table)
    private readonly opened =
        new Set<string>();

    paper:
        EmiAgreementPaper | null = null;

    cheques:
        ChequeRow[] = [];

    //===========================================================
    // The steps
    //===========================================================

    readonly steps =
    [
        { id:'customer', label:'Customer', title:'Customer (Second Party)', icon:'fas fa-user' },
        { id:'guarantor', label:'Guarantor', title:'Guarantor', icon:'fas fa-user-shield' },
        { id:'witnesses', label:'Witnesses', title:'Witnesses', icon:'fas fa-users' },
        { id:'cheques', label:'Checks', title:'Checks Taken', icon:'fas fa-money-check' }
    ];

    step =
        0;

    goStep(index: number):
        void
    {
        this.step = Math.max(0, Math.min(this.steps.length - 1, index));
        this.cdr.detectChanges();
    }

    back():
        void
    {
        this.goStep(this.step - 1);
    }

    next():
        void
    {
        this.goStep(this.step + 1);
    }

    private get witnessCount(): number
    {
        const p = this.paper;

        return p ? [p.Witness1Name, p.Witness2Name, p.Witness3Name].filter(x => !!x.trim()).length : 0;
    }

    // A step is done when its main thing is entered
    stepDone(index: number): boolean
    {
        const p = this.paper;

        if (!p)
        {
            return false;
        }

        switch (index)
        {
            case 0: return !!p.CustomerFatherName.trim() && !!p.CustomerAddress.trim();
            case 1: return !!p.GuarantorName.trim();
            case 2: return this.witnessCount === 3;
            default: return this.cheques.length > 0;
        }
    }

    // The small line under a step's name
    stepNote(index: number): string
    {
        const p = this.paper;

        if (!p)
        {
            return '';
        }

        switch (index)
        {
            case 0: return this.stepDone(0) ? 'Details entered' : 'Father\'s name and address';
            case 1: return p.GuarantorName.trim() || 'No guarantor yet';
            case 2: return `${this.witnessCount} of 3 entered`;
            default: return this.chequeSummary;
        }
    }

    private get id(): string
    {
        return this.route.snapshot.paramMap.get('id') ?? '';
    }

    isOpen(key: string): boolean
    {
        return this.canEdit && this.opened.has(key);
    }

    edit(key: string):
        void
    {
        if (!this.canEdit)
        {
            return;
        }

        this.opened.add(key);
        this.cdr.detectChanges();
    }

    // "Save" the first time; "Update" once the paper is saved
    // (prepared, signed) or a pencil is pressed (owner 2026-11-27)
    get saveText(): string
    {
        return this.paper?.IsPrepared || this.opened.size > 0 ? 'Update' : 'Save';
    }

    get canEdit(): boolean
    {
        // (a cancelled agreement : only while checks are in hand,
        // to set them as given back)
        return !!this.paper
            && (this.paper.AgreementStatus !== 'Cancelled' || this.paper.Cheques.some(x => x.Status === 'InHand'));
    }

    get canPrint(): boolean
    {
        return !!this.paper && this.paper.IsPrepared;
    }

    // "Signed and Received" : once, on a saved paper of a draft or
    // a running agreement
    get canSign(): boolean
    {
        const p = this.paper;

        return !!p
            && p.IsPrepared
            && !p.IsSigned
            && (p.AgreementStatus === 'Draft' || p.AgreementStatus === 'Active');
    }

    // The line under the sale : where the paper stands
    get signNote(): string
    {
        const p = this.paper;

        if (!p)
        {
            return '';
        }

        if (p.IsSigned)
        {
            return `Signed and received${p.SignedDate ? ' on ' + this.date(p.SignedDate) : ''}.`
                 + (p.AgreementStatus === 'Draft' ? ` Invoice ${p.InvoiceNo} can be approved now.` : '');
        }

        if (p.AgreementStatus === 'Draft')
        {
            return p.SignRequired
                ? `Draft : invoice ${p.InvoiceNo} cannot be approved or posted until this paper is marked Signed and Received.`
                : `Draft : invoice ${p.InvoiceNo} is not posted yet.`;
        }

        return '';
    }

    confirmSigned():
        void
    {
        const p = this.paper;

        if (!p || !this.canSign)
        {
            return;
        }

        if (this.dirty)
        {
            this.toast.info('Signed and Received', 'Save the agreement paper first.');
            return;
        }

        this.confirmDialog.open(
            'EMI Agreement Paper',
            `Mark the agreement paper of ${p.AgreementNo} as Signed and Received? Do it only when the signed paper, the checks and the documents are in hand.`,
            () => this.markSigned(),
            'Signed and Received',
            'Back',
            'primary');
    }

    private markSigned():
        void
    {
        const p = this.paper;

        if (!p)
        {
            return;
        }

        this.saving = true;
        this.cdr.detectChanges();

        this.progress
            .run(
                'Signed and Received',
                'Please wait...',
                'Agreement paper marked as signed.',
                this.service.signed(p.PublicId))
            .subscribe(
            {
                next:() =>
                {
                    this.saving = false;
                    this.toast.success('Signed', `The agreement paper of ${p.AgreementNo} is signed and received.`);

                    // done : back to the list (owner 2026-11-27)
                    this.dirty = false;
                    this.onBackToList();
                },

                error:error =>
                {
                    this.saving = false;
                    this.toast.error('Not marked', error?.error?.message ?? 'The agreement paper could not be marked as signed.');
                    this.cdr.detectChanges();
                }
            });
    }

    get bikeText(): string
    {
        return (this.paper?.Bikes ?? [])
            .map(b => [b.Model, b.Colour, b.ChassisNo ? `Chassis ${b.ChassisNo}` : ''].filter(x => !!x).join(', '))
            .join(' | ') || '-';
    }

    get termsText(): string
    {
        const p = this.paper;

        return p ? `${p.Months} x Tk ${this.money(p.InstalmentAmount)}` : '';
    }

    get inHand(): number
    {
        return this.cheques.filter(x => x.Status === 'InHand').length;
    }

    // "12 cheques : 9 in hand, 3 returned"
    get chequeSummary(): string
    {
        if (this.cheques.length === 0)
        {
            return 'No check entered';
        }

        const parts =
            this.chequeStatuses
                .map(s => ({ label:s.label.toLowerCase(), count:this.cheques.filter(x => x.Status === s.value).length }))
                .filter(x => x.count > 0)
                .map(x => `${x.count} ${x.label}`);

        return `${this.cheques.length} check${this.cheques.length === 1 ? '' : 's'} : ${parts.join(', ')}`;
    }

    // The agreement is closed and cheques are still with the company
    // closed / cancelled
    get endedWord(): string
    {
        return this.paper?.AgreementStatus === 'Cancelled' ? 'cancelled' : 'closed';
    }

    get closedReminder(): boolean
    {
        return (this.paper?.AgreementStatus === 'Closed' || this.paper?.AgreementStatus === 'Cancelled') && this.inHand > 0;
    }

    get hasInstalmentCheques(): boolean
    {
        return this.cheques.some(x => x.ChequeType === 'Instalment');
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
        this.loadBanks();
    }

    private loadBanks():
        void
    {
        this.banksService
            .getAll()
            .subscribe(
            {
                next:rows =>
                {
                    this.banks =
                        rows
                            .filter(x => x.Status && !!String(x.BankName ?? '').trim())
                            .map(x => String(x.BankName).trim())
                            .sort((a, b) => a.localeCompare(b));

                    this.buildBankItems();
                    this.cdr.detectChanges();
                },

                error:() =>
                {
                    this.toast.error('Banks', 'The banks of Bank Setup could not be loaded.');
                }
            });
    }

    // The banks of Bank Setup, and any bank a saved check already
    // has that is not among them (so it still shows)
    private buildBankItems():
        void
    {
        const names =
            [...this.banks];

        for (const row of this.cheques)
        {
            const name =
                row.BankName.trim();

            if (name && !names.some(x => x.toLowerCase() === name.toLowerCase()))
            {
                names.push(name);
            }
        }

        this.bankItems = names.map(x => ({ label:x, value:x }));
    }

    // "Installment", "Total amount", "Blank signed"
    typeText(type: string): string
    {
        return this.chequeTypes.find(x => x.value === type)?.label ?? type;
    }

    private load():
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .get(this.id)
            .subscribe(
            {
                next:paper =>
                {
                    this.paper = paper;
                    this.cheques = paper.Cheques.map(x => ({ ...x, AmountText:x.Amount > 0 ? this.money(x.Amount) : '' }));

                    // a total amount check saved without a date : the
                    // day after the last installment (still editable;
                    // saved with the next Update)
                    let filled = false;

                    for (const row of this.cheques)
                    {
                        if (row.ChequeType === 'Total' && !row.ChequeDate && this.totalChequeDate)
                        {
                            row.ChequeDate = this.totalChequeDate;
                            filled = true;
                        }
                    }

                    this.buildBankItems();
                    this.dirty = filled;
                    this.opened.clear();
                    this.loading = false;
                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The agreement paper could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    // Clear : what is not saved yet is dropped, the paper is read
    // again as it was saved and every pencil is closed
    onClear():
        void
    {
        if (this.saving || this.loading)
        {
            return;
        }

        const had =
            this.dirty;

        this.load();

        this.toast.info('Cleared', had ? 'What was not saved is dropped.' : 'Nothing to clear : the paper is as saved.');
    }

    //===========================================================
    // Typing
    //===========================================================

    set(field: TextField, value: string | number | null):
        void
    {
        if (!this.paper)
        {
            return;
        }

        this.paper[field] = String(value ?? '');
        this.dirty = true;
    }

    private today(): string
    {
        return emiClaimToText(new Date());
    }

    private newCheque(type: EmiChequeType): ChequeRow
    {
        const last =
            this.cheques[this.cheques.length - 1];

        return {
            ChequeType:type,
            // (the bank of the row above : usually the same account)
            BankName:last?.BankName ?? '',
            ChequeNo:'',
            ChequeDate:'',
            Amount:0,
            AmountText:'',
            Status:'InHand',
            StatusDate:'',
            Remarks:''
        };
    }

    onAddType(value: string | null):
        void
    {
        this.addType = value || 'All';
        this.cdr.detectChanges();
    }

    get addTitle(): string
    {
        switch (this.addType)
        {
            case 'Total': return 'One check for the total payable amount';
            case 'Instalment': return 'One check for every installment, with its date and amount';
            case 'Blank': return 'One blank signed check, with no date and no amount';
            default: return 'One check for the total amount, one for every installment and one blank check';
        }
    }

    private has(type: EmiChequeType): boolean
    {
        return this.cheques.some(x => x.ChequeType === type);
    }

    // The date of the total amount check (owner 2026-11-27) : the
    // day right after the last installment of the tenure
    // (yyyy-MM-dd; '' when the schedule has no date)
    private get totalChequeDate(): string
    {
        const p =
            this.paper;

        const last =
            p?.LastDueDate
            || (p?.Instalments ?? []).map(i => i.DueDate).filter(Boolean).sort().pop()
            || '';

        const m =
            /^(\d{4})-(\d{2})-(\d{2})/.exec(last);

        if (!m)
        {
            return '';
        }

        const next =
            new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 1));

        return next.toISOString().slice(0, 10);
    }

    // One cheque for the total payable amount, dated the day after
    // the last installment
    private totalRow(): ChequeRow
    {
        const row =
            this.newCheque('Total');

        row.ChequeDate = this.totalChequeDate;

        const total =
            this.paper?.TotalPayable ?? 0;

        row.Amount = total;
        row.AmountText = total > 0 ? this.money(total) : '';

        return row;
    }

    // One cheque for every instalment : its date and amount
    private instalmentRows(): ChequeRow[]
    {
        return (this.paper?.Instalments ?? []).map(i =>
        {
            const row =
                this.newCheque('Instalment');

            row.ChequeDate = i.DueDate;
            row.Amount = i.Amount;
            row.AmountText = this.money(i.Amount);

            return row;
        });
    }

    // Add : the cheques of the type picked beside the button.
    // What is already in the list is not made again : "All Types"
    // adds only the missing ones, and one type alone that is
    // already there gets one more empty row of it.
    addByType():
        void
    {
        if (!this.paper || !this.canEdit)
        {
            return;
        }

        const rows:
            ChequeRow[] = [];

        if (this.addType === 'All')
        {
            if (!this.has('Total'))
            {
                rows.push(this.totalRow());
            }

            if (!this.has('Instalment'))
            {
                rows.push(...this.instalmentRows());
            }

            if (!this.has('Blank'))
            {
                rows.push(this.newCheque('Blank'));
            }

            if (rows.length === 0)
            {
                this.toast.info('Checks', 'All the types are in the list already. Pick one type to add one more of it.');
                return;
            }
        }
        else if (this.addType === 'Total')
        {
            rows.push(this.has('Total') ? this.newCheque('Total') : this.totalRow());
        }
        else if (this.addType === 'Instalment')
        {
            rows.push(...(this.has('Instalment') ? [this.newCheque('Instalment')] : this.instalmentRows()));

            if (rows.length === 0)
            {
                rows.push(this.newCheque('Instalment'));
            }
        }
        else
        {
            rows.push(this.newCheque('Blank'));
        }

        this.cheques = [...this.cheques, ...rows];
        this.opened.add('cheques');
        this.dirty = true;
        this.cdr.detectChanges();

        if (rows.length > 1)
        {
            this.toast.info('Checks', `${rows.length} rows added : type the bank and the first check number.`);
        }
    }

    // The Clear of this step : every check off the list. Nothing
    // is saved until Update; the Clear at the top brings the saved
    // ones back.
    clearCheques():
        void
    {
        if (!this.canEdit || this.cheques.length === 0)
        {
            return;
        }

        const count =
            this.cheques.length;

        this.cheques = [];
        this.opened.add('cheques');
        this.dirty = true;
        this.cdr.detectChanges();

        this.toast.info('Checks', `${count} check${count === 1 ? '' : 's'} taken off the list. Press Update to save.`);
    }

    removeCheque(index: number):
        void
    {
        this.cheques = this.cheques.filter((_, i) => i !== index);
        this.dirty = true;
        this.cdr.detectChanges();
    }

    onChequeType(row: ChequeRow, value: string | null):
        void
    {
        row.ChequeType = (value || 'Instalment') as EmiChequeType;

        // (a total amount check : the day after the last
        // installment, when it has no date yet)
        if (row.ChequeType === 'Total' && !row.ChequeDate)
        {
            row.ChequeDate = this.totalChequeDate;
        }

        // (a blank cheque has no date and no amount)
        if (row.ChequeType === 'Blank')
        {
            row.ChequeDate = '';
            row.Amount = 0;
            row.AmountText = '';
        }

        this.dirty = true;
        this.cdr.detectChanges();
    }

    // The bank typed on a row goes to the rows that have none yet
    onChequeBank(row: ChequeRow, value: string | number | null):
        void
    {
        row.BankName = String(value ?? '');

        for (const other of this.cheques)
        {
            if (other !== row && !other.BankName.trim() && !other.ChequeNo.trim())
            {
                other.BankName = row.BankName;
            }
        }

        this.dirty = true;
    }

    // The rows whose number was counted on (not typed by hand)
    private readonly countedNos =
        new Set<ChequeRow>();

    // A cheque number that is all digits is counted on down the
    // rows below (a cheque book runs in order) : the rows with no
    // number yet and the ones counted on before, so the numbers
    // follow while the first one is still being typed. A number
    // typed by hand stops it.
    onChequeNo(row: ChequeRow, value: string | number | null):
        void
    {
        row.ChequeNo = String(value ?? '').trim();
        this.countedNos.delete(row);
        this.dirty = true;

        if (!/^\d{3,}$/.test(row.ChequeNo))
        {
            return;
        }

        const from =
            this.cheques.indexOf(row);

        const below =
            this.cheques.slice(from + 1);

        if (below.length === 0 || below.some(x => !!x.ChequeNo.trim() && !this.countedNos.has(x)))
        {
            return;
        }

        let next =
            BigInt(row.ChequeNo);

        for (const other of below)
        {
            next += 1n;
            other.ChequeNo = String(next).padStart(row.ChequeNo.length, '0');
            this.countedNos.add(other);
        }

        this.cdr.detectChanges();
    }

    onChequeDate(row: ChequeRow, value: Date | null):
        void
    {
        row.ChequeDate = emiClaimToText(value);
        this.dirty = true;
    }

    onChequeAmount(row: ChequeRow, value: string | number | null):
        void
    {
        // (commas are put in as it is typed : 110000 -> 110,000)
        const typed =
            String(value ?? '').replace(/[^0-9.]/g, '');

        const dot =
            typed.indexOf('.');

        const whole =
            (dot < 0 ? typed : typed.slice(0, dot)).replace(/^0+(?=\d)/, '');

        const cents =
            dot < 0 ? '' : '.' + typed.slice(dot + 1).replace(/\./g, '').slice(0, 2);

        row.AmountText = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + cents;
        row.Amount = Number(whole + cents) || 0;
        this.dirty = true;
        this.cdr.detectChanges();
    }

    onChequeStatus(row: ChequeRow, value: string | null):
        void
    {
        row.Status = (value || 'InHand') as EmiChequeStatus;
        row.StatusDate = row.Status === 'InHand' ? '' : this.today();
        this.dirty = true;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Save
    //===========================================================

    save():
        void
    {
        const p = this.paper;

        if (!p || this.saving || !this.canEdit)
        {
            return;
        }

        const fields: EmiAgreementPaperFields =
        {
            CustomerFatherName:p.CustomerFatherName,
            CustomerMotherName:p.CustomerMotherName,
            CustomerNidNo:p.CustomerNidNo,
            CustomerAddress:p.CustomerAddress,

            GuarantorName:p.GuarantorName,
            GuarantorFatherName:p.GuarantorFatherName,
            GuarantorMotherName:p.GuarantorMotherName,
            GuarantorNidNo:p.GuarantorNidNo,
            GuarantorAddress:p.GuarantorAddress,
            GuarantorPhone:p.GuarantorPhone,
            GuarantorRelation:p.GuarantorRelation,

            Witness1Name:p.Witness1Name,
            Witness1Address:p.Witness1Address,
            Witness1Phone:p.Witness1Phone,
            Witness2Name:p.Witness2Name,
            Witness2Address:p.Witness2Address,
            Witness2Phone:p.Witness2Phone,
            Witness3Name:p.Witness3Name,
            Witness3Address:p.Witness3Address,
            Witness3Phone:p.Witness3Phone,

            Cheques:
                this.cheques.map(x => ({
                    ChequeType:x.ChequeType,
                    BankName:x.BankName.trim(),
                    ChequeNo:x.ChequeNo.trim(),
                    ChequeDate:x.ChequeDate,
                    Amount:x.Amount,
                    Status:x.Status,
                    StatusDate:x.StatusDate,
                    Remarks:x.Remarks
                }))
        };

        // Update : the paper is saved already and a pencil is open
        const updating =
            this.saveText === 'Update';

        this.saving = true;
        this.cdr.detectChanges();

        this.progress
            .run(
                updating ? 'Updating Agreement Paper' : 'Saving Agreement Paper',
                'Please wait...',
                updating ? 'Agreement paper updated.' : 'Agreement paper saved.',
                this.service.save(p.PublicId, fields))
            .subscribe(
            {
                next:() =>
                {
                    this.saving = false;
                    this.toast.success(updating ? 'Updated' : 'Saved', `The agreement paper of ${p.AgreementNo} is ${updating ? 'updated' : 'saved'}.`);

                    // Back to the list (owner 2026-11-26)
                    this.onBackToList();
                },

                error:error =>
                {
                    this.saving = false;
                    this.toast.error('Not saved', error?.error?.message ?? 'The agreement paper could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Print (Print Engine)
    //===========================================================

    private open(doc: string): boolean
    {
        const p = this.paper;

        if (!p)
        {
            return false;
        }

        if (!p.IsPrepared || this.dirty)
        {
            this.toast.info('Print', 'Save the agreement paper first, then print it.');
            return false;
        }

        const problem =
            openEmiAgreementPaperPrint(this.router, p.PublicId, doc);

        if (problem)
        {
            this.toast.error('Print', problem);
            return false;
        }

        return true;
    }

    // The agreement on the stamp papers (counts as printed)
    printPaper():
        void
    {
        const p = this.paper;

        if (!p || !this.open(EMI_PAPER_DOC))
        {
            return;
        }

        this.service
            .printed(p.PublicId)
            .subscribe(
            {
                next:() =>
                {
                    p.PrintCount++;
                    p.PaperStatus = p.IsSigned ? 'Signed' : 'Printed';
                    this.cdr.detectChanges();
                },

                // (the print tab is open; only the count is missing)
                error:() => undefined
            });
    }

    // The instalment schedule : an A4 sheet attached to it
    printSchedule():
        void
    {
        this.open(EMI_PAPER_SCHEDULE_DOC);
    }

    onBackToList():
        void
    {
        void this.router.navigate(['../../list'], { relativeTo:this.route, queryParams:{ tab:'agreement' } });
    }
}
