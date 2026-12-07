//===============================================================
// Membership Certificate : print source (Print Engine, owner
// 2026-12-04)
//
//   /print-viewer/membership-certificate/<public id>?doc=membership-certificate
//
// One membership, papers given to the customer. Two documents :
//
//   Form Type    A4 portrait : the card itself (the same face as on
//                Membership Cards), the member and the bike, the
//                period, the benefits of the card (copied from its
//                policy at enrollment) and the free service schedule.
//   Certificate  A4 landscape : a framed certificate of membership
//                with the card, a seal and the signature.
//
// Only the facilities the card gives are printed (owner 2026-12-04).
//
// Nothing internal is printed : no ledgers, no remarks, no history.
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

import
{
    VOUCHER_SWITCH
}
from '../../../../shared/components/accounting/voucher-switches';

import
{
    plainBikeName,
    plainCustomerName
}
from '../../../../shared/print/customer-name';

import
{
    membershipCardTitleSize
}
from '../../../../shared/components/membership/membership-card-face/membership-card-face';

import
{
    Membership
}
from '../models/membership-status.model';

import
{
    MembershipStatusService
}
from '../services/membership-status.service';


export const MEMBERSHIP_CERTIFICATE_PRINT_KEY =
    'membership-certificate';

// Form Type : the detailed paper
export const MEMBERSHIP_FORM_DOC_KEY =
    'membership-form';

// Certificate : the framed certificate
export const MEMBERSHIP_CERTIFICATE_DOC_KEY =
    'membership-certificate';


//===============================================================
// Helpers
//===============================================================

const DESIGNS =
    ['silver', 'gold', 'platinum', 'blue', 'emerald', 'black'];

function designOf
(
    m:
        Membership
):
    string
{
    const code =
        String(m.CardDesign ?? '').trim().toLowerCase();

    return DESIGNS.includes(code) ? code : 'gold';
}

function isFree
(
    m:
        Membership
):
    boolean
{
    return !!m.IsComplimentary || Number(m.FeeAmount ?? 0) <= 0;
}

function percent
(
    value:
        number
):
    string
{
    return (Math.round(Number(value ?? 0) * 100) / 100).toString() + '%';
}

function plural
(
    count:
        number,
    word:
        string
):
    string
{
    return `${count} ${count === 1 ? word : word + 's'}`;
}

// "Months" + 2 -> "2 months"
function intervalText
(
    m:
        Membership
):
    string
{
    const unit =
        String(m.ServiceIntervalUnit ?? '').toLowerCase().replace(/s$/, '');

    return m.ServiceInterval > 0 && unit
        ? plural(m.ServiceInterval, unit)
        : '';
}

// The model as the customer knows it : no product code in front
// ("MB-001-006-00002 - REVOO - A12S - Grey" -> "REVOO - A12S - Grey")
function bikeName
(
    m:
        Membership
):
    string
{
    return plainBikeName(m.MotorBikeName)
        .replace(/^[A-Z]{2,4}(-[0-9]+)+ +- +/, '')
        .trim();
}

// 12/27 from 2027-12-03
function validThru
(
    m:
        Membership
):
    string
{
    const match =
        /^(\d{4})-(\d{2})/.exec(m.ExpiryDate ?? '');

    return m.AwaitingDelivery || !match
        ? '--/--'
        : `${match[2]}/${match[1].substring(2)}`;
}


//===============================================================
// Styles
//===============================================================

