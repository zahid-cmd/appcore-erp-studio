//===============================================================
// Tenant : package, modules and users (2026-11-20; three states
// 2026-11-27)
// --------------------------------------------------------------
// Choose a package (sets its modules On), then set a module On,
// Read-only or Off. Core modules (Security & Permission,
// Settings ...) are always on. Max users : empty = no limit. The
// ERP picks a change up within a minute.
//
//   On         works as usual
//   Read-only  a module that was used and is given up : everything
//              is seen and printed in the ERP, nothing new saved
//   Off        never bought : hidden (data is kept)
//
// A module that is On now and goes Read-only or Off is checked
// first (owner 2026-11-27, R2 = block) : if the client database
// still has something open in it (unpaid salary, PF balances ...),
// the Save is refused with the list; it goes through only with a
// written reason (kept in the Audit Log).
//
// Packages and Basic (owner 2026-11-28) : VAT, HR and EMI have a
// Basic part (Full / Basic / Read-only, and Off for EMI; VAT and HR
// are never Off). A package sets every module to its level (Full,
// Basic or not in it) and its users and branches. A module set
// above its package level is marked "+ add-on" (billed extra); one
// set below it "below package". Going down from Full (Basic too) is
// checked for open items like Read-only / Off.
//===============================================================

import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';

import { ConsoleApi } from '../../core/console-api.service';
import { apiMessage } from '../../core/auth.interceptor';
import { ModuleOpenItem, ModuleState, TenantModules } from '../../core/models';
import { SelectBox, SelectOption } from '../../ui/select-box';
import { ToastService } from '../../ui/toast';

