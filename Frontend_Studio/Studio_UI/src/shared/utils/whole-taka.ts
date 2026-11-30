//===============================================================
// Whole Taka guard (owner 2026-11-28)
//
// Every amount of money is whole taka. An amount box is marked
// with the attribute  data-taka  (the shared textbox : [taka]="true",
// a plain input : data-taka). In a marked box the '.' key is
// refused and pasted or typed paisa are cut off, so paisa can
// never be entered. Percentages, rates and quantities are not
// marked and keep their decimals.
//
// installWholeTakaGuard() runs once (App) and watches the whole
// page, so a page only needs the attribute.
//===============================================================

const DECIMAL_KEYS =
    new Set(['.', 'Decimal']);

// An amount as shown in a box : '1500000' -> '1,500,000' (paisa,
// if a page ever sets them, stay visible : '1,234.50')
export function groupTaka(value: string | number | null | undefined): string
{
    const text =
        String(value ?? '').replace(/,/g, '').trim();

    const match =
        /^(-?)(\d+)(\.\d*)?$/.exec(text);

    if (!match)
    {
        return String(value ?? '');
    }

    // '.00' (whole taka written with paisa) is dropped
    const paisa =
        match[3] && !/^\.0*$/.test(match[3]) ? match[3] : '';

    return match[1] + Number(match[2]).toLocaleString('en-US') + paisa;
}

function isTakaBox(target: EventTarget | null): target is HTMLInputElement
{
    return target instanceof HTMLInputElement
        && target.hasAttribute('data-taka');
}

// '1,234.75' -> '1,234' (keeps the cursor where it was)
function cutPaisa(input: HTMLInputElement): boolean
{
    const value =
        input.value;

    const dot =
        value.indexOf('.');

    if (dot < 0)
    {
        return false;
    }

    const caret =
        Math.min(input.selectionStart ?? dot, dot);

    input.value =
        value.slice(0, dot);

    try
    {
        input.setSelectionRange(caret, caret);
    }
    catch
    {
        // number inputs have no selection
    }

    return true;
}

// '1500000' -> '1,500,000' as it is typed; the cursor stays after
// the same digit
function groupDigits(input: HTMLInputElement): void
{
    const value =
        input.value;

    const negative =
        value.trim().startsWith('-');

    const digits =
        value.replace(/[^0-9]/g, '');

    const grouped =
        digits.length > 0
            ? (negative ? '-' : '') + Number(digits).toLocaleString('en-US')
            : (negative ? '-' : '');

    if (grouped === value)
    {
        return;
    }

    // digits before the cursor
    const caret =
        input.selectionStart ?? value.length;

    const before =
        value.slice(0, caret).replace(/[^0-9]/g, '').length;

    input.value =
        grouped;

    let position =
        negative ? 1 : 0;

    let seen =
        0;

    while (position < grouped.length && seen < before)
    {
        if (/[0-9]/.test(grouped[position]))
        {
            seen++;
        }

        position++;
    }

    try
    {
        input.setSelectionRange(position, position);
    }
    catch
    {
        // number inputs have no selection
    }
}

// Whole taka of a number (half away from zero) : for pages that
// work an amount out themselves
export function wholeTaka(value: number): number
{
    const n =
        Number(value) || 0;

    return n < 0
        ? -Math.round(-n)
        : Math.round(n);
}

export function isWholeTaka(value: number): boolean
{
    return Number.isInteger(Number(value) || 0);
}

let installed =
    false;

export function installWholeTakaGuard(): void
{
    if (installed || typeof document === 'undefined')
    {
        return;
    }

    installed = true;

    // The '.' key : refused
    document.addEventListener(
        'keydown',
        (event: KeyboardEvent) =>
        {
            if (isTakaBox(event.target) && DECIMAL_KEYS.has(event.key))
            {
                event.preventDefault();
            }
        },
        true);

    // While typing (and on paste) : the paisa are cut off and the
    // amount is shown with commas (1,25,000 -> 125,000), then the
    // page's own (input) handler sees it (parseMoney drops commas)
    document.addEventListener(
        'input',
        (event: Event) =>
        {
            if (isTakaBox(event.target))
            {
                cutPaisa(event.target);

                // commas only in the shared textbox (it hands the page
                // the plain number); a page's own input keeps plain
                // digits, as its code may read them with Number()
                if (event.target.hasAttribute('data-taka-group'))
                {
                    groupDigits(event.target);
                }
            }
        },
        true);
}
