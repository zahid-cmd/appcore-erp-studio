//===============================================================
// Document Printing : the whole document set of one chassis in one
// print job (owner 2026-11-24)
//
//   /print-viewer/document-set/<id>?doc=all
//
// id = <invoice public id>_<sales line id>~<set>~<refs>
//   set  : the documents in print order with their copies,
//          "inv:1,our:1,mushak:1,challan:1,letter:1,form17:1,
//           owner:1,delivery:1"
//   refs : <purchase>.<challan>.<letter>.<delivery>.<signer>
//          public ids (x = none), signer = a user profile id
//
// Each document is drawn by its own template (Sales Invoice - MB,
// Our Mushak 6.3, the uploaded files, BRTA Form-17, owner's sheet,
// Delivery Acknowledgement). A ticked document that cannot be
// loaded blocks the print (the set is printed complete only).
//===============================================================

import
{
    Injector
}
from '@angular/core';

import
{
    HttpClient
}
from '@angular/common/http';

import
{
    PrintDocumentDef,
    PrintKit,
    PrintSourceDef
}
from '../../../../shared/print/print.models';

import
{
    DocPage,
    OUR_MUSHAK_CSS,
    PORTAL_FILE_CSS,
    filePagesHtml,
    loadOurMushak,
    loadPortalFilePages,
    renderOurMushak
}
from './portal-document.print';

import
{
    FORM17_CSS,
    Form17,
    loadForm17,
    renderForm17,
    renderOwnerSheet
}
from './form17.print';


export type SetKey = 'inv' | 'our' | 'mushak' | 'challan' | 'letter' | 'form17' | 'owner' | 'delivery';

export const SET_TITLES: Record<SetKey, string> =
{
    inv:'Sales Invoice - MB (customer copy)',
    our:'Our Mushak 6.3',
    mushak:'Supplier Mushak 6.3',
    challan:'A-Challan copy',
    letter:'Specimen Letter',
    form17:'BRTA Form-17',
    owner:"Owner's Particulars sheet",
    delivery:'Delivery Acknowledgement'
};

// the standard set and order (Delivery Acknowledgement off : it is
// signed at the hand-over)
export const SET_ORDER: SetKey[] = ['inv', 'our', 'mushak', 'challan', 'letter', 'form17', 'owner', 'delivery'];

export interface SetItem
{
    key: SetKey;
    copies: number;
}

export interface SetRefs
{
    purchase: string;
    challan: string;
    letter: string;
    delivery: string;
    signer: number;
}


// "inv:1,our:2" <-> items (unknown keys dropped, copies 1..3)
export function parseSet(text: string): SetItem[]
{
    const items: SetItem[] = [];

    for (const part of String(text ?? '').split(','))
    {
        const [key, copies] = part.split(':');

        if ((SET_ORDER as string[]).includes(key) && !items.some(x => x.key === key))
        {
            items.push({ key:key as SetKey, copies:Math.min(3, Math.max(1, Number(copies) || 1)) });
        }
    }

    return items;
}

export function setText(items: SetItem[]): string
{
    return items.map(x => `${x.key}:${x.copies}`).join(',');
}

export function documentSetId(invoicePublicId: string, lineId: number, items: SetItem[], refs: SetRefs): string
{
    const ref = (v: string) => v || 'x';

    return `${invoicePublicId}_${lineId}~${setText(items)}~${ref(refs.purchase)}.${ref(refs.challan)}.${ref(refs.letter)}.${ref(refs.delivery)}.${refs.signer || 0}`;
}

