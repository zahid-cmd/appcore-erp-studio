//===============================================================
// EMI Claim Collections (hand-written page, NO Code Sync) : what
// the supplier of ONE brand gave against the approved EMI Claim
// Sheets, as money (bank / cash) or as an adjustment against what
// the company owes the supplier. Dates are yyyy-MM-dd texts.
//===============================================================

// How the claim was received
export const EMI_CLAIM_RECEIVE_MODES:
    { label: string; value: string }[] =
[
    { label:'Bank / Cash', value:'Money' },
    { label:'Adjust with supplier', value:'Adjustment' }
];

export function emiClaimModeText(mode: string): string
{
    return EMI_CLAIM_RECEIVE_MODES.find(x => x.value === mode)?.label ?? mode;
}

// A row of the list
export interface EmiClaimCollectionRow
{
    PublicId: string;
    CollectionNo: string;
    CollectionDate: string;
    BrandId: number;
    BrandName: string;
    // Money / Adjustment
    ReceiveMode: string;
    // The bank / cash account, or the supplier
    AccountName: string;
    ReferenceNo: string;
    Amount: number;
    SheetCount: number;
    SheetNos: string;
    Remarks: string;
    IsCancelled: boolean;
    CancelReason: string;
}

// A brand with a sheet that waits for money, and its supplier
export interface EmiClaimCollectionBrand
{
    BrandId: number;
    BrandName: string;
    ClaimLedgerCode: string;
    ClaimLedgerName: string;
    // '' : the brand has no supplier (no adjustment)
    SupplierCode: string;
    SupplierName: string;
    PayableLedgerCode: string;
    PayableLedgerName: string;
}

// A sheet that waits for money (Approved / Partly Collected)
export interface EmiClaimOpenSheet
{
    PublicId: string;
    SheetNo: string;
    SheetDate: string;
    BrandId: number;
    PeriodFrom: string;
    PeriodTo: string;
    ApprovalDate: string;
    // What was claimed, and what the supplier cut at approval
    ClaimTotal: number;
    CutTotal: number;
    ApprovedTotal: number;
    CollectedTotal: number;
    Balance: number;
}

// A bank / cash account the money can go to
export interface EmiClaimMoneyAccount
{
    LedgerCode: string;
    LedgerName: string;
    LedgerType: string;
}

export interface EmiClaimCollectionsPage
{
    Today: string;
    Collections: EmiClaimCollectionRow[];
    Brands: EmiClaimCollectionBrand[];
    OpenSheets: EmiClaimOpenSheet[];
    Accounts: EmiClaimMoneyAccount[];
}

export interface EmiClaimCollectionLine
{
    SheetNo: string;
    SheetDate: string;
    Period: string;
    BalanceBefore: number;
    Amount: number;
    // What this collection cut of the sheet (written off)
    Cut: number;
    // The sheet today
    SheetStatus: string;
}

// A collection with its sheets (the form, the print)
export interface EmiClaimCollection
    extends EmiClaimCollectionRow
{
    BranchName: string;
    DebitLedgerCode: string;
    DebitLedgerName: string;
    SupplierName: string;
    Lines: EmiClaimCollectionLine[];
}
