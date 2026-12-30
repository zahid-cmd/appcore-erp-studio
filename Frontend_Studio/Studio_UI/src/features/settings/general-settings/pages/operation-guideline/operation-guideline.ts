//===============================================================
// Operation Guideline (owner 2026-12-24)
//
// One shared, read-only page for every operational module. Opened
// from the module's setup menu : route data guidelineModule = the
// module's code (MOD-007). See operation-guideline.routes.ts.
//
// Header : the module. Toolbar : English / Bangla /
// Both (side by side). Then the flow of work and one row per
// operation, opened into Steps, Buttons, Rules, Switches and
// What it posts.
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    OnInit
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import
{
    ActivatedRoute
}
from '@angular/router';

import
{
    PageHeaderComponent
}
from '../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    WorkspaceArtComponent
}
from '../../../../../shared/components/layout/workspace-art/workspace-art';

import
{
    EmptyStateComponent
}
from '../../../../../shared/components/layout/empty-state/empty-state';

import
{
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    GuideLanguage,
    GuideOperation,
    GuideText,
    ModuleGuideline
}
from '../../models/operation-guideline.model';

import
{
    loadOperationGuideline
}
from '../../guidelines/operation-guidelines';


import
{
    FormModalComponent
}
from '../../../../../shared/components/utilities/form-modal/form-modal';

import
{
    TextareaComponent
}
from '../../../../../shared/components/controls/textarea/textarea';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    forkJoin,
    timer
}
from 'rxjs';

import
{
    ProgressDialogComponent
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    GuidelineEdit,
    GuidelineEditLine,
    OperationGuidelineEditsService
}
from '../../services/operation-guideline-edits.service';


// One block of an opened operation
interface GuideSection
{
    key: string;

    icon: string;

    title: GuideText;

    // The one-word name beside the count on the summary
    short: GuideText;

    numbered: boolean;

    lines: GuideText[];
}


// One line of the block that is being corrected (the pencil)
interface EditorRow
{
    // intro, title, summary, steps, controls, rules, switches, posts
    section: string;

    // "Name", "Summary", or empty : the line's number is shown
    label: string;

    // The text the line was shipped with
    originalEn: string;

    originalBn: string;

    en: string;

    bn: string;
}


