import
{
    Component,
    EventEmitter,
    Input,
    Output
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import
{
    guardElement
}
from '../text-guard';

@Component(
{
    selector: 'app-textarea',

    standalone: true,

    imports:
    [
        CommonModule
    ],

    templateUrl: './textarea.html',

    styleUrl: './textarea.css'
})
export class TextareaComponent
{
    /* =====================================================
       VALUE
    ====================================================== */

    @Input()
    value = '';

    @Output()
    valueChange =
        new EventEmitter<string>();

    /* =====================================================
       BASIC
    ====================================================== */

    @Input()
    label = '';

    @Input()
    placeholder = '';

    /* =====================================================
       ROWS
    ====================================================== */

    @Input()
    rows = 4;

    /* =====================================================
       BEHAVIOUR
    ====================================================== */

    @Input()
    required = false;

    @Input()
    disabled = false;

    @Input()
    readonly = false;

    @Input()
    autofocus = false;

    @Input()
    maxLength?: number;

    /* =====================================================
       TEXT CASE (owner 2026-12-04)
       Default 'title' : the first letter of every word is a
       capital, live while typing; the rest is kept as typed
       (BRTA, CNG stay intact). 'sentence' : only the first
       letter of the text. 'none' : pasted data, technical text.
    ====================================================== */

    @Input()
    textCase: 'title' | 'sentence' | 'none' = 'title';

    /* =====================================================
       ICONS
    ====================================================== */

    @Input()
    prefixIcon = '';

    @Input()
    suffixIcon = '';

    private composing = false;

    /* =====================================================
       CONTROL CHARACTERS DROPPED (see text-guard.ts)
       Characters the database cannot store are dropped as
       they are typed; a short note shows for 2.5 s.
    ====================================================== */

    blocked = false;

    private blockedTimer: ReturnType<typeof setTimeout> | null = null;

    private guard(element: HTMLInputElement | HTMLTextAreaElement): void
    {
        if (!guardElement(element))
        {
            return;
        }

        this.blocked = true;

        if (this.blockedTimer)
        {
            clearTimeout(this.blockedTimer);
        }

        this.blockedTimer =
            setTimeout(() => { this.blocked = false; this.blockedTimer = null; }, 2500);
    }

    /* =====================================================
       COMPUTED
    ====================================================== */

    get hasPrefix(): boolean
    {
        return this.prefixIcon.trim().length > 0;
    }

    get hasSuffix(): boolean
    {
        return this.suffixIcon.trim().length > 0;
    }

    /* =====================================================
       VALUE CHANGE
    ====================================================== */

    onInput(event: Event): void
    {
        const textarea =
            event.target as HTMLTextAreaElement;

        if (!this.composing)
        {
            this.guard(textarea);

            this.applyCase(textarea);
        }

        this.value =
            textarea.value;

        this.valueChange.emit(
            this.value
        );
    }

    /* =====================================================
       IME COMPOSITION (Avro, phonetic keyboards ...)
    ====================================================== */

    onCompositionStart(): void
    {
        this.composing = true;
    }

    onCompositionEnd(event: CompositionEvent): void
    {
        this.composing = false;

        const textarea =
            event.target as HTMLTextAreaElement;

        this.guard(textarea);

        this.applyCase(textarea);

        if (textarea.value !== this.value)
        {
            this.value =
                textarea.value;

            this.valueChange.emit(
                this.value
            );
        }
    }

    /* =====================================================
       CASE CONVERSION
       Changes the text in place and keeps the cursor where
       the user is typing (same rule as app-textbox).
    ====================================================== */

    private applyCase(textarea: HTMLTextAreaElement): void
    {
        if (this.textCase === 'none' || this.disabled || this.readonly)
        {
            return;
        }

        const original =
            textarea.value;

        // a word starts after a space, a new line, - / ( & . , or at the start
        const pattern =
            this.textCase === 'sentence'
                ? /^(\s*)(\p{Ll})/u
                : /(^|[\s\-\/(&.,])(\p{Ll})/gu;

        const converted =
            original.replace(
                pattern,
                (_m, before: string, letter: string) =>
                {
                    const upper =
                        letter.toUpperCase();

                    return before + (upper.length === 1 ? upper : letter);
                }
            );

        if (converted === original)
        {
            return;
        }

        const start =
            textarea.selectionStart;

        const end =
            textarea.selectionEnd;

        textarea.value =
            converted;

        if (start !== null && end !== null)
        {
            textarea.setSelectionRange(start, end);
        }
    }

    /* =====================================================
       CLEAR
    ====================================================== */

    clear(): void
    {
        if (this.disabled || this.readonly)
        {
            return;
        }

        this.value = '';

        this.valueChange.emit(
            this.value
        );
    }
}