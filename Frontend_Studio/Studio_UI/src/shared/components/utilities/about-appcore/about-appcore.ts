//===============================================================
// About AppCore
// --------------------------------------------------------------
// Text and logo come from public\assets\about\about.json
// (AboutAppCoreService). Dev mode (development build on
// localhost, developer user : same rule as the footer's
// Build & Restart) shows Edit : every text and the logo can be
// changed; Save writes the file through the dev agent, so the
// change ships with the next release. Version / build / release
// stay automatic (version.json).
//===============================================================

import {
    ChangeDetectorRef,
    Component,
    EventEmitter,
    HostListener,
    Input,
    OnChanges,
    Output,
    SimpleChanges,
    inject,
    signal
} from '@angular/core';

import { VersionService } from '../../../../core/version/version.service';

import { DevAgentService } from '../../../../core/dev-agent/dev-agent.service';

import { FeedbackService } from '../../../../core/feedback/feedback.service';

import { CommonModule } from '@angular/common';

import {
    ABOUT_DEFAULT_LOGO,
    AboutAppCoreService,
    AboutInfo
} from './about-appcore.service';

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

const LOGO_MAX = 2 * 1024 * 1024;

@Component({
    selector: 'app-about-appcore',
    standalone: true,
    imports: [
        CommonModule
    ],
    templateUrl: './about-appcore.html',
    styleUrls: ['./about-appcore.css']
})
export class AboutAppCoreComponent implements OnChanges {

    @Input()
    visible = false;

    @Output()
    close = new EventEmitter<void>();

    // same source as the footer : version.json of the release
    readonly versions = inject(VersionService);

    readonly about = inject(AboutAppCoreService);

    private readonly devAgent = inject(DevAgentService);

    private readonly feedback = inject(FeedbackService);

    private readonly cdr = inject(ChangeDetectorRef);

    // dev mode : Edit is shown
    readonly canEdit = signal(false);

    private devChecked = false;

    // edit mode
    editing = false;

    saving = false;

    editError = '';

    draft: AboutInfo = { ...this.about.info() };

    // new logo : picked file (null = keep), or back to the default
    private newLogo: { contentType: string; base64: string } | null = null;

    private logoToDefault = false;

    logoPreview = '';

    get info(): AboutInfo {

        return this.about.info();

    }

    get logoSrc(): string {

        return this.about.logoUrl(this.info);

    }

    ngOnChanges(changes: SimpleChanges): void {

        if (changes['visible'] && this.visible) {

            this.editing = false;

            this.editError = '';

            void this.about.load(true).then(() => this.cdr.detectChanges());

            this.checkDevMode();

        }

    }

    private checkDevMode(): void {

        if (this.devChecked || !this.devAgent.available) {

            return;

        }

        this.devChecked = true;

        this.feedback
            .me()
            .subscribe({
                next: (me: any) => this.canEdit.set(!!me?.isDeveloper),
                error: () => this.canEdit.set(false)
            });

    }

    // "1.1.0" (no leading v)
    get versionText(): string {

        return this.versions.label().replace(/^v/, '');

    }

    // release date "2026.11.09"; development : "dev"
    get buildText(): string {

        const date = this.versions.current()?.date;

        if (!date) {

            return 'dev';

        }

        const d = new Date(date);

        if (isNaN(d.getTime())) {

            return 'dev';

        }

        const two = (n: number) => String(n).padStart(2, '0');

        return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`;

    }

    // Production (a deployed release) / Development (localhost)
    get releaseText(): string {

        return this.versions.current() ? 'Production' : 'Development';

    }

    // R-0015 ('' = not deployed)
    get releaseCode(): string {

        return this.versions.current()?.release ?? '';

    }


    //===========================================================
    // Edit (dev mode)
    //===========================================================

    startEdit(): void {

        this.draft = { ...this.info };

        this.newLogo = null;

        this.logoToDefault = false;

        this.logoPreview = '';

        this.editError = '';

        this.editing = true;

    }

    cancelEdit(): void {

        if (this.saving) {

            return;

        }

        this.editing = false;

        this.editError = '';

        this.logoPreview = '';

    }

    setDraft(name: keyof AboutInfo, event: Event): void {

        const value = (event.target as HTMLInputElement | HTMLTextAreaElement)?.value ?? '';

        this.draft = { ...this.draft, [name]: value };

    }

    get draftLogoSrc(): string {

        if (this.logoPreview) {

            return this.logoPreview;

        }

        return this.logoToDefault ? ABOUT_DEFAULT_LOGO : this.about.logoUrl(this.draft);

    }

    get hasCustomLogo(): boolean {

        return !!this.logoPreview || (!this.logoToDefault && !!this.draft.logo);

    }

    onLogoPick(event: Event): void {

        const input = event.target as HTMLInputElement;

        const file = input?.files?.[0];

        if (input) {

            input.value = '';

        }

        if (!file) {

            return;

        }

        if (!LOGO_TYPES.includes(file.type)) {

            this.editError = 'The logo must be a PNG, JPG, WEBP or SVG picture.';

            return;

        }

        if (file.size > LOGO_MAX) {

            this.editError = 'The logo can be at most 2 MB.';

            return;

        }

        const reader = new FileReader();

        reader.onload = () => {

            const url = String(reader.result ?? '');

            this.logoPreview = url;

            this.newLogo = { contentType: file.type, base64: url.substring(url.indexOf(',') + 1) };

            this.logoToDefault = false;

            this.editError = '';

            this.cdr.detectChanges();

        };

        reader.readAsDataURL(file);

    }

    useDefaultLogo(): void {

        this.logoPreview = '';

        this.newLogo = null;

        this.logoToDefault = true;

    }

    async saveEdit(): Promise<void> {

        if (this.saving) {

            return;

        }

        if (!this.draft.productName.trim()) {

            this.editError = 'The product name is required.';

            return;

        }

        this.saving = true;

        this.editError = '';

        const fields: (keyof AboutInfo)[] =
            ['productName', 'tagline', 'developer', 'address', 'phone', 'email', 'website', 'copyright'];

        const text: Record<string, string> = {};

        fields.forEach(name => text[name] = String(this.draft[name] ?? '').trim());

        this.cdr.detectChanges();

        let result: { ok: boolean; about: any; error: string };

        try {

            result = await this.devAgent.saveAbout(text, this.newLogo ?? (this.logoToDefault ? 'default' : null));

        }
        catch (e: any) {

            result = { ok: false, about: null, error: `The About could not be saved : ${e?.message ?? e}` };

        }
        finally {

            // the page is zoneless : refresh the dialog after the await
            this.saving = false;

        }

        if (!result.ok) {

            this.editError = result.error;

            this.cdr.detectChanges();

            return;

        }

        this.about.set(
        {
            ...this.draft,
            ...text,
            logo: typeof result.about?.logo === 'string' ? result.about.logo : this.draft.logo,
            logoVersion: Number(result.about?.logoVersion) || this.draft.logoVersion
        } as AboutInfo);

        this.editing = false;

        this.logoPreview = '';

        this.cdr.detectChanges();

    }

    closeDialog(): void {

        if (this.saving) {

            return;

        }

        this.editing = false;

        this.close.emit();

    }

    // Esc : leaves edit mode first, then closes
    @HostListener('document:keydown.escape')
    onEscape(): void {

        if (!this.visible) {

            return;

        }

        if (this.editing) {

            this.cancelEdit();

            return;

        }

        this.closeDialog();

    }

}
