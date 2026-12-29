//===============================================================
// Operations > Backup Center   (2026-12-30)
// --------------------------------------------------------------
// One look every morning : was last night's standby copy taken ?
//
// The standby server (skyhost) fetches a copy of the Console
// database, the template and every client database each night and
// writes one line per database (StandbyCopies, 18_Standby_Copies.sql).
// This page only READS those lines : it starts no copy.
// A row opens the last 14 nights of that database.
//===============================================================

import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ConsoleApi } from '../../core/console-api.service';
import { apiMessage } from '../../core/auth.interceptor';
import { StandbyDatabase, StandbySummary } from '../../core/models';
import { PageCanvas } from '../../ui/page-canvas';
import { PageHeader } from '../../ui/page-header';

@Component({
    selector: 'ac-backup-center',
    imports: [FormsModule, DatePipe, PageHeader, PageCanvas],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'ac-page' },
    styles: [`
        .bk-banner { display: flex; align-items: center; gap: 14px; margin: 14px 16px 4px; padding: 14px 16px; border-radius: 14px; }
        .bk-banner i.bk-big { flex: none; width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-size: 17px; background: var(--ac-surface, transparent); }
        .bk-banner b { display: block; color: var(--ac-text); font-size: 14.5px; }
        .bk-banner span { color: var(--ac-text-2); font-size: 12.5px; line-height: 1.5; }
        .bk-Ok { background: var(--ac-green-soft); }
        .bk-Ok i.bk-big { color: var(--ac-green); }
        .bk-Attention, .bk-Late { background: var(--ac-red-soft); }
        .bk-Attention i.bk-big, .bk-Late i.bk-big { color: var(--ac-red); }
        .bk-Never { background: var(--ac-amber-soft); }
        .bk-Never i.bk-big { color: var(--ac-amber); }
        .bk-facts { display: flex; flex-wrap: wrap; gap: 8px 22px; margin-left: auto; text-align: right; }
        .bk-fact span { display: block; color: var(--ac-muted); font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
        .bk-fact b { font-size: 13.5px; }
        .st { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
        .st-Copied { background: var(--ac-green-soft); color: var(--ac-green); }
        .st-Failed { background: var(--ac-red-soft); color: var(--ac-red); }
        .st-Never { background: var(--ac-amber-soft); color: var(--ac-amber); }
        .bk-kind { color: var(--ac-muted); font-size: 11.5px; font-weight: 700; }
        .bk-why { max-width: 420px; color: var(--ac-red); font-size: 12px; line-height: 1.45; white-space: normal; }
        .bk-old { color: var(--ac-red); font-weight: 700; }
        tr.bk-open > td { background: var(--ac-hover); }
        .bk-history { padding: 6px 16px 16px 58px; background: var(--ac-hover); }
        .bk-history table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        .bk-history th { padding: 6px 10px; color: var(--ac-muted); font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-align: left; text-transform: uppercase; }
        .bk-history td { padding: 6px 10px; border-top: 1px solid var(--ac-border-2); color: var(--ac-text-2); }
        .bk-caret { width: 14px; color: var(--ac-faint); transition: transform 0.15s; }
        .bk-caret.on { transform: rotate(90deg); }
    `],
    template: `
        <ac-page-header icon="fas fa-shield-halved" eyebrow="Operations" title="Backup Center"
            subtitle="The nightly standby copy of every database : taken by the standby server, shown here">
            <button pageHeaderRight class="ac-btn" type="button" (click)="load()"><i class="fas fa-rotate" [class.fa-spin]="loading()"></i> Reload</button>
        </ac-page-header>

        <ac-page-canvas>
            @if (error()) { <div class="ac-error" style="margin:12px">{{ error() }}</div> }

            @if (data(); as d)
            {
                @if (d.TableMissing)
                {
                    <div class="bk-banner bk-Never">
                        <i class="fas fa-database bk-big"></i>
                        <div>
                            <b>The Backup Center is not set up on this database yet</b>
                            <span>Run Console_Studio\\Database\\18_Standby_Copies.sql on the Console database, then reload.</span>
                        </div>
                    </div>
                }
                @else
                {
                    <div [class]="'bk-banner bk-' + d.State">
                        <i [class]="'bk-big fas ' + bannerIcon(d.State)"></i>
                        <div>
                            <b>{{ bannerTitle(d) }}</b>
                            <span>{{ bannerText(d) }}</span>
                        </div>
                        @if (d.LastRunFinished)
                        {
                            <div class="bk-facts">
                                <div class="bk-fact"><span>Last run</span><b>{{ d.LastRunFinished | date: 'dd-MMM-yyyy HH:mm' }}</b></div>
                                <div class="bk-fact"><span>Copied</span><b>{{ d.Copied }}</b></div>
                                <div class="bk-fact"><span>Not copied</span><b>{{ d.Failed + d.Never }}</b></div>
                                @if (d.StandbyHost) { <div class="bk-fact"><span>Standby server</span><b>{{ d.StandbyHost }}</b></div> }
                            </div>
                        }
                    </div>

                    <table class="ac-table">
                        <thead><tr><th></th><th>Database</th><th>Client</th><th>Last copy</th><th>Last good copy</th><th>Size</th><th>Result</th></tr></thead>
                        <tbody>
                            @for (r of d.Databases; track r.DatabaseName)
                            {
                                <tr class="ac-click" [class.bk-open]="open() === r.DatabaseName" (click)="toggle(r)">
                                    <td style="width:26px"><i class="fas fa-chevron-right bk-caret" [class.on]="open() === r.DatabaseName"></i></td>
                                    <td><b class="ac-mono">{{ r.DatabaseName }}</b><div class="bk-kind">{{ r.Kind }}</div></td>
                                    <td>{{ r.Label }}@if (r.TenantCode) { <div class="ac-sub">{{ r.TenantCode }} : {{ r.TenantStatus }}</div> }</td>
                                    <td>{{ r.LastDate ? (r.LastDate | date: 'dd-MMM-yyyy HH:mm') : '-' }}</td>
                                    <td [class.bk-old]="isOld(r)">{{ r.LastGoodDate ? (r.LastGoodDate | date: 'dd-MMM-yyyy HH:mm') : 'None' }}</td>
                                    <td>{{ size(r.SizeBytes) }}</td>
                                    <td>
                                        <span [class]="'st st-' + r.Result">{{ resultLabel(r.Result) }}</span>
                                        @if (r.Result === 'Failed' && r.Message) { <div class="bk-why">{{ r.Message }}</div> }
                                        @if (r.Result === 'Never') { <div class="bk-why">No copy of this database has been reported yet.</div> }
                                    </td>
                                </tr>

                                @if (open() === r.DatabaseName)
                                {
                                    <tr>
                                        <td colspan="7" style="padding:0">
                                            <div class="bk-history">
                                                @if (r.History.length)
                                                {
                                                    <table>
                                                        <thead><tr><th>Night</th><th>Result</th><th>Size</th><th>Took</th><th>File on the standby server</th><th>Note</th></tr></thead>
                                                        <tbody>
                                                            @for (h of r.History; track h.FinishedDate)
                                                            {
                                                                <tr>
                                                                    <td>{{ h.FinishedDate | date: 'dd-MMM-yyyy HH:mm' }}</td>
                                                                    <td><span [class]="'st st-' + h.Result">{{ resultLabel(h.Result) }}</span></td>
                                                                    <td>{{ size(h.SizeBytes) }}</td>
                                                                    <td>{{ took(h.Seconds) }}</td>
                                                                    <td class="ac-mono">{{ h.FileName || '-' }}</td>
                                                                    <td>{{ h.Message || '-' }}</td>
                                                                </tr>
                                                            }
                                                        </tbody>
                                                    </table>
                                                }
                                                @else
                                                {
                                                    <span class="ac-sub">No line for this database yet. A new client is copied from the next night, after LIVE_Make_Standby_Reader.cmd was run once more on the live server.</span>
                                                }
                                            </div>
                                        </td>
                                    </tr>
                                }
                            }
                        </tbody>
                    </table>

                    @if (!d.Databases.length)
                    {
                        <div class="ac-empty-fill">
                            <span class="ac-empty-icon"><i class="fas fa-shield-halved"></i></span>
                            <b>No copy reported yet</b>
                            <span>The standby server writes here after its next nightly run.</span>
                        </div>
                    }
                }
            }
            @else if (loading())
            {
                <div class="ac-empty-fill">
                    <span class="ac-empty-icon"><i class="fas fa-spinner fa-spin"></i></span>
                    <b>Loading the Backup Center</b>
                    <span>One moment...</span>
                </div>
            }

            <div canvasFooter class="ac-sub" style="padding:10px 16px">
                {{ footer() }}
            </div>
        </ac-page-canvas>
    `
})
export class BackupCenterPage implements OnInit
{
    private readonly api = inject(ConsoleApi);

