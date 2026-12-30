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
from '../../../../environments/environment';

import
{
    ReceiptVoucher,
    ReceiptVoucherSaved,
    ReceiptVoucherDefaults,
    CreateReceiptVoucher,
    UpdateReceiptVoucher,
    CancelReceiptVoucher
}
from '../models/receipt-voucher.model';

import
{
    VoucherPageQuery
}
from '../models/voucher-page-query.model';

import
{
    PagedResult,

    toPagedParams,

    toPagedResult
}
from '../../../../shared/paging/paged-result.model';

import
{
    PaymentMode,
    ChargeBorneBy,
    VoucherDebitLine,
    VoucherCreditLine
}
from '../../../../shared/components/accounting/accounting.models';


//===============================================================
// Receipt Voucher Service
//===============================================================

@Injectable(
{
    providedIn:'root'
})

export class ReceiptVoucherService
{
    //===========================================================
    // Injection
    //===========================================================

    private readonly http =
        inject(HttpClient);


    //===========================================================
    // API
    //===========================================================

    private readonly apiUrl =
        `${environment.apiUrl}/accounts-finance/voucher-management/receipt-voucher`;


    //===========================================================
    // Read a value in PascalCase or camelCase
    //===========================================================

    private pick
    (
        item:
            any,
        name:
            string
    ):
        any
    {
        if
        (
            item == null
        )
        {
            return undefined;
        }

        const camel =
            name.charAt(0).toLowerCase() + name.slice(1);

        return item[name] ?? item[camel];
    }

    private text
    (
        item:
            any,
        name:
            string
    ):
        string
    {
        return String(this.pick(item, name) ?? '');
    }

    private num
    (
        item:
            any,
        name:
            string
    ):
        number
    {
        return Number(this.pick(item, name) ?? 0) || 0;
    }

    private dateOrNull
    (
        item:
            any,
        name:
            string
    ):
        string | null
    {
        const value =
            this.pick(item, name);

        return value == null || value === ''
            ? null
            : String(value);
    }


    //===========================================================
    // Normalize
    //===========================================================

    private normalizeCredit
    (
        item:
            any
    ):
        VoucherCreditLine
    {
        return {
            LedgerType:
                this.text(item, 'LedgerType'),

            SubGroupCode:
                this.text(item, 'SubGroupCode'),

            SubGroupName:
                this.text(item, 'SubGroupName'),

            LedgerCode:
                this.text(item, 'LedgerCode'),

            LedgerName:
                this.text(item, 'LedgerName'),

            PartyCode:
                this.text(item, 'PartyCode'),

            Amount:
                this.num(item, 'Amount'),

            ShortNotes:
                this.text(item, 'ShortNotes'),

            // central collection : the Associate Branch of the row
            ForBranchId:
                this.num(item, 'ForBranchId') || null,

            ForBranchName:
                this.text(item, 'ForBranchName')
        };
    }

    private normalizeDebit
    (
        item:
            any
    ):
        VoucherDebitLine
    {
        return {
            Mode:
                this.text(item, 'Mode') as PaymentMode,

            LedgerType:
                this.text(item, 'LedgerType'),

            SubGroupCode:
                this.text(item, 'SubGroupCode'),

            SubGroupName:
                this.text(item, 'SubGroupName'),

            LedgerCode:
                this.text(item, 'LedgerCode'),

            LedgerName:
                this.text(item, 'LedgerName'),

            AccountId:
                this.num(item, 'AccountId'),

            Amount:
                this.num(item, 'Amount'),

            ShortNotes:
                this.text(item, 'ShortNotes'),

            ChargePercent:
                this.num(item, 'ChargePercent'),

            ChargeAmount:
                this.num(item, 'ChargeAmount'),

            ChargeBorneBy:
                this.text(item, 'ChargeBorneBy') as ChargeBorneBy | '',

            CardSetupId:
                this.num(item, 'CardSetupId'),

            CardName:
                this.text(item, 'CardName'),

            TransactionRef:
                this.text(item, 'TransactionRef'),

            TenureMonths:
                this.num(item, 'TenureMonths'),

            InterestPercent:
                this.num(item, 'InterestPercent'),

            InterestAmount:
                this.num(item, 'InterestAmount'),

            TotalCharged:
                this.num(item, 'TotalCharged'),

            // EMI settled at the sale (2026-11-22)
            CustomerChargeAmount:
                this.num(item, 'CustomerChargeAmount'),

            CustomerInterestAmount:
                this.num(item, 'CustomerInterestAmount'),

            EmiSchemeCode:
                this.text(item, 'EmiSchemeCode'),

            EmiClaimChargeAmount:
                this.num(item, 'EmiClaimChargeAmount'),

            EmiClaimInterestAmount:
                this.num(item, 'EmiClaimInterestAmount'),

            EmiClaimLedgerCode:
                this.text(item, 'EmiClaimLedgerCode'),

            EmiDeductionAmount:
                this.num(item, 'EmiDeductionAmount'),

            EmiSchemeTenureMonths:
                this.num(item, 'EmiSchemeTenureMonths'),

            EmiSchemeInterestAmount:
                this.num(item, 'EmiSchemeInterestAmount'),

            CheckNo:
                this.text(item, 'CheckNo'),

            CheckDate:
                this.text(item, 'CheckDate').substring(0, 10),

            CheckBank:
                this.text(item, 'CheckBank'),

            CheckStatus:
                this.text(item, 'CheckStatus'),

            ClearedVoucherNo:
                this.text(item, 'ClearedVoucherNo')
        };
    }