const MEMBERSHIP_FORM_CSS = `
.pv-page-inner { padding: 8mm 11mm 7mm; }

/* Density (owner 2026-12-04 : one page, well balanced) : set by the
   number of schedule lines, see densityOf(). The class sits on the
   hero : the engine moves the blocks into its own page body. */
.pv-page-inner:has(.mc-hero.mc-roomy)  { --mc-card: 88mm; --mc-pad: 6mm; --mc-gap: 6mm; --mc-row: 1.1mm; --mc-fs: 8.2pt; --mc-fact: 8.6pt; --mc-note: 8.2pt; --mc-foot: 12mm; }
.pv-page-inner:has(.mc-hero.mc-medium) { --mc-card: 78mm; --mc-pad: 5mm; --mc-gap: 5mm; --mc-row: 0.9mm; --mc-fs: 7.8pt; --mc-fact: 8.6pt; --mc-note: 8pt; --mc-foot: 11mm; }
.pv-page-inner:has(.mc-hero.mc-tight)  { --mc-card: 66mm; --mc-pad: 4mm; --mc-gap: 4mm; --mc-row: 0.5mm; --mc-fs: 7.3pt; --mc-fact: 8.4pt; --mc-note: 7.4pt; --mc-foot: 9mm; }

/* Header */
.mc-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 6mm;
           padding-bottom: 3mm; border-bottom: 1.6px solid #1e3a8a; }
.mc-co { display: flex; align-items: center; gap: 4mm; min-width: 0; }
.mc-logo { display: block; flex: 0 0 auto; height: 13mm; max-width: 30mm; object-fit: contain; }
.mc-co-text { display: flex; flex-direction: column; min-width: 0; line-height: 1.35; }
.mc-co-text b { font-size: 15pt; font-weight: 800; color: #0b2a5b; }
.mc-co-text span { font-size: 7.6pt; color: #475569; overflow-wrap: anywhere; }
.mc-title { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.25; text-align: right; }
.mc-title small { font-size: 6.6pt; font-weight: 700; letter-spacing: 1.8pt; text-transform: uppercase; color: #64748b; }
.mc-title b { font-size: 15pt; font-weight: 800; color: #0b2a5b; }
.mc-title span { margin-top: 1mm; padding: 0.6mm 3.2mm; border: 1px solid #c7d7f5; border-radius: 4mm; background: #eef4ff;
                 font-size: 9pt; font-weight: 800; letter-spacing: 0.6pt; color: #1e3a8a; }

/* Hero : the card and the member */
.mc-hero { display: grid; grid-template-columns: var(--mc-card, 66mm) minmax(0, 1fr); gap: 0 7mm; align-items: center; margin-top: var(--mc-pad, 4mm);
           padding: var(--mc-pad, 4mm); border: 1px solid #dbe5f3; border-radius: 4mm;
           background: linear-gradient(135deg, #f7faff 0%, #ffffff 55%, #f3f6fb 100%);
           -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.mc-member { display: flex; flex-direction: column; min-width: 0; }
.mc-member small { font-size: 6.8pt; font-weight: 700; letter-spacing: 1.4pt; text-transform: uppercase; color: #64748b; }
.mc-member h2 { margin: 0.4mm 0 0; font-size: 15pt; font-weight: 800; line-height: 1.15; color: #0f172a; overflow-wrap: anywhere; }
.mc-member p { margin: 0.6mm 0 0; font-size: 9pt; color: #475569; }
.mc-pills { display: flex; flex-wrap: wrap; gap: 1.6mm; margin-top: 2mm; }
.mc-pill { padding: 0.5mm 3mm; border: 1px solid #cbd5e1; border-radius: 4mm; background: #ffffff; font-size: 8pt; font-weight: 700; color: #334155; }
.mc-pill-card { border-color: #c7d7f5; background: #eef4ff; color: #1e3a8a; }
.mc-pill-active { border-color: #86efac; background: #f0fdf4; color: #15803d; }
.mc-pill-pending { border-color: #fcd34d; background: #fffbeb; color: #b45309; }
.mc-pill-off { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.mc-period { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 0 3mm; margin-top: 3mm;
             padding: 1.6mm 4mm; border: 1px solid #cdd9ee; border-radius: 3mm; background: #ffffff; }
.mc-period div { display: flex; flex-direction: column; line-height: 1.3; }
.mc-period div + i + div { align-items: flex-end; text-align: right; }
.mc-period small { font-size: 6.4pt; }
.mc-period b { font-size: 10.5pt; font-weight: 800; color: #0b2a5b; }
.mc-period i { width: 12mm; height: 0; border-top: 1.4px dashed #93b4f5; }
.mc-wait { margin-top: 3mm; padding: 1.8mm 4mm; border: 1px solid #fcd34d; border-left: 4px solid #f59e0b; border-radius: 3mm;
           background: #fffbeb; font-size: 9pt; font-weight: 700; color: #92400e; }

/* Section heading */
.mc-h { display: flex; align-items: center; gap: 3mm; margin: var(--mc-gap, 4mm) 0 calc(var(--mc-gap, 4mm) * 0.4); font-size: 7.8pt; font-weight: 800; letter-spacing: 1.4pt;
        text-transform: uppercase; color: #1e3a8a; }
.mc-h::after { content: ''; flex: 1 1 auto; border-top: 1px solid #cdd9ee; }

/* Facts : the bike (owner 2026-12-04 : compact, no boxes) */
.mc-facts { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1.25fr); gap: calc(var(--mc-row, 0.5mm) * 2) 5mm; }
.mc-fact { display: flex; align-items: baseline; gap: 2mm; min-width: 0; padding-bottom: 0.8mm; border-bottom: 1px solid #eef2f7; line-height: 1.3; }
.mc-fact small { flex: 0 0 auto; font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #94a3b8; }
.mc-fact b { min-width: 0; font-size: var(--mc-fact, 8.4pt); font-weight: 700; color: #0f172a; overflow-wrap: anywhere; }
.mc-mono { font-family: 'Courier New', ui-monospace, monospace; letter-spacing: 0.2pt; }

/* Benefits : one compact strip under the card (owner 2026-12-04 :
   no tiles) */
.mc-benefits { display: flex; margin-top: calc(var(--mc-gap, 4mm) * 0.75); border-top: 1px solid #cdd9ee; border-bottom: 1px solid #cdd9ee; }
.mc-ben { flex: 1 1 0; display: flex; flex-direction: column; align-items: center; min-width: 0; padding: calc(var(--mc-row, 0.5mm) + 1mm) 1.5mm;
          text-align: center; line-height: 1.25; }
.mc-ben + .mc-ben { border-left: 1px solid #dbe5f3; }
.mc-ben b { font-size: 10.5pt; font-weight: 800; color: #0b2a5b; white-space: nowrap; }
.mc-ben span { font-size: 7pt; font-weight: 700; color: #475569; }
.mc-ben em { font-style: normal; font-weight: 400; color: #94a3b8; }

/* Free service schedule : compact, two halves side by side */
.mc-sched-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 4mm; align-items: start; }
.mc-sched-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 4mm; align-items: start; }
table.mc-sched { width: 100%; border-collapse: collapse; table-layout: fixed; }
.mc-sched th { padding: 0.9mm 1mm; border-top: 1px solid #0f172a; border-bottom: 1px solid #0f172a;
               font-size: 6.2pt; font-weight: 700; letter-spacing: 0.5pt; text-transform: uppercase; text-align: left; color: #475569; }
.mc-sched td { padding: var(--mc-row, 0.5mm) 1mm; border-bottom: 1px solid #eef2f7; font-size: var(--mc-fs, 7.3pt); line-height: 1.3; color: #0f172a; white-space: nowrap; }
.mc-c { text-align: center !important; }
.mc-st { font-size: calc(var(--mc-fs, 7.3pt) - 0.3pt); font-weight: 700; color: #475569; white-space: nowrap; }
.mc-st-taken { color: #15803d; }
.mc-st-available { color: #1e3a8a; }
.mc-st-lapsed { color: #b91c1c; }
.mc-est { color: #94a3b8; }
.mc-sched-note { margin: 1.2mm 0 0; font-size: 6.8pt; color: #94a3b8; }

/* Notes and signature */
.mc-notes { margin: calc(var(--mc-gap, 4mm) * 0.8) 0 0; padding: 0 0 0 5mm;
            font-size: var(--mc-note, 7.4pt); line-height: 1.5; color: #475569; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.mc-notes li { margin: 0; }
/* Office Copy (owner 2026-12-08) : the customer signs here that the
   certificate was received; the company keeps this paper */
.mc-accept { margin-top: calc(var(--mc-gap, 4mm) * 0.9); padding: 2mm 3mm; border: 1px solid #dbe4f0; border-radius: 2mm;
             background: #f8fafc; font-size: 7.6pt; line-height: 1.45; color: #334155;
             -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.mc-accept b { color: #0b2a5b; }
.mc-foot { display: grid; grid-template-columns: 62mm minmax(0, 1fr) 62mm; align-items: end; gap: 0 8mm; margin-top: calc(var(--mc-foot, 9mm) + 6mm); }
.mc-thanks { font-size: 9pt; color: #475569; }
.mc-thanks b { display: block; font-size: 10.5pt; color: #0b2a5b; }
.mc-sign { padding-top: 1.6mm; border-top: 1px solid #0f172a; font-size: 8pt; font-weight: 700; text-align: center; color: #334155; }
.mc-sign span { display: block; font-size: 7pt; font-weight: 400; color: #64748b; }
`;