    readonly data = signal<StandbySummary | null>(null);
    readonly loading = signal(false);
    readonly error = signal('');
    readonly open = signal('');

    readonly footer = computed(() =>
    {
        const d = this.data();

        if (!d || d.TableMissing)
        {
            return 'Read only : this page shows what the standby server reported.';
        }

        return `Read only : this page starts no copy. A copy later than ${d.LateAfterHours} hours is shown as late. Each database keeps its last 14 nights here.`;
    });

    ngOnInit(): void
    {
        void this.load();
    }

    async load(): Promise<void>
    {
        this.loading.set(true);
        this.error.set('');

        try
        {
            this.data.set(await this.api.standbyCopies());
        }
        catch (e)
        {
            this.error.set(apiMessage(e));
        }
        finally
        {
            this.loading.set(false);
        }
    }

    toggle(row: StandbyDatabase): void
    {
        this.open.set(this.open() === row.DatabaseName ? '' : row.DatabaseName);
    }

    resultLabel(result: string): string
    {
        return result === 'Copied' ? 'Copied' : result === 'Failed' ? 'Not copied' : 'Never copied';
    }

    bannerIcon(state: string): string
    {
        return state === 'Ok' ? 'fa-circle-check' : state === 'Never' ? 'fa-hourglass-half' : 'fa-triangle-exclamation';
    }

