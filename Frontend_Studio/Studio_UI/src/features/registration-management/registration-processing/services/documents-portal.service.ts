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
    HttpClient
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
from '../../../../environments/environment';

import
{
    DocumentPrintingPage,
    DocumentsPortalPage,
    PortalBrand,
    PortalChallanRow,
    PortalChassisRow,
    PortalFile,
    PortalHistory,
    PortalKind,
    PortalLetterRow,
    PortalMushakRow,
    PortalOurMushakRow
}
from '../models/documents-portal.model';


const pick =
    (x: any, name: string): any =>
        x?.[name] ?? x?.[name.charAt(0).toLowerCase() + name.slice(1)];

const text =
    (x: any, name: string): string =>
        String(pick(x, name) ?? '');

const num =
    (x: any, name: string): number =>
        Number(pick(x, name) ?? 0) || 0;

const flag =
    (x: any, name: string): boolean =>
        !!pick(x, name);

const day =
    (x: any, name: string): string =>
        text(x, name).substring(0, 10);


function toFile(x: any): PortalFile
{
    return {
        HasFile:flag(x, 'HasFile'),
        FileName:text(x, 'FileName'),
        Length:num(x, 'Length'),
        UploadedDate:day(x, 'UploadedDate')
    };
}

function toBrand(x: any): PortalBrand
{
    return {
        BrandId:num(x, 'BrandId'),
        BrandCode:text(x, 'BrandCode'),
        BrandName:text(x, 'BrandName'),
        CurrentLetterPublicId:text(x, 'CurrentLetterPublicId'),
        CurrentLetterNo:text(x, 'CurrentLetterNo'),
        CurrentLetterFrom:day(x, 'CurrentLetterFrom'),
        NextLetterNo:text(x, 'NextLetterNo')
    };
}

function toOurMushak(x: any): PortalOurMushakRow
{
    return {
        OurMushakId:text(x, 'OurMushakId'),
        Locked:flag(x, 'Locked'),
        InvoicePublicId:text(x, 'InvoicePublicId'),
        SalesInvoiceLineId:num(x, 'SalesInvoiceLineId'),
        MushakNo:text(x, 'MushakNo'),
        IsCorporate:flag(x, 'IsCorporate'),
        BikeCount:num(x, 'BikeCount'),
        InvoiceNo:text(x, 'InvoiceNo'),
        InvoiceDate:day(x, 'InvoiceDate'),
        Status:text(x, 'Status'),
        BrandId:num(x, 'BrandId'),
        BrandName:text(x, 'BrandName'),
        ChassisNo:text(x, 'ChassisNo'),
        EngineNo:text(x, 'EngineNo'),
        ModelName:text(x, 'ModelName'),
        CustomerName:text(x, 'CustomerName'),
        CustomerCode:text(x, 'CustomerCode'),
        Value:num(x, 'Value'),
        Vat:num(x, 'Vat'),
        Total:num(x, 'Total')
    };
}

function toMushak(x: any): PortalMushakRow
{
    return {
        PublicId:text(x, 'PublicId'),
        PurchaseId:num(x, 'PurchaseId'),
        PurchaseNo:text(x, 'PurchaseNo'),
        PurchaseDate:day(x, 'PurchaseDate'),
        SupplierCode:text(x, 'SupplierCode'),
        SupplierName:text(x, 'SupplierName'),
        MushakNo:text(x, 'MushakNo'),
        MushakDate:day(x, 'MushakDate'),
        Status:text(x, 'Status'),
        ChassisCount:num(x, 'ChassisCount'),
        BrandIds:((pick(x, 'BrandIds') ?? []) as any[]).map(v => Number(v) || 0),
        BrandNames:text(x, 'BrandNames'),
        File:toFile(pick(x, 'File'))
    };
}

function toLetter(x: any): PortalLetterRow
{
    return {
        PublicId:text(x, 'PublicId'),
        BrandId:num(x, 'BrandId'),
        BrandName:text(x, 'BrandName'),
        LetterNo:text(x, 'LetterNo'),
        EffectiveFrom:day(x, 'EffectiveFrom'),
        EffectiveTo:day(x, 'EffectiveTo'),
        Status:text(x, 'Status'),
        Remarks:text(x, 'Remarks'),
        File:toFile(pick(x, 'File'))
    };
}

function toChallan(x: any): PortalChallanRow
{
    return {
        PublicId:text(x, 'PublicId'),
        PaymentNo:text(x, 'PaymentNo'),
        ChallanNo:text(x, 'ChallanNo'),
        ChallanDate:day(x, 'ChallanDate'),
        ChassisCount:num(x, 'ChassisCount'),
        BrandId:num(x, 'BrandId'),
        BrandName:text(x, 'BrandName'),
        ChassisNo:text(x, 'ChassisNo'),
        ModelName:text(x, 'ModelName'),
        InvoiceNo:text(x, 'InvoiceNo'),
        CustomerName:text(x, 'CustomerName'),
        VatPayable:num(x, 'VatPayable'),
        File:toFile(pick(x, 'File'))
    };
}

