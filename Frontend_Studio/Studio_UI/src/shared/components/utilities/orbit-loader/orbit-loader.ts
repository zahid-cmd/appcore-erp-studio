import
{
    AfterViewInit,
    Component,
    ElementRef,
    Input,
    NgZone,
    OnDestroy
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

@Component(
{
    selector: 'app-orbit-loader',

    standalone: true,

    imports:
    [
        CommonModule
    ],

    templateUrl:
        './orbit-loader.html',

    styleUrl:
        './orbit-loader.css'
})
export class OrbitLoaderComponent
    implements AfterViewInit, OnDestroy
{
    /* =====================================================
       INPUTS
    ====================================================== */

    @Input()
    title = 'Loading';

    @Input()
    message =
        'Please wait while data is being loaded.';

    @Input()
    size:
        'small' |
        'medium' |
        'large' = 'medium';

    @Input()
    showMessage = true;

    @Input()
    overlay = false;

    /* =====================================================
       PLACE (global rule, owner 2026-11-27)
       -----------------------------------------------------
       A page loader always sits in the centre of the PAGE
       CANVAS : the page area of the layout (right of the
       sidebar, under the top bar, above the footer) - never
       the centre of the window, never the centre of whatever
       box the page happened to put it in.

         auto    (default) a loader that fills the page width
                 is a page loader; one inside a dialog, a
                 panel or a card stays in its own box
         page    always the page canvas
         inline  always its own box

       Small loaders are always inline.
    ====================================================== */

    @Input()
    place:
        'auto' |
        'page' |
        'inline' = 'auto';

    private watcher: ResizeObserver | null = null;

    private frame = 0;

    private timer: ReturnType<typeof setTimeout> | null = null;

    private readonly onResize =
        () => this.fit();

    constructor(
        private readonly host: ElementRef<HTMLElement>,
        private readonly zone: NgZone)
    {
    }

    ngAfterViewInit():
        void
    {
        if (typeof window === 'undefined')
        {
            return;
        }

        this.zone.runOutsideAngular(
            () =>
            {
                this.frame =
                    requestAnimationFrame(() => this.fit());

                // (again once the page has settled : a page that
                // slides in is measured wrong the first time)
                this.timer =
                    setTimeout(() => this.fit(), 350);

                window.addEventListener('resize', this.onResize);

                const canvas =
                    this.canvas();

                if (canvas && typeof ResizeObserver !== 'undefined')
                {
                    this.watcher =
                        new ResizeObserver(() => this.fit());

                    this.watcher.observe(canvas);
                }
            });
    }

    ngOnDestroy():
        void
    {
        if (typeof window === 'undefined')
        {
            return;
        }

        cancelAnimationFrame(this.frame);

        if (this.timer)
        {
            clearTimeout(this.timer);
        }

        window.removeEventListener('resize', this.onResize);

        this.watcher?.disconnect();
    }

    // The page area of the layout
    private canvas():
        HTMLElement | null
    {
        return this.host.nativeElement.closest('main.content');
    }

    // Lay the loader over the page canvas, or leave it in its box
    private fit():
        void
    {
        const el =
            this.host.nativeElement;

        const canvas =
            this.canvas();

        if (!canvas || !this.onPage(el, canvas))
        {
            el.classList.remove('orbit-on-page');

            return;
        }

        const box =
            canvas.getBoundingClientRect();

        const top =
            Math.max(box.top, 0);

        const bottom =
            Math.min(box.bottom, window.innerHeight);

        el.style.setProperty('--orbit-left', `${box.left}px`);
        el.style.setProperty('--orbit-top', `${top}px`);
        el.style.setProperty('--orbit-width', `${box.width}px`);
        el.style.setProperty('--orbit-height', `${Math.max(bottom - top, 0)}px`);

        el.classList.add('orbit-on-page');
    }

    private onPage(el: HTMLElement, canvas: HTMLElement):
        boolean
    {
        if (this.overlay || this.place === 'inline' || this.size === 'small')
        {
            return false;
        }

        // A dialog or a side panel (fixed), or a box that is
        // moved / filtered : the loader stays inside it
        for (let node = el.parentElement; node && node !== canvas; node = node.parentElement)
        {
            const style =
                getComputedStyle(node);

            if (style.position === 'fixed'
                || style.transform !== 'none'
                || style.filter !== 'none')
            {
                return false;
            }
        }

        if (this.place === 'page')
        {
            return true;
        }

        // auto : the loader fills (most of) the page width
        const mine =
            el.getBoundingClientRect().width;

        const page =
            canvas.getBoundingClientRect().width;

        return page > 0 && mine >= page * .6;
    }
}