// The card face (the same look as app-membership-card-face)
const MEMBERSHIP_CARD_CSS = `
.pmc
{
    --mcf-bg: linear-gradient(135deg, #f7e7a8 0%, #d9b24c 38%, #b88a1e 62%, #ecd081 100%);
    --mcf-ink: #3b2a05;
    --mcf-soft: rgba(59, 42, 5, 0.68);
    --mcf-line: rgba(59, 42, 5, 0.18);
    --mcf-chip: linear-gradient(135deg, #f3e1a0 0%, #c9a640 50%, #f1dc93 100%);
    --mcf-plate: rgba(255, 255, 255, 0.85);
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    aspect-ratio: 85.6 / 54;
    padding: 5.4cqw 7cqw 5cqw;
    overflow: hidden;
    border-radius: 4.8cqw;
    background: var(--mcf-bg);
    box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.45) inset,
        0 0 0 1px rgba(0, 0, 0, 0.06),
        0 18px 36px -18px rgba(15, 23, 42, 0.55),
        0 6px 12px -8px rgba(15, 23, 42, 0.35);
    color: var(--mcf-ink);
    font-family: inherit;
    user-select: none;
}
.pmc[data-design="silver"]
{
    --mcf-bg: linear-gradient(135deg, #f4f6f9 0%, #cfd5de 40%, #aab3c0 62%, #e9edf2 100%);
    --mcf-ink: #1f2937;
    --mcf-soft: rgba(31, 41, 55, 0.65);
    --mcf-line: rgba(31, 41, 55, 0.16);
}
.pmc[data-design="platinum"]
{
    --mcf-bg: linear-gradient(135deg, #e6e9f0 0%, #b5bfd1 38%, #7f8ba3 66%, #cfd6e3 100%);
    --mcf-ink: #111827;
    --mcf-soft: rgba(17, 24, 39, 0.66);
    --mcf-line: rgba(17, 24, 39, 0.16);
}
.pmc[data-design="blue"]
{
    --mcf-bg: linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 45%, #172554 100%);
    --mcf-ink: #ffffff;
    --mcf-soft: rgba(255, 255, 255, 0.72);
    --mcf-line: rgba(255, 255, 255, 0.2);
}
.pmc[data-design="emerald"]
{
    --mcf-bg: linear-gradient(135deg, #065f46 0%, #059669 45%, #064e3b 100%);
    --mcf-ink: #ffffff;
    --mcf-soft: rgba(255, 255, 255, 0.74);
    --mcf-line: rgba(255, 255, 255, 0.2);
}
.pmc[data-design="black"]
{
    --mcf-bg: linear-gradient(135deg, #1f2937 0%, #0b0f17 55%, #262c38 100%);
    --mcf-ink: #f3e3b0;
    --mcf-soft: rgba(243, 227, 176, 0.7);
    --mcf-line: rgba(243, 227, 176, 0.2);
}
.pmc-shine
{
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
        radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.38) 0%, rgba(255, 255, 255, 0) 45%),
        repeating-linear-gradient(115deg, rgba(255, 255, 255, 0.04) 0 2px, rgba(255, 255, 255, 0) 2px 6px);
}
.pmc > :not(.pmc-shine)
{
    position: relative;
}
.pmc-top
{
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 3cqw;
}
.pmc-brand
{
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 2.4cqw;
}
.pmc-logo
{
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 8cqw;
    max-width: 20cqw;
    padding: 1cqw 1.6cqw;
    border-radius: 1.8cqw;
    background: var(--mcf-plate);
}
.pmc-logo img
{
    display: block;
    max-height: 100%;
    max-width: 100%;
    object-fit: contain;
}
.pmc-company
{
    overflow: hidden;
    font-size: 3.6cqw;
    font-weight: 700;
    letter-spacing: 0.02em;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.pmc-kind
{
    flex: 0 0 auto;
    color: var(--mcf-soft);
    font-size: 2.7cqw;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
}
.pmc-mid
{
    display: flex;
    align-items: center;
    gap: 3cqw;
    margin-top: 3.6cqw;
}
.pmc-chip
{
    position: relative;
    width: 11cqw;
    height: 8.2cqw;
    border-radius: 1.8cqw;
    background: var(--mcf-chip);
    box-shadow: inset 0 0 0 1px rgba(120, 90, 20, 0.35);
}
.pmc-chip::before,
.pmc-chip::after,
.pmc-chip i
{
    content: '';
    position: absolute;
    border-color: rgba(120, 90, 20, 0.4);
    border-style: solid;
}
.pmc-chip::before
{
    left: 33%;
    right: 33%;
    top: 0;
    bottom: 0;
    border-width: 0 1px;
}
.pmc-chip::after
{
    left: 0;
    right: 0;
    top: 34%;
    bottom: 34%;
    border-width: 1px 0;
}
.pmc-chip i
{
    left: 33%;
    right: 33%;
    top: 34%;
    bottom: 34%;
    border-width: 1px;
    border-radius: 1cqw;
}
.pmc-wave
{
    color: var(--mcf-soft);
    font-size: 4.4cqw;
    transform: rotate(90deg);
}
.pmc-name
{
    display: flex;
    flex-direction: column;
    gap: 0.4cqw;
    margin-top: 2.2cqw;
}
.pmc-name b
{
    overflow: hidden;
    font-size: 7.6cqw;
    font-weight: 800;
    letter-spacing: 0.08em;
    line-height: 1.05;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.18);
}
.pmc-name small
{
    color: var(--mcf-soft);
    font-size: 2.8cqw;
    font-weight: 700;
    letter-spacing: 0.16em;
}
.pmc-bottom
{
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 3cqw;
    margin-top: auto;
    padding-top: 2cqw;
    border-top: 1px solid var(--mcf-line);
}
.pmc-holder
{
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6cqw;
}
.pmc-number
{
    font-size: 4.2cqw;
    font-weight: 700;
    letter-spacing: 0.14em;
    font-variant-numeric: tabular-nums;
    font-family: 'Courier New', ui-monospace, monospace;
}
.pmc-member
{
    overflow: hidden;
    font-size: 3.3cqw;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.pmc-chassis
{
    color: var(--mcf-soft);
    font-size: 2.5cqw;
    letter-spacing: 0.06em;
}
.pmc-valid
{
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 1.4cqw;
}
.pmc-valid small
{
    color: var(--mcf-soft);
    font-size: 1.9cqw;
    font-weight: 700;
    line-height: 1.1;
    text-transform: uppercase;
}
.pmc-valid b
{
    font-size: 3.6cqw;
    font-weight: 700;
    font-family: 'Courier New', ui-monospace, monospace;
}
.pmc-wrap { width: 88mm; container-type: inline-size; }
.mc-hero .pmc-wrap { width: var(--mc-card, 66mm); }
.pmc-name b { overflow: visible; text-overflow: clip; }
.pmc { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08); }
`;