function toChassis(x: any): PortalChassisRow
{
    return {
        MotorBikeUnitId:num(x, 'MotorBikeUnitId'),
        BrandId:num(x, 'BrandId'),
        BrandName:text(x, 'BrandName'),
        ChassisNo:text(x, 'ChassisNo'),
        EngineNo:text(x, 'EngineNo'),
        ModelName:text(x, 'ModelName'),
        InvoiceNo:text(x, 'InvoiceNo'),
        InvoiceDate:day(x, 'InvoiceDate'),
        CustomerName:text(x, 'CustomerName'),
        CustomerCode:text(x, 'CustomerCode'),
        InvoicePublicId:text(x, 'InvoicePublicId'),
        SalesInvoiceLineId:num(x, 'SalesInvoiceLineId'),
        OurMushakId:text(x, 'OurMushakId'),
        Locked:flag(x, 'Locked'),
        CkdStatus:text(x, 'CkdStatus') === 'Yes' ? 'Yes' : 'No',
        PurchasePublicId:text(x, 'PurchasePublicId'),
        PurchaseNo:text(x, 'PurchaseNo'),
        HasMushak:flag(x, 'HasMushak'),
        ChallanPublicId:text(x, 'ChallanPublicId'),
        PaymentNo:text(x, 'PaymentNo'),
        ChallanNo:text(x, 'ChallanNo'),
        HasChallan:flag(x, 'HasChallan'),
        SupplierName:text(x, 'SupplierName'),
        RegistrationProfileNo:text(x, 'RegistrationProfileNo'),
        RegistrationStatus:text(x, 'RegistrationStatus'),
        DeliveryPublicId:text(x, 'DeliveryPublicId'),
        Form17Full:flag(x, 'Form17Full'),
        Form17Missing:text(x, 'Form17Missing'),
        PrintCount:num(x, 'PrintCount'),
        LastPrinted:text(x, 'LastPrinted')
    };
}


//===============================================================
// Documents Portal API (hand-written page)
//===============================================================

// The page's data (Documents Portal; Document Printing reads it too)
function toPage(x: any): DocumentsPortalPage
{
    return {
        Brands:((pick(x, 'Brands') ?? []) as any[]).map(toBrand),
        Mushak:((pick(x, 'Mushak') ?? []) as any[]).map(toMushak),
        Letters:((pick(x, 'Letters') ?? []) as any[]).map(toLetter),
        OurMushak:((pick(x, 'OurMushak') ?? []) as any[]).map(toOurMushak),
        Challans:((pick(x, 'Challans') ?? []) as any[]).map(toChallan),
        Chassis:((pick(x, 'Chassis') ?? []) as any[]).map(toChassis),
        Today:day(x, 'Today'),
        Signers:((pick(x, 'Signers') ?? []) as any[]).map(s => ({ UserProfileId:num(s, 'UserProfileId'), Name:text(s, 'Name'), Designation:text(s, 'Designation') })),
        DefaultSignerId:num(x, 'DefaultSignerId')
    };
}

function toHistory(x: any): PortalHistory
{
    return {
        Area:text(x, 'Area'),
        Title:text(x, 'Title'),
        Description:text(x, 'Description'),
        UserName:text(x, 'UserName'),
        DateTime:text(x, 'DateTime')
    };
}


@Injectable(
{
    providedIn:'root'
})
export class DocumentsPortalService
{
    private readonly http =
        inject(HttpClient);

    private readonly url =
        `${environment.apiUrl}/registration-management/registration-processing/documents-portal`;


    getPage(): Observable<DocumentsPortalPage>
    {
        return this.http
            .get<any>(this.url)
            .pipe(map(toPage));
    }

    //===========================================================
    // Document Printing (Registration Control, 2026-11-24)
    //===========================================================

    private readonly printUrl =
        `${environment.apiUrl}/registration-management/registration-control/document-printing`;

    printingPage(): Observable<DocumentPrintingPage>
    {
        return this.http
            .get<any>(this.printUrl)
            .pipe(map(x => ({ Portal:toPage(pick(x, 'Portal') ?? {}), PrintSet:text(x, 'PrintSet') })));
    }

    savePrintSet(setText: string): Observable<unknown>
    {
        return this.http.put(`${this.printUrl}/set`, { SetText:setText });
    }

    // a set sent to print; printed before : isReprint + reason + remarks
    addPrintLog(body: { MotorBikeUnitId: number; Documents: string; Pages: number; IsReprint: boolean; Reason: string; Remarks: string }): Observable<unknown>
    {
        return this.http.post(`${this.printUrl}/log`, body);
    }

    printLogs(): Observable<PortalHistory[]>
    {
        return this.http
            .get<any[]>(`${this.printUrl}/history`)
            .pipe(map(rows => (rows ?? []).map(toHistory)));
    }

    // History drawer : every tab's actions, newest first
    history(): Observable<PortalHistory[]>
    {
        return this.http
            .get<any[]>(`${this.url}/history`)
            .pipe(
                map
                (
                    rows =>
                        (rows ?? []).map(toHistory)
                )
            );
    }

    upload(kind: PortalKind, publicId: string, file: File): Observable<any>
    {
        const form = new FormData();

        form.append('file', file, file.name);

        return this.http.post<any>(`${this.url}/${kind}/${publicId}`, form);
    }

    // A new specimen letter of a brand (the brand's Default; its
    // previous one is closed on effectiveFrom)
    addLetter(brandId: number, file: File, effectiveFrom: string, remarks: string): Observable<PortalLetterRow>
    {
        const form = new FormData();

        form.append('file', file, file.name);
        form.append('brandId', String(brandId));
        form.append('effectiveFrom', effectiveFrom);
        form.append('remarks', remarks);

        return this.http
            .post<any>(`${this.url}/letters`, form)
            .pipe(map(toLetter));
    }

    // true = printed in a document set and the re-upload switch is OFF
    copyLocked(kind: PortalKind, publicId: string): Observable<boolean>
    {
        return this.http
            .get<any>(`${this.url}/${kind}/${publicId}/lock`)
            .pipe(map(x => !!(x?.Locked ?? x?.locked)));
    }

    download(kind: PortalKind, publicId: string): Observable<Blob>
    {
        return this.http.get(`${this.url}/${kind}/${publicId}`, { responseType:'blob' });
    }
}
