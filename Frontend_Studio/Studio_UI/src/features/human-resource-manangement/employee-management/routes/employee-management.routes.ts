//===============================================================
// Employee Management routes (hand-written pages : NEVER run
// Code Sync for them). Wired by the MANUAL block in
// human-resource-manangement.routes.ts.
//
//   (Employee Profiles : under Human Resource Setup, 2026-11-27)
//   employee-movements   list / add / view/:id
//===============================================================

import
{
    Routes
}
from '@angular/router';

export const EmployeeManagementRoutes:
Routes =
[
    {
        path:'',
        children:
        [
            {
                path:'employee-movements',
                data:{ breadcrumb:'Employee Movements' },
                children:
                [
                    {
                        path:'',
                        redirectTo:'list',
                        pathMatch:'full'
                    },
                    {
                        path:'list',
                        data:{ breadcrumb:'Employee Movements' },
                        loadComponent:() =>
                            import('../pages/employee-movements/list/employee-movements-list')
                                .then(m => m.EmployeeMovementsList)
                    },
                    {
                        path:'add',
                        data:{ breadcrumb:'Add Employee Movement' },
                        loadComponent:() =>
                            import('../pages/employee-movements/form/employee-movements-form')
                                .then(m => m.EmployeeMovementsForm)
                    },
                    {
                        path:'view/:id',
                        data:{ breadcrumb:'View Employee Movement' },
                        loadComponent:() =>
                            import('../pages/employee-movements/form/employee-movements-form')
                                .then(m => m.EmployeeMovementsForm)
                    }
                ]
            }
        ]
    }
];
