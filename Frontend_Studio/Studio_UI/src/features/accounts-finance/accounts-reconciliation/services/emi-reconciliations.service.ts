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
    EmiActionResult,
    EmiAutoSettlementRun,
    EmiCenterDefaults,
    EmiReconciliationHistory,
    EmiReconciliationVoucher,
    EmiReconciliations,
    EmiRejectRequest,
    EmiSettleRequest,
    EmiUndoRequest,
    EmiBank
}
from '../models/emi-reconciliations.model';


//===============================================================
// EMI Reconciliations Service
//
//   GET  /                     EMI receipts of posted RVs
//   GET  /line-history         one transaction's actions
//   GET  /defaults             next RRV preview
//   GET  /banks                linked bank accounts + their EMI
//                              accounts (settlement batches)
//   GET  /vouchers/{id}        settlement / reject RRV (print)
//   GET  /auto-runs?days=      Auto Settlement log
//   POST settle / reject / undo
//===============================================================

@Injectable(
{
    providedIn:'root'
})

export class EmiReconciliationsService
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
        `${environment.apiUrl}/accounts-finance/accounts-reconciliation/emi-reconciliations`;


    //===========================================================
    // Response keys : the API sends camelCase; the models use
    // PascalCase. Every key is turned to PascalCase, nested lists
    // included (voucher Lines / Sources).
    //===========================================================

    private toPascal
    (
        value:
            any
    ):
        any
    {
        if
        (
            Array.isArray(value)
        )
        {
            return value.map(item => this.toPascal(item));
        }

        if
        (
            value === null
            ||
            typeof value !== 'object'
        )
        {
            return value;
        }

        const result:
            Record<string, any> =
            {};

        for
        (
            const key of Object.keys(value)
        )
        {
            result[key.charAt(0).toUpperCase() + key.slice(1)] =
                this.toPascal(value[key]);
        }

        return result;
    }

    private get$<T>
    (
        url:
            string,
        params?:
            HttpParams
    ):
        Observable<T>
    {
        return this.http
            .get<unknown>(url, params ? { params } : {})
            .pipe(map(response => this.toPascal(response) as T));
    }


    //===========================================================
    // Read
    //===========================================================

    getAll():
        Observable<EmiReconciliations[]>
    {
        return this.get$<EmiReconciliations[]>(
            this.apiUrl
        );
    }

    getLineHistory
    (
        paymentId:
            number
    ):
        Observable<EmiReconciliationHistory[]>
    {
        return this.get$<EmiReconciliationHistory[]>(
            `${this.apiUrl}/line-history`,
            new HttpParams().set('paymentId', String(paymentId))
        );
    }

    // EMI Settlement Center : next RRV preview
    getDefaults
    (
        branchId:
            number,
        date:
            string
    ):
        Observable<EmiCenterDefaults>
    {
        return this.get$<EmiCenterDefaults>(
            `${this.apiUrl}/defaults`,
            new HttpParams()
                .set('branchId', String(branchId))
                .set('date', date)
        );
    }

    getBanks():
        Observable<EmiBank[]>
    {
        return this.get$<EmiBank[]>(
            `${this.apiUrl}/banks`
        );
    }

    getVoucher
    (
        id:
            number | string
    ):
        Observable<EmiReconciliationVoucher>
    {
        return this.get$<EmiReconciliationVoucher>(
            `${this.apiUrl}/vouchers/${id}`
        );
    }

    getAutoRuns
    (
        days:
            number =
            30
    ):
        Observable<EmiAutoSettlementRun[]>
    {
        return this.get$<EmiAutoSettlementRun[]>(
            `${this.apiUrl}/auto-runs`,
            new HttpParams().set('days', String(days))
        );
    }


    //===========================================================
    // Actions
    //===========================================================

    settle
    (
        request:
            EmiSettleRequest
    ):
        Observable<EmiActionResult>
    {
        return this.post('settle', request);
    }

    reject
    (
        request:
            EmiRejectRequest
    ):
        Observable<EmiActionResult>
    {
        return this.post('reject', request);
    }

    undo
    (
        request:
            EmiUndoRequest
    ):
        Observable<EmiActionResult>
    {
        return this.post('undo', request);
    }


    //===========================================================
    // History (activity)
    //===========================================================

    getHistory():
        Observable<any[]>
    {
        return this.http.get<any[]>(
            `${this.apiUrl}/history`
        );
    }


    //===========================================================
    // Helpers
    //===========================================================

    private post
    (
        action:
            string,
        body:
            unknown
    ):
        Observable<EmiActionResult>
    {
        return this.http
            .post<unknown>(
                `${this.apiUrl}/${action}`,
                body
            )
            .pipe(map(response => this.toPascal(response) as EmiActionResult));
    }
}