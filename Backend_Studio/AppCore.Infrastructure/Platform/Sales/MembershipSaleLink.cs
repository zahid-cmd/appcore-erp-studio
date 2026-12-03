//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Tenancy;
using AppCore.Application.SalesOperations.Shared;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment;
using AppCore.Infrastructure.Persistence;

using SystemConfigurationsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Membership Sale Link (owner 2026-12-04 : a Membership Card is a
// sales tool)
//
// Switch CFG-MOD-008-0122 "Membership Card On Bike Sale" (page
// Sales Invoices - MB, default OFF; Membership_OnSale.sql) and the
// company has Membership Management (the console) :
//
//   Invoice form : each bike may get a Membership Card (optional,
//     one per chassis; the line keeps MembershipCardId).
//   Posted       : the membership of each chassis with a card
//     (Pending, waiting for the delivery).
//   Bike Delivery: it starts on the delivery date; Active when its
//     fee is settled (Complimentary, or collected in Membership
//     Fees Collection).
//   Delivery undone : waiting again.
//   Cancelled / returned : the membership is Cancelled.
//
// Membership Fees (owner 2026-12-04, replaces "never in the
// invoice's money") : the fee of a paid card picked on the invoice
// is in the invoice total like the registration, collected by the
// invoice's own payment and posted in its journal to the card's
// Membership Fees ledger. The membership is made with its fee
// settled (a due of the invoice does not hold it) and a Paid row
// is written on Membership Fees Collection (FeeType "Sale").
//   Invoice cancelled : the journal went back, the row is Cancelled.
//   Bike returned     : an unused fee is credited to the customer's
//     ledger by a Journal Voucher (the row is Refunded).
// Membership Management works on its own with the switch OFF.
// Runs inside the caller's transaction.
//===============================================================

public static class MembershipSaleLink
{
    public const string Switch = "CFG-MOD-008-0122";

    private static bool ModuleOn =>
        ModuleSwitch.IsOn(ModuleKeys.Membership);


    // The company has Membership Management and the switch is ON
    public static async Task<bool>
        OnAsync
        (
            AppDbContext context
        )
    {
        if (!ModuleOn)
        {
            return false;
        }

        return await context.Set<SystemConfigurationsEntity>()
            .AsNoTracking()
            .Where(x => x.ConfigurationCode == Switch && !x.IsDeleted)
            .Select(x => (bool?)x.IsEnabled)
            .FirstOrDefaultAsync()
            ?? false;
    }


    // The form : is the pick shown, and its cards
    public static async Task<SalesInvoiceMembershipCardsDto>
        ForFormAsync
        (
            AppDbContext context
        )
    {
        if (!await OnAsync(context))
        {
            return new SalesInvoiceMembershipCardsDto();
        }

        return new SalesInvoiceMembershipCardsDto
        {
            On = true,
            Cards = await new MembershipStatusRepository(context).CardsForSaleAsync()
        };
    }


    //===========================================================
    // Posted : one membership per chassis that has a card
    //===========================================================

    public static async Task
        RegisterForInvoiceAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            IEnumerable<SalesInvoiceLine> lines,
            long userId,
            MembershipFeesCollectionRepository? fees = null
        )
    {
        var picked =
            lines
                .Where(x => x is IMotorBikeSaleLine b
                            && (b.MembershipCardId ?? 0) > 0
                            && (b.MotorBikeUnitId ?? 0) > 0)
                .Select(x => new { Line = x, Bike = (IMotorBikeSaleLine)x })
                .ToList();

        if (picked.Count == 0)
        {
            return;
        }

        // (a card saved on a draft, the switch turned OFF before
        // the post : the sale goes on without the membership)
        if (!await OnAsync(context))
        {
            return;
        }

        MembershipStatusRepository memberships =
            new MembershipStatusRepository(context);

        foreach (var x in picked)
        {
            long membershipId =
                await memberships.CreateForSaleAsync(
                new MembershipStatusRepository.SaleMembershipInput
                {
                    MembershipCardId = x.Bike.MembershipCardId ?? 0,
                    SalesInvoiceId = header.SalesInvoiceId,
                    SalesInvoiceLineId = x.Line.SalesInvoiceLineId,
                    InvoiceNo = header.InvoiceNo ?? string.Empty,
                    InvoiceDate = header.InvoiceDate,
                    CustomerId = header.CustomerId,
                    CustomerPhone = header.CustomerPhone ?? string.Empty,
                    MotorBikeId = x.Line.ProductId,
                    ChassisNo = x.Bike.ChassisNo ?? string.Empty,
                    EngineNo = x.Bike.EngineNo ?? string.Empty,
                    DeliveredDate = x.Bike.DeliveryStatus == "Delivered" ? x.Bike.DeliveredDate : null,
                    FeeOnInvoice = x.Bike.MembershipFee
                },
                userId);

            // The fee was charged on the invoice : its row on
            // Membership Fees Collection
            if (x.Bike.MembershipFee > 0m && fees != null)
            {
                await fees.RecordForSaleAsync(
                    membershipId,
                    header.InvoiceNo ?? string.Empty,
                    header.InvoiceDate,
                    header.BranchId,
                    userId);
            }
        }
    }


    // Bike delivered : the membership starts on that date
    public static async Task
        DeliveredAsync
        (
            AppDbContext context,
            long salesInvoiceLineId,
            DateOnly deliveredDate,
            long userId
        )
    {
        await new MembershipStatusRepository(context)
            .DeliveredForSaleAsync(salesInvoiceLineId, deliveredDate, userId);
    }


    // Delivery undone : waiting for the delivery again
    public static async Task
        UndeliveredAsync
        (
            AppDbContext context,
            long salesInvoiceLineId,
            long userId
        )
    {
        await new MembershipStatusRepository(context)
            .UndeliveredForSaleAsync(salesInvoiceLineId, userId);
    }


    // Cancelled (every bike of the invoice) / returned (one
    // chassis). Works with the switch OFF too.
    public static async Task
        CancelForInvoiceAsync
        (
            AppDbContext context,
            long salesInvoiceId,
            string reason,
            long userId,
            string? chassisNo = null,
            bool invoiceCancelled = false
        )
    {
        await new MembershipStatusRepository(context)
            .CancelForSaleAsync(salesInvoiceId, reason, userId, chassisNo, invoiceCancelled);
    }
}