@Component({
    selector: 'ac-tenant-modules',
    imports: [FormsModule, SelectBox, DecimalPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    styles: [`
        :host { display: flex; flex-direction: column; }
        :host > .ac-card { flex: 1; display: flex; flex-direction: column; }
        .tm { display: flex; flex: 1; flex-direction: column; gap: 14px; padding: 14px 18px 16px; }
        .tm-row { display: grid; grid-template-columns: minmax(0, 1fr) 140px 140px; gap: 10px; align-items: end; }
        .tm-label { display: block; margin-bottom: 6px; color: var(--ac-muted); font-size: 10.5px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }
        .tm-desc { color: var(--ac-muted); font-size: 12.5px; }
        .tm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 6px; }
        .tm-mod { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 5px 6px 5px 10px; border: 1px solid var(--ac-border-2); border-radius: 9px; background: var(--ac-card-2); font-size: 12.5px; }
        .tm-mod.off { opacity: 0.6; }
        .tm-mod.ro { border-color: #d6b57a; }
        .tm-mod.extra { border-color: #8fc7b0; background: color-mix(in srgb, #2f8f6b 6%, var(--ac-card-2)); }
        .tm-badge { display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 800; vertical-align: 1px; }
        .tm-badge.basic { background: #e3ecfa; color: #24508a; }
        .tm-badge.addon { background: #ddf1e8; color: #1c6150; }
        .tm-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .tm-name small { margin-left: 6px; color: var(--ac-muted); font-size: 11px; }
        .tm-seg { display: inline-flex; flex: 0 0 auto; border: 1px solid var(--ac-border-2); border-radius: 7px; overflow: hidden; }
        .tm-seg button { padding: 3px 8px; border: 0; background: transparent; color: var(--ac-muted); font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; }
        .tm-seg button + button { border-left: 1px solid var(--ac-border-2); }
        .tm-seg button.on { background: var(--ac-accent); color: #fff; }
        .tm-seg button.basic { background: #3d6db0; color: #fff; }
        .tm-seg button.ro { background: #b8924a; color: #fff; }
        .tm-seg button.off { background: var(--ac-border-2); color: var(--ac-text); }
        .tm-seg button:disabled { cursor: default; }
        .tm-always { flex: 0 0 auto; color: var(--ac-muted); font-size: 11px; }
        .tm-legend { color: var(--ac-muted); font-size: 11.5px; }
        .tm-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .tm-summary { color: var(--ac-text-2); font-size: 12.5px; }
        .tm-loading { display: flex; align-items: center; gap: 8px; padding: 14px 18px; color: var(--ac-muted); }
        .tm-open { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border: 1px solid #d6b57a; border-radius: 10px; background: color-mix(in srgb, #d6b57a 12%, transparent); }
        .tm-open-head { font-size: 13px; font-weight: 700; }
        .tm-open table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        .tm-open th { padding: 4px 6px; color: var(--ac-muted); font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-align: left; text-transform: uppercase; }
        .tm-open td { padding: 5px 6px; border-top: 1px solid var(--ac-border-2); vertical-align: top; }
        .tm-open td.num { text-align: right; white-space: nowrap; }
        .tm-open td small { display: block; color: var(--ac-muted); font-size: 11.5px; }
        .tm-open textarea { width: 100%; min-height: 64px; resize: vertical; }
        .tm-open-foot { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
    `],
    template: `
        <div class="ac-card">
            <div class="ac-card-title"><i class="fas fa-cubes"></i> Package, modules and users</div>

            @if (data(); as d)
            {
                <div class="tm">
                    <div class="tm-row">
                        <div>
                            <span class="tm-label">Package</span>
                            <ac-select-box [options]="packageOptions()" [value]="pkg()" (valueChange)="choosePackage($any($event))" [disabled]="!canManage()" />
                        </div>
                        <div>
                            <span class="tm-label">Users allowed</span>
                            <input class="ac-input" type="number" min="1" placeholder="No limit" [disabled]="!canManage()"
                                   [ngModel]="maxUsers()" (ngModelChange)="maxUsers.set($event === '' || $event == null ? null : +$event); dirty.set(true)">
                        </div>
                        <div>
                            <span class="tm-label">Branches allowed</span>
                            <input class="ac-input" type="number" min="1" placeholder="No limit" [disabled]="!canManage()"
                                   [ngModel]="maxBranches()" (ngModelChange)="maxBranches.set($event === '' || $event == null ? null : +$event); dirty.set(true)">
                        </div>
                    </div>

                    @if (packageDesc()) { <div class="tm-desc">{{ packageDesc() }}</div> }

                    <div>
                        <span class="tm-label">Modules</span>
                        <div class="tm-grid">
                            @for (m of d.Modules; track m.ModuleCode)
                            {
                                <div class="tm-mod" [class.off]="stateOf(m.ModuleCode) === 'Off'" [class.ro]="stateOf(m.ModuleCode) === 'ReadOnly'" [class.extra]="isExtra(m.ModuleCode)">
                                    <span class="tm-name" [title]="m.ModuleName">
                                        {{ m.ModuleName }}
                                        @if (stateOf(m.ModuleCode) === 'Basic') { <span class="tm-badge basic">Basic</span> }
                                        @if (isExtra(m.ModuleCode)) { <span class="tm-badge addon">+ add-on</span> }
                                        @else if (isRemoved(m.ModuleCode)) { <small>below package</small> }
                                    </span>

                                    @if (m.IsCore)
                                    {
                                        <span class="tm-always">always on</span>
                                    }
                                    @else
                                    {
                                        <span class="tm-seg">
                                            <button type="button" [class.on]="stateOf(m.ModuleCode) === 'On'" [disabled]="!canManage()" (click)="setState(m.ModuleCode, 'On')">{{ m.HasBasic ? 'Full' : 'On' }}</button>
                                            @if (m.HasBasic)
                                            {
                                                <button type="button" [class.basic]="stateOf(m.ModuleCode) === 'Basic'" [disabled]="!canManage()" (click)="setState(m.ModuleCode, 'Basic')" title="Only the basic pages">Basic</button>
                                            }
                                            <button type="button" [class.ro]="stateOf(m.ModuleCode) === 'ReadOnly'" [disabled]="!canManage()" (click)="setState(m.ModuleCode, 'ReadOnly')" [title]="m.HasBasic ? 'Used, then given up : the basic pages work, the rest is seen and printed only' : 'Used, then given up : seen and printed, nothing new saved'">Read-only</button>
                                            @if (!m.NeverOff)
                                            {
                                                <button type="button" [class.off]="stateOf(m.ModuleCode) === 'Off'" [disabled]="!canManage()" (click)="setState(m.ModuleCode, 'Off')" title="Never bought : hidden">Off</button>
                                            }
                                        </span>
                                    }
                                </div>
                            }
                        </div>
                        <div class="tm-legend">Full / On : every page. Basic : only the basic pages (VAT : Sales / Purchase VAT; HR : Department, Designation, Employee Profiles; EMI : Credit Card EMI). Read-only : a module the client used and gave up (its basic pages still work, the rest is seen and printed only). Off : never bought (hidden; VAT and HR are never off). + add-on : above the package (billed extra). A used module is checked before it goes down from Full.</div>
                    </div>

                    @if (openItems().length > 0 || checkProblem())
                    {
                        <div class="tm-open">
                            <div class="tm-open-head"><i class="fas fa-triangle-exclamation"></i> Still open in the client's ERP : settle it there first, or write why it may go now</div>

                            @if (checkProblem())
                            {
                                <div class="tm-desc">The client database could not be checked : {{ checkProblem() }}</div>
                            }

                            @if (openItems().length > 0)
                            {
                                <table>
                                    <thead><tr><th>Module</th><th>What is open</th><th>Count</th><th style="text-align:right">Tk</th></tr></thead>
                                    <tbody>
                                        @for (o of openItems(); track o.Module + o.Item)
                                        {
                                            <tr>
                                                <td>{{ o.ModuleName }}</td>
                                                <td>{{ o.Item }}<small>{{ o.Advice }}</small></td>
                                                <td>{{ o.Count }}</td>
                                                <td class="num">{{ o.Amount > 0 ? (o.Amount | number:'1.2-2') : '-' }}</td>
                                            </tr>
                                        }
                                    </tbody>
                                </table>
                            }

                            <div>
                                <span class="tm-label">Reason to go ahead anyway (kept in the Audit Log)</span>
                                <textarea class="ac-input" maxlength="500" placeholder="At least 10 characters, e.g. client stopped HR; accounts will clear the balances by Journal Voucher"
                                          [ngModel]="reason()" (ngModelChange)="reason.set($event ?? '')"></textarea>
                            </div>

                            <div class="tm-open-foot">
                                <button class="ac-btn" type="button" (click)="cancelReason()">Back</button>
                                <button class="ac-btn ac-btn-primary" type="button" [disabled]="saving() || reason().trim().length < 10" (click)="save()">
                                    <i [class]="saving() ? 'fas fa-spinner fa-spin' : 'fas fa-floppy-disk'"></i> Save with this reason
                                </button>
                            </div>
                        </div>
                    }

                    <div class="tm-foot">
                        <span class="tm-summary">{{ countOf('On') }} on · {{ countOf('Basic') }} basic · {{ countOf('ReadOnly') }} read-only · {{ countOf('Off') }} off · {{ addOnCount() }} add-on · {{ maxUsers() ? maxUsers() + ' users' : 'no user limit' }} · {{ maxBranches() ? maxBranches() + ' branches' : 'no branch limit' }}</span>
                        @if (canManage())
                        {
                            <button class="ac-btn ac-btn-primary" type="button" [disabled]="saving() || !dirty()" (click)="save()">
                                <i [class]="saving() ? 'fas fa-spinner fa-spin' : 'fas fa-floppy-disk'"></i> Save
                            </button>
                        }
                    </div>

                    @if (askAllOff()) { <div class="ac-error">No optional module is on : this switches every optional module off for the client. Press Save again to confirm.</div> }
                    @if (error()) { <div class="ac-error">{{ error() }}</div> }
                </div>
            }
            @else if (error())
            {
                <div class="tm"><div class="ac-error">{{ error() }}</div></div>
            }
            @else
            {
                <div class="tm-loading"><i class="fas fa-spinner fa-spin"></i> Loading modules...</div>
            }
        </div>
    `
})
export class TenantModulesCard implements OnInit
{
    private readonly api = inject(ConsoleApi);
    private readonly toast = inject(ToastService);

    readonly publicId = input.required<string>();
    readonly canManage = input(false);

    readonly data = signal<TenantModules | null>(null);
    readonly pkg = signal<string>('');
    readonly states = signal<Record<string, ModuleState>>({});
    readonly maxUsers = signal<number | null>(null);
    readonly maxBranches = signal<number | null>(null);
    readonly dirty = signal(false);
    readonly saving = signal(false);
    readonly error = signal('');

    // Save was pressed with no optional module on : the next Save
    // confirms it (2026-11-20, review B4)
    readonly askAllOff = signal(false);

    // (2026-11-27) what is still open in a module going Read-only /
    // Off, and the reason to go ahead anyway
    readonly openItems = signal<ModuleOpenItem[]>([]);
    readonly checkProblem = signal('');
    readonly reason = signal('');

    // the modules that are On (core always)
    readonly on = computed(() =>
        new Set(Object.entries(this.states()).filter(([, s]) => s === 'On').map(([code]) => code)));

    readonly packageOptions = computed<SelectOption[]>(() =>
    [
        { value: '', label: 'No package (set modules by hand)' },
        ...(this.data()?.Packages ?? []).map(p => ({ value: p.PackageCode, label: p.PackageName }))
    ]);

    private readonly packageModules = computed(() =>
        new Set((this.data()?.Packages ?? []).find(p => p.PackageCode === this.pkg())?.Modules ?? []));

    // (2026-11-28) the package's modules given Basic only
    private readonly packageBasic = computed(() =>
        new Set((this.data()?.Packages ?? []).find(p => p.PackageCode === this.pkg())?.Basic ?? []));

    readonly addOnCount = computed(() =>
        (this.data()?.Modules ?? []).filter(m => this.isExtra(m.ModuleCode)).length);

    readonly packageDesc = computed(() =>
        (this.data()?.Packages ?? []).find(p => p.PackageCode === this.pkg())?.Description ?? '');

    ngOnInit(): void
    {
        void this.load();
    }

    async load(): Promise<void>
    {
        this.error.set('');

        try
        {
            const d = await this.api.tenantModules(this.publicId());

            const states: Record<string, ModuleState> = {};

            for (const m of d.Modules)
            {
                const state: ModuleState = m.IsCore ? 'On' : (m.State ?? (m.Enabled ? 'On' : 'Off'));

                // VAT / HR are never off : off reads as Basic
                states[m.ModuleCode] = state === 'Off' && m.NeverOff ? 'Basic' : state;
            }

            this.data.set(d);
            this.pkg.set(d.PackageCode ?? '');
            this.states.set(states);
            this.maxUsers.set(d.MaxUsers);
            this.maxBranches.set(d.MaxBranches ?? null);
            this.dirty.set(false);
            this.askAllOff.set(false);
            this.clearOpen();
        }
        catch (e)
        {
            this.error.set(apiMessage(e));
        }
    }

    stateOf(code: string): ModuleState
    {
        return this.states()[code] ?? 'Off';
    }

    countOf(state: ModuleState): number
    {
        return Object.values(this.states()).filter(s => s === state).length;
    }

    // a package sets each module to its level : Full (On), Basic or
    // not in it (Off; Basic for VAT / HR, never off); a used module
    // that is Read-only stays Read-only where the package does not
    // give it Full. It also sets its users and branches.
    choosePackage(code: string): void
    {
        this.pkg.set(code ?? '');
        this.askAllOff.set(false);
        this.clearOpen();

        const d = this.data();

        if (d && code)
        {
            const modules = this.packageModules();
            const basic = this.packageBasic();
            const next: Record<string, ModuleState> = {};

            for (const m of d.Modules)
            {
                const full = m.IsCore || (modules.has(m.ModuleCode) && !(m.HasBasic && basic.has(m.ModuleCode)));
                const readOnly = this.stateOf(m.ModuleCode) === 'ReadOnly';

                next[m.ModuleCode] =
                    full ? 'On'
                    : readOnly ? 'ReadOnly'
                    : modules.has(m.ModuleCode) || m.NeverOff ? 'Basic'
                    : 'Off';
            }

            this.states.set(next);

            const p = d.Packages.find(x => x.PackageCode === code);

            if (p)
            {
                this.maxUsers.set(p.MaxUsers ?? null);
                this.maxBranches.set(p.MaxBranches ?? null);
            }
        }

        this.dirty.set(true);
    }

    setState(code: string, state: ModuleState): void
    {
        if (this.stateOf(code) === state)
        {
            return;
        }

        this.states.set({ ...this.states(), [code]: state });
        this.dirty.set(true);
        this.askAllOff.set(false);
        this.clearOpen();
    }

    // no optional module is On or Read-only (there are some)
    private allOff(): boolean
    {
        const optional = (this.data()?.Modules ?? []).filter(m => !m.IsCore);

        return optional.length > 0 && optional.every(m => this.stateOf(m.ModuleCode) === 'Off');
    }

    // the package's level of a module : 0 not in it, 1 Basic, 2 Full
    private packageLevel(code: string): number
    {
        return !this.packageModules().has(code) ? 0 : this.packageBasic().has(code) ? 1 : 2;
    }

    // the module's level now : Off 0, Basic 1, On 2 (Read-only : a
    // given-up module, neither above nor below)
    private stateLevel(code: string): number | null
    {
        const s = this.stateOf(code);

        return s === 'ReadOnly' ? null : s === 'On' ? 2 : s === 'Basic' ? 1 : 0;
    }

    // above the package : an add-on (billed extra)
    isExtra(code: string): boolean
    {
        const level = this.stateLevel(code);

        return !!this.pkg() && !this.isCore(code) && level !== null && level > this.packageLevel(code);
    }

    // below the package
    isRemoved(code: string): boolean
    {
        const level = this.stateLevel(code);

        return !!this.pkg() && !this.isCore(code) && level !== null && level < this.packageLevel(code);
    }

    private isCore(code: string): boolean
    {
        return !!this.data()?.Modules.find(m => m.ModuleCode === code)?.IsCore;
    }

    private clearOpen(): void
    {
        this.openItems.set([]);
        this.checkProblem.set('');
        this.reason.set('');
    }

    cancelReason(): void
    {
        this.clearOpen();
        this.error.set('');
    }

    async save(): Promise<void>
    {
        const users = this.maxUsers();

        if (users != null && (!Number.isInteger(users) || users < 1))
        {
            this.error.set('Users allowed : 1 or more, or leave it empty for no limit.');
            return;
        }

        const branches = this.maxBranches();

        if (branches != null && (!Number.isInteger(branches) || branches < 1))
        {
            this.error.set('Branches allowed : 1 or more, or leave it empty for no limit.');
            return;
        }

        // everything off : asked once, the next Save confirms
        const allOff = this.allOff();

        if (allOff && !this.askAllOff())
        {
            this.error.set('');
            this.askAllOff.set(true);
            return;
        }

        this.saving.set(true);
        this.error.set('');

        const reason = this.reason().trim();

        try
        {
            const r = await this.api.saveTenantModules(this.publicId(),
            {
                PackageCode: this.pkg() || null,
                EnabledModules: [...this.on()],
                ReadOnlyModules: Object.entries(this.states()).filter(([, s]) => s === 'ReadOnly').map(([code]) => code),
                BasicModules: Object.entries(this.states()).filter(([, s]) => s === 'Basic').map(([code]) => code),
                MaxUsers: users,
                MaxBranches: branches,
                ConfirmAllOff: allOff,
                Reason: reason.length > 0 ? reason : null
            });

            this.toast.success('Modules saved', r?.Message ?? 'Saved.');

            await this.load();
        }
        catch (e)
        {
            const body = (e as { error?: { NeedsReason?: boolean; OpenItems?: ModuleOpenItem[]; CheckProblem?: string | null } })?.error;

            if (body?.NeedsReason)
            {
                // the list and the reason box; the message above it
                this.openItems.set(body.OpenItems ?? []);
                this.checkProblem.set(body.CheckProblem ?? '');
            }

            this.error.set(apiMessage(e));
        }
        finally
        {
            this.saving.set(false);
        }
    }
}
