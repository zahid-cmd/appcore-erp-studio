//===============================================================
// Imports
//===============================================================

import
{
    Injectable,
    inject
}
from '@angular/core';

import
{
    HttpClient,
    HttpParams
}
from '@angular/common/http';

import
{
    Observable,
    map
}
from 'rxjs';

import
{
    environment
}
from '../../../environments/environment';


//===============================================================
// Service Cafe (Service Operations; owner 2026-12-19). Hand-written,
// NO Code Synchronization. The API answers in camelCase : turned
// into the PascalCase of the models here.
//
// Errors : error?.error?.message holds the reason.
//===============================================================

export interface CafeCategory
{
    CafeCategoryId: number;
    PublicId: string;
    Code: string;
    Name: string;
    InventoryGroupCode: string;
    CogsGroupCode: string;
    SalesGroupCode: string;
    Remarks: string;
    IsActive: boolean;
    SubCategoryCount: number;
}

export interface CafeSubCategory
{
    CafeSubCategoryId: number;
    PublicId: string;
    CafeCategoryId: number;
    CategoryCode: string;
    CategoryName: string;
    Code: string;
    Name: string;
    InventorySubGroupCode: string;
    CogsSubGroupCode: string;
    SalesSubGroupCode: string;
    Remarks: string;
    IsActive: boolean;
    ItemCount: number;
}

export interface CafeItem
{
    CafeItemId: number;
    PublicId: string;
    // 0 : an item saved before the categories
    CafeCategoryId: number;
    CafeSubCategoryId: number;
    CategoryName: string;
    SubCategoryName: string;
    Code: string;
    Name: string;
    UnitName: string;
    SalePrice: number;
    VatPercent: number;
    IsStockItem: boolean;
    IsWelcomeDrink: boolean;
    IsOneDayValidity: boolean;
    InventoryLedgerCode: string;
    CogsLedgerCode: string;
    SalesLedgerCode: string;
    Remarks: string;
    IsActive: boolean;
}

export interface CafeItemsSetup
{
    Items: CafeItem[];
    Categories: CafeCategory[];
    SubCategories: CafeSubCategory[];
}

// The units of a cafe item : the fixed list of the Spare Parts and
// Accessories pages
export const CAFE_UNITS:
    readonly string[] =
[
    'Pcs',
    'Cup',
    'Box',
    'Packet',
    'Litre',
    'Kg'
];

// the three records of the page, as the API names them
export type CafeKind =
    'item' | 'category' | 'sub-category';

// ---------- Purchase - Cafe ----------

export interface CafePurchaseLine
{
    CafeItemId: number;
    ItemCode: string;
    ItemName: string;
    UnitName: string;
    Quantity: number;
    UnitCost: number;
    Amount: number;
}

export interface CafePurchase
{
    CafePurchaseId: number;
    PublicId: string;
    PurchaseNo: string;
    // 2026-12-20
    PurchaseDate: string;
    BranchId: number;
    BranchName: string;
    SupplierCode: string;
    SupplierName: string;
    SupplierInvoiceNo: string;
    Remarks: string;
    TotalAmount: number;
    // VAT Bill : VAT inside the unit costs
    IsVatBill: boolean;
    VatRate: number;
    VatAmount: number;
    // Draft | Posted | Cancelled
    Status: string;
    CancelReason: string;
    LineCount: number;
    Lines: CafePurchaseLine[];
}

// Cafe Sale
export interface CafeSaleLine
{
    CafeItemId: number;
    ItemCode: string;
    ItemName: string;
    UnitName: string;
    IsStockItem: boolean;
    Quantity: number;
    UnitPrice: number;
    Amount: number;
}

export interface CafeSale
{
    CafeSaleId: number;
    PublicId: string;
    SaleNo: string;
    SaleDate: string;
    BranchId: number;
    BranchName: string;
    CustomerId: number | null;
    CustomerCode: string;
    CustomerName: string;
    CustomerPhone: string;
    GrossAmount: number;
    DiscountPercent: number;
    DiscountAmount: number;
    NetAmount: number;
    // VAT inside the net amount (0 : none)
    VatRate: number;
    VatAmount: number;
    // true : VAT inside the prices; false : added on top
    VatIncluded: boolean;
    PaymentText: string;
    ReceiptVoucherNo: string;
    Remarks: string;
    Status: string;
    CancelReason: string;
    LineCount: number;
    Lines: CafeSaleLine[];
}

