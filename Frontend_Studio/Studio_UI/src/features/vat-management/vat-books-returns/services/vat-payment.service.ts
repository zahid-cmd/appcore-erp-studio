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
    PayVat,
    VatChallanRow,
    VatChassisRow,
    VatPaymentPage,
    VatPaymentResult
}
from '../models/vat-payment.model';


const pick =
    (x: any, name: string): any =>
        x?.[name] ?? x?.[name.charAt(0).toLowerCase() + name.slice(1)];

const text =
    (x: any, name: string): string =>
        String(pick(x, name) ?? '');

const num =
    (x: any, name: string): number =>
        Number(pick(x, name) ?? 0) || 0;

const day =
    (x: any, name: string): string =>
        text(x, name).substring(0, 10);


function toChassis(x: any): VatChassisRow
{
    return {
        SalesInvoiceLineId:num(x, 'SalesInvoiceLineId'),
        SalesInvoiceId:num(x, 'SalesInvoiceId'),
        InvoiceNo:text(x, 'InvoiceNo'),
        InvoiceDate:day(x, 'InvoiceDate'),
        BranchId:num(x, 'BranchId'),
        BranchName:text(x, 'BranchName'),
        CustomerCode:text(x, 'CustomerCode'),
        CustomerName:text(x, 'CustomerName'),
        ModelName:text(x, 'ModelName'),
        ChassisNo:text(x, 'ChassisNo'),
        EngineNo:text(x, 'EngineNo'),
        VatPayable:num(x, 'VatPayable'),
        Status:text(x, 'Status') === 'Paid' ? 'Paid' : 'Pending',
        ChallanPublicId:text(x, 'ChallanPublicId'),
        PaymentNo:text(x, 'PaymentNo'),
        ChallanNo:text(x, 'ChallanNo'),
        ChallanDate:day(x, 'ChallanDate')
    };
}


function toChallan(x: any): VatChallanRow
{
    return {
        VatChallanId:num(x, 'VatChallanId'),
        PublicId:text(x, 'PublicId'),
        PaymentNo:text(x, 'PaymentNo'),
        ChallanNo:text(x, 'ChallanNo'),
        ChallanDate:day(x, 'ChallanDate'),
        BranchName:text(x, 'BranchName'),
        ChassisCount:num(x, 'ChassisCount'),
        VatPayable:num(x, 'VatPayable'),
        Adjustment:num(x, 'Adjustment'),
        PaidAmount:num(x, 'PaidAmount'),
        PayMode:text(x, 'PayMode'),
        PayLedgerName:text(x, 'PayLedgerName'),
        BankReference:text(x, 'BankReference'),
        PaymentVoucherNo:text(x, 'PaymentVoucherNo'),
        JournalVoucherNo:text(x, 'JournalVoucherNo'),
        HasCopy:!!pick(x, 'HasCopy'),
        CopyFileName:text(x, 'CopyFileName'),
        Status:text(x, 'Status'),
        CancelReason:text(x, 'CancelReason'),
        Narration:text(x, 'Narration')
    };
}


function toResult(x: any): VatPaymentResult
{
    return {
        PublicId:text(x, 'PublicId'),
        PaymentNo:text(x, 'PaymentNo'),
        ChallanNo:text(x, 'ChallanNo'),
        ChassisCount:num(x, 'ChassisCount'),
        VatPayable:num(x, 'VatPayable'),
        Adjustment:num(x, 'Adjustment'),
        PaidAmount:num(x, 'PaidAmount'),
        PaymentVoucherNo:text(x, 'PaymentVoucherNo'),
        JournalVoucherNo:text(x, 'JournalVoucherNo')
    };
}


//===============================================================
// VAT Payment - MB API (hand-written page)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class VatPaymentService
{
    private readonly http =
        inject(HttpClient);

    private readonly url =
        `${environment.apiUrl}/vat-management/vat-books-returns/vat-payment`;


    getPage(): Observable<VatPaymentPage>
    {
        return this.http
            .get<any>(this.url)
            .pipe(
                map
                (
                    x =>
                    ({
                        Today:day(x, 'Today'),
                        BranchId:num(x, 'BranchId'),
                        BranchName:text(x, 'BranchName'),
                        PayableLedgerCode:text(x, 'PayableLedgerCode'),
                        PayableLedgerName:text(x, 'PayableLedgerName'),
                        ReimbursementLedgerCode:text(x, 'ReimbursementLedgerCode'),
                        ReimbursementLedgerName:text(x, 'ReimbursementLedgerName'),
                        ReimbursementBalance:num(x, 'ReimbursementBalance'),
                        SetupNote:text(x, 'SetupNote'),
                        Chassis:((pick(x, 'Chassis') ?? []) as any[]).map(toChassis),
                        Challans:((pick(x, 'Challans') ?? []) as any[]).map(toChallan)
                    })
                )
            );
    }

    pay(model: PayVat): Observable<VatPaymentResult>
    {
        return this.http
            .post<any>(`${this.url}/pay`, model)
            .pipe(map(x => toResult(x)));
    }

    cancel(publicId: string, reason: string): Observable<VatPaymentResult>
    {
        return this.http
            .put<any>(`${this.url}/${publicId}/cancel`, { Reason:reason })
            .pipe(map(x => toResult(x)));
    }

    uploadCopy(publicId: string, file: File): Observable<any>
    {
        const form = new FormData();

        form.append('file', file, file.name);

        return this.http.post<any>(`${this.url}/${publicId}/copy`, form);
    }

    downloadCopy(publicId: string): Observable<Blob>
    {
        return this.http.get(`${this.url}/${publicId}/copy`, { responseType:'blob' });
    }

    getHistory(challanId: number): Observable<any[]>
    {
        return this.http.get<any[]>(`${this.url}/history/${challanId}`);
    }
}
