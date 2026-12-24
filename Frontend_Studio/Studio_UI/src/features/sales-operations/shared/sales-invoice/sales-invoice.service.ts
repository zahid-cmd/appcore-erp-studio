//===============================================================
// Imports
//===============================================================

import
{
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
from '../../../../environments/environment';

import
{
    PagedQuery,
    PagedResult,
    toPagedParams,
    toPagedResult
}
from '../../../../shared/paging/paged-result.model';

import
{
    VoucherDebitLine,
    PaymentMode,
    ChargeBorneBy
}
from '../../../../shared/components/accounting/accounting.models';

import
{
    SalesInvoice,
    SalesInvoiceBikeModel,
    SalesInvoiceBikeUnit,
    SalesInvoiceBikeGift,
    SalesInvoiceWarranty,
    SalesInvoiceLine,
    SalesInvoiceAllocation,
    SalesInvoiceListItem,
    SalesInvoiceDefaults,
    SalesInvoiceSwitches,
    SalesInvoiceMembership,
    SalesInvoiceCustomer,
    SalesInvoiceCustomerSearchItem,
    SalesInvoiceProduct,
    SalesInvoiceCategory,
    SalesInvoiceQuote,
    ExchangeChoice,
    SalesInvoiceEmiScheme,
    SalesInvoiceSaved,
    SalesInvoiceWalkIn,
    SalesInvoiceSpecialType,
    CreateSalesInvoice,
    UpdateSalesInvoice
}
from './sales-invoice.model';


//===============================================================
// Sales Invoices Service (shared by SP / AC / MB)
//
// Each page has its own small service (SalesInvoicesSpService
// / ...Ac / ...Mb) that only gives its API path. The server always
// uses the page's own type. The API answers in PascalCase; every
// response is read in PascalCase or camelCase (pick) so either
// works.
//===============================================================

export abstract class SalesInvoiceService
{
    private readonly http =
        inject(HttpClient);


    // sales-operations/<menu>/sales-invoices-<type>
    protected abstract readonly apiPath:
        string;


    private get apiUrl():
        string
    {
        return `${environment.apiUrl}/${this.apiPath}`;
    }


    //===========================================================
    // Read a value in PascalCase or camelCase
    //===========================================================

    private pick
    (
        item:
            any,
        name:
            string
    ):
        any
    {
        if
        (
            item == null
        )
        {
            return undefined;
        }

        const camel =
            name.charAt(0).toLowerCase() + name.slice(1);

        return item[name] ?? item[camel];
    }


    private text
    (
        item:
            any,
        name:
            string
    ):
        string
    {
        return String(this.pick(item, name) ?? '');
    }


    private num
    (
        item:
            any,
        name:
            string
    ):
        number
    {
        return Number(this.pick(item, name) ?? 0) || 0;
    }


    private bool
    (
        item:
            any,
        name:
            string,
        fallback:
            boolean =
            false
    ):
        boolean
    {
        const value =
            this.pick(item, name);

        return value == null
            ? fallback
            : Boolean(value);
    }


    // Optional id : null when missing or 0
    private optionalId
    (
        item:
            any,
        name:
            string
    ):
        number | null
    {
        return Number(this.pick(item, name) ?? 0) || null;
    }


    // Optional number : null when missing (a switch Value that
    // means "no limit")
    private optionalNum
    (
        item:
            any,
        name:
            string
    ):
        number | null
    {
        const value =
            this.pick(item, name);

        if
        (
            value === null
            ||
            value === undefined
            ||
            value === ''
        )
        {
            return null;
        }

        const parsed =
            Number(value);

        return Number.isFinite(parsed)
            ? parsed
            : null;
    }


    private date
    (
        item:
            any,
        name:
            string
    ):
        string
    {
        return this.text(item, name).substring(0, 10);
    }


    private list
    (
        item:
            any,
        name:
            string
    ):
        any[]
    {
        const value =
            this.pick(item, name);

        return Array.isArray(value)
            ? value
            : [];
    }


    private strings
    (
        item:
            any,
        name:
            string
    ):
        string[]
    {
        return this.list(item, name)
            .map(x => String(x ?? '').trim())
            .filter(x => !!x);
    }


    private specialType
    (
        value:
            string
    ):
        SalesInvoiceSpecialType
    {
        return value === 'Percent' || value === 'Amount'
            ? value
            : 'None';
    }


    //===========================================================
    // Normalize
    //===========================================================

    private normalizeAllocation
    (
        item:
            any
    ):
        SalesInvoiceAllocation
    {
        return {
            StockBatchId:this.num(item, 'StockBatchId'),
            BatchNo:this.text(item, 'BatchNo'),
            Quantity:this.num(item, 'Quantity'),
            Mrp:this.num(item, 'Mrp'),
            UnitPrice:this.num(item, 'UnitPrice'),
            UnitCost:this.num(item, 'UnitCost'),
            Value:this.num(item, 'Value'),
            VatRate:this.num(item, 'VatRate'),
            BaseVatPerUnit:this.num(item, 'BaseVatPerUnit')
        };
    }


    private normalizeLine
    (
        item:
            any
    ):
        SalesInvoiceLine
    {
        return {
            SalesInvoiceLineId:this.num(item, 'SalesInvoiceLineId'),
            LineNo:this.num(item, 'LineNo'),
            ProductType:this.text(item, 'ProductType'),
            ProductId:this.num(item, 'ProductId'),
            ProductCode:this.text(item, 'ProductCode'),
            PartNumber:this.text(item, 'PartNumber'),
            ProductName:this.text(item, 'ProductName'),
            Unit:this.text(item, 'Unit'),
            Quantity:this.num(item, 'Quantity'),
            Mrp:this.num(item, 'Mrp'),
            MrpText:this.text(item, 'MrpText'),
            HasMixedMrp:this.bool(item, 'HasMixedMrp'),
            MrpCount:this.num(item, 'MrpCount'),
            PriceEdited:this.bool(item, 'PriceEdited'),
            UnitPrice:this.num(item, 'UnitPrice'),
            GrossAmount:this.num(item, 'GrossAmount'),
            DiscountSource:this.text(item, 'DiscountSource') || 'None',
            DiscountLabel:this.text(item, 'DiscountLabel'),
            CampaignMembershipPercent:this.num(item, 'CampaignMembershipPercent'),
            CampaignMembershipAmount:this.num(item, 'CampaignMembershipAmount'),
            SpecialDiscountPercent:this.num(item, 'SpecialDiscountPercent'),
            SpecialDiscountTk:this.num(item, 'SpecialDiscountTk'),
            SpecialAmount:this.num(item, 'SpecialAmount'),
            NetAmount:this.num(item, 'NetAmount'),
            FractionalShare:this.num(item, 'FractionalShare'),
            LineTotal:this.num(item, 'LineTotal'),
            VatRate:this.num(item, 'VatRate'),
            VatInside:this.num(item, 'VatInside'),
            VatOnTop:this.num(item, 'VatOnTop'),
            BaseVat:this.num(item, 'BaseVat'),
            CostAmount:this.num(item, 'CostAmount'),
            PriceAdjustmentShare:this.num(item, 'PriceAdjustmentShare'),
            NetExclVat:this.num(item, 'NetExclVat'),
            BelowCost:this.bool(item, 'BelowCost'),
            BelowCostMessage:this.text(item, 'BelowCostMessage'),
            StockShort:this.bool(item, 'StockShort'),
            OnHand:this.num(item, 'OnHand'),
            UnallocatedQuantity:this.num(item, 'UnallocatedQuantity'),
            ReturnedQuantity:this.num(item, 'ReturnedQuantity'),
            Allocations:this.list(item, 'Allocations').map(x => this.normalizeAllocation(x)),
            MotorBikeUnitId:this.num(item, 'MotorBikeUnitId') || null,
            ChassisNo:this.text(item, 'ChassisNo'),
            EngineNo:this.text(item, 'EngineNo'),
            IsElectric:this.bool(item, 'IsElectric'),
            ColorName:this.text(item, 'ColorName'),
            ManufactureYear:this.num(item, 'ManufactureYear') || null,
            CkdStatus:this.text(item, 'CkdStatus'),
            GiftHold:this.text(item, 'GiftHold'),
            MembershipCardId:this.num(item, 'MembershipCardId') || null,
            MembershipFee:this.num(item, 'MembershipFee'),
            DeliveryStatus:this.text(item, 'DeliveryStatus'),
            DeliveredDate:this.text(item, 'DeliveredDate'),
            IsRegistered:this.bool(item, 'IsRegistered', false)
        };
    }


    private normalizeMembership
    (
        item:
            any
    ):
        SalesInvoiceMembership | null
    {
        if
        (
            item == null
            ||
            !(this.num(item, 'MembershipId') > 0)
        )
        {
            return null;
        }

        return {
            MembershipId:this.num(item, 'MembershipId'),
            MembershipNo:this.text(item, 'MembershipNo'),
            CardName:this.text(item, 'CardName'),
            SpDiscountPercent:this.num(item, 'SpDiscountPercent'),
            DiscountLedgerCode:this.text(item, 'DiscountLedgerCode'),
            ExpiryDate:this.date(item, 'ExpiryDate')
        };
    }


    // A saved Payment Desk row (= the Receipt Voucher debit row);
    // saved rows load as verified (as on the RV page)
    normalizePayment
    (
        item:
            any
    ):
        VoucherDebitLine
    {
        return {
            Mode:(this.text(item, 'Mode') || 'Cash') as PaymentMode,
            LedgerType:this.text(item, 'LedgerType'),
            SubGroupCode:this.text(item, 'SubGroupCode'),
            SubGroupName:this.text(item, 'SubGroupName'),
            LedgerCode:this.text(item, 'LedgerCode'),
            LedgerName:this.text(item, 'LedgerName'),
            AccountId:this.num(item, 'AccountId'),
            Amount:this.num(item, 'Amount'),
            ShortNotes:this.text(item, 'ShortNotes'),
            ChargePercent:this.num(item, 'ChargePercent'),
            ChargeAmount:this.num(item, 'ChargeAmount'),
            ChargeBorneBy:this.text(item, 'ChargeBorneBy') as ChargeBorneBy | '',
            CardSetupId:this.num(item, 'CardSetupId'),
            CardName:this.text(item, 'CardName'),
            TransactionRef:this.text(item, 'TransactionRef'),
            TenureMonths:this.num(item, 'TenureMonths'),
            InterestPercent:this.num(item, 'InterestPercent'),
            InterestAmount:this.num(item, 'InterestAmount'),
            TotalCharged:this.num(item, 'TotalCharged'),
            CustomerChargeAmount:this.num(item, 'CustomerChargeAmount'),
            CustomerInterestAmount:this.num(item, 'CustomerInterestAmount'),
            EmiSchemeCode:this.text(item, 'EmiSchemeCode'),
            EmiClaimChargeAmount:this.num(item, 'EmiClaimChargeAmount'),
            EmiClaimInterestAmount:this.num(item, 'EmiClaimInterestAmount'),
            EmiClaimLedgerCode:this.text(item, 'EmiClaimLedgerCode'),
            EmiDeductionAmount:this.num(item, 'EmiDeductionAmount'),
            EmiSchemeTenureMonths:this.num(item, 'EmiSchemeTenureMonths'),
            EmiSchemeInterestAmount:this.num(item, 'EmiSchemeInterestAmount'),
            CheckNo:this.text(item, 'CheckNo'),
            CheckDate:this.date(item, 'CheckDate'),
            CheckBank:this.text(item, 'CheckBank'),
            PayeeName:'',
            PayeeAccount:'',
            CheckStatus:this.text(item, 'CheckStatus'),
            ClearedVoucherNo:this.text(item, 'ClearedVoucherNo'),
            Verified:true
        };
    }


    normalize
    (
        item:
            any
    ):
        SalesInvoice
    {
        return {
            SalesInvoiceId:this.num(item, 'SalesInvoiceId'),
            PublicId:this.text(item, 'PublicId'),
            PageType:this.text(item, 'PageType'),
            InvoiceNo:this.text(item, 'InvoiceNo'),
            InvoiceDate:this.date(item, 'InvoiceDate'),
            BranchId:this.num(item, 'BranchId'),
            BranchCode:this.text(item, 'BranchCode'),
            BranchName:this.text(item, 'BranchName'),
            FinancialYearId:this.num(item, 'FinancialYearId'),
            WarehouseId:this.num(item, 'WarehouseId'),
            WarehouseName:this.text(item, 'WarehouseName'),
            SalesPersonId:this.optionalId(item, 'SalesPersonId'),
            SalesPersonName:this.text(item, 'SalesPersonName'),
            CustomerId:this.num(item, 'CustomerId'),
            CustomerCode:this.text(item, 'CustomerCode'),
            CustomerName:this.text(item, 'CustomerName'),
            CustomerPhone:this.text(item, 'CustomerPhone'),
            CustomerAddress:this.text(item, 'CustomerAddress'),
            CustomerType:this.text(item, 'CustomerType'),
            CustomerIsWalkIn:this.bool(item, 'CustomerIsWalkIn'),
            CustomerTag:this.text(item, 'CustomerTag'),
            SaleType:this.text(item, 'SaleType'),
            PaymentTerm:this.text(item, 'PaymentTerm'),
            EmiAccountCode:this.text(item, 'EmiAccountCode'),
            EmiAccountName:this.text(item, 'EmiAccountName'),
            EmiType:this.text(item, 'EmiType'),
            EmiPlanCode:this.text(item, 'EmiPlanCode'),
            EmiMonths:this.num(item, 'EmiMonths'),
            EmiRegistrationIn:this.text(item, 'EmiRegistrationIn'),
            CreditAmount:this.num(item, 'CreditAmount'),
            ReceivableLedgerCode:this.text(item, 'ReceivableLedgerCode'),
            MembershipId:this.optionalId(item, 'MembershipId'),
            MembershipNo:this.text(item, 'MembershipNo'),
            MembershipCardName:this.text(item, 'MembershipCardName'),
            MembershipDiscountPercent:this.num(item, 'MembershipDiscountPercent'),
            VatApplicable:this.bool(item, 'VatApplicable', true),
            ShowVatOnPrint:this.bool(item, 'ShowVatOnPrint', true),
            InvoiceSpecialType:this.specialType(this.text(item, 'InvoiceSpecialType')),
            InvoiceSpecialValue:this.num(item, 'InvoiceSpecialValue'),
            TotalQuantity:this.num(item, 'TotalQuantity'),
            GrossAmount:this.num(item, 'GrossAmount'),
            CampaignDiscount:this.num(item, 'CampaignDiscount'),
            MembershipDiscount:this.num(item, 'MembershipDiscount'),
            CampaignMembershipDiscount:this.num(item, 'CampaignMembershipDiscount'),
            SpecialDiscount:this.num(item, 'SpecialDiscount'),
            FractionalDiscount:this.num(item, 'FractionalDiscount'),
            InvoiceTotal:this.num(item, 'InvoiceTotal'),
            TotalVatInside:this.num(item, 'TotalVatInside'),
            TotalBaseVat:this.num(item, 'TotalBaseVat'),
            CostAmount:this.num(item, 'CostAmount'),
            PaidAmount:this.num(item, 'PaidAmount'),
            DueAmount:this.num(item, 'DueAmount'),
            ReturnAdjusted:this.num(item, 'ReturnAdjusted'),
            ReturnNos:this.text(item, 'ReturnNos'),
            RegistrationDue:this.num(item, 'RegistrationDue'),
            CheckInHand:this.num(item, 'CheckInHand'),
            CheckNote:this.text(item, 'CheckNote'),
            CheckCharge:this.num(item, 'CheckCharge'),

            ReturnState:this.text(item, 'ReturnState'),
            Narration:this.text(item, 'Narration'),
            Status:this.text(item, 'Status') || 'Draft',
            JournalNo:this.text(item, 'JournalNo'),
            ReceiptVoucherId:this.optionalId(item, 'ReceiptVoucherId'),
            ReceiptVoucherNo:this.text(item, 'ReceiptVoucherNo'),
            CancelReason:this.text(item, 'CancelReason'),
            CreatedBy:this.num(item, 'CreatedBy'),
            CreatedByName:this.text(item, 'CreatedByName'),
            CreatedDate:this.text(item, 'CreatedDate'),
            ModifiedBy:this.optionalId(item, 'ModifiedBy'),
            ModifiedDate:this.text(item, 'ModifiedDate'),
            ApprovedBy:this.optionalId(item, 'ApprovedBy'),
            ApprovedByName:this.text(item, 'ApprovedByName'),
            ApprovedDate:this.text(item, 'ApprovedDate'),
            PostedBy:this.optionalId(item, 'PostedBy'),
            PostedByName:this.text(item, 'PostedByName'),
            PostedDate:this.text(item, 'PostedDate'),
            CancelledBy:this.optionalId(item, 'CancelledBy'),
            CancelledByName:this.text(item, 'CancelledByName'),
            CancelledDate:this.text(item, 'CancelledDate'),
            Lines:this.list(item, 'Lines').map(x => this.normalizeLine(x)),
            Payments:this.list(item, 'Payments').map(x => this.normalizePayment(x)),
            RegistrationTypeId:this.optionalId(item, 'RegistrationTypeId'),
            RegistrationTypeName:this.text(item, 'RegistrationTypeName'),
            RegistrationAmount:this.num(item, 'RegistrationAmount'),
            RegistrationPartialAmount:this.num(item, 'RegistrationPartialAmount'),
            RegistrationCount:this.num(item, 'RegistrationCount'),
            RegistrationTotal:this.num(item, 'RegistrationTotal'),
            MembershipFeeTotal:this.num(item, 'MembershipFeeTotal'),
            RegistrationCommission:this.num(item, 'RegistrationCommission'),
            RegistrationStatus:this.text(item, 'RegistrationStatus'),
            RegistrationReversalNo:this.text(item, 'RegistrationReversalNo'),
            RegistrationReversedDate:this.text(item, 'RegistrationReversedDate'),
            RegistrationReverseReason:this.text(item, 'RegistrationReverseReason'),
            BookingId:this.optionalId(item, 'BookingId'),
            BookingIds:
                ((item?.BookingIds ?? item?.bookingIds ?? []) as any[])
                    .map(x => Number(x))
                    .filter(x => x > 0),
            BookingNo:this.text(item, 'BookingNo'),
            BookingAdvance:this.num(item, 'BookingAdvance'),
            SalesEnquiryId:this.optionalId(item, 'SalesEnquiryId'),
            SalesEnquiryNo:this.text(item, 'SalesEnquiryNo'),
            ExchangePurchaseId:this.optionalId(item, 'ExchangePurchaseId'),
            ExchangePurchaseNo:this.text(item, 'ExchangePurchaseNo'),
            ExchangeAmount:this.num(item, 'ExchangeAmount'),
            QuotationId:this.optionalId(item, 'QuotationId'),
            QuotationNo:this.text(item, 'QuotationNo')
        };
    }


    private normalizeListItem
    (
        item:
            any
    ):
        SalesInvoiceListItem
    {
        return {
            SalesInvoiceId:this.num(item, 'SalesInvoiceId'),
            PublicId:this.text(item, 'PublicId'),
            PageType:this.text(item, 'PageType'),
            InvoiceNo:this.text(item, 'InvoiceNo'),
            InvoiceDate:this.date(item, 'InvoiceDate'),
            BranchName:this.text(item, 'BranchName'),
            WarehouseName:this.text(item, 'WarehouseName'),
            CustomerCode:this.text(item, 'CustomerCode'),
            CustomerName:this.text(item, 'CustomerName'),
            CustomerPhone:this.text(item, 'CustomerPhone'),
            CustomerTag:this.text(item, 'CustomerTag'),
            SaleType:this.text(item, 'SaleType'),
            // the list's sale type tag (Cash / Credit / CC EMI / IH EMI)
            PaymentTerm:this.text(item, 'PaymentTerm'),
            EmiType:this.text(item, 'EmiType'),
            LineCount:this.num(item, 'LineCount'),
            InvoiceTotal:this.num(item, 'InvoiceTotal'),
            PaidAmount:this.num(item, 'PaidAmount'),
            DueAmount:this.num(item, 'DueAmount'),
            ReturnAdjusted:this.num(item, 'ReturnAdjusted'),
            BookingAdvance:this.num(item, 'BookingAdvance'),
            ExchangeAmount:this.num(item, 'ExchangeAmount'),
            ReturnState:this.text(item, 'ReturnState'),
            Status:this.text(item, 'Status') || 'Draft',
            RegistrationCollection:this.text(item, 'RegistrationCollection'),
            RegistrationDue:this.num(item, 'RegistrationDue'),
            CheckInHand:this.num(item, 'CheckInHand'),
            CheckNote:this.text(item, 'CheckNote'),
            CheckCharge:this.num(item, 'CheckCharge'),
            RegistrationNote:this.text(item, 'RegistrationNote'),
            BikeCount:this.num(item, 'BikeCount'),
            DeliveryPending:this.num(item, 'DeliveryPending'),
            ProductText:this.text(item, 'ProductText'),
            CreatedDate:this.text(item, 'CreatedDate')
        };
    }


    private normalizeSwitches
    (
        item:
            any
    ):
        SalesInvoiceSwitches
    {
        // A missing switch = its default (SPEC)
        return {
            PostOnApproval:this.bool(item, 'PostOnApproval', false),
            AllowCreditSale:this.bool(item, 'AllowCreditSale', false),
            EnforceCreditLimit:this.bool(item, 'EnforceCreditLimit', true),
            AllowEditCreditLimit:this.bool(item, 'AllowEditCreditLimit'),
            MaxCreditLimit:this.num(item, 'MaxCreditLimit') > 0 ? this.num(item, 'MaxCreditLimit') : null,
            AllowPriceEdit:this.bool(item, 'AllowPriceEdit', false),
            MaxPriceEditPercent:this.optionalNum(item, 'MaxPriceEditPercent'),
            AllowDiscount:this.bool(item, 'AllowDiscount', false),
            MaxDiscountPercent:this.optionalNum(item, 'MaxDiscountPercent'),
            MaxDiscountTk:this.optionalNum(item, 'MaxDiscountTk'),
            BlockSaleBelowCost:this.bool(item, 'BlockSaleBelowCost', true),
            AllowSaleWithoutStock:this.bool(item, 'AllowSaleWithoutStock', false),
            BackDatedSales:this.bool(item, 'BackDatedSales', false),
            AllowCancelPosted:this.bool(item, 'AllowCancelPosted', false),
            CancelWithinDays:this.optionalNum(item, 'CancelWithinDays'),
            PrintAfterPosting:this.bool(item, 'PrintAfterPosting', true),
            AllowWalkInCustomers:this.bool(item, 'AllowWalkInCustomers', true),
            StopSaleOnDue:this.bool(item, 'StopSaleOnDue', false),
            SellAtBatchMrp:this.bool(item, 'SellAtBatchMrp', true),
            AllowFractionalDiscount:this.bool(item, 'AllowFractionalDiscount', true),
            MaxFractionalDiscount:this.optionalNum(item, 'MaxFractionalDiscount'),
            DefaultFractionalDiscount:this.optionalNum(item, 'DefaultFractionalDiscount'),
            AllowCorporateSale:this.bool(item, 'AllowCorporateSale', false),
            CorporateSaleFrom:this.text(item, 'CorporateSaleFrom').substring(0, 10),
            CorporateSaleUntil:this.text(item, 'CorporateSaleUntil').substring(0, 10),
            AllowRegistration:this.bool(item, 'AllowRegistration', false),
            AllowCreditCardEmi:this.bool(item, 'AllowCreditCardEmi', false),
            AllowInHouseEmi:this.bool(item, 'AllowInHouseEmi', false)
        };
    }


    private normalizeDefaults
    (
        item:
            any
    ):
        SalesInvoiceDefaults
    {
        const branch =
            this.pick(item, 'Branch');

        const switches =
            this.normalizeSwitches(
                this.pick(item, 'Switches')
            );

        return {
            PageType:this.text(item, 'PageType'),
            NextNumberPreview:this.text(item, 'NextNumberPreview'),
            Today:this.date(item, 'Today'),
            InvoiceDate:this.date(item, 'InvoiceDate'),
            Message:this.text(item, 'Message'),
            Branch:
            {
                BranchId:this.num(branch, 'BranchId'),
                BranchCode:this.text(branch, 'BranchCode'),
                BranchName:this.text(branch, 'BranchName')
            },
            FinancialYearId:this.num(item, 'FinancialYearId'),
            FinancialYearName:this.text(item, 'FinancialYearName'),
            FinancialYearCode:this.text(item, 'FinancialYearCode'),
            Warehouses:
                this.list(item, 'Warehouses').map
                (
                    row =>
                    ({
                        WarehouseId:this.num(row, 'WarehouseId'),
                        WarehouseCode:this.text(row, 'WarehouseCode'),
                        WarehouseName:this.text(row, 'WarehouseName'),
                        IsDefault:this.bool(row, 'IsDefault'),
                        HasStock:this.bool(row, 'HasStock', true)
                    })
                ),
            DefaultWarehouseId:this.optionalId(item, 'DefaultWarehouseId'),
            BusinessLine:this.text(item, 'BusinessLine'),
            UserAllottedToBranch:this.bool(item, 'UserAllottedToBranch'),
            BranchRunsLine:this.bool(item, 'BranchRunsLine'),
            BranchLineMessage:this.text(item, 'BranchLineMessage'),
            SalesPersons:
                this.list(item, 'SalesPersons').map
                (
                    row =>
                    ({
                        UserProfileId:this.num(row, 'UserProfileId'),
                        DisplayName:this.text(row, 'DisplayName'),
                        UserName:this.text(row, 'UserName')
                    })
                ),
            DefaultSalesPersonId:this.num(item, 'DefaultSalesPersonId'),
            Categories:
                this.list(item, 'Categories').map(row => this.normalizeCategory(row)),
            SubCategories:
                this.list(item, 'SubCategories').map(row => this.normalizeCategory(row)),
            Switches:switches,
            CanGiveSpecialDiscount:this.bool(item, 'CanGiveSpecialDiscount'),
            CanApprove:this.bool(item, 'CanApprove'),
            CanReturn:this.bool(item, 'CanReturn'),
            CanPost:this.bool(item, 'CanPost'),
            CanCancel:this.bool(item, 'CanCancel'),
            CanPrint:this.bool(item, 'CanPrint'),
            CanCreditSale:this.bool(item, 'CanCreditSale'),
            CanEditCreditLimit:this.bool(item, 'CanEditCreditLimit'),
            CanEmiSale:this.bool(item, 'CanEmiSale'),
            EmiAvailable:this.bool(item, 'EmiAvailable'),
            VatApplicable:this.bool(item, 'VatApplicable', true),
            VatApplicableSince:this.date(item, 'VatApplicableSince'),
            // Top level first; the switch block as a fallback
            MaxPriceEditPercent:this.optionalNum(item, 'MaxPriceEditPercent') ?? switches.MaxPriceEditPercent,
            MaxDiscountPercent:this.optionalNum(item, 'MaxDiscountPercent') ?? switches.MaxDiscountPercent,
            MaxDiscountTk:this.optionalNum(item, 'MaxDiscountTk') ?? switches.MaxDiscountTk,
            RegistrationOptions:
                this.list(item, 'RegistrationOptions').map
                (
                    row =>
                    ({
                        RegistrationTypeId:this.num(row, 'RegistrationTypeId'),
                        Code:this.text(row, 'Code'),
                        Name:this.text(row, 'Name'),
                        VehiclePower:this.text(row, 'VehiclePower'),
                        IsDefault:this.bool(row, 'IsDefault'),
                        HasRates:this.bool(row, 'HasRates', true),
                        Minimum:this.num(row, 'Minimum'),
                        Maximum:this.num(row, 'Maximum')
                    })
                ),
            CanReverseRegistration:this.bool(item, 'CanReverseRegistration')
        };
    }


    normalizeCustomer
    (
        item:
            any
    ):
        SalesInvoiceCustomer
    {
        const walkIn =
            this.bool(item, 'IsWalkIn');

        const type =
            this.text(item, 'CustomerType');

        return {
            Found:this.bool(item, 'Found', this.num(item, 'CustomerId') > 0),
            CustomerId:this.num(item, 'CustomerId'),
            CustomerCode:this.text(item, 'CustomerCode'),
            DisplayName:this.text(item, 'DisplayName'),
            Name:this.text(item, 'Name'),
            Phone:this.text(item, 'Phone'),
            Address:this.text(item, 'Address'),
            CustomerType:type,
            IsWalkIn:walkIn,
            CustomerTag:this.text(item, 'CustomerTag') || (walkIn ? 'Walk-in' : type),
            IsCorporate:this.bool(item, 'IsCorporate', false),
            IsActive:this.bool(item, 'IsActive', true),
            ReceivableLedgerCode:this.text(item, 'ReceivableLedgerCode'),
            Balance:this.num(item, 'Balance'),
            BalanceSide:this.text(item, 'BalanceSide'),
            CreditLimit:this.num(item, 'CreditLimit'),
            StopSaleOnDue:this.bool(item, 'StopSaleOnDue'),
            Membership:this.normalizeMembership(this.pick(item, 'Membership')),
            CanAddWalkIn:this.bool(item, 'CanAddWalkIn'),
            Message:this.text(item, 'Message')
        };
    }


    private normalizeProduct
    (
        item:
            any
    ):
        SalesInvoiceProduct
    {
        return {
            ProductId:this.num(item, 'ProductId'),
            ProductCode:this.text(item, 'ProductCode'),
            PartNumber:this.text(item, 'PartNumber'),
            PartName:this.text(item, 'PartName'),
            ProductName:this.text(item, 'ProductName'),
            ProductType:this.text(item, 'ProductType'),
            Unit:this.text(item, 'Unit'),
            OnHand:this.num(item, 'OnHand'),
            Mrp:this.num(item, 'Mrp'),
            LatestMrp:this.num(item, 'LatestMrp'),
            UnpricedOnHand:this.num(item, 'UnpricedOnHand'),
            GiftOnly:this.bool(item, 'GiftOnly'),
            HasMixedMrp:this.bool(item, 'HasMixedMrp'),
            MrpCount:this.num(item, 'MrpCount'),
            ScannedBatchId:this.optionalId(item, 'ScannedBatchId'),
            IsActive:this.bool(item, 'IsActive', true),
            ProductCategoryId:this.num(item, 'ProductCategoryId'),
            ProductSubCategoryId:this.num(item, 'ProductSubCategoryId'),
            ImageUrl:this.imageUrl(this.text(item, 'ImagePath'))
        };
    }


    private normalizeEmi
    (
        item:
            any
    ):
        SalesInvoiceEmiScheme | null
    {
        if (!item)
        {
            return null;
        }

        return {
            DeductionAmount:this.num(item, 'DeductionAmount'),
            CustomerAmount:this.num(item, 'CustomerAmount'),
            CompanyAmount:this.num(item, 'CompanyAmount'),
            SchemeCode:this.text(item, 'SchemeCode'),
            BrandName:this.text(item, 'BrandName'),
            ClaimChargeAmount:this.num(item, 'ClaimChargeAmount'),
            ClaimInterestAmount:this.num(item, 'ClaimInterestAmount'),
            ClaimAmount:this.num(item, 'ClaimAmount'),
            BankAmount:this.num(item, 'BankAmount'),
            Note:this.text(item, 'Note'),
            SchemeTenureMonths:this.num(item, 'SchemeTenureMonths'),
            SchemeInterestAmount:this.num(item, 'SchemeInterestAmount'),
            ExtraInterestAmount:this.num(item, 'ExtraInterestAmount'),
            Schemes:
                (this.pick(item, 'Schemes') as any[] ?? []).map(
                    (scheme: any) =>
                    ({
                        SchemeCode:this.text(scheme, 'SchemeCode'),
                        TenureMonths:this.num(scheme, 'TenureMonths'),
                        BankInterestPercent:this.num(scheme, 'BankInterestPercent'),
                        Label:this.text(scheme, 'Label'),
                        SwapBasis:this.text(scheme, 'SwapBasis'),
                        SwapValue:this.num(scheme, 'SwapValue'),
                        SwapCap:this.pick(scheme, 'SwapCap') == null ? null : this.num(scheme, 'SwapCap'),
                        EmiBasis:this.text(scheme, 'EmiBasis'),
                        EmiValue:this.num(scheme, 'EmiValue'),
                        EmiCap:this.pick(scheme, 'EmiCap') == null ? null : this.num(scheme, 'EmiCap'),
                        TotalCap:this.pick(scheme, 'TotalCap') == null ? null : this.num(scheme, 'TotalCap')
                    }))
        };
    }


    private normalizeQuote
    (
        item:
            any
    ):
        SalesInvoiceQuote
    {
        const errors =
            this.strings(item, 'Errors');

        return {
            Lines:this.list(item, 'Lines').map(x => this.normalizeLine(x)),
            TotalQuantity:this.num(item, 'TotalQuantity'),
            GrossAmount:this.num(item, 'GrossAmount'),
            CampaignDiscount:this.num(item, 'CampaignDiscount'),
            MembershipDiscount:this.num(item, 'MembershipDiscount'),
            CampaignMembershipDiscount:this.num(item, 'CampaignMembershipDiscount'),
            SpecialDiscount:this.num(item, 'SpecialDiscount'),
            FractionalDiscount:this.num(item, 'FractionalDiscount'),
            InvoiceTotal:this.num(item, 'InvoiceTotal'),
            TotalVatInside:this.num(item, 'TotalVatInside'),
            TotalBaseVat:this.num(item, 'TotalBaseVat'),
            CostAmount:this.num(item, 'CostAmount'),
            PaidAmount:this.num(item, 'PaidAmount'),
            DueAmount:this.num(item, 'DueAmount'),
            VatApplicable:this.bool(item, 'VatApplicable', true),
            Membership:this.normalizeMembership(this.pick(item, 'Membership')),
            CustomerBalance:this.num(item, 'CustomerBalance'),
            CreditLimit:this.num(item, 'CreditLimit'),
            Emi:this.normalizeEmi(this.pick(item, 'Emi')),
            Warnings:this.strings(item, 'Warnings'),
            Errors:errors,
            CanSave:this.bool(item, 'CanSave', errors.length === 0),
            BikePowers:this.list(item, 'BikePowers').map(x => String(x ?? '')),
            RegistrationTypeName:this.text(item, 'RegistrationTypeName'),
            RegistrationAmount:this.num(item, 'RegistrationAmount'),
            RegistrationPartialAmount:this.num(item, 'RegistrationPartialAmount'),
            RegistrationCount:this.num(item, 'RegistrationCount'),
            RegistrationTotal:this.num(item, 'RegistrationTotal'),
            MembershipFeeTotal:this.num(item, 'MembershipFeeTotal'),
            BookingNo:this.text(item, 'BookingNo'),
            BookingAdvance:this.num(item, 'BookingAdvance'),
            ExchangePurchaseNo:this.text(item, 'ExchangePurchaseNo'),
            ExchangeAmount:this.num(item, 'ExchangeAmount')
        };
    }


    private normalizeSaved
    (
        item:
            any
    ):
        SalesInvoiceSaved
    {
        return {
            SalesInvoiceId:this.num(item, 'SalesInvoiceId'),
            PublicId:this.text(item, 'PublicId'),
            InvoiceNo:this.text(item, 'InvoiceNo'),
            Status:this.text(item, 'Status'),
            Posted:this.bool(item, 'Posted', this.text(item, 'Status') === 'Posted'),
            ReceiptVoucherNo:this.text(item, 'ReceiptVoucherNo'),
            Warnings:this.strings(item, 'Warnings')
        };
    }


    //===========================================================
    // Read
    //===========================================================

    // status : Draft / Approved / Posted / Cancelled; '' = all
    getAll
    (
        status:
            string =
            ''
    ):
        Observable<SalesInvoiceListItem[]>
    {
        const params:
            Record<string, string> =
            {};

        if
        (
            status
            &&
            status !== 'All'
        )
        {
            params['status'] =
                status;
        }

        return this.http
            .get<any[]>(
                this.apiUrl,
                { params }
            )
            .pipe(
                map(response => (Array.isArray(response) ? response : []).map(item => this.normalizeListItem(item)))
            );
    }


    // One page of the list plus the tab counts (server paging)
    getPaged
    (
        query:
            PagedQuery & { tab?:string; from?:string; to?:string }
    ):
        Observable<PagedResult<SalesInvoiceListItem> & { dueTotal:number; registrationDueTotal:number }>

    {
        return this.http
            .get<any>(`${this.apiUrl}/paged`, { params:toPagedParams({ ...query }) })
            .pipe(
                map
                (
                    raw =>
                    ({
                        ...toPagedResult(raw, item => this.normalizeListItem(item)),
                        // Due of the posted invoices that match
                        dueTotal:Number(raw?.DueTotal ?? raw?.dueTotal ?? 0) || 0,
                        // MB : registration fees still to collect (not in the due)
                        registrationDueTotal:Number(raw?.RegistrationDueTotal ?? raw?.registrationDueTotal ?? 0) || 0

                    })
                )
            );
    }


    getById
    (
        id:
            string
    ):
        Observable<SalesInvoice>
    {
        return this.http
            .get<any>(`${this.apiUrl}/${id}`)
            .pipe(
                map(item => this.normalize(item))
            );
    }


    // date : yyyy-MM-dd ('' = today)
    getDefaults
    (
        date:
            string =
            ''
    ):
        Observable<SalesInvoiceDefaults>
    {
        const params:
            Record<string, string> =
            {};

        if
        (
            date
        )
        {
            params['date'] =
                date;
        }

        return this.http
            .get<any>(
                `${this.apiUrl}/defaults`,
                { params }
            )
            .pipe(
                map(item => this.normalizeDefaults(item))
            );
    }


    private normalizeCategory
    (
        row:
            any
    ):
        SalesInvoiceCategory
    {
        return {
            Id:this.num(row, 'Id'),
            ParentId:this.num(row, 'ParentId'),
            Code:this.text(row, 'Code'),
            Name:this.text(row, 'Name')
        };
    }


    // MB : the bikes in stock in the warehouse (oldest first); the
    // invoice's own bikes are not shown as taken
    // MB : the bike's warranty (Warranty Management) on the date;
    // null = no policy
    getWarranty
    (
        productId:
            number,
        date:
            string
    ):
        Observable<SalesInvoiceWarranty | null>
    {
        const params:
            Record<string, string> =
            { productId:String(productId) };

        if (date)
        {
            params['date'] = date;
        }

        return this.http
            .get<any>(`${this.apiUrl}/warranty`, { params })
            .pipe(
                map
                (
                    x =>
                        !x
                            ? null
                            : ({
                                ProductId:this.num(x, 'ProductId'),
                                BrandName:this.text(x, 'BrandName'),
                                PolicyCode:this.text(x, 'PolicyCode'),
                                PolicyName:this.text(x, 'PolicyName'),
                                ModelPolicy:this.bool(x, 'ModelPolicy'),
                                EffectiveFrom:this.text(x, 'EffectiveFrom'),
                                EffectiveTo:this.text(x, 'EffectiveTo'),
                                PeriodValue:this.num(x, 'PeriodValue'),
                                PeriodUnit:this.text(x, 'PeriodUnit'),
                                KmLimit:this.num(x, 'KmLimit') || null,
                                Terms:this.text(x, 'Terms'),
                                Exclusions:this.text(x, 'Exclusions'),
                                Parts:
                                    ((this.pick(x, 'Parts') ?? []) as any[]).map
                                    (
                                        p =>
                                        ({
                                            PartName:this.text(p, 'PartName'),
                                            PeriodValue:this.num(p, 'PeriodValue'),
                                            PeriodUnit:this.text(p, 'PeriodUnit'),
                                            KmLimit:this.num(p, 'KmLimit') || null,
                                            Notes:this.text(p, 'Notes')
                                        })
                                    )
                            })
                )
            );
    }

    // MB : the free accessories that go with the bikes on the
    // invoice (schemes valid on the date) + the branch's stock
    getBikeGifts
    (
        warehouseId:
            number,
        productIds:
            number[],
        date:
            string,
        invoiceId:
            number
    ):
        Observable<SalesInvoiceBikeGift[]>
    {
        return this.http
            .get<any[]>(
                `${this.apiUrl}/bike-gifts`,
                {
                    params:
                    {
                        warehouseId:String(warehouseId),
                        productIds:productIds.join(','),
                        date:date || '',
                        invoiceId:String(invoiceId || 0)
                    }
                }
            )
            .pipe(
                map
                (
                    response =>
                        (Array.isArray(response) ? response : []).map
                        (
                            x =>
                            ({
                                ProductId:this.num(x, 'ProductId'),
                                SalesInvoiceLineId:this.num(x, 'SalesInvoiceLineId'),
                                SchemeCode:this.text(x, 'SchemeCode'),
                                SchemeKind:this.text(x, 'SchemeKind'),
                                AccessoryId:this.num(x, 'AccessoryId'),
                                ProductCode:this.text(x, 'ProductCode'),
                                AccessoryName:this.text(x, 'AccessoryName'),
                                Quantity:this.num(x, 'Quantity'),
                                OnHand:this.num(x, 'OnHand'),
                                Status:this.text(x, 'Status')
                            })
                        )
                )
            );
    }

    // MB : every active bike (model and colour) : the Motor Bike
    // Shelf shows the ones out of stock too
    // MB : Membership Card On Bike Sale (switch 0122) - is it ON,
    // and the cards the salesman may offer
    // Sales Invoices - MB : the service schedule of each bike sold on
    // the invoice (owner 2026-12-05 : printed with the invoice)
    getServiceSchedules
    (
        invoiceId:
            number
    ):
        Observable<import('./sales-invoice.model').SalesInvoiceServiceSchedule[]>
    {
        return this.http
            .get<any[]>(`${this.apiUrl}/service-schedule`, { params:{ invoiceId:String(invoiceId || 0) } })
            .pipe(
                map
                (
                    response =>
                        (response ?? []).map
                        (
                            x =>
                            ({
                                ChassisNo:this.text(x, 'ChassisNo'),
                                EngineNo:this.text(x, 'EngineNo'),
                                ModelName:this.text(x, 'ModelName'),
                                BrandName:this.text(x, 'BrandName'),
                                ColorName:this.text(x, 'ColorName'),
                                PolicyCode:this.text(x, 'PolicyCode'),
                                SaleDate:this.text(x, 'SaleDate').substring(0, 10),
                                Rows:
                                    ((x?.Rows ?? x?.rows ?? []) as any[]).map
                                    (
                                        r =>
                                        ({
                                            SequenceNo:this.num(r, 'SequenceNo'),
                                            ServiceName:this.text(r, 'ServiceName'),
                                            ServiceType:this.text(r, 'ServiceType'),
                                            DueDate:this.text(r, 'DueDate').substring(0, 10),
                                            LastDate:this.text(r, 'LastDate').substring(0, 10),
                                            GraceDays:this.num(r, 'GraceDays'),
                                            Status:this.text(r, 'Status')
                                        })
                                    )
                            })
                        )
                )
            );
    }

    // Sales Invoices - MB : the memberships given with the bikes of
    // the invoice (their public ids), for the certificate print
    getMembershipIds
    (
        invoiceId:
            number
    ):
        Observable<string[]>
    {
        return this.http
            .get<any[]>(`${this.apiUrl}/memberships`, { params:{ invoiceId:String(invoiceId || 0) } })
            .pipe(
                map
                (
                    response =>
                        (Array.isArray(response) ? response : [])
                            .map(x => String(x ?? '').trim())
                            .filter(x => !!x)
                )
            );
    }

    getMembershipCards():
        Observable<import('./sales-invoice.model').SalesInvoiceMembershipCards>
    {
        return this.http
            .get<any>(`${this.apiUrl}/membership-cards`)
            .pipe(
                map
                (
                    response =>
                    ({
                        On:!!(response?.On ?? response?.on),
                        Cards:
                            ((response?.Cards ?? response?.cards ?? []) as any[]).map
                            (
                                x =>
                                ({
                                    MembershipCardId:this.num(x, 'MembershipCardId'),
                                    CardCode:this.text(x, 'CardCode'),
                                    CardName:this.text(x, 'CardName'),
                                    IsComplimentary:this.bool(x, 'IsComplimentary'),
                                    FeeAmount:this.num(x, 'FeeAmount'),
                                    ValidityMonths:this.num(x, 'ValidityMonths'),
                                    FreeServiceCount:this.num(x, 'FreeServiceCount'),
                                    CardDesign:this.text(x, 'CardDesign'),
                                    CardRank:this.num(x, 'CardRank'),
                                    RenewalFee:this.num(x, 'RenewalFee'),
                                    ServiceInterval:this.num(x, 'ServiceInterval'),
                                    ServiceIntervalUnit:this.text(x, 'ServiceIntervalUnit'),
                                    SparePartsDiscountPercent:this.num(x, 'SparePartsDiscountPercent'),
                                    LubricantDiscountPercent:this.num(x, 'LubricantDiscountPercent'),
                                    AccessoriesDiscountPercent:this.num(x, 'AccessoriesDiscountPercent'),
                                    ServiceChargeDiscountPercent:this.num(x, 'ServiceChargeDiscountPercent')
                                })
                            )
                    })
                )
            );
    }

    // MB : Enquiry Driven Customer Setup - is it ON, and the open
    // Sales Enquiries (the invoice's own one stays in the list)
    getEnquiryLink
    (
        invoiceId:
            number
    ):
        Observable<import('./sales-invoice.model').SalesInvoiceEnquiryLink>
    {
        return this.http
            .get<any>(`${this.apiUrl}/enquiry-link`, { params:{ invoiceId:String(invoiceId || 0) } })
            .pipe(
                map
                (
                    response =>
                    ({
                        Driven:!!(response?.Driven ?? response?.driven),
                        Enquiries:
                            ((response?.Enquiries ?? response?.enquiries ?? []) as any[]).map
                            (
                                x =>
                                ({
                                    SalesEnquiryId:this.num(x, 'SalesEnquiryId'),
                                    EnquiryNo:this.text(x, 'EnquiryNo'),
                                    EnquiryDate:this.text(x, 'EnquiryDate'),
                                    BranchName:this.text(x, 'BranchName'),
                                    EnquirerName:this.text(x, 'EnquirerName'),
                                    EnquirerMobile:this.text(x, 'EnquirerMobile'),
                                    ModelName:this.text(x, 'ModelName'),
                                    PreferredColor:this.text(x, 'PreferredColor'),
                                    IsCustomer:!!(x?.IsCustomer ?? x?.isCustomer),
                                    EnquiryFor:this.text(x, 'EnquiryFor') === 'Referrer' ? 'Referrer' : 'Self',
                                    ReferredBy:this.text(x, 'ReferredBy')
                                })
                            )
                    })
                )
            );
    }


    getBikeModels():
        Observable<SalesInvoiceBikeModel[]>
    {
        return this.http
            .get<any[]>(`${this.apiUrl}/bike-models`)
            .pipe(
                map
                (
                    response =>
                        (Array.isArray(response) ? response : []).map
                        (
                            x =>
                            ({
                                ProductId:this.num(x, 'ProductId'),
                                ProductCode:this.text(x, 'ProductCode'),
                                ProductName:this.text(x, 'ProductName'),
                                ProductSubCategoryId:this.num(x, 'ProductSubCategoryId'),
                                ModelName:this.text(x, 'ModelName'),
                                ColorName:this.text(x, 'ColorName'),
                                Mrp:this.num(x, 'Mrp'),
                                ImageUrl:this.imageUrl(this.text(x, 'ImagePath'))
                            })
                        )
                )
            );
    }


    getBikeUnits
    (
        warehouseId:
            number,
        invoiceId:
            number
    ):
        Observable<SalesInvoiceBikeUnit[]>
    {
        return this.http
            .get<any[]>(
                `${this.apiUrl}/bike-units`,
                { params:{ warehouseId:String(warehouseId), invoiceId:String(invoiceId || 0) } }
            )
            .pipe(
                map
                (
                    response =>
                        (Array.isArray(response) ? response : []).map
                        (
                            x =>
                            ({
                                MotorBikeUnitId:this.num(x, 'MotorBikeUnitId'),
                                ProductId:this.num(x, 'ProductId'),
                                ProductCode:this.text(x, 'ProductCode'),
                                ProductName:this.text(x, 'ProductName'),
                                ProductSubCategoryId:this.num(x, 'ProductSubCategoryId'),
                                ModelName:this.text(x, 'ModelName'),
                                ColorName:this.text(x, 'ColorName'),
                                ChassisNo:this.text(x, 'ChassisNo'),
                                EngineNo:this.text(x, 'EngineNo'),
                                IsElectric:this.bool(x, 'IsElectric'),
                                KeyNo:this.text(x, 'KeyNo'),
                                BatteryNo:this.text(x, 'BatteryNo'),
                                ManufactureYear:this.num(x, 'ManufactureYear') || null,
                                CkdStatus:this.text(x, 'CkdStatus') === 'Yes' ? 'Yes' : 'No',
                                StockInDate:this.text(x, 'StockInDate').slice(0, 10),
                                Mrp:this.num(x, 'Mrp'),
                                OnInvoiceNo:this.text(x, 'OnInvoiceNo'),
                                ImageUrl:this.imageUrl(this.text(x, 'ImagePath'))
                            })
                        )
                )
            );
    }


    // MB : change a chassis' CKD status (Yes -> No needs a reason)
    setBikeCkd
    (
        motorBikeUnitId:
            number,
        ckdStatus:
            string,
        remarks:
            string
    ):
        Observable<any>
    {
        return this.http.put<any>(
            `${this.apiUrl}/bike-units/${motorBikeUnitId}/ckd`,
            { CkdStatus:ckdStatus, Remarks:remarks ?? '' });
    }


    // Saved image path (/uploads/...) -> full URL, served from
    // the API root (apiUrl without /api)
    private imageUrl
    (
        path:
            string
    ):
        string
    {
        const value =
            (path ?? '').trim();

        if
        (
            !value
            ||
            /^(https?:|blob:|data:)/i.test(value)
        )
        {
            return value;
        }

        const root =
            environment.apiUrl
                .replace(/\/+$/, '')
                .replace(/\/api$/i, '');

        return `${root}/${value.replace(/^\/+/, '')}`;
    }


    // Code / part number / name (contains) or a scanned barcode,
    // optionally within a category / sub category
    searchProducts
    (
        warehouseId:
            number,
        search:
            string,
        categoryId:
            number | null = null,
        subCategoryId:
            number | null = null,
        browse:
            boolean = false
    ):
        Observable<SalesInvoiceProduct[]>
    {
        const params:
            Record<string, string> =
            {
                warehouseId:String(warehouseId),
                search
            };

        if (categoryId)
        {
            params['categoryId'] = String(categoryId);
        }

        if (subCategoryId)
        {
            params['subCategoryId'] = String(subCategoryId);
        }

        if (browse)
        {
            params['browse'] = 'true';
        }

        return this.http
            .get<any[]>(
                `${this.apiUrl}/products`,
                { params }
            )
            .pipe(
                map(response => (Array.isArray(response) ? response : []).map(item => this.normalizeProduct(item)))
            );
    }


    // Phone : 11 digits starting 01; date : membership date
    // Live search : phone 1 / 2, name or code (3+ characters)
    searchCustomers
    (
        text:
            string
    ):
        Observable<SalesInvoiceCustomerSearchItem[]>
    {
        return this.http
            .get<any>(
                `${this.apiUrl}/customer-search`,
                { params:{ q:text } })
            .pipe(
                map(
                    response =>
                        ((response ?? []) as any[]).map
                        (
                            row =>
                            ({
                                CustomerId:this.num(row, 'CustomerId'),
                                CustomerCode:this.text(row, 'CustomerCode'),
                                CustomerName:this.text(row, 'CustomerName'),
                                DisplayName:this.text(row, 'DisplayName'),
                                Phone1:this.text(row, 'Phone1'),
                                Phone2:this.text(row, 'Phone2'),
                                CustomerType:this.text(row, 'CustomerType'),
                                IsWalkIn:this.bool(row, 'IsWalkIn'),
                                IsCorporate:this.bool(row, 'IsCorporate', false),
                                MatchedOn:this.text(row, 'MatchedOn')
                            })
                        )
                )
            );
    }

    lookupCustomer
    (
        phone:
            string,
        date:
            string
    ):
        Observable<SalesInvoiceCustomer>
    {
        const params:
            Record<string, string> =
            { phone };

        if
        (
            date
        )
        {
            params['date'] =
                date;
        }

        return this.http
            .get<any>(
                `${this.apiUrl}/customer-lookup`,
                { params }
            )
            .pipe(
                map(item => this.normalizeCustomer(item))
            );
    }


    // Credit Sale pop-up : the customer's credit limit
    setCreditLimit
    (
        customerId:
            number,
        creditLimit:
            number
    ):
        Observable<SalesInvoiceCustomer>
    {
        return this.http
            .put<any>(
                `${this.apiUrl}/customer-credit-limit`,
                { CustomerId:customerId, CreditLimit:creditLimit })
            .pipe(
                map(item => this.normalizeCustomer(item))
            );
    }
    // Exchange (MB) : the customer's posted Purchase - Used Bikes
    // free to take on the invoice (every branch; invoiceNo : the
    // invoice being edited keeps its own)
    getExchangePurchases
    (
        customerId:
            number,
        invoiceNo:
            string
    ):
        Observable<ExchangeChoice[]>
    {
        return this.http
            .get<any>(
                `${environment.apiUrl}/resale-exchange-shop/resale/used-bike-purchases/open-for-exchange`,
                { params:{ customerId:String(customerId), invoiceNo:invoiceNo || '' } })
            .pipe(
                map(
                    rows =>
                        ((rows ?? []) as any[]).map
                        (
                            x =>
                            ({
                                UsedBikePurchaseId:this.num(x, 'UsedBikePurchaseId'),
                                PurchaseNo:this.text(x, 'PurchaseNo'),
                                PurchaseDate:this.text(x, 'PurchaseDate').slice(0, 10),
                                BranchName:this.text(x, 'BranchName'),
                                BikeCount:this.num(x, 'BikeCount'),
                                Bikes:this.text(x, 'Bikes'),
                                TotalAmount:this.num(x, 'TotalAmount'),
                                UsedAmount:this.num(x, 'UsedAmount'),
                                LeftAmount:this.num(x, 'LeftAmount')
                            })
                        ))
            );
    }
    // Add Customer : an Outside customer tagged Walk-in
    createWalkIn
    (
        model:
            SalesInvoiceWalkIn
    ):
        Observable<SalesInvoiceCustomer>
    {
        return this.http
            .post<any>(`${this.apiUrl}/walk-in-customer`, model)
            .pipe(
                map(item => this.normalizeCustomer(item))
            );
    }


    // Server pricing of the page's lines (never 400 for a rule)
    // quotation : priced for a Sales Quotation (customer optional,
    // no stock needed, MB models without chassis)
    quote
    (
        model:
            CreateSalesInvoice,
        quotation:
            boolean =
            false,

        // The saved draft being edited ('' = a new invoice) : its own
        // bikes are not "on another open invoice"
        invoiceNo:
            string =
            ''
    ):
        Observable<SalesInvoiceQuote>
    {
        const query =
            [
                quotation ? 'quotation=true' : '',
                invoiceNo ? `invoiceNo=${encodeURIComponent(invoiceNo)}` : ''
            ]
            .filter(x => !!x)
            .join('&');

        return this.http
            .post<any>(`${this.apiUrl}/quote${query ? '?' + query : ''}`, model)
            .pipe(
                map(item => this.normalizeQuote(item))
            );
    }


    //===========================================================
    // Save (with 0021 OFF the server posts at once)
    //===========================================================

    create
    (
        model:
            CreateSalesInvoice
    ):
        Observable<SalesInvoiceSaved>
    {
        return this.http
            .post<any>(this.apiUrl, model)
            .pipe(
                map(item => this.normalizeSaved(item))
            );
    }


    // Saved by the uuid (the server ignores the id in the body)
    update
    (
        publicId:
            string,
        model:
            UpdateSalesInvoice
    ):
        Observable<SalesInvoiceSaved>
    {
        return this.http
            .put<any>(`${this.apiUrl}/${publicId}`, model)
            .pipe(
                map(item => this.normalizeSaved(item))
            );
    }


    delete
    (
        id:
            string
    ):
        Observable<void>
    {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }


    restore():
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/restore`, {});
    }


    //===========================================================
    // Workflow
    //===========================================================

    approve
    (
        publicId:
            string
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${publicId}/approve`, {});
    }


    returnToDraft
    (
        publicId:
            string
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${publicId}/return-to-draft`, {});
    }


    post
    (
        publicId:
            string
    ):
        Observable<SalesInvoiceSaved>
    {
        return this.http
            .put<any>(`${this.apiUrl}/${publicId}/post`, {})
            .pipe(
                map(item => this.normalizeSaved(item ?? { Status:'Posted' }))
            );
    }


    cancel
    (
        publicId:
            string,
        reason:
            string
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${publicId}/cancel`, { Reason:reason });
    }


    // Due Collection (owner 2026-12-01) : the Receive Payment icon
    // of a list row. Allowed = Add on the Receipt Voucher page.
    getDueCollectionAccess():
        Observable<{ Allowed: boolean }>
    {
        // (the API answers in camelCase)
        return this.http
            .get<any>(`${this.apiUrl}/due-collection-access`)
            .pipe(
                map(x => ({ Allowed:!!(x?.Allowed ?? x?.allowed) })));
    }

    // The due of a posted invoice received at its own branch : a
    // posted Receipt Voucher (Debits = the payment rows)
    collectDue
    (
        publicId:
            string,
        debits:
            unknown[],
        voucherDate:
            string = ''
    ):
        Observable<{ InvoiceNo: string; ReceiptVoucherNo: string; Amount: number; DueLeft: number }>
    {
        // (the API answers in camelCase)
        return this.http
            .put<any>(
                `${this.apiUrl}/${publicId}/collect-due`,
                { Debits:debits, VoucherDate:voucherDate || null })
            .pipe(
                map(x => ({
                    InvoiceNo:String(x?.InvoiceNo ?? x?.invoiceNo ?? ''),
                    ReceiptVoucherNo:String(x?.ReceiptVoucherNo ?? x?.receiptVoucherNo ?? ''),
                    Amount:Number(x?.Amount ?? x?.amount ?? 0),
                    DueLeft:Number(x?.DueLeft ?? x?.dueLeft ?? 0)
                })));
    }


    // Daily Cash Remittance (owner 2026-12-02) : the Cash button of
    // the list. The branch's cash collected / remitted / in hand.
    getCashRemittance():
        Observable<CashRemittanceStatus>
    {
        return this.http
            .get<any>(`${this.apiUrl}/cash-remittance`)
            .pipe(
                map(x => readCashRemittance(x)));
    }

    // Transfer Now : a posted Fund Transfer branch cash -> Central
    // Cash
    remitCash
    (
        fromLedgerCode:
            string,
        amount:
            number,
        narration:
            string
    ):
        Observable<{ VoucherNo: string; Amount: number }>
    {
        return this.http
            .post<any>(
                `${this.apiUrl}/cash-remittance`,
                { FromLedgerCode:fromLedgerCode, Amount:amount, Narration:narration })
            .pipe(
                map(x => ({
                    VoucherNo:String(x?.VoucherNo ?? x?.voucherNo ?? ''),
                    Amount:Number(x?.Amount ?? x?.amount ?? 0)
                })));
    }


    // MB : reverse the registration of a posted invoice (admin)
    reverseRegistration
    (
        publicId:
            string,
        reason:
            string
    ):
        Observable<void>
    {
        return this.http.put<void>(`${this.apiUrl}/${publicId}/reverse-registration`, { Reason:reason });
    }


    //===========================================================
    // History (this page)
    //===========================================================

    getHistory():
        Observable<any[]>
    {
        return this.http.get<any[]>(`${this.apiUrl}/history`);
    }
}


