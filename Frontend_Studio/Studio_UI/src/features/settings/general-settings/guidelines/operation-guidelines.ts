//===============================================================
// Operation Guideline : the guideline of each module, by its code
//
// A module's text is loaded only when its page is opened. A module
// that is not listed here shows "not written yet".
//===============================================================

import
{
    ModuleGuideline
}
from '../models/operation-guideline.model';


const LOADERS:
    Record<string, () => Promise<ModuleGuideline>> =
    {
        // Procurement
        'MOD-007':() =>
            import('./procurement.guideline')
                .then(m => m.PROCUREMENT_GUIDELINE),

        // Sales Operations
        'MOD-008':() =>
            import('./sales-operations.guideline')
                .then(m => m.SALES_OPERATIONS_GUIDELINE),

        // Service Operations
        'MOD-014':() =>
            import('./service-operations.guideline')
                .then(m => m.SERVICE_OPERATIONS_GUIDELINE),

        // Accessories Operations
        'MOD-018':() =>
            import('./accessories-operations.guideline')
                .then(m => m.ACCESSORIES_OPERATIONS_GUIDELINE),

        // Resale & Exchange : its routes pass the module's name
        // as the code (resale-exchange-shop.routes.ts)
        'RESALE & EXCHANGE':() =>
            import('./resale-exchange.guideline')
                .then(m => m.RESALE_EXCHANGE_GUIDELINE),

        // Registration Management
        'MOD-011':() =>
            import('./registration-management.guideline')
                .then(m => m.REGISTRATION_MANAGEMENT_GUIDELINE),

        // Membership Management
        'MOD-009':() =>
            import('./membership-management.guideline')
                .then(m => m.MEMBERSHIP_MANAGEMENT_GUIDELINE),

        // Warranty Management
        'MOD-015':() =>
            import('./warranty-management.guideline')
                .then(m => m.WARRANTY_MANAGEMENT_GUIDELINE),

        // EMI Management
        'EMI MANAGEMENT':() =>
            import('./emi-management.guideline')
                .then(m => m.EMI_MANAGEMENT_GUIDELINE),

        // Enquiry Management
        'MOD-010':() =>
            import('./enquiry-management.guideline')
                .then(m => m.ENQUIRY_MANAGEMENT_GUIDELINE),

        // VAT Management
        'MOD-013':() =>
            import('./vat-management.guideline')
                .then(m => m.VAT_MANAGEMENT_GUIDELINE),

        // Human Resource Management
        'MOD-005':() =>
            import('./human-resource-management.guideline')
                .then(m => m.HUMAN_RESOURCE_MANAGEMENT_GUIDELINE),

        // Fixed Assets Management
        'MOD-017':() =>
            import('./fixed-assets-management.guideline')
                .then(m => m.FIXED_ASSETS_MANAGEMENT_GUIDELINE),

        // Inventory Management
        'MOD-012':() =>
            import('./inventory-management.guideline')
                .then(m => m.INVENTORY_MANAGEMENT_GUIDELINE),

        // Accounts & Finance
        'MOD-004':() =>
            import('./accounts-finance.guideline')
                .then(m => m.ACCOUNTS_FINANCE_GUIDELINE),

        // Settings
        'MOD-003':() =>
            import('./settings.guideline')
                .then(m => m.SETTINGS_GUIDELINE),

        // Security & Permission
        'MOD-006':() =>
            import('./security-permission.guideline')
                .then(m => m.SECURITY_PERMISSION_GUIDELINE)
    };


export function loadOperationGuideline
(
    moduleCode:
        string
):
    Promise<ModuleGuideline | null>
{
    const loader =
        LOADERS[(moduleCode ?? '').trim().toUpperCase()];

    return loader
        ? loader()
        : Promise.resolve(null);
}
