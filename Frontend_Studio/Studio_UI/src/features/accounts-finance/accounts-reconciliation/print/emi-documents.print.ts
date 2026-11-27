//===============================================================
// EMI documents : print source (Print Engine)
//
// Every document of one card (EMI) receipt, from the EMI Reconciliation
// list (Print Preview) :
//
//   /print-viewer/emi-received/<payment id>
//
// Documents (only those that exist are offered; All Documents
// prints them together) :
//   Receipt Voucher        the source voucher
//   Settlement Voucher     Receipt Voucher (RRV)
//   Reject Voucher         Journal Voucher (RRV)
//
// The designs are the existing ones; this file only collects the
// data and hands each part to its own template.
//===============================================================

import
{
    Injector
}
from '@angular/core';

import
{
    firstValueFrom
}
from 'rxjs';

import
{
    EmiReconciliations
}
from '../models/emi-reconciliations.model';

import
{
    EmiReconciliationsService
}
from '../services/emi-reconciliations.service';

import
{
    PrintDocumentDef,
    PrintSourceDef
}
from '../../../../shared/print/print.models';

// Settlement / reject voucher (RRV)
import
{
    EmiVoucherPrintData,
    emiVoucherModel
}
from './emi-reconciliation-voucher/emi-reconciliation-voucher.adapter';

import
{
    voucherDocumentHtml
}
from '../../../../shared/print/templates/voucher/voucher.template';

import
{
    VOUCHER_DOCUMENT_CSS
}
from '../../../../shared/print/templates/voucher/voucher.styles';

import
{
    voucherDocumentSheet
}
from '../../../../shared/print/templates/voucher/voucher.excel';

// Source voucher (its own print source)
import
{
    RECEIPT_VOUCHER_PRINT
}
from '../../voucher-management/print/receipt-voucher.print';


//===============================================================
// Data
//===============================================================

export interface EmiDocumentsData
{
    txn:
        EmiReconciliations;

    // Receipt Voucher data
    source:
        any;

    settlement:
        EmiVoucherPrintData | null;

    reject:
        EmiVoucherPrintData | null;
}

// A missing optional document must not stop the others
async function optional<T>
(
    load:
        () => Promise<T>
):
    Promise<T | null>
{
    try
    {
        return await load();
    }
    catch (error)
    {
        console.error('EMI documents : optional document failed', error);

        return null;
    }
}

// The voucher document of the Receipt Voucher (not the money
// receipt)
const receiptVoucherDoc:
    PrintDocumentDef =
    RECEIPT_VOUCHER_PRINT.documents.find(doc => doc.key === 'voucher')
    ?? RECEIPT_VOUCHER_PRINT.documents[0];

function emiVoucherDoc
(
    pick:
        (data: EmiDocumentsData) => EmiVoucherPrintData | null,
    key:
        string,
    title:
        string,
    icon:
        string
):
    PrintDocumentDef<EmiDocumentsData>
{
    return {
        key,

        title,

        icon,

        available:
            data =>
                !!pick(data),

        render:
            (data, kit) =>
                voucherDocumentHtml(emiVoucherModel(pick(data)!, kit), kit),

        css:
            VOUCHER_DOCUMENT_CSS(),

        excel:
            (data, kit) =>
                voucherDocumentSheet(emiVoucherModel(pick(data)!, kit), kit)
    };
}


//===============================================================
// Source
//===============================================================

export const EMI_RECEIVED_PRINT:
    PrintSourceDef<EmiDocumentsData> =
{
    key:'emi-received',

    title:'EMI Receipt',

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<EmiDocumentsData>
    {
        const service =
            injector.get(EmiReconciliationsService);

        const txns =
            await firstValueFrom(service.getAll());

        const txn =
            (txns ?? []).find(item => String(item.PaymentPublicId ?? '') === String(id) || String(item.PaymentId) === String(id));

        if
        (
            !txn
        )
        {
            throw new Error('The EMI receipt was not found.');
        }

        const [source, settlement, reject] =
            await Promise.all(
            [
                optional(() => RECEIPT_VOUCHER_PRINT.load(injector, txn.SourceVoucherId)),

                txn.SettlementVoucherId
                    ? optional(async () => ({ voucher:await firstValueFrom(service.getVoucher(txn.SettlementVoucherId!)) }))
                    : Promise.resolve(null),

                txn.RejectVoucherId
                    ? optional(async () => ({ voucher:await firstValueFrom(service.getVoucher(txn.RejectVoucherId!)) }))
                    : Promise.resolve(null)
            ]);

        return {
            txn,
            source,
            settlement,
            reject
        };
    },

    denyReason():
        string
    {
        return '';
    },

    fileName
    (
        data:
            EmiDocumentsData
    ):
        string
    {
        return data.txn.TransactionRef
            ? `EMI ${data.txn.TransactionRef}`
            : `EMI ${data.txn.SourceVoucherNo}`;
    },

    documents:
    [
        {
            key:'source-voucher',

            title:'Receipt Voucher',

            icon:'fas fa-file-invoice',

            available:
                data =>
                    !!data.source,

            render:
                (data, kit) =>
                    receiptVoucherDoc.render(data.source, kit),

            css:
                receiptVoucherDoc.css,

            excel:
                receiptVoucherDoc.excel
                    ? (data, kit) => receiptVoucherDoc.excel!(data.source, kit)
                    : undefined
        },
        emiVoucherDoc(
            data => data.settlement,
            'settlement-voucher',
            'Settlement Voucher (Receipt)',
            'fas fa-money-bill-transfer'),
        emiVoucherDoc(
            data => data.reject,
            'reject-voucher',
            'Reject Voucher (Journal)',
            'fas fa-ban')
    ]
};