//===============================================================
// The card
//===============================================================

function cardHtml
(
    m:
        Membership,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const name =
        String(m.CardName ?? '').trim().toUpperCase().replace(/\s+CARD$/, '').trim() || 'MEMBER';

    const logo =
        kit.logo
            ? `<span class="pmc-logo"><img src="${e(kit.logo)}" alt=""></span>`
            : '';

    const holder =
        plainCustomerName(m.CustomerName, m.CustomerPhone).toUpperCase();

    return `<div class="pmc-wrap">
<div class="pmc" data-design="${e(designOf(m))}">
  <span class="pmc-shine"></span>
  <div class="pmc-top">
    <span class="pmc-brand">${logo}<span class="pmc-company">${e(kit.company?.CompanyName ?? '')}</span></span>
    <span class="pmc-kind">${m.IsComplimentary ? 'Complimentary Card' : 'Membership Card'}</span>
  </div>
  <div class="pmc-mid"><span class="pmc-chip"><i></i></span></div>
  <div class="pmc-name">
    <b style="font-size:calc(${membershipCardTitleSize(name)} * var(--pmc-fit, 1))">${e(name)}</b>
    <small>${e(m.CardRank > 0 ? 'TIER ' + m.CardRank : 'TIER -')}${m.CardCode ? ' · ' + e(m.CardCode) : ''}</small>
  </div>
  <div class="pmc-bottom">
    <span class="pmc-holder">
      <span class="pmc-number">${e(m.MembershipNo)}</span>
      <span class="pmc-member">${e(holder)}</span>
      ${m.ChassisNo ? `<span class="pmc-chassis">Chassis ${e(m.ChassisNo)}</span>` : ''}
    </span>
    <span class="pmc-valid"><small>Valid<br>Thru</small><b>${e(validThru(m))}</b></span>
  </div>
</div>
</div>`;
}


