//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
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
    HttpClient
}
from '@angular/common/http';

import
{
    firstValueFrom
}
from 'rxjs';

import
{
    environment
}
from '../../../../environments/environment';

import
{
    FormModalComponent
}
from '../form-modal/form-modal';


//===============================================================
// Document Terms (2026-11-21) : the Terms & Conditions button of
// a document form (sales invoice, quotation, booking, purchase
// order, service estimate, service invoice).
//
//   <app-document-terms #terms
//       operation="POMB"
//       [publicId]="order?.PublicId || ''"
//       [readonly]="isReadonly"
//       (changed)="...">
//   </app-document-terms>
//
// The button shows how many lines the document prints (3 / 6). The
// pop-up lists the lines of the operation's Default set (a saved
// document : its own copy) : a line can be removed, brought back
// and moved. The wording is never changed here (Settings > General
// Settings > Terms & Conditions).
//
// A term whose Default tick is OFF in Settings is optional : it
// starts on the right (tag "Optional") and is brought in for this
// document only (2026-12-03).
//
// Nothing is saved by the pop-up itself. After the form has saved
// its document it calls saveFor(publicId) : the choice becomes the
// document's copy. A form whose choice was never changed sends
// nothing : the server keeps the Default set (its optional terms
// as removed).
//===============================================================

export interface DocumentTermsLine
{
    TextEn:
        string;

    TextBn:
        string;

    Removed:
        boolean;

    // true = an optional term of the set (Default OFF in Settings) :
    // it waits on the right until it is brought in
    Optional?:
        boolean;
}


