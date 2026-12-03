//===============================================================
// Accessories Delivery : print source (Print Engine, owner
// 2026-12-01)
//
//   /print-viewer/bike-accessory-deliveries/<PublicId>?doc=accessories-challan
//
// One document : the Accessories Delivery Challan of one hand-over
// (ADL-000001) - the free accessories of a delivered bike that
// were pending at the bike's delivery and are given now. Same
// layout as the bike's Delivery Challan.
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
    PrintKit,
    PrintSourceDef
}
from '../../../../shared/print/print.models';

import { plainCustomerName, plainBikeName } from '../../../../shared/print/customer-name';

import
{
    BikeAccessoryDelivery,
    BikeDeliveryAccessory,
    bikeNoWord
}
from '../models/bike-deliveries.model';

import
{
    BikeDeliveriesService
}
from '../services/bike-deliveries.service';

import
{
    BIKE_DELIVERY_CSS
}
from './bike-deliveries.print';


export interface BikeAccessoryDeliveryPrintData
{
    delivery:
        BikeAccessoryDelivery;
}

function itemRows(items: BikeDeliveryAccessory[], kit: PrintKit, given: boolean): string
{
    return items
        .map((a, i) => `<tr><td class="bdp-c">${i + 1}</td><td>${kit.escape(a.AccessoryName)}<span class="bdp-en"> ${kit.escape(a.ProductCode)}</span></td><td>${kit.escape(a.SchemeKind)}${a.SchemeName ? ' · ' + kit.escape(a.SchemeName) : ''}</td><td class="bdp-r">${a.Quantity} ${kit.escape(a.Unit)}</td><td class="bdp-c">${given ? '<span class="bdp-box-tick bdp-box-on">&#10003;</span>' : '<span class="bdp-gift-wait">Pending</span>'}</td></tr>`)
        .join('');
}

// (also printed from the bike's own delivery : Bike Deliveries
// print, "Accessories Delivery Challans")
export function accessoriesChallanHtml(data: BikeAccessoryDeliveryPrintData, kit: PrintKit): string
{
    const d =
        data.delivery;

    const e =
        (v: any) => kit.escape(v);

    const title =
        'ACCESSORIES DELIVERY CHALLAN';

    const head =
        kit.voucherHead(
        {
            copy:'',
            title,
            numberLabel:'Challan No',
            number:d.DeliveryNo,
            meta:
            [
                { label:'Delivery Date', value:kit.date(d.DeliveryDate) },
                { label:'Invoice No', value:d.Bike.SalesInvoiceNo },
                { label:'Sale Date', value:kit.date(d.Bike.InvoiceDate) },
                { label:'Model', value:[plainBikeName(d.Bike.ModelName || d.Bike.ProductName), d.Bike.ColorName].filter(x => !!x).join(' · ') }
            ],
            status:'',
            qr:[kit.company?.CompanyName || 'AppCore ERP', title, d.DeliveryNo, d.Bike.ChassisNo, plainCustomerName(d.Bike.CustomerName, d.Bike.CustomerPhone)].filter(x => !!x).join(' | ')
        });

    const cols =
        '<colgroup><col style="width:8mm"><col><col style="width:58mm"><col style="width:22mm"><col style="width:16mm"></colgroup>';

    const still =
        d.StillPending.length === 0
            ? ''
            : `<div class="bdp-sub">Still pending</div>
<table class="bdp-table">
  ${cols}
  <thead><tr><th colspan="2">Accessory</th><th>Scheme</th><th class="bdp-r">Qty</th><th class="bdp-c">Given</th></tr></thead>
  <tbody>${itemRows(d.StillPending, kit, false)}</tbody>
</table>`;

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
<div class="bdp-head">${head}</div>
</div>
<div class="pv-body">
<div class="bdp-info bdp-info-3">
  <div><span>Customer</span><b>${e(plainCustomerName(d.Bike.CustomerName, d.Bike.CustomerPhone))}</b><i>${e(d.Bike.CustomerCode)} · ${e(d.Bike.CustomerPhone)}</i></div>
  <div><span>Address</span><b>${e(d.Bike.CustomerAddress || '-')}</b></div>
  <div><span>Received by</span><b>${e(d.ReceiverName)}</b><i>${e(d.ReceivedBy)}${d.ReceiverPhone ? ' · ' + e(d.ReceiverPhone) : ''}</i></div>
</div>
<div class="bdp-info bdp-info-3">
  <div><span>Motor Bike</span><b>${e(plainBikeName(d.Bike.ModelName || d.Bike.ProductName))}</b><i>${e(d.Bike.BrandName)}${d.Bike.ColorName ? ' · ' + e(d.Bike.ColorName) : ''}</i></div>
  <div><span>Chassis No / ${e(bikeNoWord(d.Bike.IsElectric))}</span><b class="bdp-no">${e(d.Bike.ChassisNo)}</b><i class="bdp-no">${e(d.Bike.EngineNo)}</i></div>
  <div><span>Bike Delivered</span><b>${e(d.BikeDeliveryNo)}</b><i>${e(kit.date(d.BikeDeliveryDate))}</i></div>
</div>
<div class="bdp-sub">Accessories delivered now</div>
<table class="bdp-table">
  ${cols}
  <thead><tr><th colspan="2">Accessory</th><th>Scheme</th><th class="bdp-r">Qty</th><th class="bdp-c">Given</th></tr></thead>
  <tbody>${itemRows(d.Items, kit, true)}</tbody>
</table>
${still}
<div class="bdp-boxes">
  <div class="bdp-box"><span>Remarks</span><p>${e(d.Remarks || '-')}</p></div>
  <div class="bdp-box"><span>Status</span><p>${d.StillPending.length === 0 ? 'All accessories of this bike are delivered.' : e(d.StillPending.length) + ' accessory item(s) of this bike are still pending.'}</p></div>
</div>
<div class="bdp-note">Received the above accessories in good condition.</div>
<div class="vd-after">
${kit.signatures(['Customer / Receiver', 'Delivered by (Sales Officer)', 'Warehouse In-charge / Sales Manager'])}
</div>
</div>
<div class="pv-end">
<div class="pv-printed">${e(d.Bike.BranchName ? d.Bike.BranchName + ' · ' : '')}Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Source
//===============================================================

export const BIKE_ACCESSORY_DELIVERIES_PRINT:
    PrintSourceDef<BikeAccessoryDeliveryPrintData> =
{
    key:'bike-accessory-deliveries',

    title:'Accessories Delivery',

    async load
    (
        injector: Injector,
        id: number | string
    ):
        Promise<BikeAccessoryDeliveryPrintData>
    {
        const delivery =
            await firstValueFrom(
                injector
                    .get(BikeDeliveriesService)
                    .getAccessoryDelivery(String(id)));

        return { delivery };
    },

    denyReason():
        string
    {
        return '';
    },

    fileName
    (
        data: BikeAccessoryDeliveryPrintData
    ):
        string
    {
        return data.delivery.DeliveryNo || 'Accessories Delivery';
    },

    documents:
    [
        {
            key:'accessories-challan',
            title:'Accessories Delivery Challan',
            icon:'fas fa-gift',
            render:(data, kit) => accessoriesChallanHtml(data, kit),
            css:BIKE_DELIVERY_CSS()
        }
    ]
};
