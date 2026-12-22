//===============================================================
// Service Tools service (Service Operations)
//
//   reg = /service-operations/service-tools/tool-register
//   GET    {reg}/setup
//   GET    {reg}/list?search=&branchId=&holderId=&status=&due=&sort=&dir=&page=&pageSize=
//   GET    {reg}/{publicId}
//   POST   {reg}             PUT {reg}/{publicId}     DELETE {reg}/{publicId}
//   POST   {reg}/holders     PUT {reg}/holders/{id}   DELETE {reg}/holders/{id}
//
//   cnt = /service-operations/service-tools/tool-counts
//   GET    {cnt}/setup
//   GET    {cnt}/list?search=&branchId=&type=&signed=&page=&pageSize=
//   GET    {cnt}/lines?branchId=&holderId=
//   GET    {cnt}/{publicId}
//   POST   {cnt}             PUT {cnt}/{publicId}/signed
//
// Answers are made PascalCase whatever the API's JSON naming.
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

import
{
    Tool,
    ToolCategory,
    ToolCategorySave,
    ToolSetupData,
    ToolType,
    ToolTypeSave,
    ToolCount,
    ToolCountJournal,
    ToolCountLine,
    ToolDisposal,
    ToolDisposalList,
    ToolDisposalSave,
    ToolProcurementSetup,
    ToolPurchase,
    ToolPurchaseList,
    ToolPurchaseSave,
    ToolCountList,
    ToolCountSave,
    ToolCountSetup,
    ToolHolder,
    ToolHolderSave,
    ToolAllocation,
    ToolAllocationList,
    ToolAllocationSave,
    ToolList,
    ToolStock,
    ToolSave,
    ToolSetup
}
from './service-tools.model';


// camelCase keys to PascalCase, all the way down
function pascal
(
    value:
        any
):
    any
{
    if (Array.isArray(value))
    {
        return value.map(pascal);
    }

    if (value && typeof value === 'object')
    {
        const out:
            any = {};

        for (const key of Object.keys(value))
        {
            out[key.charAt(0).toUpperCase() + key.substring(1)] =
                pascal(value[key]);
        }

        return out;
    }

    return value;
}

export interface ToolListQuery
{
    search:string;
    branchId:number;
    holderId:number;
    status:string;
    due:boolean;
    sort:string;
    dir:'asc' | 'desc';
    page:number;
    pageSize:number;
}

export interface ToolCountListQuery
{
    search:string;
    branchId:number;
    type:string;
    signed:string;
    page:number;
    pageSize:number;
}


@Injectable
({
    providedIn:'root'
})
export class ServiceToolsService
{
    private readonly http =
        inject(HttpClient);

    private readonly reg =
        `${environment.apiUrl}/service-operations/service-tools/tool-register`;

    private readonly cnt =
        `${environment.apiUrl}/service-operations/service-tools/tool-counts`;

    private readonly set =
        `${environment.apiUrl}/service-operations/service-tools/tools-setup`;

    private readonly pro =
        `${environment.apiUrl}/service-operations/service-tools/tool-procurement`;


    //===========================================================
    // Tool Register
    //===========================================================

    getSetup():
        Observable<ToolSetup>
    {
        return this.http
            .get<any>(`${this.reg}/setup`)
            .pipe(map(pascal));
    }

    getList
    (
        query:
            ToolListQuery
    ):
        Observable<ToolList>
    {
        const params =
            new HttpParams()
                .set('search', query.search ?? '')
                .set('branchId', String(query.branchId || 0))
                .set('holderId', String(query.holderId || 0))
                .set('status', query.status ?? '')
                .set('due', query.due ? 'true' : 'false')
                .set('sort', query.sort ?? '')
                .set('dir', query.dir ?? 'asc')
                .set('page', String(query.page || 1))
                .set('pageSize', String(query.pageSize || 10));

        return this.http
            .get<any>(`${this.reg}/list`, { params })
            .pipe(map(pascal));
    }

    //-----------------------------------------------------------
    // Allocation (owner 2026-12-18)
    //-----------------------------------------------------------

