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
from '../../../environments/environment';

import
{
    EmiAgreementCheque,
    EmiAgreementPaper,
    EmiAgreementPaperFields,
    EmiAgreementPaperRow,
    EmiAgreementSignatory,
    EmiChequeStatus,
    EmiChequeType
}
from '../models/emi-agreement-papers.model';

//===============================================================
// Read helpers (PascalCase or camelCase from the API)
//===============================================================

const pick =
    (x: any, name: string): any =>
        x?.[name] ?? x?.[name.charAt(0).toLowerCase() + name.slice(1)];

const text =
    (x: any, name: string): string =>
        String(pick(x, name) ?? '');

const num =
    (x: any, name: string): number =>
        Number(pick(x, name) ?? 0) || 0;

const list =
    (x: any, name: string): any[] =>
    {
        const rows =
            pick(x, name);

        return Array.isArray(rows) ? rows : [];
    };

function normalizeRow(x: any): EmiAgreementPaperRow
{
    return {
        PublicId:text(x, 'PublicId'),
        AgreementNo:text(x, 'AgreementNo'),
        AgreementDate:text(x, 'AgreementDate'),
        InvoiceNo:text(x, 'InvoiceNo'),
        CustomerName:text(x, 'CustomerName'),
        CustomerPhone:text(x, 'CustomerPhone'),
        GuarantorName:text(x, 'GuarantorName'),
        AgreementStatus:text(x, 'AgreementStatus'),
        PaperStatus:text(x, 'PaperStatus'),
        PrintCount:num(x, 'PrintCount'),
        ChequeCount:num(x, 'ChequeCount'),
        ChequesInHand:num(x, 'ChequesInHand')
    };
}

function normalizeCheque(x: any): EmiAgreementCheque
{
    return {
        ChequeType:(text(x, 'ChequeType') || 'Instalment') as EmiChequeType,
        BankName:text(x, 'BankName'),
        ChequeNo:text(x, 'ChequeNo'),
        ChequeDate:text(x, 'ChequeDate'),
        Amount:num(x, 'Amount'),
        Status:(text(x, 'Status') || 'InHand') as EmiChequeStatus,
        StatusDate:text(x, 'StatusDate'),
        Remarks:text(x, 'Remarks')
    };
}

function normalizePaper(x: any): EmiAgreementPaper
{
    return {
        PublicId:text(x, 'PublicId'),
        AgreementNo:text(x, 'AgreementNo'),
        AgreementDate:text(x, 'AgreementDate'),
        AgreementStatus:text(x, 'AgreementStatus'),
        BranchName:text(x, 'BranchName'),
        BranchAddress:text(x, 'BranchAddress'),
        InvoiceNo:text(x, 'InvoiceNo'),
        CustomerCode:text(x, 'CustomerCode'),
        CustomerName:text(x, 'CustomerName'),
        CustomerPhone:text(x, 'CustomerPhone'),
        PlanName:text(x, 'PlanName'),

        InterestMethod:text(x, 'InterestMethod'),
        InterestRate:num(x, 'InterestRate'),
        PenaltyType:text(x, 'PenaltyType') === 'FixedMonth' ? 'Fixed' : text(x, 'PenaltyType'),
        PenaltyRecurring:text(x, 'PenaltyType') === 'FixedMonth',
        PenaltyValue:num(x, 'PenaltyValue'),
        GraceDays:num(x, 'GraceDays'),
        RebatePercent:num(x, 'RebatePercent'),

        InvoiceTotal:num(x, 'InvoiceTotal'),
        DownPayment:num(x, 'DownPayment'),
        FinancedAmount:num(x, 'FinancedAmount'),
        Months:num(x, 'Months'),
        InstalmentAmount:num(x, 'InstalmentAmount'),
        InterestTotal:num(x, 'InterestTotal'),
        TotalPayable:num(x, 'TotalPayable'),
        FirstDueDate:text(x, 'FirstDueDate'),
        LastDueDate:text(x, 'LastDueDate'),

        Bikes:
            list(x, 'Bikes').map(b => ({
                Model:text(b, 'Model'),
                Colour:text(b, 'Colour'),
                ChassisNo:text(b, 'ChassisNo'),
                EngineNo:text(b, 'EngineNo')
            })),

        Instalments:
            list(x, 'Instalments').map(i => ({
                InstalmentNo:num(i, 'InstalmentNo'),
                DueDate:text(i, 'DueDate'),
                Amount:num(i, 'Amount')
            })),

        IsPrepared:!!pick(x, 'IsPrepared'),
        PaperStatus:text(x, 'PaperStatus'),
        PrintCount:num(x, 'PrintCount'),

        IsSigned:!!pick(x, 'IsSigned'),
        SignedDate:text(x, 'SignedDate'),
        SignRequired:!!pick(x, 'SignRequired'),

        ChargeWord:text(x, 'ChargeWord'),
        PaperSize:text(x, 'PaperSize') || 'Legal',
        Language:text(x, 'Language') === 'English' ? 'English' : 'Bengali',
        TopBlankMm:num(x, 'TopBlankMm'),
        BottomBlankMm:num(x, 'BottomBlankMm'),
        MissedInstalments:num(x, 'MissedInstalments'),

        ClauseSetCode:text(x, 'ClauseSetCode'),
        Clauses:list(x, 'Clauses').map(c => String(c ?? '')),

        CustomerFatherName:text(x, 'CustomerFatherName'),
        CustomerMotherName:text(x, 'CustomerMotherName'),
        CustomerNidNo:text(x, 'CustomerNidNo'),
        CustomerAddress:text(x, 'CustomerAddress'),

        GuarantorName:text(x, 'GuarantorName'),
        GuarantorFatherName:text(x, 'GuarantorFatherName'),
        GuarantorMotherName:text(x, 'GuarantorMotherName'),
        GuarantorNidNo:text(x, 'GuarantorNidNo'),
        GuarantorAddress:text(x, 'GuarantorAddress'),
        GuarantorPhone:text(x, 'GuarantorPhone'),
        GuarantorRelation:text(x, 'GuarantorRelation'),

        Witness1Name:text(x, 'Witness1Name'),
        Witness1Address:text(x, 'Witness1Address'),
        Witness1Phone:text(x, 'Witness1Phone'),
        Witness2Name:text(x, 'Witness2Name'),
        Witness2Address:text(x, 'Witness2Address'),
        Witness2Phone:text(x, 'Witness2Phone'),
        Witness3Name:text(x, 'Witness3Name'),
        Witness3Address:text(x, 'Witness3Address'),
        Witness3Phone:text(x, 'Witness3Phone'),

        SignatoryName:text(x, 'SignatoryName'),
        SignatoryTitle:text(x, 'SignatoryTitle'),

        Cheques:list(x, 'Cheques').map(normalizeCheque)
    };
}