//===============================================================
// Daily Cash Remittance (owner 2026-12-02)
//===============================================================

export interface CashRemittanceAccount
{
    LedgerCode: string;
    LedgerName: string;
    Balance: number;
}

export interface CashRemittancePart
{
    Label: string;
    Amount: number;
}

export interface CashRemittanceStatus
{
    BranchId: number;
    BranchName: string;
    // yyyy-MM-dd
    Today: string;
    SwitchOn: boolean;
    FloatAmount: number;
    CentralCashCode: string;
    CentralCashName: string;
    Accounts: CashRemittanceAccount[];
    Balance: number;
    CollectedToday: number;
    RemittedToday: number;
    Unremitted: number;
    UnremittedDate: string;
    Blocked: boolean;
    Message: string;
    BySource: CashRemittancePart[];
    ByUser: CashRemittancePart[];
    BySalesPerson: CashRemittancePart[];
    CanTransfer: boolean;
}

// (the API may answer in camelCase or PascalCase)
export function readCashRemittance
(
    x:
        any
):
    CashRemittanceStatus
{
    const pick =
        (o: any, key: string): any =>
            o?.[key] ?? o?.[key.charAt(0).toLowerCase() + key.slice(1)];

    const parts =
        (key: string): CashRemittancePart[] =>
            (pick(x, key) ?? []).map((r: any) => ({
                Label:String(pick(r, 'Label') ?? ''),
                Amount:Number(pick(r, 'Amount') ?? 0)
            }));

    return {
        BranchId:Number(pick(x, 'BranchId') ?? 0),
        BranchName:String(pick(x, 'BranchName') ?? ''),
        Today:String(pick(x, 'Today') ?? ''),
        SwitchOn:!!pick(x, 'SwitchOn'),
        FloatAmount:Number(pick(x, 'FloatAmount') ?? 0),
        CentralCashCode:String(pick(x, 'CentralCashCode') ?? ''),
        CentralCashName:String(pick(x, 'CentralCashName') ?? ''),
        Accounts:(pick(x, 'Accounts') ?? []).map((r: any) => ({
            LedgerCode:String(pick(r, 'LedgerCode') ?? ''),
            LedgerName:String(pick(r, 'LedgerName') ?? ''),
            Balance:Number(pick(r, 'Balance') ?? 0)
        })),
        Balance:Number(pick(x, 'Balance') ?? 0),
        CollectedToday:Number(pick(x, 'CollectedToday') ?? 0),
        RemittedToday:Number(pick(x, 'RemittedToday') ?? 0),
        Unremitted:Number(pick(x, 'Unremitted') ?? 0),
        UnremittedDate:String(pick(x, 'UnremittedDate') ?? ''),
        Blocked:!!pick(x, 'Blocked'),
        Message:String(pick(x, 'Message') ?? ''),
        BySource:parts('BySource'),
        ByUser:parts('ByUser'),
        BySalesPerson:parts('BySalesPerson'),
        CanTransfer:!!pick(x, 'CanTransfer')
    };
}