    getAllocations(search: string, branchId: number, page: number, pageSize: number): Observable<ToolAllocationList>
    {
        const params =
            new HttpParams()
                .set('search', search ?? '')
                .set('branchId', String(branchId || 0))
                .set('page', String(page || 1))
                .set('pageSize', String(pageSize || 10));

        return this.http
            .get<any>(`${this.reg}/allocations`, { params })
            .pipe(map(pascal));
    }

    // the number a new allocation will take (TALC-...), '' when none
    peekAllocationNo(branchId: number, date: string): Observable<string>
    {
        return this.http
            .get<any>(`${this.reg}/allocations/next-no`, { params:{ branchId:String(branchId), date } })
            .pipe(map(r => String(r?.allocationNo ?? r?.AllocationNo ?? '')));
    }

    // what a holder has that can be given
    getAllocationStock(branchId: number, holderId: number, all = false): Observable<ToolStock[]>
    {
        return this.http
            .get<any>(`${this.reg}/allocations/stock`, { params:{ branchId:String(branchId), holderId:String(holderId), all:String(all) } })
            .pipe(map(pascal));
    }

    getAllocation(publicId: string): Observable<ToolAllocation>
    {
        return this.http
            .get<any>(`${this.reg}/allocations/${publicId}`)
            .pipe(map(pascal));
    }

    saveAllocation(input: ToolAllocationSave): Observable<ToolAllocation>
    {
        return this.http
            .post<any>(`${this.reg}/allocations`, input)
            .pipe(map(pascal));
    }

    // edit : the tools, given / received by and remarks
    updateAllocation(publicId: string, input: ToolAllocationSave): Observable<ToolAllocation>
    {
        return this.http
            .put<any>(`${this.reg}/allocations/${publicId}`, input)
            .pipe(map(pascal));
    }

    // the edit form : the "from" holder's tools with this allocation undone
    getAllocationEditStock(publicId: string): Observable<ToolStock[]>
    {
        return this.http
            .get<any>(`${this.reg}/allocations/${publicId}/stock`)
            .pipe(map(pascal));
    }

    // the toolboxes that already have an allocation (not offered as "to")
    getAllocatedHolders(branchId: number): Observable<number[]>
    {
        return this.http
            .get<any>(`${this.reg}/allocations/allocated-holders`, { params:{ branchId:String(branchId) } })
            .pipe(map(r => (Array.isArray(r) ? r : []).map((x: any) => Number(x))));
    }

    get
    (
        publicId:
            string
    ):
        Observable<Tool>
    {
        return this.http
            .get<any>(`${this.reg}/${publicId}`)
            .pipe(map(pascal));
    }

    create
    (
        input:
            ToolSave
    ):
        Observable<Tool>
    {
        return this.http
            .post<any>(this.reg, input)
            .pipe(map(pascal));
    }

    update
    (
        publicId:
            string,
        input:
            ToolSave
    ):
        Observable<Tool>
    {
        return this.http
            .put<any>(`${this.reg}/${publicId}`, input)
            .pipe(map(pascal));
    }

    delete
    (
        publicId:
            string
    ):
        Observable<unknown>
    {
        return this.http
            .delete(`${this.reg}/${publicId}`);
    }

    createHolder
    (
        input:
            ToolHolderSave
    ):
        Observable<ToolHolder>
    {
        return this.http
            .post<any>(`${this.reg}/holders`, input)
            .pipe(map(pascal));
    }

    updateHolder
    (
        publicId:
            string,
        input:
            ToolHolderSave
    ):
        Observable<ToolHolder>
    {
        return this.http
            .put<any>(`${this.reg}/holders/${publicId}`, input)
            .pipe(map(pascal));
    }

    deleteHolder
    (
        publicId:
            string
    ):
        Observable<unknown>
    {
        return this.http
            .delete(`${this.reg}/holders/${publicId}`);
    }


    //===========================================================
    // Tool Counts
    //===========================================================

    getCountSetup():
        Observable<ToolCountSetup>
    {
        return this.http
            .get<any>(`${this.cnt}/setup`)
            .pipe(map(pascal));
    }