//===============================================================
// The page
//===============================================================

function statusPill
(
    m:
        Membership
):
    string
{
    const tone =
        m.Status === 'Active'
            ? 'active'
            : m.Status === 'Pending'
                ? 'pending'
                : 'off';

    return `<span class="mc-pill mc-pill-${tone}">${m.Status}</span>`;
}

interface BenefitTile
{
    value: string;

    label: string;

    note: string;
}

// Only the facilities the card gives (owner 2026-12-04)
function benefitTiles
(
    m:
        Membership,
    kit:
        PrintKit,
    withFee:
        boolean
):
    BenefitTile[]
{
    const services =
        Number(m.FreeServiceCount ?? 0) + Number(m.CarriedServiceCount ?? 0);

    const every =
        intervalText(m);

    const off =
        (value: number) =>
            Number(value ?? 0) > 0 ? `${percent(value)} off` : '';

    const tiles:
        BenefitTile[] =
    [
        { value:m.ValidityMonths > 0 ? plural(m.ValidityMonths, 'month') : '', label:'Validity', note:'' },
        { value:services > 0 ? String(services) : '', label:'Free services', note:services > 0 && every ? `every ${every}` : '' },
        { value:off(m.ServiceChargeDiscountPercent), label:'Service charge', note:'' },
        { value:off(m.SparePartsDiscountPercent), label:'Spare parts', note:'' },
        { value:off(m.LubricantDiscountPercent), label:'Lubricants', note:'' },
        { value:off(m.AccessoriesDiscountPercent), label:'Accessories', note:'' }
    ];

    if (withFee)
    {
        tiles.push(
            { value:isFree(m) ? 'Free' : kit.money(m.FeeAmount), label:'Card fee', note:isFree(m) ? 'complimentary' : m.FeeCollected ? 'received' : 'due' }
        );
    }

    return tiles.filter(tile => !!tile.value);
}

function benefits
(
    m:
        Membership,
    kit:
        PrintKit
):
    string
{
    return benefitTiles(m, kit, true)
        .map
        (
            t =>
                `<div class="mc-ben"><b>${kit.escape(t.value)}</b><span>${kit.escape(t.label)}${t.note ? ` <em>${kit.escape(t.note)}</em>` : ''}</span></div>`
        )
        .join('');
}

function schedule
(
    m:
        Membership,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const rows =
        m.AwaitingDelivery
            ? []
            : (m.FreeServices ?? []);

    if (rows.length === 0)
    {
        return '';
    }

    const anyEstimate =
        rows.some(s => !!s.IsEstimate);

    const rowHtml =
        (s: (typeof rows)[number]) =>
        {
            const taken =
                s.State === 'Taken' || s.State === 'In Job';

            const state =
                String(s.State ?? '');

            // "Taken 05-Feb-2027" : the date sits with the status
            const stateText =
                taken && s.UsedDate
                    ? `${state} ${kit.date(s.UsedDate)}`
                    : state;

            return `<tr>
  <td class="mc-c">${s.ServiceNo}</td>
  <td>${e(kit.date(s.DueDate))}${s.IsEstimate ? '<span class="mc-est"> *</span>' : ''}</td>
  <td>${e(kit.date(s.FromDate))} to ${e(kit.date(s.ToDate))}</td>
  <td><span class="mc-st mc-st-${e(state.toLowerCase().replace(/\s+/g, '-'))}">${e(stateText)}</span></td>
</tr>`;
        };

    // Very many services (more than 36) : three columns, and the
    // "can be taken" days are left to the note below
    const narrow =
        rows.length > 36;

    const table =
        (part: typeof rows) =>
            narrow
                ? `<table class="mc-sched">
  <colgroup><col style="width:7mm"><col><col style="width:24mm"></colgroup>
  <thead><tr>
    <th class="mc-c">No</th>
    <th>Due Date</th>
    <th>Status</th>
  </tr></thead>
  <tbody>${part.map(s => rowHtml(s).replace(/<td>[^<]* to [^<]*<\/td>\s*/, '')).join('')}</tbody>
</table>`
                : `<table class="mc-sched">
  <colgroup><col style="width:7mm"><col style="width:20mm"><col><col style="width:24mm"></colgroup>
  <thead><tr>
    <th class="mc-c">No</th>
    <th>Due Date</th>
    <th>Can Be Taken</th>
    <th>Status</th>
  </tr></thead>
  <tbody>${part.map(rowHtml).join('')}</tbody>
</table>`;

    const columns =
        narrow ? 3 : rows.length > 4 ? 2 : 1;

    const each =
        Math.ceil(rows.length / columns);

    const parts =
        Array.from({ length:columns }, (_, i) => rows.slice(i * each, (i + 1) * each))
            .filter(part => part.length > 0);

    const tables =
        columns === 1
            ? table(rows)
            : `<div class="mc-sched-${columns}">${parts.map(table).join('')}</div>`;

    return `<div class="mc-h">Free Service Schedule</div>
${tables}
${anyEstimate ? '<p class="mc-sched-note">* Estimated date : it moves with the day the service before it is taken.</p>' : ''}`;
}