export interface CafeSaleCustomer
{
    CustomerId: number;
    Code: string;
    Name: string;
    Phone: string;
    IsWalkIn: boolean;
}

export interface CafeSaleSetup
{
    BranchId: number;
    BranchName: string;
    Block: string;
    Today: string;
    MaxDiscountPercent: number;
    // Sales VAT : Service Cafe in force today (0 : no VAT)
    VatRate: number;
    // VAT Included in MRP : ON = inside the price, OFF = on top
    VatIncluded: boolean;
    Items:
    {
        CafeItemId: number;
        Code: string;
        Name: string;
        UnitName: string;
        CafeCategoryId: number;
        CategoryName: string;
        CafeSubCategoryId: number;
        SubCategoryName: string;
        IsStockItem: boolean;
        SalePrice: number;
        StockQuantity: number;
    }[];
    Customers: CafeSaleCustomer[];
}

// Token Serve
export interface CafeTokenRow
{
    JobCardId: number;
    TokenNo: string;
    JobCardNo: string;
    JobDate: string;
    CustomerName: string;
    Mobile: string;
    RegistrationNo: string;
    ModelName: string;
    Status: string;
    ServePublicId: string | null;
    ServeNo: string;
    ItemName: string;
    CostAmount: number;
}

export interface CafeTokenDrink
{
    CafeItemId: number;
    Code: string;
    Name: string;
    UnitName: string;
    IsStockItem: boolean;
    StockQuantity: number;
}

export interface CafeTokenList
{
    BranchId: number;
    BranchName: string;
    Block: string;
    Today: string;
    Rows: CafeTokenRow[];
    Drinks: CafeTokenDrink[];
}

// Purchase Return - Cafe
export interface CafePurchaseReturnLine
{
    CafeItemId: number;
    ItemCode: string;
    ItemName: string;
    UnitName: string;
    Quantity: number;
    UnitCost: number;
    Amount: number;
}

export interface CafePurchaseReturn
{
    CafePurchaseReturnId: number;
    PublicId: string;
    ReturnNo: string;
    ReturnDate: string;
    BranchId: number;
    BranchName: string;
    CafePurchaseId: number;
    PurchaseNo: string;
    SupplierCode: string;
    SupplierName: string;
    TotalAmount: number;
    Remarks: string;
    Status: string;
    CancelReason: string;
    LineCount: number;
    Lines: CafePurchaseReturnLine[];
}

export interface CafePurchaseReturnSource
{
    CafePurchaseId: number;
    PurchaseNo: string;
    PurchaseDate: string;
    SupplierCode: string;
    SupplierName: string;
    SupplierInvoiceNo: string;
    Items:
    {
        CafeItemId: number;
        Code: string;
        Name: string;
        UnitName: string;
        PurchasedQuantity: number;
        ReturnedQuantity: number;
        StockQuantity: number;
        UnitCost: number;
    }[];
}

export interface CafePurchaseReturnSetup
{
    BranchId: number;
    BranchName: string;
    Block: string;
    Today: string;
    Purchases: CafePurchaseReturnSource[];
}

// Day End - Cafe
export interface CafeDayEndLine
{
    CafeItemId: number;
    ItemCode: string;
    ItemName: string;
    UnitName: string;
    DisposeQuantity: number;
    ReturnQuantity: number;
    DisposeAmount: number;
    ReturnAmount: number;
    ReturnedTo: string;
}

export interface CafeDayEnd
{
    CafeDayEndId: number;
    PublicId: string;
    DayEndNo: string;
    DayEndDate: string;
    BranchId: number;
    BranchName: string;
    DisposeAmount: number;
    ReturnAmount: number;
    Remarks: string;
    Status: string;
    CancelReason: string;
    LineCount: number;
    Lines: CafeDayEndLine[];
}

