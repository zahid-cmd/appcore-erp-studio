//===============================================================
// Membership Card Face (2026-11-29)
//
// A credit-card shaped picture of a membership card :
//   company logo and name, chip, the card name, MEMBERSHIP CARD,
//   the card code and its tier.
//
//   sample : MEMBER NAME / MEM-000000 (the card form)
//   member : the member's name, MEM no, valid thru and chassis
//            (Membership Status, printing later)
//
// The looks : Silver, Gold, Platinum, Blue, Emerald, Black
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    Input,
    OnInit,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import
{
    PrintEngineService
}
from '../../../print/print-engine.service';

//===============================================================
// The looks a card can have (same list as the server)
//===============================================================

export interface MembershipCardDesign
{
    // Saved on the card
    Code:
        string;

    // A CSS colour for swatches / list dots
    Swatch:
        string;

    // The card's face (CSS gradient)
    Face:
        string;
}

export const MEMBERSHIP_CARD_DESIGNS:
    MembershipCardDesign[] =
[
    { Code:'Silver',   Swatch:'#b8c0cc', Face:'linear-gradient(135deg, #f4f6f9 0%, #cfd5de 45%, #aab3c0 68%, #e9edf2 100%)' },
    { Code:'Gold',     Swatch:'#d4a72c', Face:'linear-gradient(135deg, #f7e7a8 0%, #d9b24c 40%, #b88a1e 65%, #ecd081 100%)' },
    { Code:'Platinum', Swatch:'#8f9bb3', Face:'linear-gradient(135deg, #e6e9f0 0%, #b5bfd1 40%, #7f8ba3 70%, #cfd6e3 100%)' },
    { Code:'Blue',     Swatch:'#1e40af', Face:'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 50%, #172554 100%)' },
    { Code:'Emerald',  Swatch:'#047857', Face:'linear-gradient(135deg, #065f46 0%, #059669 50%, #064e3b 100%)' },
    { Code:'Black',    Swatch:'#111827', Face:'linear-gradient(135deg, #1f2937 0%, #0b0f17 55%, #262c38 100%)' }
];

// The card code (owner 2026-11-30) : MC-<design no>-<001 | 002>
//   design no : Silver 01, Gold 02, Platinum 03, Blue 04,
//   Emerald 05, Black 06; 001 Complimentary, 002 Paid
export function membershipCardCode
(
    design:
        string | null | undefined,
    complimentary:
        boolean | null | undefined
):
    string
{
    const index =
        MEMBERSHIP_CARD_DESIGNS.indexOf(
            membershipCardDesignOf(design)
        )
        + 1;

    return `MC-${String(index).padStart(2, '0')}-${complimentary ? '001' : '002'}`;
}

// A small card picture as one CSS background (a gold chip on the
// card's face) : for drop-down swatches (2026-11-30)
export function membershipCardPicture
(
    design:
        string | null | undefined
):
    string
{
    const face =
        membershipCardDesignOf(design).Face;

    return 'radial-gradient(120% 140% at 0% 0%, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0) 55%), '
        + 'linear-gradient(135deg, #f3e1a0 0%, #c9a640 50%, #f1dc93 100%) 7px 50% / 11px 8px no-repeat, '
        + face;
}

// A known design, or Gold
export function membershipCardDesignOf
(
    design:
        string | null | undefined
):
    MembershipCardDesign
{
    const value =
        String(design ?? '').trim().toLowerCase();

    return MEMBERSHIP_CARD_DESIGNS.find(x => x.Code.toLowerCase() === value)
        ?? MEMBERSHIP_CARD_DESIGNS[1];
}

//===============================================================
// Component
//===============================================================

@Component(
{
    selector:'app-membership-card-face',

    standalone:true,

    imports:
    [
        CommonModule
    ],

    templateUrl:'./membership-card-face.html',

    styleUrls:
    [
        './membership-card-face.css'
    ]
})

export class MembershipCardFaceComponent
implements OnInit
{
    private readonly printEngine =
        inject(PrintEngineService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    //===========================================================
    // Inputs
    //===========================================================

    @Input()
    design:
        string | null | undefined =
        'Gold';

    @Input()
    cardName:
        string | null | undefined =
        '';

    @Input()
    cardCode:
        string | null | undefined =
        '';

    @Input()
    cardRank:
        number | null | undefined =
        0;

    // sample : place holders for the member
    @Input()
    mode:
        'sample' | 'member' =
        'sample';

    @Input()
    memberName:
        string | null | undefined =
        '';

    @Input()
    memberNo:
        string | null | undefined =
        '';

    // e.g. 12/27
    @Input()
    validThru:
        string | null | undefined =
        '';

    // Complimentary card : the face says so (2026-11-30)
    @Input()
    complimentary:
        boolean | null | undefined =
        false;

    @Input()
    chassisNo:
        string | null | undefined =
        '';

    //===========================================================
    // The company (logo + name)
    //===========================================================

    companyName =
        '';

    logo =
        '';

    logoFailed =
        false;

    async ngOnInit():
        Promise<void>
    {
        try
        {
            const kit =
                await this.printEngine.kit();

            this.companyName =
                kit.company?.CompanyName ?? '';

            this.logo =
                kit.logo ?? '';
        }
        catch
        {
            // No company : the card shows without it
        }

        this.cdr.detectChanges();
    }

    onLogoError():
        void
    {
        this.logoFailed =
            true;

        this.cdr.detectChanges();
    }

    //===========================================================
    // Display
    //===========================================================

    get designCode():
        string
    {
        return membershipCardDesignOf(this.design).Code.toLowerCase();
    }

    get title():
        string
    {
        // "GOLD CARD" shows as "GOLD" ; the face already says card
        const name =
            String(this.cardName ?? '').trim().toUpperCase();

        const short =
            name.replace(/\s+CARD$/, '').trim();

        return short || 'CARD NAME';
    }

    // The full card name always fits on one line : a long name
    // ("SILVER CARD - COMPLEMENTARY") is drawn smaller instead of
    // being cut with "..." (owner 2026-12-04)
    get titleSize():
        string
    {
        return membershipCardTitleSize(this.title);
    }

    get tierText():
        string
    {
        const rank =
            Number(this.cardRank ?? 0);

        return rank > 0
            ? `TIER ${rank}`
            : 'TIER -';
    }

    get holder():
        string
    {
        if
        (
            this.mode === 'sample'
        )
        {
            return 'MEMBER NAME';
        }

        return String(this.memberName ?? '').trim().toUpperCase() || 'MEMBER NAME';
    }

    get number():
        string
    {
        if
        (
            this.mode === 'sample'
        )
        {
            return 'MEM-000000';
        }

        return String(this.memberNo ?? '').trim() || 'MEM-000000';
    }

    get valid():
        string
    {
        return this.mode === 'member'
            ? String(this.validThru ?? '').trim() || '--/--'
            : 'MM/YY';
    }

    get chassis():
        string
    {
        return this.mode === 'member'
            ? String(this.chassisNo ?? '').trim()
            : '';
    }
}

// Font size (cqw, the card is 100 wide) at which a card name fits
// the 86 wide face on one line; 7.6 for a short name. Used by the
// card face and by the printed card.
export function membershipCardTitleSize
(
    title:
        string
):
    string
{
    const length =
        Math.max(1, String(title ?? '').length);

    const size =
        Math.max(2.8, Math.min(7.6, 86 / (length * 0.74)));

    return `${Math.round(size * 100) / 100}cqw`;
}