    getCounts
    (
        query:
            ToolCountListQuery
    ):
        Observable<ToolCountList>
    {
        const params =
            new HttpParams()
                .set('search', query.search ?? '')
                .set('branchId', String(query.branchId || 0))
                .set('type', query.type ?? '')
                .set('signed', query.signed ?? '')
                .set('page', String(query.page || 1))
                .set('pageSize', String(query.pageSize || 10));

        return this.http
            .get<any>(`${this.cnt}/list`, { params })
            .pipe(map(pascal));
    }

    getCountLines
    (
        branchId:
            number,
        holderId:
            number
    ):
        Observable<ToolCountLine[]>
    {
        const params =
            new HttpParams()
                .set('branchId', String(branchId || 0))
                .set('holderId', String(holderId || 0));

        return this.http
            .get<any>(`${this.cnt}/lines`, { params })
            .pipe(map(pascal));
    }

    getCount
    (
        publicId:
            string
    ):
        Observable<ToolCount>
    {
        return this.http
            .get<any>(`${this.cnt}/${publicId}`)
            .pipe(map(pascal));
    }

    createCount
    (
        input:
            ToolCountSave
    ):
        Observable<ToolCount>
    {
        return this.http
            .post<any>(this.cnt, input)
            .pipe(map(pascal));
    }

    // the journal the shorts make : a preview of the lines typed
    previewCountJournal
    (
        lines:
            { ServiceToolId:number; ExpectedQty:number; FoundQty:number }[]
    ):
        Observable<ToolCountJournal>
    {
        return this.http
            .post<any>(`${this.cnt}/journal-preview`, { Lines:lines })
            .pipe(map(pascal));
    }

    // a saved count's journal (posted once marked signed)
    getCountJournal
    (
        publicId:
            string
    ):
        Observable<ToolCountJournal>
    {
        return this.http
            .get<any>(`${this.cnt}/${publicId}/journal`)
            .pipe(map(pascal));
    }

    // undo the signing : Fixed Assets deletes the disposals it made
    unsignCount(publicId: string, reason: string): Observable<ToolCount>
    {
        return this.http
            .put<any>(`${this.cnt}/${publicId}/unsign`, { Reason:reason })
            .pipe(map(pascal));
    }

    markSigned
    (
        publicId:
            string,
        signedDate:
            string
    ):
        Observable<ToolCount>
    {
        return this.http
            .put<any>(`${this.cnt}/${publicId}/signed`, { SignedDate:signedDate })
            .pipe(map(pascal));
    }


    //===========================================================
    // Tool Purchases & Disposals
    //===========================================================

    getProcurementSetup():
        Observable<ToolProcurementSetup>
    {
        return this.http
            .get<any>(`${this.pro}/setup`)
            .pipe(map(pascal));
    }

    getPurchases
    (
        query:
        {
            search:string;
            branchId:number;
            status:string;
            page:number;
            pageSize:number;
        }
    ):
        Observable<ToolPurchaseList>
    {
        const params =
            new HttpParams()
                .set('search', query.search ?? '')
                .set('branchId', String(query.branchId || 0))
                .set('status', query.status ?? '')
                .set('page', String(query.page || 1))
                .set('pageSize', String(query.pageSize || 10));

        return this.http
            .get<any>(`${this.pro}/purchases`, { params })
            .pipe(map(pascal));
    }

    getPurchase(publicId: string): Observable<ToolPurchase>
    {
        return this.http.get<any>(`${this.pro}/purchases/${publicId}`).pipe(map(pascal));
    }

    createPurchase(input: ToolPurchaseSave): Observable<ToolPurchase>
    {
        return this.http.post<any>(`${this.pro}/purchases`, input).pipe(map(pascal));
    }

    updatePurchase(publicId: string, input: ToolPurchaseSave): Observable<ToolPurchase>
    {
        return this.http.put<any>(`${this.pro}/purchases/${publicId}`, input).pipe(map(pascal));
    }

    postPurchase(publicId: string): Observable<ToolPurchase>
    {
        return this.http.put<any>(`${this.pro}/purchases/${publicId}/post`, {}).pipe(map(pascal));
    }

    unpostPurchase(publicId: string, reason: string): Observable<ToolPurchase>
    {
        return this.http.put<any>(`${this.pro}/purchases/${publicId}/unpost`, { Reason:reason }).pipe(map(pascal));
    }

