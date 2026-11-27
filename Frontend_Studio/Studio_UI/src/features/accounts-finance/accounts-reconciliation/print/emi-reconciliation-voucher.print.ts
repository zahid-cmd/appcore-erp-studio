//===============================================================
// EMI Reconciliation vouchers : print source (Print Engine)
//
// RRV of EMI Reconciliation, printed as Receipt Voucher
// (settlement) or Journal Voucher (reject). One document on the
// shared voucher design;
// mapping : emi-reconciliation-voucher\emi-reconciliation-voucher.adapter.ts
//
//   /print-viewer/emi-reconciliation-voucher/<voucher id>
//
// Always printable (posted when created); a reversed voucher
// prints with a REVERSED watermark.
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
    EmiReconciliationsService
}
from '../services/emi-reconciliations.service';

import
{
    PrintSourceDef
}
from '../../../../shared/print/print.models';

import
{
    EmiVoucherPrintData,
    emiVoucherModel,
    emiVoucherTitle
}
from './emi-reconciliation-voucher/emi-reconciliation-voucher.adapter';

// Shared designs (every voucher)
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


//===============================================================
// Source
//===============================================================

export const EMI_RECONCILIATION_VOUCHER_PRINT:
    PrintSourceDef<EmiVoucherPrintData> =
{
    key:'emi-reconciliation-voucher',

    title:'Voucher',

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<EmiVoucherPrintData>
    {
        const voucher =
            await firstValueFrom(
                injector
                    .get(EmiReconciliationsService)
                    .getVoucher(id)
            );

        return {
            voucher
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
            EmiVoucherPrintData
    ):
        string
    {
        return data.voucher.VoucherNo || emiVoucherTitle(data.voucher);
    },

    documents:
    [
        {
            key:'voucher',
            title:'Voucher',
            icon:'fas fa-money-bill-transfer',
            render:
                (data, kit) =>
                    voucherDocumentHtml(emiVoucherModel(data, kit), kit),
            css:
                VOUCHER_DOCUMENT_CSS(),
            excel:
                (data, kit) =>
                    voucherDocumentSheet(emiVoucherModel(data, kit), kit)
        }
    ]
};