//===============================================================
// EMI Agreement Papers Service :
// api/emi-management/in-house-emi/emi-agreement-papers
// (the id is the EMI agreement's public id)
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class EmiAgreementPapersService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/emi-management/in-house-emi/emi-agreement-papers`;

    getAll():
        Observable<EmiAgreementPaperRow[]>
    {
        return this.http
            .get<any[]>(this.apiUrl)
            .pipe(map(rows => (Array.isArray(rows) ? rows : []).map(normalizeRow)));
    }

    get(publicId: string):
        Observable<EmiAgreementPaper>
    {
        return this.http
            .get<any>(`${this.apiUrl}/${publicId}`)
            .pipe(map(normalizePaper));
    }

    save(publicId: string, fields: EmiAgreementPaperFields):
        Observable<void>
    {
        return this.http
            .put<void>(`${this.apiUrl}/${publicId}`, fields);
    }

    // Who signs for the company, by branch (EMI Configuration)
    getSignatories():
        Observable<EmiAgreementSignatory[]>
    {
        return this.http
            .get<any[]>(`${this.apiUrl}/signatories`)
            .pipe(
                map(rows =>
                    (Array.isArray(rows) ? rows : []).map(x => ({
                        BranchId:num(x, 'BranchId'),
                        BranchName:text(x, 'BranchName'),
                        WingName:text(x, 'WingName'),
                        BranchAddress:text(x, 'BranchAddress'),
                        SignatoryName:text(x, 'SignatoryName'),
                        SignatoryTitle:text(x, 'SignatoryTitle'),
                        PaperLanguage:text(x, 'PaperLanguage') === 'English' ? 'English' : 'Bengali'
                    }))));
    }

    saveSignatories(rows: EmiAgreementSignatory[]):
        Observable<void>
    {
        return this.http
            .put<void>(`${this.apiUrl}/signatories`, rows);
    }

    // Counts a print (the paper's status becomes Printed)
    printed(publicId: string):
        Observable<void>
    {
        return this.http
            .post<void>(`${this.apiUrl}/${publicId}/printed`, {});
    }

    // "Signed and received" : the signed paper is with the company
    // (an In-House EMI invoice is approved / posted only after it)
    signed(publicId: string):
        Observable<void>
    {
        return this.http
            .post<void>(`${this.apiUrl}/${publicId}/signed`, {});
    }
}