function notes
(
    m:
        Membership
):
    string
{
    const services =
        Number(m.FreeServiceCount ?? 0) + Number(m.CarriedServiceCount ?? 0);

    const every =
        intervalText(m);

    const lines:
        string[] =
    [
        'This membership belongs to the motor bike with the chassis number above.',
        'Please bring this paper, or tell us your Membership No, when you visit our service center.'
    ];

    if (services > 0)
    {
        const early =
            Number(m.EarlyAllowanceDays ?? 0);

        const grace =
            Number(m.MissedServiceGraceDays ?? 0);

        lines.push(
            `Each free service can be taken from ${plural(early, 'day')} before to ${plural(grace, 'day')} after its due date.`
            + (every ? ` The next one becomes due ${every} after the previous one is taken.` : '')
        );
    }

    if (m.AwaitingDelivery)
    {
        lines.push('The membership period starts on the day the motor bike is delivered.');
    }

    if (!isFree(m) && !m.FeeCollected)
    {
        lines.push('The membership becomes Active after the card fee is received.');
    }

    return `<ul class="mc-notes">${lines.map(x => `<li>${x}</li>`).join('')}</ul>`;
}

// How much room the page has : the lines of one schedule column
function densityOf
(
    m:
        Membership
):
    string
{
    const count =
        m.AwaitingDelivery
            ? 0
            : (m.FreeServices ?? []).length;

    const lines =
        Math.ceil(count / (count > 36 ? 3 : count > 4 ? 2 : 1));

    return lines <= 10
        ? 'mc-roomy'
        : lines <= 16
            ? 'mc-medium'
            : 'mc-tight';
}

