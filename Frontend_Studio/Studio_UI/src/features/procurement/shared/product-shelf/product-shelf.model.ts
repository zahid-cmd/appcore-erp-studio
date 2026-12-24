//===============================================================
// Product Shelf : what a page hands to the shelf, and what it
// gets back. The shelf knows nothing about orders : the page
// builds the products (already filtered by the supplier), their
// starting figures, and turns the picks into its own lines.
//===============================================================


// Figures of one picked item (start values or the result)
export interface ShelfFigures
{
    qty:
        number;

    free:
        number;

    // 0 = not given
    mrp:
        number;

    // Margin % on MRP; null = not given / not used
    margin:
        number | null;

    // 0 = not given
    dp:
        number;
}


export interface ShelfProduct
{
    code:
        string;

    name:
        string;

    unit:
        string;

    categoryId:
        number | null;

    categoryName:
        string;

    subCategoryId:
        number | null;

    subCategoryName:
        string;

    // Full URL; '' = icon tile
    imageUrl:
        string;

    // Colour of the item (motor bikes); left out = read from the
    // last part of the name ("... - A09 - Black")
    colorName?:
        string;

    // "Last DP 333.33 · POSP-…-00002" / "No order from this supplier yet"
    lastText:
        string;

    // Ordered from this supplier before (the "Ordered before" filter)
    boughtBefore:
        boolean;

    // "MRP 400.00" / "MRP —"
    mrpText:
        string;

    // Stock line : "Stock — · On order 10 · Re-order 15"
    stockText:
        string;

    // an accessory : left out by the button Exclude Accessories
    accessory?:
        boolean;

    // The same figures, one by one, for the card's stock strip
    // (left out : the card shows stockText)
    stockQty?:
        number | null;
    onOrderQty?:
        number;
    reorderLevel?:
        number;
    // Status colour : red / amber (needs re-order) / green / ''
    stockTone:
        'red' | 'amber' | 'green' | '';

    // Most this order may take (Max Stock Level); null = no cap
    room:
        number | null;

    // Quantity already on the order (0 = not on it); its line's
    // figures are then the start values (the pick updates it)
    inOrderQty:
        number;

    start:
        ShelfFigures;

    // Shown but cannot be picked : the red mark on the card says
    // why ("Not Priced" : received, its price is not set yet)
    blockedText?:
        string;

    // Place boxes (Product Receiving) : the place the row starts at
    startPlace?:
        ShelfPlace;
}


// A place in the warehouse : rack · shelf · bin (0 = none)
export interface ShelfPlace
{
    rackId:
        number;

    shelf:
        number;

    bin:
        number;
}

// The place another picked row holds
export interface ShelfPlaced
extends ShelfPlace
{
    code:
        string;
}

export interface ShelfPlaceItem
{
    label:
        string;

    value:
        number;

    // Badge : free bins
    count?:
        string;
}

// Place boxes (Rack / Shelf / Bin) on every picked row (Product
// Receiving, owner 2026-11-30). The page answers what may be chosen;
// "others" = the places the other picked rows hold.
export interface ShelfPlaceApi
{
    required:
        () => boolean;

    racks:
        (code:string, others:ShelfPlaced[]) => ShelfPlaceItem[];

    shelves:
        (code:string, rackId:number, others:ShelfPlaced[]) => ShelfPlaceItem[];

    bins:
        (code:string, rackId:number, shelf:number, picked:number, others:ShelfPlaced[]) => ShelfPlaceItem[];

    // First free shelf · bin of a rack
    first:
        (code:string, rackId:number, others:ShelfPlaced[]) => { shelf:number; bin:number } | null;

    // First free bin of a shelf (0 = none)
    firstBin:
        (code:string, rackId:number, shelf:number, others:ShelfPlaced[]) => number;
}


export interface ShelfOptions
{
    // the price box takes paisa (2 decimals); default : whole taka
    // (Purchase - Cafe with Cafe Purchase Cost In Fraction ON)
    pricePaisa?: boolean;

    // MRP box (SP / AC)
    showMrp:
        boolean;

    // Margin % box (MRP invoice)
    showMargin:
        boolean;

    // Free Qty box (switch)
    showFree:
        boolean;

    // MRP needed on every pick (MRP invoice)
    mrpRequired:
        boolean;

    // "DP" / "Unit Price"
    priceWord:
        string;

    // "spare part / lubricant"
    itemWord:
        string;

    // "spare parts / lubricants"
    itemsWord:
        string;

    // Font Awesome icon of the item
    icon:
        string;
    // The record lines go to : 'order' (default) / 'purchase'
    docWord?:
        string;

    // Sales (Sales Invoices / Quotations, 2026-11-13) : the price
    // box shows the MRP read only (no price to type), the card's
    // "last from this supplier" strip is hidden
    salesMode?:
        boolean;

    // Quantity only (Product Receiving, 2026-11-30) : no price box,
    // no amounts, no "last from this supplier" strip; the pick is
    // just a quantity (capped by room)
    qtyOnly?:
        boolean;

    // What the cap (room) is called in its message; default
    // "Max Stock Level"
    roomWord?:
        string;

    // A click on a card already picked adds one to its quantity,
    // and the first click starts it at 1. On by default on every
    // page (owner 2026-12-01); false = the second click does nothing
    // The button Hide Zero Stock Item (owner 2026-12-06, Job Card
    // Requirements) : only the items in stock; hideZeroStock : it
    // starts on
    zeroStockFilter?:
        boolean;

    hideZeroStock?:
        boolean;

    // The button Exclude Accessories (owner 2026-12-06, Job Card
    // Requirements) : the items marked accessory are left out;
    // excludeAccessories : it starts on
    accessoryFilter?:
        boolean;

    excludeAccessories?:
        boolean;

    reclickAddsQty?:
        boolean;
}


export interface ShelfPick
{
    code:
        string;

    figures:
        ShelfFigures;

    // DP given (typed or from the last order); false = worked
    // out from MRP and Margin %
    dpTyped:
        boolean;

    // Place boxes on : the rack · shelf · bin chosen
    place?:
        ShelfPlace;
}