export interface CafeDayEndSetup
{
    BranchId: number;
    BranchName: string;
    Block: string;
    Today: string;
    Items:
    {
        CafeItemId: number;
        Code: string;
        Name: string;
        UnitName: string;
        CategoryName: string;
        IsOneDayValidity: boolean;
        StockQuantity: number;
        StockValue: number;
        ReturnableQuantity: number;
    }[];
}

// Cafe Stock (read only)
export interface CafeStockRow
{
    CafeItemId: number;
    Code: string;
    Name: string;
    CategoryName: string;
    SubCategoryName: string;
    UnitName: string;
    IsOneDayValidity: boolean;
    IsWelcomeDrink: boolean;
    IsActive: boolean;
    StockQuantity: number;
    QuantityIn: number;
    QuantityOut: number;
    StockValue: number;
    BatchCount: number;
    SalePrice: number;
}

export interface CafeStockBatch
{
    BatchNo: string;
    SourceType: string;
    SourceNo: string;
    ReceivedDate: string;
    QuantityIn: number;
    QuantityOut: number;
    Balance: number;
    UnitCost: number;
    Value: number;
}

export interface CafeStock
{
    BranchId: number;
    BranchName: string;
    Block: string;
    Items: CafeStockRow[];
}

export interface CafePurchaseSetup
{
    BranchId: number;
    BranchName: string;
    // why the page cannot be used on this branch ('' : it can)
    Block: string;
    // Workshop Configuration : Cafe Purchase Cost In Fraction
    AllowCostFraction: boolean;
    // Purchase VAT : Service Cafe in force today (0 : no VAT Bill)
    VatRate: number;
    Suppliers: { Code: string; Name: string }[];
    Items:
    {
        CafeItemId: number;
        Code: string;
        Name: string;
        UnitName: string;
        CafeCategoryId: number;
        CategoryName: string;
        CafeSubCategoryId: number;
        SubCategoryName: string;
        StockQuantity: number;
    }[];
}

// camelCase -> PascalCase, to any depth
function pascal(value: any): any
{
    if (Array.isArray(value))
    {
        return value.map(pascal);
    }

    if (value !== null && typeof value === 'object')
    {
        const row: Record<string, any> = {};

        for (const key of Object.keys(value))
        {
            row[key.charAt(0).toUpperCase() + key.slice(1)] = pascal(value[key]);
        }

        return row;
    }

    return value;
}

@Injectable(
{
    providedIn:'root'
})
export class CafeService
{
    private readonly http =
        inject(HttpClient);

    private readonly base =
        `${environment.apiUrl}/service-operations/service-cafe`;

    getItemsSetup(): Observable<CafeItemsSetup>
    {
        return this.http.get<any>(`${this.base}/cafe-items`).pipe(map(x => pascal(x) as CafeItemsSetup));
    }

    // The code a new record will get (parent : the category of a
    // sub category, the sub category of an item)
    getNextCode(kind: CafeKind, parentPublicId: string): Observable<string>
    {
        let params = new HttpParams().set('kind', kind);

        if (parentPublicId)
        {
            params = params.set('parent', parentPublicId);
        }

        return this.http.get<any>(`${this.base}/cafe-items/next-code`, { params }).pipe(map(x => String(x?.code ?? x?.Code ?? '')));
    }

    private path(kind: CafeKind): string
    {
        return kind === 'category' ? `${this.base}/cafe-items/categories`
            : kind === 'sub-category' ? `${this.base}/cafe-items/sub-categories`
            : `${this.base}/cafe-items`;
    }

    save(kind: CafeKind, publicId: string, body: any): Observable<any>
    {
        return (publicId
            ? this.http.put<any>(`${this.path(kind)}/${publicId}`, body)
            : this.http.post<any>(this.path(kind), body))
            .pipe(map(x => pascal(x)));
    }

    // Price Setup tab : [{ PublicId, SalePrice }]
    savePrices(prices: { PublicId: string; SalePrice: number }[]): Observable<any>
    {
        return this.http.put<any>(`${this.base}/cafe-items/prices`, prices);
    }

    remove(kind: CafeKind, publicId: string): Observable<void>
    {
        return this.http.delete<void>(`${this.path(kind)}/${publicId}`);
    }

    //===========================================================
    // Purchase - Cafe
    //===========================================================

