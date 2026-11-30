//===============================================================
// Settings > Packages (2026-11-28)
// --------------------------------------------------------------
// The packages of a product side by side : which module each one
// gives Full, Basic or not at all, and its users and branches.
// Read only : the packages are set by AppCore_Control script
// 17_Packages_Basic_Modules.sql (change it there and run again).
// A tenant starts from its package on the tenant page (Package,
// modules and users); a module set above it is an add-on.
//
// Basic : VAT (Sales / Purchase VAT setup), HR (Department,
// Designation, Employee Profiles), EMI (Credit Card EMI).
//===============================================================

import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';

import { ConsoleApi } from '../../core/console-api.service';
import { apiMessage } from '../../core/auth.interceptor';
import { ProductPackages, ProductRow } from '../../core/models';
import { PageHeader } from '../../ui/page-header';
import { SelectBox, SelectOption } from '../../ui/select-box';

@Component({
    selector: 'ac-packages',
    imports: [PageHeader, SelectBox],
    changeDetection: ChangeDetectionStrategy.OnPush,
    styles: [`
        :host { display: flex; flex-direction: column; gap: 14px; }
        .pk-top { display: flex; align-items: end; gap: 12px; flex-wrap: wrap; padding: 14px 18px; }
        .pk-top > div { min-width: 260px; }
        .pk-label { display: block; margin-bottom: 6px; color: var(--ac-muted); font-size: 10.5px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }
        .pk-wrap { overflow-x: auto; padding: 0 18px 16px; }
        table { width: 100%; min-width: 640px; border-collapse: collapse; font-size: 13px; }
        th { padding: 10px 12px; border-bottom: 1px solid var(--ac-border-2); text-align: center; font-size: 13.5px; font-weight: 800; }
        th:first-child { text-align: left; color: var(--ac-muted); font-size: 10.5px; letter-spacing: 0.1em; text-transform: uppercase; }
        th small { display: block; margin-top: 2px; color: var(--ac-muted); font-size: 11px; font-weight: 500; letter-spacing: 0; text-transform: none; }
        td { padding: 8px 12px; border-bottom: 1px solid var(--ac-border-2); text-align: center; }
        td:first-child { text-align: left; font-weight: 600; }
        tr.core td:first-child { color: var(--ac-muted); font-weight: 500; }
        tfoot td { font-weight: 800; border-bottom: 0; }
        .lv { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 800; }
        .lv.full { background: #ddf1e8; color: #1c6150; }
        .lv.basic { background: #e3ecfa; color: #24508a; }
        .lv.core { color: var(--ac-muted); font-weight: 600; }
        .lv.none { color: var(--ac-muted); }
        .pk-legend { padding: 0 18px 16px; color: var(--ac-muted); font-size: 12px; line-height: 1.6; }
        .pk-loading { display: flex; align-items: center; gap: 8px; padding: 14px 18px; color: var(--ac-muted); }
    `],
    template: `
        <ac-page-header icon="fas fa-boxes-stacked" eyebrow="Settings" title="Packages"
            subtitle="What each package gives : Full, Basic or not in it, and its users and branches" />

        <div class="ac-card">
            <div class="pk-top">
                <div>
                    <span class="pk-label">Product</span>
                    <ac-select-box [options]="productOptions()" [value]="product()" (valueChange)="pick($any($event))" />
                </div>
            </div>

            @if (data(); as d)
            {
                @if (d.Packages.length === 0)
                {
                    <div class="pk-legend">This product has no packages : every tenant gets every module.</div>
                }
                @else
                {
                    <div class="pk-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Module</th>
                                    @for (p of d.Packages; track p.PackageCode)
                                    {
                                        <th>{{ p.PackageName }}<small>{{ p.Description }}</small></th>
                                    }
                                </tr>
                            </thead>
                            <tbody>
                                @for (m of d.Modules; track m.ModuleCode)
                                {
                                    <tr [class.core]="m.IsCore">
                                        <td>{{ m.ModuleName }}</td>
                                        @for (p of d.Packages; track p.PackageCode)
                                        {
                                            <td>
                                                @switch (m.IsCore ? 'Core' : (m.Levels[p.PackageCode] || ''))
                                                {
                                                    @case ('Core') { <span class="lv core">Always on</span> }
                                                    @case ('Full') { <span class="lv full">{{ m.HasBasic ? 'Full' : 'On' }}</span> }
                                                    @case ('Basic') { <span class="lv basic">Basic</span> }
                                                    @default { <span class="lv none">-</span> }
                                                }
                                            </td>
                                        }
                                    </tr>
                                }
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td>Modules</td>
                                    @for (p of d.Packages; track p.PackageCode) { <td>{{ countOf(p.PackageCode) }}</td> }
                                </tr>
                                <tr>
                                    <td>Branches</td>
                                    @for (p of d.Packages; track p.PackageCode) { <td>{{ p.MaxBranches ?? 'No limit' }}</td> }
                                </tr>
                                <tr>
                                    <td>Users</td>
                                    @for (p of d.Packages; track p.PackageCode) { <td>{{ p.MaxUsers ?? 'No limit' }}</td> }
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    <div class="pk-legend">
                        Basic : VAT Management - Sales VAT and Purchase VAT setup (VAT is still posted from invoices and purchases);
                        Human Resource Management - Department, Designation, Employee Profiles; EMI Management - Credit Card EMI only
                        (Reimbursement Schemes, Claim Sheets, Claim Collections). VAT and HR are never off.
                        A tenant can still get a module or a Full upgrade outside its package (an add-on, on the tenant page).
                        The packages are set by AppCore_Control script 17_Packages_Basic_Modules.sql.
                    </div>
                }
            }
            @else if (error())
            {
                <div class="pk-legend"><div class="ac-error">{{ error() }}</div></div>
            }
            @else
            {
                <div class="pk-loading"><i class="fas fa-spinner fa-spin"></i> Loading packages...</div>
            }
        </div>
    `
})
export class PackagesPage implements OnInit
{
    private readonly api = inject(ConsoleApi);

    readonly products = signal<ProductRow[]>([]);
    readonly product = signal('TWO-WHEELER');
    readonly data = signal<ProductPackages | null>(null);
    readonly error = signal('');

    readonly productOptions = computed<SelectOption[]>(() =>
        this.products().map(p => ({ value: p.ProductCode, label: p.ProductName })));

    async ngOnInit(): Promise<void>
    {
        try
        {
            this.products.set(await this.api.products());
        }
        catch
        {
            // the list stays empty; the default product still loads
        }

        await this.load();
    }

    async pick(code: string): Promise<void>
    {
        this.product.set(code || 'TWO-WHEELER');
        await this.load();
    }

    countOf(packageCode: string): number
    {
        return (this.data()?.Modules ?? []).filter(m => !!m.Levels[packageCode]).length;
    }

    private async load(): Promise<void>
    {
        this.data.set(null);
        this.error.set('');

        try
        {
            this.data.set(await this.api.productPackages(this.product()));
        }
        catch (e)
        {
            this.error.set(apiMessage(e));
        }
    }
}
