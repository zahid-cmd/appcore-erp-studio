//===============================================================
// Colour shade (2026-11-22)
//
// A single colour keeps its exact shade (ColorHex, "#RRGGBB") from
// the Color Management form. A colour with none saved is guessed
// from its name, as before ("Sky Blue" -> skyblue; "Glossy Red"
// shows none).
//===============================================================

// "#RRGGBB" when the text is one, else ''
export function cleanHex
(
    value:
        unknown
):
    string
{
    const hex =
        String(value ?? '')
            .trim()
            .toUpperCase();

    return /^#[0-9A-F]{6}$/.test(hex)
        ? hex
        : '';
}

// the colour name as a CSS colour, '' when the browser knows none
export function nameShade
(
    name:
        unknown
):
    string
{
    const css =
        String(name ?? '')
            .toLowerCase()
            .replace(/[^a-z]/g, '');

    return css && typeof CSS !== 'undefined' && CSS.supports('color', css)
        ? css
        : '';
}

// the shade of a colour row : the saved one, else from its name
export function colorShade
(
    color:
        any
):
    string
{
    return cleanHex(color?.ColorHex ?? color?.colorHex)
        ||
        nameShade(color?.ColorName ?? color?.colorName);
}

// a CSS colour as "#RRGGBB" (for a colour picker), '' when unknown
export function shadeToHex
(
    css:
        string
):
    string
{
    const direct =
        cleanHex(css);

    if (direct || !css || typeof document === 'undefined')
    {
        return direct;
    }

    const context =
        document.createElement('canvas').getContext('2d');

    if (!context)
    {
        return '';
    }

    context.fillStyle = '#000000';

    context.fillStyle = css;

    return cleanHex(context.fillStyle);
}
