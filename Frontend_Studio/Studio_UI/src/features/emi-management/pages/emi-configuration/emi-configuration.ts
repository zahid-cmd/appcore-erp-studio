//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    ViewChild,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTabsComponent, ControlTab } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { ProgressDialogService } from '../../../../shared/components/utilities/progress-dialog/progress-dialog.service';
import { ProgressRunner } from '../../../../shared/components/utilities/progress-dialog/progress-runner';

import
{
    SystemConfigurationsList
}
from '../../../settings/general-settings/pages/system-configurations/list/system-configurations-list';

import
{
    EMI_PAPER_LANGUAGES,
    EmiAgreementSignatory
}
from '../../models/emi-agreement-papers.model';

import
{
    EmiAgreementPapersService
}
from '../../services/emi-agreement-papers.service';

//===============================================================
// EMI Configuration (EMI Management > EMI Setup)
//
// Two tabs :
//   System Configuration  this module's switches : the System
//                         Configurations page, shown inside this
//                         one and locked to EMI Management (found
//                         by its name : its code differs from
//                         database to database)
//   Agreement Paper       who signs the agreement paper for the
//                         company (First Party), for each sales
//                         showroom (owner 2026-11-26 : moved here
//                         from the paper itself; a service centre
//                         or an accessories shop never makes the
//                         agreement, so only the branches of a
//                         wing that sells motor bikes are listed),
//                         and the language its paper is printed
//                         in : Bengali or English
//===============================================================

@Component(
{
    selector:'emi-configuration',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        TextboxComponent,
        SearchDropdownComponent,
        OrbitLoaderComponent,
        ToastComponent,
        ProgressDialogComponent,
        SystemConfigurationsList
    ],
    templateUrl:'./emi-configuration.html',
    styleUrl:'./emi-configuration.css'
})
export class EmiConfigurationPage
implements OnInit
{
    private readonly papers = inject(EmiAgreementPapersService);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);

    // The shared progress dialog around Save
    private readonly progress =
        new ProgressRunner(inject(ProgressDialogService), () => this.cdr.detectChanges());

    readonly systemModule =
        'EMI MANAGEMENT';

    readonly tabs:
        ControlTab[] =
        [
            { id:'system', label:'System Configuration' },
            { id:'paper', label:'Agreement Paper' }
        ];

    tab =
        'system';

    searchText =
        '';

    @ViewChild(SystemConfigurationsList)
    private systemPage?:
        SystemConfigurationsList;

    // Tab "Agreement Paper"
    loading =
        false;

    saving =
        false;

    dirty =
        false;

    private loaded =
        false;

    signatories:
        EmiAgreementSignatory[] = [];

    // Bengali / English
    readonly languages = EMI_PAPER_LANGUAGES;

    // The showrooms whose card is open for editing (a card is
    // read only until its pencil is pressed)
    private readonly editing =
        new Set<number>();

    ngOnInit():
        void
    {
        // (the first tab loads itself)
    }

    onTab(value: string):
        void
    {
        this.tab = value || 'system';
        this.searchText = '';

        if (this.tab === 'paper' && !this.loaded && !this.loading)
        {
            this.loadSignatories();
            return;
        }

        this.cdr.detectChanges();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.systemPage?.onSearch(this.searchText);
    }

    refresh():
        void
    {
        if (this.tab === 'paper')
        {
            this.loadSignatories();
            return;
        }

        this.searchText = '';
        this.systemPage?.refresh();
    }

    openHistory():
        void
    {
        this.systemPage?.openHistory();
    }

    //===========================================================
    // Who signs for the company, by branch
    //===========================================================

    private loadSignatories():
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.papers
            .getSignatories()
            .subscribe(
            {
                next:rows =>
                {
                    this.signatories = rows;
                    this.editing.clear();
                    this.loaded = true;
                    this.dirty = false;
                    this.loading = false;
                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The signatories could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    // Showrooms that have their signatory
    get setCount(): number
    {
        return this.signatories.filter(x => !!x.SignatoryName.trim()).length;
    }

    isEditing(row: EmiAgreementSignatory): boolean
    {
        return this.editing.has(row.BranchId);
    }

    edit(row: EmiAgreementSignatory):
        void
    {
        this.editing.add(row.BranchId);
        this.cdr.detectChanges();
    }

    setName(row: EmiAgreementSignatory, value: string | number | null):
        void
    {
        row.SignatoryName = String(value ?? '');
        this.dirty = true;
    }

    setLanguage(row: EmiAgreementSignatory, value: string | null):
        void
    {
        row.PaperLanguage = value === 'English' ? 'English' : 'Bengali';
        this.dirty = true;
        this.cdr.detectChanges();
    }

    setTitle(row: EmiAgreementSignatory, value: string | number | null):
        void
    {
        row.SignatoryTitle = String(value ?? '');
        this.dirty = true;
    }

    save():
        void
    {
        if (this.saving || this.tab !== 'paper')
        {
            return;
        }

        this.saving = true;
        this.cdr.detectChanges();

        this.progress
            .run(
                'Saving EMI Configuration',
                'Please wait...',
                'Who signs the agreement paper is saved.',
                this.papers.saveSignatories(this.signatories))
            .subscribe(
            {
                next:() =>
                {
                    this.saving = false;
                    this.dirty = false;
                    this.editing.clear();
                    this.toast.success('Saved', 'Who signs the agreement paper is saved.');
                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.saving = false;
                    this.toast.error('Not saved', error?.error?.message ?? 'The signatories could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }
}
