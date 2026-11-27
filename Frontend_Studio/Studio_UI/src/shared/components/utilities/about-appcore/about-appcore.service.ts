//===============================================================
// About AppCore : the About window's text and logo (2026-11-23)
// --------------------------------------------------------------
// Read from public\assets\about\about.json (ships with every
// release, so every client shows the same About). Edited in dev
// mode only : the dev agent writes the file (POST /about).
// Missing / broken file : the built-in text below is shown.
//===============================================================

import
{
    Injectable,
    signal
}
from '@angular/core';


export interface AboutInfo
{
    productName: string;
    tagline: string;
    developer: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    copyright: string;
    // '' = the built-in logo (assets/logo-light.png)
    logo: string;
    logoVersion: number;
}

export const ABOUT_DEFAULT_LOGO =
    'assets/logo-light.png';

export const ABOUT_DEFAULTS: AboutInfo =
{
    productName: 'AppCore ERP',
    tagline: 'Enterprise Resource Planner',
    developer: 'AppCore Technologies Limited',
    address: 'Suite # 3C, Aungon Center, 2nd Floor, 108 North Kalshi, New Shagufta Main Road, Mirpur DOHS, Dhaka-1216, Bangladesh',
    phone: '+880-1812 114911',
    email: 'info@appcoretechnologies.com',
    website: 'www.appcoretechnologies.com',
    copyright: '© 2026 AppCore Technologies Limited. All rights reserved.',
    logo: '',
    logoVersion: 0
};


@Injectable(
{
    providedIn: 'root'
})
export class AboutAppCoreService
{
    readonly info =
        signal<AboutInfo>({ ...ABOUT_DEFAULTS });

    private loaded = false;

    // fresh on every open (an edit may have changed the file)
    async load(force = false): Promise<void>
    {
        if (this.loaded && !force)
        {
            return;
        }

        try
        {
            const response =
                await fetch(`assets/about/about.json?t=${Date.now()}`, { cache: 'no-store' });

            if (!response.ok)
            {
                return;
            }

            const x = await response.json();

            const text = (name: keyof AboutInfo) =>
                typeof x?.[name] === 'string' && x[name].trim() ? String(x[name]).trim() : String(ABOUT_DEFAULTS[name]);

            this.info.set(
            {
                productName: text('productName'),
                tagline: text('tagline'),
                developer: text('developer'),
                address: text('address'),
                phone: text('phone'),
                email: text('email'),
                website: text('website'),
                copyright: text('copyright'),
                logo: typeof x?.logo === 'string' ? x.logo : '',
                logoVersion: Number(x?.logoVersion) || 0
            });

            this.loaded = true;
        }
        catch
        {
            // keep the built-in text
        }
    }

    set(info: AboutInfo): void
    {
        this.info.set({ ...info });
        this.loaded = true;
    }

    logoUrl(info: AboutInfo): string
    {
        return info.logo
            ? `${info.logo}?v=${info.logoVersion}`
            : ABOUT_DEFAULT_LOGO;
    }

    // tel: link from the shown phone text
    phoneHref(phone: string): string
    {
        return 'tel:' + (phone || '').replace(/[^0-9+]/g, '');
    }

    websiteHref(website: string): string
    {
        const w = (website || '').trim();

        return /^https?:\/\//i.test(w) ? w : `https://${w}`;
    }
}