    deletePurchase(publicId: string): Observable<unknown>
    {
        return this.http.delete(`${this.pro}/purchases/${publicId}`);
    }

    getDisposals
    (
        query:
        {
            search:string;
            branchId:number;
            page:number;
            pageSize:number;
        }
    ):
        Observable<ToolDisposalList>
    {
        const params =
            new HttpParams()
                .set('search', query.search ?? '')
                .set('branchId', String(query.branchId || 0))
                .set('page', String(query.page || 1))
                .set('pageSize', String(query.pageSize || 10));

        return this.http
            .get<any>(`${this.pro}/disposals`, { params })
            .pipe(map(pascal));
    }

    getDisposal(publicId: string): Observable<ToolDisposal>
    {
        return this.http.get<any>(`${this.pro}/disposals/${publicId}`).pipe(map(pascal));
    }

    createDisposal(input: ToolDisposalSave): Observable<ToolDisposal>
    {
        return this.http.post<any>(`${this.pro}/disposals`, input).pipe(map(pascal));
    }

    reverseDisposal(publicId: string, reason: string): Observable<unknown>
    {
        return this.http.put(`${this.pro}/disposals/${publicId}/reverse`, { Reason:reason });
    }


    //===========================================================
    // Tools Setup
    //===========================================================

    getToolsSetup(): Observable<ToolSetupData>
    {
        return this.http.get<any>(`${this.set}/setup`).pipe(map(pascal));
    }

    saveCategory(publicId: string | null, input: ToolCategorySave): Observable<ToolCategory>
    {
        return (publicId
            ? this.http.put<any>(`${this.set}/categories/${publicId}`, input)
            : this.http.post<any>(`${this.set}/categories`, input))
            .pipe(map(pascal));
    }

    deleteCategory(publicId: string): Observable<unknown>
    {
        return this.http.delete(`${this.set}/categories/${publicId}`);
    }

    saveType(publicId: string | null, input: ToolTypeSave): Observable<ToolType>
    {
        return (publicId
            ? this.http.put<any>(`${this.set}/types/${publicId}`, input)
            : this.http.post<any>(`${this.set}/types`, input))
            .pipe(map(pascal));
    }

    deleteType(publicId: string): Observable<unknown>
    {
        return this.http.delete(`${this.set}/types/${publicId}`);
    }

    // the most recently deleted tool / category comes back
    restoreTools(kind: 'types' | 'categories'): Observable<unknown>
    {
        return this.http.put(`${this.set}/${kind}/restore`, {});
    }

    // the History drawer of the Tools Setup tabs
    getToolsSetupHistory(kind: 'types' | 'categories'): Observable<any[]>
    {
        return this.http.get<any[]>(`${this.set}/history`, { params:{ entity:kind } });
    }

    // the number a new tool purchase will take (PITP-...), '' when none
    peekPurchaseNo(branchId: number, date: string): Observable<string>
    {
        return this.http
            .get<any>(`${this.pro}/purchases/next-no`, { params:{ branchId:String(branchId), date } })
            .pipe(map(r => String(r?.purchaseNo ?? r?.PurchaseNo ?? '')));
    }

    // a tool's photo : multipart "file" -> the stored path
    uploadTypeImage(publicId: string, file: File): Observable<string>
    {
        const form =
            new FormData();

        form.append('file', file, file.name);

        return this.http.post(`${this.set}/types/${publicId}/image`, form, { responseType:'text' });
    }

    deleteTypeImage(publicId: string): Observable<unknown>
    {
        return this.http.delete(`${this.set}/types/${publicId}/image`);
    }

    // a stored path (/uploads/tool-images/...) as a full URL : served
    // from the API root (apiUrl without /api) ; '' stays ''
    imageUrl(path: string | null | undefined): string
    {
        const value =
            (path ?? '').trim();

        if (!value || /^(https?:|blob:|data:)/i.test(value))
        {
            return value;
        }

        const root =
            environment.apiUrl.replace(/\/+$/, '').replace(/\/api$/i, '');

        return `${root}/${value.replace(/^\/+/, '')}`;
    }
}
