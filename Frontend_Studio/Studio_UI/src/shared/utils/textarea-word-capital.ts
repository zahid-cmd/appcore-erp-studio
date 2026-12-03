//===============================================================
// Text areas : the first letter of every word is a capital
// (owner 2026-12-04)
//
//   A page's own <textarea> gets the capital live while the user
//   types, the same as the shared app-textarea (which does it by
//   itself, see its textCase input). The rest of a word is kept
//   as typed, so "BRTA" or "CNG" stay intact.
//
//   The listener runs before the page's own (input) handler, so
//   the page reads the text already capitalised.
//
//   Left out : <textarea data-text-case="none"> (pasted rows,
//   chat messages), read-only and disabled boxes.
//===============================================================

// a word starts after a space, a new line, - / ( & . , or at the start
const WORD_START =
    /(^|[\s\-\/(&.,])(\p{Ll})/gu;

export function installTextareaWordCapital(): void
{
    document.addEventListener(
        'input',
        (event: Event) =>
        {
            const box =
                event.target;

            if (!(box instanceof HTMLTextAreaElement))
            {
                return;
            }

            if
            (
                (event as InputEvent).isComposing
                ||
                box.readOnly
                ||
                box.disabled
                ||
                box.dataset['textCase'] === 'none'
                ||
                box.closest('app-textarea')
            )
            {
                return;
            }

            const original =
                box.value;

            const converted =
                original.replace(
                    WORD_START,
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
                box.selectionStart;

            const end =
                box.selectionEnd;

            box.value =
                converted;

            if (start !== null && end !== null)
            {
                box.setSelectionRange(start, end);
            }
        },
        true
    );
}