    bannerTitle(d: StandbySummary): string
    {
        switch (d.State)
        {
            case 'Ok': return `Last night : all ${d.Copied} databases copied`;
            case 'Late': return `No copy for ${this.ago(d.HoursSince)}`;
            case 'Attention': return `${d.Failed + d.Never} database(s) not copied`;
            default: return 'No copy reported yet';
        }
    }

    bannerText(d: StandbySummary): string
    {
        switch (d.State)
        {
            case 'Ok': return 'The standby server holds a copy of every database from its last run.';
            case 'Late': return 'The standby server has not reported a run. Check that it is switched on, and its scheduled task "AppCore Standby Pull".';
            case 'Attention': return 'Open the rows marked Not copied or Never copied to see why.';
            default: return 'The standby server writes here after its next nightly run.';
        }
    }

    // a database whose last GOOD copy is older than a day and a bit
    isOld(row: StandbyDatabase): boolean
    {
        const d = this.data();

        if (!d || !row.LastGoodDate)
        {
            return row.Result !== 'Never' ? true : false;
        }

        return (Date.now() - new Date(row.LastGoodDate).getTime()) / 3600000 > d.LateAfterHours;
    }

    size(bytes: number | null): string
    {
        if (bytes === null || bytes === undefined)
        {
            return '-';
        }

        return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    took(seconds: number): string
    {
        return seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds} s`;
    }

    private ago(hours: number | null): string
    {
        if (hours === null)
        {
            return 'a long time';
        }

        return hours >= 48 ? `${Math.floor(hours / 24)} days` : `${Math.round(hours)} hours`;
    }
}