    getPurchases(from: string, to: string, search: string): Observable<CafePurchase[]>
    {
        let params = new HttpParams();

        if (from) { params = params.set('from', from); }
        if (to) { params = params.set('to', to); }
        if (search) { params = params.set('search', search); }

        return this.http.get<any>(`${this.base}/purchases`, { params }).pipe(map(x => pascal(x) as CafePurchase[]));
    }

    getPurchaseSetup(): Observable<CafePurchaseSetup>
    {
        return this.http.get<any>(`${this.base}/purchases/setup`).pipe(map(x => pascal(x) as CafePurchaseSetup));
    }

    getPurchaseNextNo(date: string): Observable<string>
    {
        return this.http
            .get<any>(`${this.base}/purchases/next-no`, { params:new HttpParams().set('date', date) })
            .pipe(map(x => String(x?.purchaseNo ?? x?.PurchaseNo ?? '')));
    }

    getPurchase(publicId: string): Observable<CafePurchase>
    {
        return this.http.get<any>(`${this.base}/purchases/${publicId}`).pipe(map(x => pascal(x) as CafePurchase));
    }

    savePurchase(publicId: string, body: any): Observable<CafePurchase>
    {
        return (publicId
            ? this.http.put<any>(`${this.base}/purchases/${publicId}`, body)
            : this.http.post<any>(`${this.base}/purchases`, body))
            .pipe(map(x => pascal(x) as CafePurchase));
    }

    deletePurchase(publicId: string): Observable<void>
    {
        return this.http.delete<void>(`${this.base}/purchases/${publicId}`);
    }

    postPurchase(publicId: string): Observable<void>
    {
        return this.http.post<void>(`${this.base}/purchases/${publicId}/post`, {});
    }

    cancelPurchase(publicId: string, reason: string): Observable<void>
    {
        return this.http.post<void>(`${this.base}/purchases/${publicId}/cancel`, { Reason:reason });
    }

    //===========================================================
    // Cafe Sale
    //===========================================================

    getSales(from: string, to: string, search: string): Observable<CafeSale[]>
    {
        let params = new HttpParams();

        if (from) { params = params.set('from', from); }
        if (to) { params = params.set('to', to); }
        if (search) { params = params.set('search', search); }

        return this.http.get<any>(`${this.base}/sales`, { params }).pipe(map(x => pascal(x) as CafeSale[]));
    }

    getSaleSetup(): Observable<CafeSaleSetup>
    {
        return this.http.get<any>(`${this.base}/sales/setup`).pipe(map(x => pascal(x) as CafeSaleSetup));
    }

    getSaleNextNo(): Observable<string>
    {
        return this.http.get<any>(`${this.base}/sales/next-no`).pipe(map(x => String(pascal(x)?.SaleNo ?? '')));
    }

    getSale(publicId: string): Observable<CafeSale>
    {
        return this.http.get<any>(`${this.base}/sales/${publicId}`).pipe(map(x => pascal(x) as CafeSale));
    }

    // saves and posts at once
    saveSale(body: any): Observable<CafeSale>
    {
        return this.http.post<any>(`${this.base}/sales`, body).pipe(map(x => pascal(x) as CafeSale));
    }

    // a new walk-in customer (name + phone)
    addSaleWalkIn(name: string, phone: string): Observable<CafeSaleCustomer>
    {
        return this.http.post<any>(`${this.base}/sales/walk-in`, { Name:name, Phone:phone }).pipe(map(x => pascal(x) as CafeSaleCustomer));
    }

    cancelSale(publicId: string, reason: string): Observable<void>
    {
        return this.http.post<void>(`${this.base}/sales/${publicId}/cancel`, { Reason:reason });
    }

    //===========================================================
    // Token Serve
    //===========================================================

    getTokens(from: string, to: string, search: string): Observable<CafeTokenList>
    {
        let params = new HttpParams();

        if (from) { params = params.set('from', from); }
        if (to) { params = params.set('to', to); }
        if (search) { params = params.set('search', search); }

        return this.http.get<any>(`${this.base}/token-serve`, { params }).pipe(map(x => pascal(x) as CafeTokenList));
    }