    normalize
    (
        item:
            any
    ):
        ReceiptVoucher
    {
        const debits =
            this.pick(item, 'Debits');

        const credits =
            this.pick(item, 'Credits');

        return {
            ReceiptVoucherId:
                this.num(item, 'ReceiptVoucherId'),

            PublicId:
                this.text(item, 'PublicId'),

            VoucherNo:
                this.text(item, 'VoucherNo'),

            VoucherDate:
                this.text(item, 'VoucherDate').substring(0, 10),

            BranchId:
                this.num(item, 'BranchId'),

            BranchCode:
                this.text(item, 'BranchCode'),

            BranchName:
                this.text(item, 'BranchName'),

            FinancialYearId:
                this.num(item, 'FinancialYearId'),

            LedgerType:
                this.text(item, 'LedgerType'),

            PartyName:
                this.text(item, 'PartyName'),

            Narration:
                this.text(item, 'Narration'),

            TotalAmount:
                this.num(item, 'TotalAmount'),

            CustomerCharges:
                this.num(item, 'CustomerCharges'),

            ReceiptModes:
                this.text(item, 'ReceiptModes'),

            SourceText:
                this.text(item, 'SourceText'),

            Status:
                this.text(item, 'Status') || 'Draft',

            CancelReason:
                this.text(item, 'CancelReason'),

            CancelDate:
                this.text(item, 'CancelDate').substring(0, 10),

            ApprovedDate:
                this.dateOrNull(item, 'ApprovedDate'),

            PostedDate:
                this.dateOrNull(item, 'PostedDate'),

            CancelledDate:
                this.dateOrNull(item, 'CancelledDate'),

            CreatedDate:
                this.dateOrNull(item, 'CreatedDate'),

            ModifiedDate:
                this.dateOrNull(item, 'ModifiedDate'),

            Debits:
                Array.isArray(debits)
                    ? debits.map(line => this.normalizeDebit(line))
                    : [],

            Credits:
                Array.isArray(credits)
                    ? credits.map(line => this.normalizeCredit(line))
                    : []
        };
    }


    //===========================================================
    // Get All (header only)
    //===========================================================

    getAll():
        Observable<ReceiptVoucher[]>
    {
        return this.http
            .get<any[]>(
                this.apiUrl
            )
            .pipe(
                map(
                    response =>
                        (response ?? []).map
                        (
                            item =>
                                this.normalize(item)
                        )
                )
            );
    }



    //===========================================================
    // Get Paged (the list page : one page from the server, with
    // the status counts)
    //===========================================================

