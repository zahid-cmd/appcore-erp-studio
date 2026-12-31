//===============================================================
// Print Registry
//
// Every printable record type, by its URL key
//   /print-viewer/<key>/<id>?doc=<document key | all>
//
// Each entry loads its templates only when the viewer opens it.
// Adding a new printable page = one template file + one line
// here.
//===============================================================

import
{
    PrintSourceDef
}
from './print.models';


export const PRINT_SOURCES:
    Record<string, () => Promise<PrintSourceDef>> =
{
    'receipt-voucher':
        () =>
            import('../../features/accounts-finance/voucher-management/print/receipt-voucher.print')
                .then(module => module.RECEIPT_VOUCHER_PRINT),

    'payment-voucher':
        () =>
            import('../../features/accounts-finance/voucher-management/print/payment-voucher.print')
                .then(module => module.PAYMENT_VOUCHER_PRINT),

    'journal-voucher':
        () =>
            import('../../features/accounts-finance/voucher-management/print/journal-voucher.print')
                .then(module => module.JOURNAL_VOUCHER_PRINT),

    'fund-transfer':
        () =>
            import('../../features/accounts-finance/voucher-management/print/fund-transfer.print')
                .then(module => module.FUND_TRANSFER_PRINT),

    'check-clearing-voucher':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/check-clearing-voucher.print')
                .then(module => module.CHECK_CLEARING_VOUCHER_PRINT),

    'bank-deposit-slip':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/bank-deposit-slip.print')
                .then(module => module.BANK_DEPOSIT_SLIP_PRINT),

    // The example of an EMI plan, to show a customer before the sale
    'emi-plan-schedule':
        () =>
            import('../../features/emi-management/print/emi-plan-schedule.print')
                .then(module => module.EMI_PLAN_SCHEDULE_PRINT),

    // Every document of one check (Check Reconciliation list)
    'check-received':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/check-documents.print')
                .then(module => module.CHECK_RECEIVED_PRINT),

    'check-issued':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/check-documents.print')
                .then(module => module.CHECK_ISSUED_PRINT),

    // MFS Reconciliation : settlement / reject voucher (RRV)
    'mfs-reconciliation-voucher':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/mfs-reconciliation-voucher.print')
                .then(module => module.MFS_RECONCILIATION_VOUCHER_PRINT),

    // Every document of one MFS receipt (MFS Reconciliation list)
    'mfs-received':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/mfs-documents.print')
                .then(module => module.MFS_RECEIVED_PRINT),

    // POS Reconciliation : settlement / reject voucher (RRV)
    'pos-reconciliation-voucher':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/pos-reconciliation-voucher.print')
                .then(module => module.POS_RECONCILIATION_VOUCHER_PRINT),

    // Every document of one card receipt (POS Reconciliation list)
    'pos-received':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/pos-documents.print')
                .then(module => module.POS_RECEIVED_PRINT),

    // EMI Reconciliation : settlement / reject voucher (RRV)
    'emi-reconciliation-voucher':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/emi-reconciliation-voucher.print')
                .then(module => module.EMI_RECONCILIATION_VOUCHER_PRINT),

    // Every document of one EMI receipt (EMI Reconciliation list)
    'emi-received':
        () =>
            import('../../features/accounts-finance/accounts-reconciliation/print/emi-documents.print')
                .then(module => module.EMI_RECEIVED_PRINT),

    // Procurement : Purchase Orders - MB
    'purchase-orders-mb':
        () =>
            import('../../features/procurement/motor-bike-purchase/print/purchase-orders-mb.print')
                .then(module => module.PURCHASE_ORDERS_MB_PRINT),

    // Procurement : Purchase Orders - SP
    'purchase-orders-sp':
        () =>
            import('../../features/procurement/spare-parts-lubricant-purchase/print/purchase-orders-sp.print')
                .then(module => module.PURCHASE_ORDERS_SP_PRINT),

    // Procurement : Purchase Orders - AC
    'purchase-orders-ac':
        () =>
            import('../../features/procurement/accessories-purchase/print/purchase-orders-ac.print')
                .then(module => module.PURCHASE_ORDERS_AC_PRINT),

    // Procurement : Purchases - MB
    'purchases-mb':
        () =>
            import('../../features/procurement/motor-bike-purchase/print/purchases-mb.print')
                .then(module => module.PURCHASES_MB_PRINT),

    // Procurement : Purchases - SP
    'purchases-sp':
        () =>
            import('../../features/procurement/spare-parts-lubricant-purchase/print/purchases-sp.print')
                .then(module => module.PURCHASES_SP_PRINT),

    // Procurement : Purchases - AC
    'purchases-ac':
        () =>
            import('../../features/procurement/accessories-purchase/print/purchases-ac.print')
                .then(module => module.PURCHASES_AC_PRINT),

    // Inventory Management : Inventory Status (Stock Position /
    // Bike Units; the id is the list's filter token)
    'motor-bike-stock':
        () =>
            import('../../features/inventory-management/inventory-status/print/motor-bike-stock.print')
                .then(module => module.MOTOR_BIKE_STOCK_PRINT),

    'spare-parts-lubricants-stock':
        () =>
            import('../../features/inventory-management/inventory-status/print/spare-parts-lubricants-stock.print')
                .then(module => module.SPARE_PARTS_LUBRICANTS_STOCK_PRINT),

    'accessories-stock':
        () =>
            import('../../features/inventory-management/inventory-status/print/accessories-stock.print')
                .then(module => module.ACCESSORIES_STOCK_PRINT),

    // Sales Operations : Sales Invoices - SP (documents
    // 'sales-invoice' = A4, 'sales-invoice-thermal' = 80 mm roll)
    'sales-invoices-sp':
        () =>
            import('../../features/sales-operations/spare-parts-lubricant-sales/print/sales-invoices-sp.print')
                .then(module => module.SALES_INVOICES_SP_PRINT),

    // Sales Operations : Sales Invoices - AC (same two documents)
    'sales-invoices-ac':
        () =>
            import('../../features/sales-operations/accessories-sales/print/sales-invoices-ac.print')
                .then(module => module.SALES_INVOICES_AC_PRINT),

    // Sales Operations : Sales Invoices - MB (same two documents)
    'sales-invoices-mb':
        () =>
            import('../../features/sales-operations/motor-bike-sales/print/sales-invoices-mb.print')
                .then(module => module.SALES_INVOICES_MB_PRINT),

    // Sales Operations : Sales Quotations - MB / SP / AC (A4)
    'sales-quotations-mb':
        () =>
            import('../../features/sales-operations/shared/sales-invoice/print/sales-quotation.print')
                .then(module => module.SALES_QUOTATIONS_MB_PRINT),

    'sales-quotations-sp':
        () =>
            import('../../features/sales-operations/shared/sales-invoice/print/sales-quotation.print')
                .then(module => module.SALES_QUOTATIONS_SP_PRINT),

    'sales-quotations-ac':
        () =>
            import('../../features/sales-operations/shared/sales-invoice/print/sales-quotation.print')
                .then(module => module.SALES_QUOTATIONS_AC_PRINT),

    // Bookings - MB / SP / AC : the Booking Slip (A4)
    'bookings-mb':
        () =>
            import('../../features/sales-operations/booking-management/print/booking-slip.print')
                .then(module => module.BOOKINGS_MB_PRINT),

    'bookings-sp':
        () =>
            import('../../features/sales-operations/booking-management/print/booking-slip.print')
                .then(module => module.BOOKINGS_SP_PRINT),

    'bookings-ac':
        () =>
            import('../../features/sales-operations/booking-management/print/booking-slip.print')
                .then(module => module.BOOKINGS_AC_PRINT),

    // Bookings - MB / SP / AC : the Booking List (period report)
    'booking-list-mb':
        () =>
            import('../../features/sales-operations/booking-management/print/booking-list.print')
                .then(module => module.BOOKING_LIST_MB_PRINT),

    'booking-list-sp':
        () =>
            import('../../features/sales-operations/booking-management/print/booking-list.print')
                .then(module => module.BOOKING_LIST_SP_PRINT),

    'booking-list-ac':
        () =>
            import('../../features/sales-operations/booking-management/print/booking-list.print')
                .then(module => module.BOOKING_LIST_AC_PRINT),

    // Sales Returns - MB / SP / AC (the credit note)
    'sales-returns-mb':
        () =>
            import('../../features/sales-operations/shared/sales-return/print/sales-return.print')
                .then(module => module.SALES_RETURNS_MB_PRINT),

    'sales-returns-sp':
        () =>
            import('../../features/sales-operations/shared/sales-return/print/sales-return.print')
                .then(module => module.SALES_RETURNS_SP_PRINT),

    'sales-returns-ac':
        () =>
            import('../../features/sales-operations/shared/sales-return/print/sales-return.print')
                .then(module => module.SALES_RETURNS_AC_PRINT),

    // Sales Operations : Bike Deliveries (Delivery Challan / Gate
    // Pass + PDI Sheet; the id is the delivery PublicId)
    'bike-deliveries':
        () =>
            import('../../features/sales-operations/motor-bike-sales/print/bike-deliveries.print')
                .then(module => module.BIKE_DELIVERIES_PRINT),

    // Sales Operations : Accessories Delivery (the challan of one
    // later hand-over of free accessories; the id is its PublicId)
    'bike-accessory-deliveries':
        () =>
            import('../../features/sales-operations/motor-bike-sales/print/bike-accessory-deliveries.print')
                .then(module => module.BIKE_ACCESSORY_DELIVERIES_PRINT),

    // Settings : PDI Templates (blank PDI sheet, Bike + Office
    // copy; the id is the template PublicId)
    'pdi-templates':
        () =>
            import('../../features/settings/service-settings/print/pdi-templates.print')
                .then(module => module.PDI_TEMPLATES_PRINT),

    // Accounts & Finance : Auto Journal Registers (Journal
    // Register; the id is the page's filter token)
    'auto-journal-registers':
        () =>
            import('../../features/accounts-finance/accounting-registers/print/auto-journal-registers.print')
                .then(module => module.AUTO_JOURNAL_REGISTERS_PRINT),

    // Accounts & Finance : Ledger Statements and Cash / Bank /
    // MFS / POS / EMI Registers (Statement / Summary; the id is
    // the page's token)
    'ledger-registers':
        () =>
            import('../../features/accounts-finance/accounting-registers/print/ledger-registers.print')
                .then(module => module.LEDGER_REGISTERS_PRINT),

    // Settings : Check Books (Check Leaf Register; the id is the
    // book's PublicId)
    'check-books':
        () =>
            import('../../features/settings/account-settings/print/check-books.print')
                .then(module => module.CHECK_BOOKS_PRINT),

    // Settings : Check Books : a cheque on its real leaf (id :
    // <book PublicId>_<leaf id>, or test_<bank account id> for a
    // test print of the layout)
    'check-print':
        () =>
            import('../../features/settings/account-settings/print/check-print.print')
                .then(module => module.CHECK_PRINT),

    // Accounts & Finance : Trial Balance (the id is the page's
    // token)
    'trial-balance':
        () =>
            import('../../features/accounts-finance/financial-statements/print/trial-balance.print')
                .then(module => module.TRIAL_BALANCE_PRINT),

    // Accounts & Finance : Profit & Loss and Balance Sheet (the
    // id is the page's token)
    'profit-loss':
        () =>
            import('../../features/accounts-finance/financial-statements/print/final-accounts.print')
                .then(module => module.PROFIT_LOSS_PRINT),

    'balance-sheet':
        () =>
            import('../../features/accounts-finance/financial-statements/print/final-accounts.print')
                .then(module => module.BALANCE_SHEET_PRINT),

    // Accounts & Finance : Return on Investment (the id is the
    // page's token)
    'return-on-investment':
        () =>
            import('../../features/accounts-finance/financial-statements/print/return-on-investment.print')
                .then(module => module.RETURN_ON_INVESTMENT_PRINT),

    // Accounts & Finance : Receipt & Payment Account, Cash Flow
    // Statement, Changes in Equity (the id is the page's token)
    'receipt-payment':
        () =>
            import('../../features/accounts-finance/financial-statements/print/financial-flows.print')
                .then(module => module.RECEIPT_PAYMENT_PRINT),

    'cash-flow':
        () =>
            import('../../features/accounts-finance/financial-statements/print/financial-flows.print')
                .then(module => module.CASH_FLOW_PRINT),

    'changes-in-equity':
        () =>
            import('../../features/accounts-finance/financial-statements/print/financial-flows.print')
                .then(module => module.CHANGES_IN_EQUITY_PRINT),

    // Accounts & Finance : Daily Collection Statement, Invoice-wise
    // Profit & Loss (the id is the page's token)
    'daily-collection':
        () =>
            import('../../features/accounts-finance/financial-statements/print/daily-statements.print')
                .then(module => module.DAILY_COLLECTION_PRINT),

    'invoice-profit':
        () =>
            import('../../features/accounts-finance/financial-statements/print/daily-statements.print')
                .then(module => module.INVOICE_PROFIT_PRINT),

    // Inventory Management : Product Ledgers (Ledger / Summary of
    // Motor Bikes / Spare Parts & Lubricants / Accessories; the
    // id is the page's token)
    'product-ledgers':
        () =>
            import('../../features/inventory-management/product-ledgers/print/product-ledgers.print')
                .then(module => module.PRODUCT_LEDGERS_PRINT),

    // Inventory Management : Product Receiving (Goods Received
    // Note of one receiving; the id is the receiving)
    'motor-bike-receiving':
        () =>
            import('../../features/inventory-management/product-receiving/shared/print/receiving.print')
                .then(module => module.MOTOR_BIKE_RECEIVING_PRINT),

    'spare-parts-lubricants-receiving':
        () =>
            import('../../features/inventory-management/product-receiving/shared/print/receiving.print')
                .then(module => module.SPARE_PARTS_LUBRICANTS_RECEIVING_PRINT),

    'accessories-receiving':
        () =>
            import('../../features/inventory-management/product-receiving/shared/print/receiving.print')
                .then(module => module.ACCESSORIES_RECEIVING_PRINT),

    // Inventory Management : Opening Stock (the note of one
    // document; the id is the document)
    'opening-stock':
        () =>
            import('../../features/inventory-management/store-setup/print/opening-stock.print')
                .then(module => module.OPENING_STOCK_PRINT),

    // Inventory Management : Product Pricing (the price change
    // note of one document; the id is the document)
    'product-pricing':
        () =>
            import('../../features/inventory-management/pricing-labels/print/product-pricing.print')
                .then(module => module.PRODUCT_PRICING_PRINT),

    // Inventory Management : Product Pricing - Motor Bikes (one
    // price card as the page shows it; the id is the card)
    'product-pricing-motor-bikes':
        () =>
            import('../../features/inventory-management/pricing-labels/print/product-pricing-motor-bikes.print')
                .then(module => module.PRODUCT_PRICING_MB_PRINT),

    // Inventory Management : Price Adjustment (the note of one
    // document : products, batches, settlement, journal; the id
    // is the document)
    'price-adjustment':
        () =>
            import('../../features/inventory-management/pricing-labels/print/price-adjustment.print')
                .then(module => module.PRICE_ADJUSTMENT_PRINT),

    // Inventory Management : Product Transfer (the transfer note
    // of one document : lines, batches, chassis, places, journal;
    // the id is the document)
    'product-transfer':
        () =>
            import('../../features/inventory-management/stock-movement/print/product-transfer.print')
                .then(module => module.PRODUCT_TRANSFER_PRINT),

    // Inventory Management : Mass Storing (the rack / shelf
    // placement note of one document; the id is the document)
    'mass-storing':
        () =>
            import('../../features/inventory-management/stock-movement/print/mass-storing.print')
                .then(module => module.MASS_STORING_PRINT),

    // Inventory Management : Mass Storing Rack Overview (the shelf
    // map of the warehouse's racks; the id is the page's token)
    'mass-storing-rack-map':
        () =>
            import('../../features/inventory-management/stock-movement/print/mass-storing-rack-map.print')
                .then(module => module.MASS_STORING_RACK_MAP_PRINT),

    // Inventory Management : Price List (the current MRP of every
    // product of a type; the id is the page's token)
    'price-list':
        () =>
            import('../../features/inventory-management/pricing-labels/print/price-list.print')
                .then(module => module.PRICE_LIST_PRINT),

    // Settings : Product List (the product catalogue of a type,
    // no stock / cost; the id is the page's token)
    'product-list':
        () =>
            import('../../features/inventory-management/pricing-labels/print/product-list.print')
                .then(module => module.PRODUCT_LIST_PRINT),

    // Inventory Management : Barcode Management (labels / motor
    // bike hang-tags on A4 sheets or rolls; the id is the page's
    // token)
    'barcode-labels':
        () =>
            import('../../features/inventory-management/pricing-labels/print/barcode-labels.print')
                .then(module => module.BARCODE_LABELS_PRINT),

    // Enquiry Management : Sales Enquiries (the enquiries on the
    // list's canvas; the id is the list's token)
    'sales-enquiries':
        () =>
            import('../../features/enquiry-management/enquiry-profiles/print/sales-enquiries.print')
                .then(module => module.SALES_ENQUIRIES_PRINT),

    // Human Resource : a report as the page shows it (Staff &
    // Payroll Reports, PF Reports ...) and the payslips of a salary
    // sheet; the id is the page's token
    'hr-report':
        () =>
            import('../../features/human-resource-manangement/print/hr-print')
                .then(module => module.HR_REPORT_PRINT),

    'hr-payslip':
        () =>
            import('../../features/human-resource-manangement/print/hr-print')
                .then(module => module.HR_PAYSLIP_PRINT),

    // Fixed Assets : a document or a list as the page shows it,
    // with the head of the operational documents (logo | company |
    // QR, title ribbon, status stamp); the id is the page's token
    'fa-report':
        () =>
            import('../../features/fixed-assets-management/print/fa-print')
                .then(module => module.FA_REPORT_PRINT),

    // Fixed Assets : the QR labels of Asset Tags (A4, 3 across, 7
    // down); the id is the page's token
    'fa-tags':
        () =>
            import('../../features/fixed-assets-management/print/fa-print')
                .then(module => module.FA_TAGS_PRINT),

    // Service Operations : a job card, read by its public id
    'job-card':
        () =>
            import('../../features/service-operations/print/job-card.print')
                .then(module => module.JOB_CARD_PRINT),

    // Service Operations : the location chart of a job (the rack,
    // shelf and bin of its parts), read by the public id of the job
    'job-location-chart':
        () =>
            import('../../features/service-operations/print/location-chart.print')
                .then(module => module.LOCATION_CHART_PRINT),

    // Service Operations : the combined location chart of several
    // jobs; the id is their public ids, comma separated
    'jobs-location-chart':
        () =>
            import('../../features/service-operations/print/location-chart.print')
                .then(module => module.LOCATION_CHART_ALL_PRINT),

    // Accounts & Finance : Receivable Against Sales / Accounts
    // Payable; the id is "<report>~<view>~<branch id>~<type>~<text>"
    'party-dues':
        () =>
            import('../../features/accounts-finance/accounting-registers/party-dues/party-dues.print')
                .then(module => module.PARTY_DUES_PRINT),

    // VAT Management : Purchase Book; the id is
    // "<book>~<type>~<branch id>~<from>~<to>~<opening>~<text>"
    'vat-book':
        () =>
            import('../../features/vat-management/vat-books-returns/pages/vat-book/vat-book.print')
                .then(module => module.VAT_BOOK_PRINT),

    // Warranty Management : a list of Warranty Stock; the id is
    // "<tab>~<filter>~<from>~<to>~<search text>"
    'warranty-stock':
        () =>
            import('../../features/warranty-management/warranty-control/pages/warranty-stock/warranty-stock.print')
                .then(module => module.WARRANTY_STOCK_PRINT),

    // Warranty Management : Manufacturer Claims, the brands or the
    // statement of one; the id is "<brand id>~<from>~<to>~<search text>"
    'manufacturer-claims':
        () =>
            import('../../features/warranty-management/warranty-control/pages/manufacturer-claims/manufacturer-claims.print')
                .then(module => module.MANUFACTURER_CLAIMS_PRINT),

    // Service Operations : Work In Progress, the parts on the open
    // jobs; the id is "<branch id>~<search text>"
    'workshop-wip':
        () =>
            import('../../features/service-operations/print/work-in-progress.print')
                .then(module => module.WORK_IN_PROGRESS_PRINT),

    // Service Operations : a report of Service Reports (the Service
    // Campaign summary / details); the id is
    // "<report>~<from>~<to>~<branch id>~<search text>"
    'service-report':
        () =>
            import('../../features/service-operations/print/service-report.print')
                .then(module => module.SERVICE_REPORT_PRINT),

    // Service Operations : a service estimate, read by its public id
    'service-estimate':
        () =>
            import('../../features/service-operations/print/service-estimate.print')
                .then(module => module.SERVICE_ESTIMATE_PRINT),

    // Service Operations : the parts of a job card, read by their
    // public id
    'parts-requisition':
        () =>
            import('../../features/service-operations/print/parts-document.print')
                .then(module => module.PARTS_REQUISITION_PRINT),

    'parts-issue':
        () =>
            import('../../features/service-operations/print/parts-document.print')
                .then(module => module.PARTS_ISSUE_PRINT),

    'parts-return':
        () =>
            import('../../features/service-operations/print/parts-document.print')
                .then(module => module.PARTS_RETURN_PRINT),

    // Service Operations : a service invoice, read by its public id
    'service-invoice':
        () =>
            import('../../features/service-operations/print/service-invoice.print')
                .then(module => module.SERVICE_INVOICE_PRINT),

    // Documents Portal / VAT Payment : an uploaded document as it is
    // (no header, no footer), id = <kind>_<public id>
    'portal-document':
        () =>
            import('../../features/registration-management/registration-processing/print/portal-document.print')
                .then(module => module.PORTAL_DOCUMENT_PRINT),

    // Registration Processing : a Delivery Acknowledgement (the
    // Registration Acknowledgement Slip handed over), by its public id
    'registration-delivery':
        () =>
            import('../../features/registration-management/registration-processing/print/delivery-acknowledgement.print')
                .then(module => module.REGISTRATION_DELIVERY_PRINT),

    // Document Printing : the whole document set of one chassis
    // (id = <invoice>_<line>~<set>~<refs>, see document-set.print.ts)
    'document-set':
        () =>
            import('../../features/registration-management/registration-processing/print/document-set.print')
                .then(module => module.DOCUMENT_SET_PRINT),

    // Registration Processing : the full Registration Profile (from
    // the sale to the delivery), by its public id
    'registration-profile':
        () =>
            import('../../features/registration-management/registration-processing/print/registration-profile.print')
                .then(module => module.REGISTRATION_PROFILE_PRINT),

    // EMI Management : an EMI Claim Sheet (the statement for the
    // supplier of a brand), by its public id
    'emi-claim-sheet':
        () =>
            import('../../features/emi-management/print/emi-claim-sheet.print')
                .then(module => module.EMI_CLAIM_SHEET_PRINT),

    // EMI Management : an EMI Claim Collection (the slip of what
    // the supplier gave), by its public id
    'emi-claim-collection':
        () =>
            import('../../features/emi-management/print/emi-claim-collection.print')
                .then(module => module.EMI_CLAIM_COLLECTION_PRINT),

    // EMI Management : an EMI Agreement (In-House EMI) with its
    // instalments, by its public id
    'emi-agreement':
        () =>
            import('../../features/emi-management/print/emi-agreement.print')
                .then(module => module.EMI_AGREEMENT_PRINT),

    // EMI Management : the agreement paper of an In-House EMI sale
    // (Bangla, on stamp paper) and its instalment schedule, by the
    // agreement's public id
    'emi-agreement-paper':
        () =>
            import('../../features/emi-management/print/emi-agreement-paper.print')
                .then(module => module.EMI_AGREEMENT_PAPER_PRINT),

    // EMI Management : an EMI Collection (the money receipt of the
    // instalments a customer paid), by its public id
    'emi-collection':
        () =>
            import('../../features/emi-management/print/emi-collection.print')
                .then(module => module.EMI_COLLECTION_PRINT),

    // Resale & Exchange Shop : the Sales Invoice of a posted sale,
    // by the sale's id
    'resale-sales-invoice':
        () =>
            import('../../features/resale-exchange-shop/print/resale-sales-invoice.print')
                .then(module => module.RESALE_SALES_INVOICE_PRINT),

    // Resale & Exchange : the Purchase Invoice of a posted purchase
    // (Purchase - Used Bikes), by the purchase's id
    'resale-purchase-invoice':
        () =>
            import('../../features/resale-exchange-shop/print/resale-purchase-invoice.print')
                .then(module => module.RESALE_PURCHASE_INVOICE_PRINT),

    // Enquiry Management : Reference Sales (the sales each
    // referrer brought, for a period; the id is the page's token)
    'reference-sales':
        () =>
            import('../../features/enquiry-management/enquiry-profiles/print/reference-sales.print')
                .then(module => module.REFERENCE_SALES_PRINT),

    // Procurement : Lifting (Purchase Analysis) analysis and
    // targets of a year (the id is the page's token)
    'lifting':
        () =>
            import('../../features/procurement/purchase-analysis/lifting/lifting.print')
                .then(module => module.LIFTING_PRINT),

    // Service Operations : Service Tools : the tool register, the
    // holders, and one count / bay handover sheet (the id is the
    // page's token)
    'service-tools':
        () =>
            import('../../features/service-operations/service-tools/service-tools.print')
                .then(module => module.SERVICE_TOOLS_PRINT),

    // Service Operations : Service Cafe : the A4 paper of one
    // purchase, purchase return or day end (by its public id)
    'cafe-purchase':
        () =>
            import('../../features/service-operations/service-cafe/service-cafe.print')
                .then(module => module.CAFE_PURCHASE_PRINT),

    'cafe-purchase-return':
        () =>
            import('../../features/service-operations/service-cafe/service-cafe.print')
                .then(module => module.CAFE_PURCHASE_RETURN_PRINT),

    'cafe-day-end':
        () =>
            import('../../features/service-operations/service-cafe/service-cafe.print')
                .then(module => module.CAFE_DAY_END_PRINT),

    // Membership Management : the Membership Status list as on
    // screen (tab, card, search; the id is the page's token)
    'membership-list':
        () =>
            import('../../features/membership-management/membership-assignment/print/membership-list.print')
                .then(module => module.MEMBERSHIP_LIST_PRINT),

    // Membership Management : the Membership Certificate of one
    // membership, a paper for the customer (by its public id)
    'membership-certificate':
        () =>
            import('../../features/membership-management/membership-assignment/print/membership-certificate.print')
                .then(module => module.MEMBERSHIP_CERTIFICATE_PRINT)
};