    serveToken(jobCardId: number, cafeItemId: number): Observable<CafeTokenRow>
    {
        return this.http.post<any>(`${this.base}/token-serve`, { JobCardId:jobCardId, CafeItemId:cafeItemId }).pipe(map(x => pascal(x) as CafeTokenRow));
    }

    cancelTokenServe(publicId: string): Observable<void>
    {
        return this.http.post<void>(`${this.base}/token-serve/${publicId}/cancel`, {});
    }

    //===========================================================
    // Purchase Return - Cafe
    //===========================================================

    getPurchaseReturns(from: string, to: string, search: string): Observable<CafePurchaseReturn[]>
    {
        let params = new HttpParams();

        if (from) { params = params.set('from', from); }
        if (to) { params = params.set('to', to); }
        if (search) { params = params.set('search', search); }

        return this.http.get<any>(`${this.base}/purchase-returns`, { params }).pipe(map(x => pascal(x) as CafePurchaseReturn[]));
    }

    getPurchaseReturnSetup(): Observable<CafePurchaseReturnSetup>
    {
        return this.http.get<any>(`${this.base}/purchase-returns/setup`).pipe(map(x => pascal(x) as CafePurchaseReturnSetup));
    }

    getPurchaseReturnNextNo(): Observable<string>
    {
        return this.http.get<any>(`${this.base}/purchase-returns/next-no`).pipe(map(x => String(pascal(x)?.ReturnNo ?? '')));
    }

    getPurchaseReturn(publicId: string): Observable<CafePurchaseReturn>
    {
        return this.http.get<any>(`${this.base}/purchase-returns/${publicId}`).pipe(map(x => pascal(x) as CafePurchaseReturn));
    }

    // posts at once
    savePurchaseReturn(body: any): Observable<CafePurchaseReturn>
    {
        return this.http.post<any>(`${this.base}/purchase-returns`, body).pipe(map(x => pascal(x) as CafePurchaseReturn));
    }

    cancelPurchaseReturn(publicId: string, reason: string): Observable<void>
    {
        return this.http.post<void>(`${this.base}/purchase-returns/${publicId}/cancel`, { Reason:reason });
    }

    //===========================================================
    // Day End - Cafe
    //===========================================================

    getDayEnds(from: string, to: string, search: string): Observable<CafeDayEnd[]>
    {
        let params = new HttpParams();

        if (from) { params = params.set('from', from); }
        if (to) { params = params.set('to', to); }
        if (search) { params = params.set('search', search); }

        return this.http.get<any>(`${this.base}/day-end`, { params }).pipe(map(x => pascal(x) as CafeDayEnd[]));
    }

    getDayEndSetup(): Observable<CafeDayEndSetup>
    {
        return this.http.get<any>(`${this.base}/day-end/setup`).pipe(map(x => pascal(x) as CafeDayEndSetup));
    }

    getDayEndNextNo(): Observable<string>
    {
        return this.http.get<any>(`${this.base}/day-end/next-no`).pipe(map(x => String(pascal(x)?.DayEndNo ?? '')));
    }

    getDayEnd(publicId: string): Observable<CafeDayEnd>
    {
        return this.http.get<any>(`${this.base}/day-end/${publicId}`).pipe(map(x => pascal(x) as CafeDayEnd));
    }

    // posts at once
    saveDayEnd(body: any): Observable<CafeDayEnd>
    {
        return this.http.post<any>(`${this.base}/day-end`, body).pipe(map(x => pascal(x) as CafeDayEnd));
    }

    cancelDayEnd(publicId: string, reason: string): Observable<void>
    {
        return this.http.post<void>(`${this.base}/day-end/${publicId}/cancel`, { Reason:reason });
    }

    //===========================================================
    // Cafe Stock (read only)
    //===========================================================

    getStock(): Observable<CafeStock>
    {
        return this.http.get<any>(`${this.base}/stock`).pipe(map(x => pascal(x) as CafeStock));
    }

    getStockBatches(cafeItemId: number): Observable<CafeStockBatch[]>
    {
        return this.http.get<any>(`${this.base}/stock/${cafeItemId}`).pipe(map(x => pascal(x) as CafeStockBatch[]));
    }
}
