//===============================================================
// Operation Guideline Edits (owner 2026-12-25)
//
// The corrected lines of the Operation Guideline pages. The text
// ships with the application; AppCore corrects a block with its
// pencil and the lines are kept in the database until they are
// merged into the shipped text.
// API : settings/general-settings/operation-guideline-edits
//===============================================================

import
{
    Injectable,
    inject
}
from '@angular/core';

import
{
    HttpClient
}
from '@angular/common/http';

import
{
    Observable
}
from 'rxjs';

import
{
    map
}
from 'rxjs/operators';

import
{
    environment
}
from '../../../../environments/environment';


// One corrected line
export interface GuidelineEdit
{
    operationKey: string;

    section: string;

    // The English text the line was shipped with (its key)
    originalEn: string;

    en: string;

    bn: string;
}


// One line of a block as it is saved
export interface GuidelineEditLine
{
    originalEn: string;

    en: string;

    bn: string;

    // true : the shipped text again (the correction is removed)
    same: boolean;
}


@Injectable(
{
    providedIn:'root'
})
export class OperationGuidelineEditsService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/settings/general-settings/operation-guideline-edits`;

    // The corrected lines of a module, and whether the user may
    // correct (developer or AppCore Admin)
    get
    (
        moduleCode:
            string
    ):
        Observable<{ canEdit: boolean; items: GuidelineEdit[] }>
    {
        return this.http
            .get<any>(this.apiUrl, { params:{ module:moduleCode } })
            .pipe
            (
                map
                (
                    raw =>
                    ({
                        canEdit:!!raw?.canEdit,
                        items:this.rows(raw?.items)
                    })
                )
            );
    }

    // The lines of one block
    save
    (
        moduleCode:
            string,
        operationKey:
            string,
        section:
            string,
        lines:
            GuidelineEditLine[]
    ):
        Observable<any>
    {
        return this.http.put<any>
        (
            this.apiUrl,
            {
                Module:moduleCode,
                OperationKey:operationKey,
                Section:section,
                Lines:lines.map
                (
                    x =>
                    ({
                        OriginalEn:x.originalEn,
                        En:x.en,
                        Bn:x.bn,
                        Same:x.same
                    })
                )
            }
        );
    }

    // Every corrected line of every module (for the merge)
    export():
        Observable<any>
    {
        return this.http.get<any>(`${this.apiUrl}/export`);
    }

    private rows
    (
        raw:
            any
    ):
        GuidelineEdit[]
    {
        return (Array.isArray(raw) ? raw : [])
            .map
            (
                (x: any) =>
                ({
                    operationKey:String(x?.operationKey ?? ''),
                    section:String(x?.section ?? ''),
                    originalEn:String(x?.originalEn ?? ''),
                    en:String(x?.en ?? ''),
                    bn:String(x?.bn ?? '')
                })
            );
    }
}