@Component(
{
    selector:'operation-guideline',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        EmptyStateComponent,
        WorkspaceArtComponent,
        OrbitLoaderComponent,
        FormModalComponent,
        TextareaComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./operation-guideline.html',

    styleUrl:'./operation-guideline.css'
})
export class OperationGuideline
    implements OnInit
{
    loading:
        boolean =
        true;

    guideline:
        ModuleGuideline | null =
        null;

    pageTitle:
        string =
        'Operation Guideline';

    subtitle:
        string =
        'How the work is done, step by step';

    language:
        GuideLanguage =
        'both';

    // The language switch of the header (its own small control)
    readonly languages:
        { id: GuideLanguage; label: string; bangla: boolean }[] =
        [
            { id:'both', label:'English + বাংলা', bangla:true },
            { id:'en', label:'English', bangla:false },
            { id:'bn', label:'বাংলা', bangla:true }
        ];

    // No search box on the page (owner 2026-12-24) : stays empty
    searchText:
        string =
        '';

    // The one opened operation (its key) : opening another closes
    // it, so one step of the line is selected at a time
    openKey:
        string =
        '';

    //===========================================================
    // Corrections (owner 2026-12-25) : the text ships with the
    // application; AppCore (developer or AppCore Admin) corrects a
    // block with its pencil. The corrected lines are kept in the
    // database and shown over the shipped text until they are
    // merged into the guideline files.
    //===========================================================

    private moduleCode:
        string =
        '';

    // The guideline as it shipped (never changed on the screen)
    private source:
        ModuleGuideline | null =
        null;

    private edits:
        GuidelineEdit[] =
        [];

    // true : the pencils are shown
    canEdit:
        boolean =
        false;

    editorOpen:
        boolean =
        false;

    editorBusy:
        boolean =
        false;

    editorTitle:
        string =
        '';

    private editorOperationKey:
        string =
        '';

    editorRows:
        EditorRow[] =
        [];

    constructor
    (
        private route:
            ActivatedRoute,
        private changes:
            ChangeDetectorRef,
        private editsApi:
            OperationGuidelineEditsService,
        private toast:
            ToastService,
        private progressDialog:
            ProgressDialogService
    )
    {
    }

    //===========================================================
    // Save progress (owner 2026-12-30, same as the voucher pages) :
    // the bar climbs to 90 % while the server works, stays open at
    // least 3 seconds, shows 100 % briefly, then closes
    //===========================================================

    private readonly MIN_PROGRESS_MS = 3000;

    private progressValue = 0;

    private progressTimer:
        ReturnType<typeof setInterval> | null = null;

    private startProgress
    (
        title:
            string,
        message:
            string
    ):
        void
    {
        this.stopProgressTimer();

        this.progressValue = 0;

        this.progressDialog.show(title, message, false);

        this.progressTimer =
            setInterval
            (
                () =>
                {
                    this.progressValue =
                        Math.min(90, this.progressValue + Math.max(0.4, (90 - this.progressValue) * 0.06));

                    this.progressDialog.update(Math.round(this.progressValue));
                },
                100
            );
    }

    // 100 %, a short hold, close, then done()
    private completeProgress
    (
        done:
            () => void
    ):
        void
    {
        this.stopProgressTimer();

        this.progressDialog.update(100, 'Saved.');

        setTimeout
        (
            () =>
            {
                this.progressDialog.close();

                done();

                this.changes.detectChanges();
            },
            600
        );
    }

    private failProgress():
        void
    {
        this.stopProgressTimer();

        this.progressDialog.close();
    }

    private stopProgressTimer():
        void
    {
        if (this.progressTimer)
        {
            clearInterval(this.progressTimer);

            this.progressTimer = null;
        }
    }

    ngOnInit():
        void
    {
        const moduleCode =
            String(this.route.snapshot.data['guidelineModule'] ?? '').trim();

        const title =
            String(this.route.snapshot.data['guidelineTitle'] ?? '').trim();

        if (title)
        {
            this.pageTitle =
                title;
        }

        this.moduleCode =
            moduleCode.toUpperCase();

        loadOperationGuideline(moduleCode)
            .then
            (
                guideline =>
                {
                    this.source =
                        guideline;

                    this.guideline =
                        this.build();

                    this.loadEdits();

                    // The first operation starts opened
                    const first =
                        guideline?.operations[0];

                    if (first)
                    {
                        this.openKey =
                            first.key;
                    }
                }
            )
            .catch
            (
                () =>
                {
                    this.guideline =
                        null;
                }
            )
            .finally
            (
                () =>
                {
                    this.loading =
                        false;

                    this.changes.detectChanges();
                }
            );
    }

    //===========================================================
    // Corrections
    //===========================================================

    // The corrected lines of the module. A database that does not
    // have the table yet simply shows the shipped text.
    private loadEdits():
        void
    {
        if (!this.source)
        {
            return;
        }

        this.editsApi
            .get(this.moduleCode)
            .subscribe
            (
                {
                    next:
                        result =>
                        {
                            this.canEdit =
                                result.canEdit;

                            this.edits =
                                result.items;

                            this.guideline =
                                this.build();

                            this.changes.detectChanges();
                        },

                    error:
                        () =>
                        {
                            this.canEdit =
                                false;
                        }
                }
            );
    }

    // The shipped guideline with the corrected lines over it
    private build():
        ModuleGuideline | null
    {
        const source =
            this.source;

        if (!source)
        {
            return null;
        }

        const found =
            new Map<string, GuidelineEdit>();

        for (const edit of this.edits)
        {
            found.set
            (
                edit.operationKey + '|' + edit.section + '|' + edit.originalEn,
                edit
            );
        }

        const pick =
            (operationKey: string, section: string, line: GuideText): GuideText =>
            {
                const edit =
                    found.get(operationKey + '|' + section + '|' + line.en);

                return edit
                    ? { en:edit.en, bn:edit.bn }
                    : line;
            };

        return {
            ...source,

            intro:pick('', 'intro', source.intro),

            operations:source.operations.map
            (
                x =>
                ({
                    ...x,

                    title:pick(x.key, 'title', x.title),

                    summary:pick(x.key, 'summary', x.summary),

                    steps:x.steps.map(line => pick(x.key, 'steps', line)),

                    controls:x.controls.map(line => pick(x.key, 'controls', line)),

                    rules:x.rules.map(line => pick(x.key, 'rules', line)),

                    switches:x.switches.map(line => pick(x.key, 'switches', line)),

                    posts:x.posts.map(line => pick(x.key, 'posts', line))
                })
            )
        };
    }

    // The pencil of the intro
    editIntro():
        void
    {
        if (!this.source || !this.guideline)
        {
            return;
        }

        this.openEditor
        (
            'Intro',
            '',
            [
                this.rowOf('intro', 'Intro', this.source.intro, this.guideline.intro)
            ]
        );
    }

    // The pencil of an operation : its name and its summary
    editHead
    (
        operation:
            GuideOperation
    ):
        void
    {
        const shipped =
            this.source?.operations.find(x => x.key === operation.key);

        if (!shipped)
        {
            return;
        }

        this.openEditor
        (
            shipped.title.en + ' : name and summary',
            operation.key,
            [
                this.rowOf('title', 'Name', shipped.title, operation.title),
                this.rowOf('summary', 'Summary', shipped.summary, operation.summary)
            ]
        );
    }

    // The pencil of a block (Steps, Buttons, Rules ...)
    editSection
    (
        operation:
            GuideOperation,
        section:
            GuideSection
    ):
        void
    {
        const shipped =
            this.source?.operations.find(x => x.key === operation.key);

        const lines =
            shipped
                ? (shipped as any)[section.key] as GuideText[]
                : null;

        if (!shipped || !Array.isArray(lines) || lines.length !== section.lines.length)
        {
            return;
        }

        this.openEditor
        (
            shipped.title.en + ' : ' + section.title.en,
            operation.key,
            lines.map
            (
                (line, index) =>
                    this.rowOf(section.key, '', line, section.lines[index])
            )
        );
    }

    private rowOf
    (
        section:
            string,
        label:
            string,
        shipped:
            GuideText,
        shown:
            GuideText
    ):
        EditorRow
    {
        return {
            section,
            label,
            originalEn:shipped.en,
            originalBn:shipped.bn,
            en:shown.en,
            bn:shown.bn
        };
    }

    private openEditor
    (
        title:
            string,
        operationKey:
            string,
        rows:
            EditorRow[]
    ):
        void
    {
        if (!this.canEdit)
        {
            return;
        }

        this.editorTitle =
            title;

        this.editorOperationKey =
            operationKey;

        this.editorRows =
            rows;

        this.editorBusy =
            false;

        this.editorOpen =
            true;
    }

    closeEditor():
        void
    {
        if (this.editorBusy)
        {
            return;
        }

        this.editorOpen =
            false;

        this.editorRows =
            [];
    }

    // Is the line different from the text it was shipped with ?
    isChanged
    (
        row:
            EditorRow
    ):
        boolean
    {
        return this.tidy(row.en) !== row.originalEn
            || this.tidy(row.bn) !== row.originalBn;
    }

    resetRow
    (
        row:
            EditorRow
    ):
        void
    {
        row.en =
            row.originalEn;

        row.bn =
            row.originalBn;
    }

    resetAll():
        void
    {
        this.editorRows.forEach(x => this.resetRow(x));
    }

    // One line : no line breaks, no spaces around it
    private tidy
    (
        text:
            string
    ):
        string
    {
        return String(text ?? '')
            .replace(/[\r\n\t]+/g, ' ')
            .trim();
    }

    saveEditor():
        void
    {
        if (this.editorBusy || !this.canEdit)
        {
            return;
        }

        const rows =
            this.editorRows;

        if (rows.some(x => !this.tidy(x.en) || !this.tidy(x.bn)))
        {
            this.toast.warning
            (
                'Empty line',
                'A line cannot be empty : type the English and the Bangla text.'
            );

            return;
        }

        // One save per block (a name and a summary are two)
        const sections =
            Array.from(new Set(rows.map(x => x.section)));

        const operationKey =
            this.editorOperationKey;

        const linesOf =
            (section: string): GuidelineEditLine[] =>
                rows
                    .filter(x => x.section === section)
                    .map
                    (
                        x =>
                        ({
                            originalEn:x.originalEn,
                            en:this.tidy(x.en),
                            bn:this.tidy(x.bn),
                            same:!this.isChanged(x)
                        })
                    );

        this.editorBusy =
            true;

        this.startProgress('Saving', 'Please wait…');

        // the timer keeps the dialog open at least MIN_PROGRESS_MS
        forkJoin
        (
            [
                ...sections.map
                (
                    section =>
                        this.editsApi.save(this.moduleCode, operationKey, section, linesOf(section))
                ),
                timer(this.MIN_PROGRESS_MS)
            ]
        )
        .subscribe
        (
            {
                next:
                    () =>
                    {
                        // The same lines on the screen, without a reload
                        for (const section of sections)
                        {
                            for (const line of linesOf(section))
                            {
                                this.edits =
                                    this.edits.filter
                                    (
                                        x =>
                                            !(x.operationKey === operationKey
                                                && x.section === section
                                                && x.originalEn === line.originalEn)
                                    );

                                if (!line.same)
                                {
                                    this.edits.push
                                    (
                                        {
                                            operationKey,
                                            section,
                                            originalEn:line.originalEn,
                                            en:line.en,
                                            bn:line.bn
                                        }
                                    );
                                }
                            }
                        }

                        this.guideline =
                            this.build();

                        this.completeProgress
                        (
                            () =>
                            {
                                this.editorBusy =
                                    false;

                                this.editorOpen =
                                    false;

                                this.editorRows =
                                    [];

                                this.toast.success('Saved', 'The text was saved.');
                            }
                        );
                    },

                error:
                    error =>
                    {
                        this.failProgress();

                        this.editorBusy =
                            false;

                        this.toast.error
                        (
                            'Not saved',
                            error?.error?.message ?? 'The text could not be saved.'
                        );

                        this.changes.detectChanges();
                    }
            }
        );
    }

    // Every corrected line of every module as one file : it is
    // what gets merged into the shipped guideline files
    exportEdits():
        void
    {
        this.editsApi
            .export()
            .subscribe
            (
                {
                    next:
                        result =>
                        {
                            const count =
                                Number(result?.count ?? 0);

                            if (!count)
                            {
                                this.toast.info('Nothing to export', 'No line is corrected yet.');

                                return;
                            }

                            const file =
                                new Blob
                                (
                                    [ JSON.stringify(result, null, 2) ],
                                    { type:'application/json' }
                                );

                            const link =
                                document.createElement('a');

                            link.href =
                                URL.createObjectURL(file);

                            link.download =
                                'operation-guideline-corrections.json';

                            link.click();

                            URL.revokeObjectURL(link.href);

                            this.toast.success('Exported', count + ' corrected line(s) in the file.');
                        },

                    error:
                        error =>
                        {
                            this.toast.error
                            (
                                'Not exported',
                                error?.error?.message ?? 'The corrections could not be exported.'
                            );
                        }
                }
            );
    }

    //===========================================================
    // Language
    //===========================================================

    get showEnglish():
        boolean
    {
        return this.language !== 'bn';
    }

    get showBangla():
        boolean
    {
        return this.language !== 'en';
    }

    get sideBySide():
        boolean
    {
        return this.language === 'both';
    }

    onLanguage
    (
        id:
            string
    ):
        void
    {
        this.language =
            id === 'en' || id === 'bn'
                ? id
                : 'both';
    }

    //===========================================================
    // The flow of work and the rows
    //===========================================================

    get flow():
        GuideOperation[]
    {
        return (this.guideline?.operations ?? [])
            .filter(x => x.inFlow !== false);
    }

    // The navigation line : is an arrow drawn after this operation ?
    // Only when it and the next one are both steps of the flow.
    flowsOn
    (
        index:
            number
    ):
        boolean
    {
        const all =
            this.guideline?.operations ?? [];

        const next =
            all[index + 1];

        return !!next
            && all[index].inFlow !== false
            && next.inFlow !== false;
    }

    // The operations that hold the searched words (both languages)
    get operations():
        GuideOperation[]
    {
        const all =
            this.guideline?.operations ?? [];

        const term =
            this.searchText.trim().toLowerCase();

        if (!term)
        {
            return all;
        }

        return all.filter(x => this.textOf(x).includes(term));
    }

    get searching():
        boolean
    {
        return this.searchText.trim().length > 0;
    }

    private textOf
    (
        operation:
            GuideOperation
    ):
        string
    {
        const lines =
            [
                operation.title,
                operation.summary,
                ...operation.steps,
                ...operation.controls,
                ...operation.rules,
                ...operation.switches,
                ...operation.posts
            ];

        return (operation.where + ' ' + lines.map(x => x.en + ' ' + x.bn).join(' '))
            .toLowerCase();
    }

    // A search opens every row it finds
    isOpen
    (
        operation:
            GuideOperation
    ):
        boolean
    {
        return this.searching || this.openKey === operation.key;
    }

    toggle
    (
        operation:
            GuideOperation
    ):
        void
    {
        if (this.searching)
        {
            return;
        }

        this.openKey =
            this.openKey === operation.key
                ? ''
                : operation.key;

        // The card that opens comes up under the fixed top
        if (this.openKey)
        {
            this.bringUp(operation);
        }
    }

    // A step of the flow strip : open its row and bring it up
    goTo
    (
        operation:
            GuideOperation
    ):
        void
    {
        this.searchText =
            '';

        this.openKey =
            operation.key;

        this.bringUp(operation);
    }

    private bringUp
    (
        operation:
            GuideOperation
    ):
        void
    {
        setTimeout
        (
            () =>
            {
                document
                    .getElementById('og-' + operation.key)
                    ?.scrollIntoView({ behavior:'smooth', block:'start' });

                // Its step on the strip, when the strip scrolls
                document
                    .getElementById('og-step-' + operation.key)
                    ?.scrollIntoView({ behavior:'smooth', block:'nearest', inline:'center' });
            }
        );
    }

    // The tile of an operation
    iconOf
    (
        operation:
            GuideOperation
    ):
        string
    {
        return operation.icon || 'fas fa-file-lines';
    }

    // A line as "label : text" : the label (a switch, a status,
    // Debit / Credit) is shown strong. A step is never split.
    partsOf
    (
        text:
            string,

        whole:
            boolean
    ):
        { lead: string; rest: string }
    {
        const at =
            whole
                ? -1
                : text.indexOf(' : ');

        return at > 0 && at <= 60
            ? { lead:text.slice(0, at), rest:text.slice(at + 3) }
            : { lead:'', rest:text };
    }

    numberOf
    (
        operation:
            GuideOperation
    ):
        number
    {
        return (this.guideline?.operations ?? []).indexOf(operation) + 1;
    }

    sectionsOf
    (
        operation:
            GuideOperation
    ):
        GuideSection[]
    {
        const sections:
            GuideSection[] =
            [
                {
                    key:'steps',
                    icon:'fas fa-list-ol',
                    title:{ en:'Steps', bn:'ধাপ' },
                    short:{ en:'Steps', bn:'ধাপ' },
                    numbered:true,
                    lines:operation.steps
                },
                {
                    key:'controls',
                    icon:'fas fa-hand-pointer',
                    title:{ en:'Buttons on the page', bn:'পাতার বাটন' },
                    short:{ en:'Buttons', bn:'বাটন' },
                    numbered:false,
                    lines:operation.controls
                },
                {
                    key:'rules',
                    icon:'fas fa-shield-halved',
                    title:{ en:'Rules', bn:'নিয়ম' },
                    short:{ en:'Rules', bn:'নিয়ম' },
                    numbered:false,
                    lines:operation.rules
                },
                {
                    key:'switches',
                    icon:'fas fa-toggle-on',
                    title:{ en:'Switches that change it', bn:'যে সুইচে এটি বদলায়' },
                    short:{ en:'Switches', bn:'সুইচ' },
                    numbered:false,
                    lines:operation.switches
                },
                {
                    key:'posts',
                    icon:'fas fa-receipt',
                    title:{ en:'What it posts', bn:'যা পোস্ট হয়' },
                    short:{ en:'Posts', bn:'পোস্ট' },
                    numbered:false,
                    lines:operation.posts
                }
            ];

        return sections.filter(x => x.lines.length > 0);
    }
}
