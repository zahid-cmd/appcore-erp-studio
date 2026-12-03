//===============================================================
// Customer name on print pages (owner 2026-12-03)
//
// Documents keep the customer as "NAME - mobile". Print pages show
// the mobile on its own line, so the name is printed without it.
//===============================================================

export function plainCustomerName
(
    name:
        string | null | undefined,

    phone:
        string | null | undefined
):
    string
{
    const text =
        String(name ?? '').trim();

    const mobile =
        String(phone ?? '').trim();

    const tail =
        ' - ' + mobile;

    return mobile && text.endsWith(tail)
        ? text.slice(0, -tail.length).trim()
        : text;
}


//===============================================================
// Bike name on lists and print pages (owner 2026-12-03)
//
// A bike is named "Motor Bikes - REVOO - A04". The words
// "Motor Bikes - " in front are not shown : "REVOO - A04".
//===============================================================

export function plainBikeName
(
    name:
        string | null | undefined
):
    string
{
    return String(name ?? '').replace(/Motor Bikes\s+-\s+/gi, '');
}