function formHtml
(
    m:
        Membership,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const company =
        kit.company;

    const logo =
        kit.logo && kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true)
            ? `<img class="mc-logo" src="${e(kit.logo)}" alt="">`
            : '';

    const address =
        [company?.AddressLine1, company?.AddressLine2]
            .map(part => (part ?? '').trim())
            .filter(part => !!part)
            .join(', ');

    const contact =
        [
            company?.Phone ? `Phone : ${company.Phone}` : '',
            company?.Mobile ? `Mobile : ${company.Mobile}` : '',
            company?.Email ? `Email : ${company.Email}` : ''
        ]
        .filter(part => !!part)
        .join(' · ');

    const name =
        plainCustomerName(m.CustomerName, m.CustomerPhone);

    const period =
        m.AwaitingDelivery
            ? `<div class="mc-wait">The membership period starts on the delivery of the motor bike.</div>`
            : `<div class="mc-period">
  <div><small>Valid From</small><b>${e(kit.date(m.StartDate))}</b></div>
  <i></i>
  <div><small>Valid Until</small><b>${e(kit.date(m.ExpiryDate))}</b></div>
</div>`;

    return `<section class="pv-flow" data-watermark="">
<div class="pv-body">

<div class="mc-head">
  <div class="mc-co">
    ${logo}
    <div class="mc-co-text">
      <b>${e(company?.CompanyName ?? '')}</b>
      ${address ? `<span>${e(address)}</span>` : ''}
      ${contact ? `<span>${e(contact)}</span>` : ''}
    </div>
  </div>
  <div class="mc-title">
    <small>Membership</small>
    <b>Membership Certificate</b>
    <span>${e(m.MembershipNo)}</span>
  </div>
</div>

<div class="mc-hero ${densityOf(m)}">
  ${cardHtml(m, kit)}
  <div class="mc-member">
    <small>Member</small>
    <h2>${e(name)}</h2>
    ${m.CustomerPhone ? `<p>Mobile ${e(m.CustomerPhone)}</p>` : ''}
    <div class="mc-pills">
      <span class="mc-pill mc-pill-card">${e(m.CardName)}</span>
      <span class="mc-pill">${m.IsComplimentary ? 'Complimentary' : 'Paid'}</span>
      ${statusPill(m)}
    </div>
    ${period}
  </div>
</div>

<div class="mc-benefits">${benefits(m, kit)}</div>

<div class="mc-h">Motor Bike</div>
<div class="mc-facts">
  <div class="mc-fact"><small>Model</small><b>${e(bikeName(m) || '-')}</b></div>
  <div class="mc-fact"><small>Chassis No</small><b class="mc-mono">${e(m.ChassisNo || '-')}</b></div>
  <div class="mc-fact"><small>Motor No</small><b class="mc-mono">${e(m.EngineNo || '-')}</b></div>
  ${m.SalesInvoiceNo ? `<div class="mc-fact"><small>Sales Invoice</small><b>${e(m.SalesInvoiceNo)}</b></div>` : ''}
  ${m.PurchaseDate ? `<div class="mc-fact"><small>Purchase Date</small><b>${e(kit.date(m.PurchaseDate))}</b></div>` : ''}
  <div class="mc-fact"><small>Member Since</small><b>${e(kit.date(m.EnrollmentDate))}</b></div>
</div>

${schedule(m, kit)}

${notes(m)}

<div class="mc-accept"><b>Office Copy - Customer Acceptance.</b> I have received the Membership Certificate of the card above and I accept its benefits and conditions.</div>

<div class="mc-foot">
  <div class="mc-sign">Customer Acceptance Signature<span>${e(plainCustomerName(m.CustomerName, m.CustomerPhone) || 'Name')} &nbsp;&middot;&nbsp; Date : ____________</span></div>
  <div></div>
  <div class="mc-sign">Authorised Signature<span>${e(company?.CompanyName ?? '')}</span></div>
</div>

</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Certificate : the framed certificate (A4 landscape)
//===============================================================

const MEMBERSHIP_AWARD_CSS = `
.ma { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      box-sizing: border-box; height: 180mm; padding: 9mm 14mm 8mm; border: 1.4mm solid #0b2a5b; outline: 0.35mm solid #b8892b; outline-offset: -3.2mm;
      background: radial-gradient(ellipse at 50% 38%, #ffffff 0%, #fbfaf5 55%, #f3efe2 100%);
      font-family: Georgia, 'Times New Roman', serif; text-align: center; color: #0f172a;
      -webkit-print-color-adjust: exact; print-color-adjust: exact; break-inside: avoid; }
.ma-corner { position: absolute; width: 9mm; height: 9mm; border: 0.5mm solid #b8892b; }
.ma-c1 { top: 4.6mm; left: 4.6mm; border-right: 0; border-bottom: 0; }
.ma-c2 { top: 4.6mm; right: 4.6mm; border-left: 0; border-bottom: 0; }
.ma-c3 { bottom: 4.6mm; left: 4.6mm; border-right: 0; border-top: 0; }
.ma-c4 { bottom: 4.6mm; right: 4.6mm; border-left: 0; border-top: 0; }

.ma-co { display: flex; align-items: center; justify-content: center; gap: 4mm; }
.ma-co img { display: block; height: 13mm; max-width: 30mm; object-fit: contain; }
.ma-co div { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.3; text-align: left; }
.ma-co b { font-size: 16pt; font-weight: 700; letter-spacing: 0.4pt; color: #0b2a5b; }
.ma-co span { font-family: Arial, Helvetica, sans-serif; font-size: 7.4pt; color: #64748b; }

.ma-title { display: flex; flex-direction: column; align-items: center; }
.ma-title b { font-size: 27pt; font-weight: 700; letter-spacing: 3.2pt; text-transform: uppercase; line-height: 1.15; color: #0b2a5b; }
.ma-rule { display: flex; align-items: center; gap: 3mm; margin-top: 1.4mm; color: #b8892b; font-size: 9pt; }
.ma-rule::before, .ma-rule::after { content: ''; width: 34mm; border-top: 0.35mm solid #b8892b; }

.ma-say { font-size: 11pt; font-style: italic; color: #475569; }
.ma-name { min-width: 120mm; padding: 0 8mm 1.6mm; border-bottom: 0.35mm solid #b8892b; font-size: 26pt; font-weight: 700; font-style: italic; line-height: 1.15; color: #0f172a; }
.ma-text { max-width: 218mm; font-size: 11.5pt; line-height: 1.6; color: #334155; }
.ma-text b { color: #0b2a5b; }

.ma-facts { display: flex; justify-content: center; gap: 3mm; font-family: Arial, Helvetica, sans-serif; }
.ma-fact { display: flex; flex-direction: column; min-width: 44mm; padding: 1.8mm 5mm; border: 0.3mm solid #d9c79a; border-radius: 2mm; background: #ffffff; line-height: 1.3; }
.ma-fact small { font-size: 6.4pt; font-weight: 700; letter-spacing: 1pt; text-transform: uppercase; color: #94a3b8; }
.ma-fact b { font-size: 11pt; font-weight: 800; color: #0b2a5b; white-space: nowrap; }

.ma-bens { display: flex; justify-content: center; gap: 2.4mm; font-family: Arial, Helvetica, sans-serif; }
.ma-ben { display: flex; align-items: baseline; gap: 1.6mm; padding: 1.2mm 4.4mm; border: 0.3mm solid #c7d7f5; border-radius: 5mm; background: #f3f7ff; font-size: 8.4pt; color: #475569; white-space: nowrap; }
.ma-ben b { font-size: 10pt; font-weight: 800; color: #0b2a5b; }

.ma-foot { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 0 8mm; width: 100%; }
.ma-foot .pmc-wrap { --pmc-fit: 0.8; width: 58mm; justify-self: start; text-align: left; font-family: Arial, Helvetica, sans-serif; }
.ma-seal { display: flex; flex-direction: column; align-items: center; justify-content: center; box-sizing: border-box; width: 31mm; height: 31mm; border: 0.7mm solid #b8892b; border-radius: 50%;
           outline: 0.3mm dashed #b8892b; outline-offset: -2.2mm; background: radial-gradient(circle, #fff9e6 0%, #f6e7b8 100%); line-height: 1.2; color: #7a5a14; }
.ma-seal small { font-family: Arial, Helvetica, sans-serif; font-size: 5.6pt; font-weight: 700; letter-spacing: 1.2pt; text-transform: uppercase; }
.ma-seal b { font-size: 11pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; }
.ma-seal i { font-style: normal; font-size: 8pt; }
.ma-sign { justify-self: end; width: 64mm; padding-top: 1.6mm; border-top: 0.35mm solid #0f172a; font-family: Arial, Helvetica, sans-serif; font-size: 8.4pt; font-weight: 700; color: #334155; }
.ma-sign span { display: block; font-size: 7pt; font-weight: 400; color: #64748b; }
`;

function awardHtml
(
    m:
        Membership,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const company =
        kit.company;

    const companyName =
        company?.CompanyName ?? '';

    const logo =
        kit.logo && kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true)
            ? `<img src="${e(kit.logo)}" alt="">`
            : '';

    const address =
        [company?.AddressLine1, company?.AddressLine2]
            .map(part => (part ?? '').trim())
            .filter(part => !!part)
            .join(', ');

    const name =
        plainCustomerName(m.CustomerName, m.CustomerPhone);

    const bike =
        bikeName(m);

    const bikeText =
        [
            bike ? `the motor bike <b>${e(bike)}</b>` : 'the motor bike',
            m.ChassisNo ? `Chassis No <b>${e(m.ChassisNo)}</b>` : '',
            m.EngineNo ? `Motor No <b>${e(m.EngineNo)}</b>` : ''
        ]
        .filter(part => !!part)
        .join(', ');

    const tiles =
        benefitTiles(m, kit, false);

    const seal =
        String(m.CardName ?? '').trim().replace(/\s+-\s+.*$/, '').replace(/\s+card$/i, '').trim() || 'Member';

    return `<section class="pv-flow pv-landscape" data-watermark="">
<div class="pv-body">

<div class="ma">
  <span class="ma-corner ma-c1"></span><span class="ma-corner ma-c2"></span><span class="ma-corner ma-c3"></span><span class="ma-corner ma-c4"></span>

  <div class="ma-co">
    ${logo}
    <div>
      <b>${e(companyName)}</b>
      ${address ? `<span>${e(address)}</span>` : ''}
    </div>
  </div>

  <div class="ma-title">
    <b>Certificate of Membership</b>
    <span class="ma-rule">&#10022;</span>
  </div>

  <div class="ma-say">This is to certify that</div>

  <div class="ma-name">${e(name)}</div>

  <div class="ma-text">
    is a registered member of <b>${e(companyName)}</b> under the <b>${e(m.CardName)}</b>
    for ${bikeText}.
  </div>

  <div class="ma-facts">
    <div class="ma-fact"><small>Membership No</small><b>${e(m.MembershipNo)}</b></div>
    ${m.AwaitingDelivery
        ? `<div class="ma-fact"><small>Valid From</small><b>Delivery of the motor bike</b></div>`
        : `<div class="ma-fact"><small>Valid From</small><b>${e(kit.date(m.StartDate))}</b></div>
    <div class="ma-fact"><small>Valid Until</small><b>${e(kit.date(m.ExpiryDate))}</b></div>`}
  </div>

  ${tiles.length > 0
    ? `<div class="ma-bens">${tiles.map(t => `<span class="ma-ben"><b>${e(t.value)}</b>${e(t.label)}${t.note ? ' ' + e(t.note) : ''}</span>`).join('')}</div>`
    : ''}

  <div class="ma-foot">
    ${cardHtml(m, kit)}
    <div class="ma-seal"><small>Member</small><b>${e(seal)}</b><i>&#9733; &#9733; &#9733;</i></div>
    <div class="ma-sign">Authorised Signature<span>${e(companyName)}</span></div>
  </div>
</div>

</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Source
//===============================================================

export const MEMBERSHIP_CERTIFICATE_PRINT:
    PrintSourceDef<Membership> =
{
    key:MEMBERSHIP_CERTIFICATE_PRINT_KEY,

    title:'Membership Certificate',

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<Membership>
    {
        return await firstValueFrom(
            injector
                .get(MembershipStatusService)
                .getById(String(id))
        );
    },

    // A cancelled membership is not a paper for the customer
    denyReason
    (
        data:
            Membership
    ):
        string
    {
        return data.Status === 'Cancelled'
            ? `Membership ${data.MembershipNo} is Cancelled : there is no certificate to print.`
            : '';
    },

    fileName
    (
        data:
            Membership
    ):
        string
    {
        return `Membership Certificate ${data.MembershipNo}`;
    },

    documents:
    [
        {
            key:MEMBERSHIP_FORM_DOC_KEY,

            title:'Office Copy',

            icon:'fas fa-id-card',

            render:
                (data: Membership, kit: PrintKit) =>
                    formHtml(data, kit),

            css:
                MEMBERSHIP_FORM_CSS + MEMBERSHIP_CARD_CSS
        },
        {
            key:MEMBERSHIP_CERTIFICATE_DOC_KEY,

            title:'Certificate - Customer Copy',

            icon:'fas fa-award',

            render:
                (data: Membership, kit: PrintKit) =>
                    awardHtml(data, kit),

            css:
                MEMBERSHIP_AWARD_CSS + MEMBERSHIP_CARD_CSS
        }
    ]
};


//===============================================================
// Shared with the Sales Invoice - MB print (owner 2026-12-07) :
// the card given with a bike prints from the invoice's Print too.
// The page padding is tied to this paper there, so the invoice's
// own pages keep theirs.
//===============================================================

export const membershipFormHtml =
    formHtml;

export const membershipAwardHtml =
    awardHtml;

export const MEMBERSHIP_FORM_SHARED_CSS =
    MEMBERSHIP_FORM_CSS.replace('.pv-page-inner { padding:', '.pv-page-inner:has(.mc-hero) { padding:')
    + MEMBERSHIP_CARD_CSS;

export const MEMBERSHIP_AWARD_SHARED_CSS =
    MEMBERSHIP_AWARD_CSS + MEMBERSHIP_CARD_CSS;