// Opens the Print Viewer on the set ('' = opened)
export function openDocumentSet(id: string): string
{
    return window.open(`/print-viewer/document-set/${encodeURIComponent(id)}?doc=all`, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}


interface SetPart
{
    copies: number;
    // drawn by another source's document (sales invoice, delivery)
    sub: { doc: PrintDocumentDef<any>; data: any } | null;
    // drawn here
    html: string;
    pages: DocPage[];
    form17: Form17 | null;
    our: any;
    problem: string;
}

export interface DocumentSetData
{
    title: string;
    order: SetKey[];
    parts: Partial<Record<SetKey, SetPart>>;
    problem: string;
}


function emptyPart(copies: number): SetPart
{
    return { copies, sub:null, html:'', pages:[], form17:null, our:null, problem:'' };
}

function repeat(html: string, copies: number): string
{
    return Array.from({ length:Math.max(1, copies) }, () => html).join('\n');
}


async function loadPart(injector: Injector, key: SetKey, invoicePublicId: string, lineId: string, refs: SetRefs, part: SetPart): Promise<void>
{
    const http = injector.get(HttpClient);

    try
    {
        switch (key)
        {
            case 'inv':
            {
                const module = await import('../../../sales-operations/motor-bike-sales/print/sales-invoices-mb.print');

                const source = module.SALES_INVOICES_MB_PRINT;

                const data = await source.load(injector, invoicePublicId);

                const doc = source.documents.find(d => d.key === 'sales-invoice') ?? source.documents.find(d => !d.separate);

                if (!doc || (doc.available && !doc.available(data)))
                {
                    part.problem = 'the sales invoice is held (PDI not completed)';

                    return;
                }

                part.sub = { doc, data };

                return;
            }

            case 'delivery':
            {
                if (!refs.delivery)
                {
                    part.problem = 'not delivered yet';

                    return;
                }

                const module = await import('./delivery-acknowledgement.print');

                const source = module.REGISTRATION_DELIVERY_PRINT;

                const data = await source.load(injector, refs.delivery);

                const doc = source.documents[0];

                part.sub = { doc, data };

                return;
            }

            case 'our':
            {
                part.our = await loadOurMushak(http, invoicePublicId, lineId, refs.signer);

                return;
            }

            case 'form17':
            case 'owner':
            {
                part.form17 = await loadForm17(http, invoicePublicId, lineId);

                return;
            }

            case 'mushak':
            case 'challan':
            case 'letter':
            {
                const id = key === 'mushak' ? refs.purchase : key === 'challan' ? refs.challan : refs.letter;

                if (!id)
                {
                    part.problem = 'no file uploaded';

                    return;
                }

                const file = await loadPortalFilePages(http, key, id);

                part.pages = file.pages;

                part.problem = file.problem ? file.problem.replace(/\.$/, '').toLowerCase() : (file.pages.length ? '' : 'the file has no pages');

                return;
            }
        }
    }
    catch (error: any)
    {
        part.problem =
            error?.error?.message
            || (error?.status === 404 ? 'not found' : 'could not be loaded');
    }
}


function partHtml(key: SetKey, part: SetPart | undefined, kit: PrintKit): string
{
    if (!part || part.problem)
    {
        return '';
    }

    let html = '';

    if (part.sub)
    {
        html = part.sub.doc.render(part.sub.data, kit);
    }
    else if (part.our)
    {
        html = renderOurMushak(part.our);
    }
    else if (part.form17)
    {
        html = key === 'owner' ? renderOwnerSheet(part.form17) : renderForm17(part.form17);
    }
    else if (part.pages.length)
    {
        html = filePagesHtml(part.pages);
    }

    return repeat(html, part.copies);
}


function setDocument(key: SetKey): PrintDocumentDef<DocumentSetData>
{
    return {
        key,
        title:SET_TITLES[key],
        icon:
            key === 'inv' ? 'fas fa-file-invoice'
            : key === 'delivery' ? 'fas fa-handshake'
            : key === 'form17' || key === 'owner' ? 'fas fa-id-card'
            : 'fa-regular fa-file-lines',
        available:data => !!data.parts[key] && !data.parts[key]!.problem,
        render:(data, kit) => partHtml(key, data.parts[key], kit),
        css:
            key === 'our' ? OUR_MUSHAK_CSS
            : key === 'form17' || key === 'owner' ? FORM17_CSS
            : key === 'mushak' || key === 'challan' || key === 'letter' ? PORTAL_FILE_CSS
            : ''
    };
}


export const DOCUMENT_SET_PRINT: PrintSourceDef<DocumentSetData> =
{
    key:'document-set',

    title:'Document Set',

    async load(injector: Injector, id: number | string): Promise<DocumentSetData>
    {
        const raw = decodeURIComponent(String(id ?? ''));

        const [head, set, refText] = raw.split('~');

        const match = /^([0-9a-f-]{36})_(\d+)$/i.exec(head ?? '');

        const data: DocumentSetData = { title:'Document Set', order:[], parts:{}, problem:'' };

        if (!match)
        {
            data.problem = 'This print link is not valid.';

            return data;
        }

        const [purchase, challan, letter, delivery, signer] = String(refText ?? '').split('.');

        const clean = (v: string | undefined) => (v && v !== 'x' && /^[0-9a-f-]{36}$/i.test(v) ? v : '');

        const refs: SetRefs =
            { purchase:clean(purchase), challan:clean(challan), letter:clean(letter), delivery:clean(delivery), signer:Number(signer) || 0 };

        const items = parseSet(set ?? '');

        if (items.length === 0)
        {
            data.problem = 'No document is ticked in the set.';

            return data;
        }

        data.order = items.map(x => x.key);

        await Promise.all(
            items.map(
                item =>
                {
                    const part = emptyPart(item.copies);

                    data.parts[item.key] = part;

                    return loadPart(injector, item.key, match[1], match[2], refs, part);
                }));

        // the borrowed templates bring their own styles
        for (const key of ['inv', 'delivery'] as SetKey[])
        {
            const doc = DOCUMENT_SET_PRINT.documents.find(d => d.key === key);

            const sub = data.parts[key]?.sub;

            if (doc && sub)
            {
                doc.css = sub.doc.css ?? '';
            }
        }

        // print order = the configured order
        DOCUMENT_SET_PRINT.documents.sort((a, b) => order(a.key) - order(b.key));

        function order(key: string): number
        {
            const i = data.order.indexOf(key as SetKey);

            return i < 0 ? 99 : i;
        }

        const chassis =
            data.parts.form17?.form17?.ChassisNo
            || data.parts.owner?.form17?.ChassisNo
            || data.parts.our?.our?.Lines?.[0]?.ChassisNo
            || '';

        data.title = `Document Set ${chassis}`.trim();

        const missing =
            items
                .filter(x => data.parts[x.key]?.problem)
                .map(x => `${SET_TITLES[x.key]} : ${data.parts[x.key]!.problem}`);

        if (missing.length)
        {
            data.problem = `The set is not complete. ${missing.join(' · ')}.`;
        }

        return data;
    },

    denyReason(data: DocumentSetData): string
    {
        return data.problem;
    },

    fileName(data: DocumentSetData): string
    {
        return data.title.replace(/[^A-Za-z0-9 -]/g, '').trim() || 'Document Set';
    },

    documents:SET_ORDER.map(setDocument)
};
