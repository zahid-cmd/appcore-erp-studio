//===============================================================
// Imports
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
    Observable,
    map
}
from 'rxjs';

import
{
    environment
}
from '../../../environments/environment';

import
{
    EmiPlan
}
from '../models/emi-plans.model';

//===============================================================
// Read helpers (PascalCase or camelCase from the API)
//===============================================================

const pick =
    (x: any, name: string): any =>
        x?.[name] ?? x?.[name.charAt(0).toLowerCase() + name.slice(1)];

const text =
    (x: any, name: string): string =>
        String(pick(x, name) ?? '');

const num =
    (x: any, name: string): number =>
        Number(pick(x, name) ?? 0) || 0;

export function normalizeEmiPlan
(
    x: any
):
    EmiPlan
{
    return {
        EmiPlanId:num(x, 'EmiPlanId'),
        PublicId:text(x, 'PublicId'),
        Code:text(x, 'Code'),
        Name:text(x, 'Name'),
        InterestMethod:text(x, 'InterestMethod') || 'Flat',
        InterestRate:num(x, 'InterestRate'),
        LumpBaseAmount:num(x, 'LumpBaseAmount'),
        LumpInterestAmount:num(x, 'LumpInterestAmount'),
        LumpBasis:text(x, 'LumpBasis') === 'FullSlab' ? 'FullSlab' : 'Proportionate',
        MinMonths:num(x, 'MinMonths'),
        MaxMonths:num(x, 'MaxMonths'),
        MinDownPaymentPercent:num(x, 'MinDownPaymentPercent'),
        DownPaymentType:text(x, 'DownPaymentType') === 'Fixed' ? 'Fixed' : 'Percent',
        MinDownPaymentAmount:num(x, 'MinDownPaymentAmount'),
        // 'FixedMonth' on the server = Fixed with the switch Recurring
        PenaltyType:text(x, 'PenaltyType') === 'FixedMonth' ? 'Fixed' : (text(x, 'PenaltyType') || 'None'),
        PenaltyRecurring:text(x, 'PenaltyType') === 'FixedMonth',
        PenaltyValue:num(x, 'PenaltyValue'),
        GraceDays:num(x, 'GraceDays'),
        RebatePercent:num(x, 'RebatePercent'),
        Remarks:text(x, 'Remarks'),
        IsActive:pick(x, 'IsActive') !== false
    };
}

//===============================================================
// EMI Plans Service : api/emi-management/emi-setup/emi-plans
//===============================================================

// The code and the name the next plan of an interest method gets
export interface EmiPlanNext
{
    InterestMethod: string;
    Code: string;
    Name: string;
}

@Injectable(
{
    providedIn:'root'
})
export class EmiPlansService
{
    private readonly http =
        inject(HttpClient);

    private readonly apiUrl =
        `${environment.apiUrl}/emi-management/emi-setup/emi-plans`;

    getAll():
        Observable<EmiPlan[]>
    {
        return this.http
            .get<any[]>(this.apiUrl)
            .pipe(map(rows => (Array.isArray(rows) ? rows : []).map(normalizeEmiPlan)));
    }

    getById(publicId: string):
        Observable<EmiPlan>
    {
        return this.http
            .get<any>(`${this.apiUrl}/${publicId}`)
            .pipe(map(normalizeEmiPlan));
    }

    // The code and the name the next plan of each interest method
    // will get
    getNext():
        Observable<EmiPlanNext[]>
    {
        return this.http
            .get<any>(`${this.apiUrl}/defaults`)
            .pipe(
                map(
                    x =>
                        ((pick(x, 'Next') as any[]) ?? []).map(
                            (row): EmiPlanNext =>
                            ({
                                InterestMethod:text(row, 'InterestMethod'),
                                Code:text(row, 'Code'),
                                Name:text(row, 'Name')
                            }))));
    }

    private body(p: EmiPlan): any
    {
        return {
            Name:p.Name,
            InterestMethod:p.InterestMethod,
            InterestRate:Number(p.InterestRate) || 0,
            LumpBaseAmount:Number(p.LumpBaseAmount) || 0,
            LumpInterestAmount:Number(p.LumpInterestAmount) || 0,
            LumpBasis:p.LumpBasis === 'FullSlab' ? 'FullSlab' : 'Proportionate',
            MinMonths:Number(p.MinMonths) || 0,
            MaxMonths:Number(p.MaxMonths) || 0,
            MinDownPaymentPercent:Number(p.MinDownPaymentPercent) || 0,
            DownPaymentType:p.DownPaymentType === 'Fixed' ? 'Fixed' : 'Percent',
            MinDownPaymentAmount:Number(p.MinDownPaymentAmount) || 0,
            PenaltyType:p.PenaltyType === 'Fixed' && p.PenaltyRecurring ? 'FixedMonth' : p.PenaltyType,
            PenaltyValue:Number(p.PenaltyValue) || 0,
            GraceDays:Number(p.GraceDays) || 0,
            RebatePercent:Number(p.RebatePercent) || 0,
            Remarks:p.Remarks,
            IsActive:p.IsActive
        };
    }

    create(p: EmiPlan):
        Observable<EmiPlan>
    {
        return this.http
            .post<any>(this.apiUrl, this.body(p))
            .pipe(map(normalizeEmiPlan));
    }

    update(publicId: string, p: EmiPlan):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${publicId}`, this.body(p));
    }

    delete(publicId: string):
        Observable<void>
    {
        return this.http.delete<void>(`${this.apiUrl}/${publicId}`);
    }

    restore():
        Observable<string>
    {
        return this.http
            .put<any>(`${this.apiUrl}/restore`, {})
            .pipe(map(x => String(x?.Code ?? x?.code ?? '')));
    }

    getHistory():
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.apiUrl}/history`);
    }
}