    getPaged
    (
        query:
            VoucherPageQuery
    ):
        Observable<PagedResult<ReceiptVoucher>>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/paged`,
                {
                    params:
                        toPagedParams(
                            { ...query }
                        )
                }
            )
            .pipe(
                map(
                    response =>
                        toPagedResult(
                            response,
                            item =>
                                this.normalize(item)
                        )
                )
            );
    }


    //===========================================================
    // Get By Id (header + debits + credits)
    //===========================================================

    // By internal id : the reconciliation print documents load
    // a source voucher by it (links use the uuid)
    getByInternalId
    (
        id:
            number
    ):
        Observable<ReceiptVoucher>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/by-id/${id}`
            )
            .pipe(
                map(
                    item =>
                        this.normalize(item)
                )
            );
    }


    // Print Engine : a uuid (from a link) or an internal id (the
    // reconciliation documents)
    getForPrint
    (
        id:
            number | string
    ):
        Observable<ReceiptVoucher>
    {
        return typeof id === 'number' || /^\d+$/.test(String(id))
            ? this.getByInternalId(Number(id))
            : this.getById(String(id));
    }


    getById
    (
        id:
            string
    ):
        Observable<ReceiptVoucher>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/${id}`
            )
            .pipe(
                map(
                    item =>
                        this.normalize(item)
                )
            );
    }


    //===========================================================
    // Get Defaults (Add form) : next voucher number preview
    //===========================================================

    getDefaults
    (
        branchId:
            number,
        date:
            string
    ):
        Observable<ReceiptVoucherDefaults>
    {
        const params =
            new HttpParams()
                .set('branchId', String(branchId))
                .set('date', date);

        return this.http
            .get<any>(
                `${this.apiUrl}/defaults`,
                {
                    params
                }
            )
            .pipe(
                map(
                    item =>
                    ({
                        VoucherNo:
                            this.text(item, 'VoucherNo'),

                        BranchId:
                            this.num(item, 'BranchId'),

                        BranchName:
                            this.text(item, 'BranchName'),

                        FinancialYearId:
                            this.num(item, 'FinancialYearId'),

                        FinancialYearName:
                            this.text(item, 'FinancialYearName'),

                        FinancialYearCode:
                            this.text(item, 'FinancialYearCode'),

                        PeriodMonth:
                            this.num(item, 'PeriodMonth'),

                        Message:
                            this.text(item, 'Message'),

                        // Corporate Office branch : the Associate
                        // Branch list (empty otherwise)
                        ForBranches:
                            ((item?.forBranches ?? item?.ForBranches ?? []) as any[]).map
                            (
                                x =>
                                ({
                                    BranchId:
                                        Number(x?.branchId ?? x?.BranchId) || 0,
                                    BranchName:
                                        String(x?.branchName ?? x?.BranchName ?? '')
                                })
                            )
                    })
                )
            );
    }


    //===========================================================
    // Create (Draft) → id + the number actually taken
    //===========================================================

    create
    (
        model:
            CreateReceiptVoucher
    ):
        Observable<ReceiptVoucherSaved>
    {
        return this.http
            .post<any>(
                this.apiUrl,
                model
            )
            .pipe(
                map(
                    item =>
                    ({
                        ReceiptVoucherId:
                            this.num(item, 'ReceiptVoucherId'),

                        PublicId:
                            this.text(item, 'PublicId'),

                        VoucherNo:
                            this.text(item, 'VoucherNo')
                    })
                )
            );
    }


    //===========================================================
    // Update (Draft only)
    //===========================================================

    update
    (
        publicId:
            string,

        model:
            UpdateReceiptVoucher
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}`,
            model
        );
    }


    //===========================================================
    // Delete (Draft only)
    //===========================================================

    delete
    (
        id:
            string
    ):
        Observable<void>
    {
        return this.http.delete<void>(
            `${this.apiUrl}/${id}`
        );
    }


    //===========================================================
    // Restore (most recently deleted draft)
    //===========================================================

    restore():
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/restore`,
            {}
        );
    }


    //===========================================================
    // Workflow
    //===========================================================

    approve
    (
        publicId:
            string
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}/approve`,
            {}
        );
    }

    returnToDraft
    (
        publicId:
            string
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}/return-to-draft`,
            {}
        );
    }

    post
    (
        publicId:
            string
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}/post`,
            {}
        );
    }

    cancel
    (
        publicId:
            string,
        model:
            CancelReceiptVoucher
    ):
        Observable<void>
    {
        return this.http.put<void>(
            `${this.apiUrl}/${publicId}/cancel`,
            model
        );
    }


    //===========================================================
    // Get History
    //===========================================================

    getHistory():
        Observable<any[]>
    {
        return this.http.get<any[]>(
            `${this.apiUrl}/history`
        );
    }
}