@Component(
{
    selector:'app-document-terms',
    standalone:true,
    imports:
    [
        CommonModule,
        FormModalComponent
    ],
    templateUrl:'./document-terms.html',
    styleUrl:'./document-terms.css'
})
export class DocumentTermsComponent
implements OnChanges
{
    private readonly http =
        inject(HttpClient);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly baseUrl =
        `${environment.apiUrl}/settings/general-settings/terms-conditions/document-choice`;

    // SIMB, SQSP, BKAC, POMB, SVES, SVIN ...
    @Input()
    operation =
        '';

    // The saved document ('' = a new one)
    @Input()
    publicId:
        string | null =
        '';

    // true = the lines are only shown
    @Input()
    readonly =
        false;

    // Sales Invoices : the sale type picked on the form (Cash /
    // Credit / CardEmi / InHouse; '' = none). The terms follow it :
    // a change loads the terms of the new sale type (a choice made
    // for the old one is dropped).
    @Input()
    saleType =
        '';

    private loadedSaleType =
        '';

    // The choice was changed in the pop-up (the form has something
    // to save)
    @Output()
    changed =
        new EventEmitter<void>();

    loading =
        false;

    loaded =
        false;

    setTitle =
        '';

    printLanguage:
        'Bn' | 'En' =
        'Bn';

    // false = the page switch "Print Terms & Conditions" is OFF
    printOn =
        true;

    // The choice of the document (kept in the order of the print;
    // the removed lines too)
    lines:
        DocumentTermsLine[] = [];

    // true = the choice differs from what the server has
    dirty =
        false;

    // Pop-up : a working copy, taken over by Apply
    opened =
        false;

    draft:
        DocumentTermsLine[] = [];

    private loadedKey =
        '';

    //===========================================================
    // Load
    //===========================================================

    ngOnChanges
    (
        _changes:
            SimpleChanges
    ):
        void
    {
        const key =
            `${this.operation}|${this.publicId ?? ''}|${this.saleType}`;

        if (this.saleType !== this.loadedSaleType)
        {
            // the choice was made from the other sale type's terms
            this.loadedSaleType = this.saleType;
            this.dirty = false;
            this.opened = false;
        }

        if
        (
            this.operation
            &&
            key !== this.loadedKey
            &&
            !this.dirty
        )
        {
            this.loadedKey = key;

            void this.load();
        }
    }

    private async load():
        Promise<void>
    {
        this.loading = true;

        try
        {
            const id =
                String(this.publicId ?? '').trim();

            const answer =
                await firstValueFrom(
                    this.http.get<any>(
                        `${this.baseUrl}/${encodeURIComponent(this.operation)}${id ? '/' + encodeURIComponent(id) : ''}${this.saleType ? '?saleType=' + encodeURIComponent(this.saleType) : ''}`
                    )
                );

            this.setTitle =
                String(answer?.SetTitle ?? answer?.setTitle ?? '');

            this.printLanguage =
                String(answer?.PrintLanguage ?? answer?.printLanguage ?? '') === 'En' ? 'En' : 'Bn';

            this.printOn =
                (answer?.PrintOn ?? answer?.printOn) !== false;

            this.lines =
                ((answer?.Lines ?? answer?.lines ?? []) as any[])
                    .map(
                        line =>
                        ({
                            TextEn:String(line?.TextEn ?? line?.textEn ?? ''),
                            TextBn:String(line?.TextBn ?? line?.textBn ?? ''),
                            Removed:!!(line?.Removed ?? line?.removed),
                            Optional:!!(line?.Optional ?? line?.optional)
                        }));

            this.loaded = true;
        }
        catch
        {
            // the form works without the button
            this.lines = [];
            this.loaded = false;
        }
        finally
        {
            this.loading = false;
            this.cdr.detectChanges();
        }
    }

    //===========================================================
    // Button
    //===========================================================

    get total():
        number
    {
        return this.lines.length;
    }

    get printed():
        number
    {
        return this.lines.filter(x => !x.Removed).length;
    }

    get buttonTitle():
        string
    {
        if (this.total === 0)
        {
            return 'This document has no Terms & Conditions set (Settings > General Settings > Terms & Conditions).';
        }

        return this.printOn
            ? `${this.printed} of ${this.total} lines print on this document`
            : 'The page switch "Print Terms & Conditions" is OFF : the terms are kept but not printed.';
    }

    // The line in the language the document prints
    text
    (
        line:
            DocumentTermsLine
    ):
        string
    {
        return this.printLanguage === 'En'
            ? (line.TextEn || line.TextBn)
            : (line.TextBn || line.TextEn);
    }

    // The other language, shown small under the line
    otherText
    (
        line:
            DocumentTermsLine
    ):
        string
    {
        const other =
            this.printLanguage === 'En' ? line.TextBn : line.TextEn;

        return other && other !== this.text(line) ? other : '';
    }

    //===========================================================
    // Pop-up
    //===========================================================

    open():
        void
    {
        if (this.total === 0)
        {
            return;
        }

        this.draft =
            this.lines.map(x => ({ ...x }));

        this.opened = true;

        this.cdr.detectChanges();
    }

    close():
        void
    {
        this.opened = false;

        this.cdr.detectChanges();
    }

    get draftPrinted():
        DocumentTermsLine[]
    {
        return this.draft.filter(x => !x.Removed);
    }

    get draftRemoved():
        DocumentTermsLine[]
    {
        return this.draft.filter(x => x.Removed);
    }

    remove
    (
        line:
            DocumentTermsLine
    ):
        void
    {
        line.Removed = true;

        // the removed lines stay after the printed ones
        this.draft =
            [...this.draft.filter(x => x !== line), line];
    }

    // Back as the last printed line
    bringBack
    (
        line:
            DocumentTermsLine
    ):
        void
    {
        line.Removed = false;

        this.draft =
            [
                ...this.draft.filter(x => !x.Removed && x !== line),
                line,
                ...this.draft.filter(x => x.Removed)
            ];
    }

    move
    (
        line:
            DocumentTermsLine,
        step:
            number
    ):
        void
    {
        const printed =
            this.draftPrinted;

        const index =
            printed.indexOf(line);

        const target =
            index + step;

        if
        (
            index < 0
            ||
            target < 0
            ||
            target >= printed.length
        )
        {
            return;
        }

        [printed[index], printed[target]] = [printed[target], printed[index]];

        this.draft =
            [...printed, ...this.draftRemoved];
    }

    // Every line back, the removed ones last
    bringAllBack():
        void
    {
        this.draft =
            this.draft.map(x => ({ ...x, Removed:false }));
    }

    apply():
        void
    {
        const before =
            JSON.stringify(this.lines);

        this.lines =
            this.draft.map(x => ({ ...x }));

        this.opened = false;

        if (JSON.stringify(this.lines) !== before)
        {
            this.dirty = true;

            this.changed.emit();
        }

        this.cdr.detectChanges();
    }

    //===========================================================
    // Save (called by the form after its document is saved)
    //===========================================================

    // true = saved, or nothing to save; false = the document was
    // saved but its terms choice was not (it has the full set)
    async saveFor
    (
        publicId:
            string | null | undefined
    ):
        Promise<boolean>
    {
        const id =
            String(publicId ?? '').trim();

        if
        (
            !this.dirty
            ||
            !id
            ||
            !this.operation
        )
        {
            return true;
        }

        try
        {
            await firstValueFrom(
                this.http.put<void>(
                    `${this.baseUrl}/${encodeURIComponent(this.operation)}/${encodeURIComponent(id)}`,
                    { Lines:this.lines, SaleType:this.saleType }
                )
            );

            this.dirty = false;

            return true;
        }
        catch
        {
            return false;
        }
    }
}
