//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.SalesOperations.Shared;

using MembershipEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipStatus;

using MembershipCardEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipCards;

using MembershipPolicyEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipPolicies;

using CustomerEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using MotorBikeEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Status : the membership given with a bike sale
// (owner 2026-12-04; called by Platform/Sales/MembershipSaleLink)
//
// The salesman picks a card for a chassis on the Sales Invoice -
// MB. Posting the invoice makes the membership :
//
//   Pending + AwaitingDelivery : it has no period yet. The Start
//     and Expiry dates on the row are only the invoice date's, a
//     place holder until the bike is delivered.
//   Bike Delivery : Start = the delivery date, Expiry from the
//     policy. Active when its fee is settled (a Complimentary
//     card, or a paid card whose fee Membership Fees Collection
//     has taken); a paid card still unpaid stays Pending.
//   Fee collected before the delivery : stays Pending until the
//     delivery (Membership Fees Collection reads AwaitingDelivery).
//   Delivery undone : back to Pending + AwaitingDelivery.
//   Invoice cancelled / bike returned : Cancelled with the reason.
//     A fee already collected is refunded by hand in Membership
//     Fees Collection.
//
// Nothing of the membership is in the invoice's money or journal.
// Runs inside the caller's transaction (no transaction here).
//===============================================================

public partial class MembershipStatusRepository
{
    public const string WaitingForDelivery =
        "Waiting for the delivery of the bike.";


    // What the sale hands over for one chassis
    public sealed class SaleMembershipInput
    {
        public long MembershipCardId { get; set; }

        public long SalesInvoiceId { get; set; }

        public long SalesInvoiceLineId { get; set; }

        public string InvoiceNo { get; set; } = string.Empty;

        public DateOnly InvoiceDate { get; set; }

        public long CustomerId { get; set; }

        public string CustomerPhone { get; set; } = string.Empty;

        public long MotorBikeId { get; set; }

        public string ChassisNo { get; set; } = string.Empty;

        public string EngineNo { get; set; } = string.Empty;

        // The bike is already handed over (not the usual order)
        public DateOnly? DeliveredDate { get; set; }

        // The card's fee charged on the invoice (Membership Fees in
        // the invoice total) : settled with the sale. 0 = not on
        // the invoice (a Complimentary card).
        public decimal FeeOnInvoice { get; set; }
    }


    //===========================================================
    // The cards the salesman may offer : active, with an active
    // policy. The fee is the Inbound enrollment fee (0 for a
    // Complimentary card).
    //===========================================================

    public async Task<List<SalesInvoiceMembershipCardDto>>
        CardsForSaleAsync()
    {
        var rows =
            await
            (
                from card in _context.Set<MembershipCardEntity>().AsNoTracking()
                join policy in _context.Set<MembershipPolicyEntity>().AsNoTracking()
                    on card.MembershipCardId equals policy.MembershipCardId
                where !card.IsDeleted
                      && card.IsActive
                      && !policy.IsDeleted
                      && policy.IsActive
                orderby card.CardRank, card.CardName
                select new
                {
                    card.MembershipCardId,
                    card.CardCode,
                    card.CardName,
                    card.IsComplimentary,
                    policy.EnrollmentFee,
                    policy.ValidityMonths,
                    policy.FreeServiceCount,
                    card.CardDesign,
                    card.CardRank,
                    policy.RenewalFee,
                    policy.ServiceInterval,
                    policy.ServiceIntervalUnit,
                    policy.SparePartsDiscountPercent,
                    policy.LubricantDiscountPercent,
                    policy.AccessoriesDiscountPercent,
                    policy.ServiceChargeDiscountPercent
                }
            )
            .ToListAsync();

        return rows
            .GroupBy(x => x.MembershipCardId)
            .Select(g => g.First())
            .Select
            (
                x => new SalesInvoiceMembershipCardDto
                {
                    MembershipCardId = x.MembershipCardId,
                    CardCode = x.CardCode,
                    CardName = x.CardName,
                    IsComplimentary = x.IsComplimentary,
                    FeeAmount = x.IsComplimentary ? 0m : x.EnrollmentFee,
                    ValidityMonths = x.ValidityMonths,
                    FreeServiceCount = x.FreeServiceCount,
                    CardDesign = x.CardDesign,
                    CardRank = x.CardRank,
                    RenewalFee = x.RenewalFee,
                    ServiceInterval = x.ServiceInterval,
                    ServiceIntervalUnit = x.ServiceIntervalUnit,
                    SparePartsDiscountPercent = x.SparePartsDiscountPercent,
                    LubricantDiscountPercent = x.LubricantDiscountPercent,
                    AccessoriesDiscountPercent = x.AccessoriesDiscountPercent,
                    ServiceChargeDiscountPercent = x.ServiceChargeDiscountPercent
                }
            )
            .ToList();
    }


    //===========================================================
    // Invoice posted : the membership of one chassis
    //===========================================================

    public async Task<long>
        CreateForSaleAsync
        (
            SaleMembershipInput input,
            long userId
        )
    {
        MembershipCardEntity card =
            await _context.Set<MembershipCardEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.MembershipCardId == input.MembershipCardId && !x.IsDeleted)
            ?? throw new InvalidOperationException(
                "The Membership Card picked for this bike was not found : pick the card again.");

        if (!card.IsActive)
        {
            throw new InvalidOperationException(
                $"Membership Card '{card.CardName}' is inactive : pick another card or clear it.");
        }

        MembershipPolicyEntity policy =
            await _context.Set<MembershipPolicyEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.MembershipCardId == card.MembershipCardId && !x.IsDeleted && x.IsActive)
            ?? throw new InvalidOperationException(
                $"Membership Card '{card.CardName}' has no active policy (Membership Setup > Membership Policies).");

        CustomerEntity customer =
            await _context.Set<CustomerEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.CustomerId == input.CustomerId && !x.IsDeleted)
            ?? throw new InvalidOperationException(
                $"The customer of {input.InvoiceNo} was not found.");

        MotorBikeEntity bike =
            await _context.Set<MotorBikeEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.MotorBikeId == input.MotorBikeId)
            ?? throw new InvalidOperationException(
                $"The bike of {input.InvoiceNo} was not found in Motor Bikes.");

        string chassis =
            CleanCode(input.ChassisNo);

        if (string.IsNullOrWhiteSpace(chassis))
        {
            throw new InvalidOperationException(
                "A Membership Card needs the Chassis No of the bike.");
        }

        // One open membership per chassis
        await EnsureChassisFreeAsync(chassis, 0);

        bool waiting =
            input.DeliveredDate == null;

        DateOnly start =
            input.DeliveredDate ?? input.InvoiceDate;

        MembershipEntity m =
            new MembershipEntity
            {
                MembershipNo = await NextMembershipNoAsync(card),
                EntryType = Enrollment,
                MembershipCardId = card.MembershipCardId,
                CustomerId = customer.CustomerId,
                MotorBikeId = bike.MotorBikeId,
                ChassisNo = chassis,
                EngineNo = CleanCode(input.EngineNo),
                EnrollmentDate = input.InvoiceDate,
                Remarks = $"Given with the sale {input.InvoiceNo}.",
                StatusReason = string.Empty,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        ApplyPolicy(m, policy, start, false);

        m.CustomerType = InboundType;
        m.IsComplimentary = card.IsComplimentary;
        m.SalesInvoiceId = input.SalesInvoiceId;
        m.SalesInvoiceLineId = input.SalesInvoiceLineId;
        m.SalesInvoiceNo = input.InvoiceNo;
        m.CustomerPhone =
            string.IsNullOrWhiteSpace(input.CustomerPhone)
                ? customer.Phone1 ?? string.Empty
                : input.CustomerPhone;
        m.PurchaseDate = input.InvoiceDate;
        m.PurchaseDateSource = input.InvoiceNo;

        if (card.IsComplimentary)
        {
            m.FeeAmount = 0;
        }

        m.FeeCollected = m.FeeAmount <= 0;

        // The fee is in the invoice total : settled at the post (a
        // due of the invoice is followed on the customer's ledger
        // and does not hold the membership, owner 2026-12-04)
        if (!card.IsComplimentary && input.FeeOnInvoice > 0m)
        {
            m.FeeAmount = input.FeeOnInvoice;
            m.FeeCollected = true;
            m.FeeCollectedDate = input.InvoiceDate;
        }

        m.GivenWithSale = true;
        m.AwaitingDelivery = waiting;

        bool active =
            !waiting && m.FeeCollected;

        m.Status = active ? Active : Pending;
        m.StatusDate = active ? start : null;
        m.StatusReason = waiting ? WaitingForDelivery : string.Empty;

        _context.Set<MembershipEntity>().Add(m);

        await _context.SaveChangesAsync();

        AddHistory(m, "Create", $"Given With The Sale {input.InvoiceNo}", userId);

        await _context.SaveChangesAsync();

        return m.MembershipId;
    }


    // The open membership the sale made for a chassis line
    private async Task<MembershipEntity?>
        OfSaleLineAsync
        (
            long salesInvoiceLineId
        )
    {
        return await _context.Set<MembershipEntity>()
            .Where(x => !x.IsDeleted
                        && x.SalesInvoiceLineId == salesInvoiceLineId
                        && (x.Status == Pending || x.Status == Active || x.Status == Suspended))
            .OrderByDescending(x => x.MembershipId)
            .FirstOrDefaultAsync();
    }


    //===========================================================
    // Bike delivered : the period starts on the delivery date
    //===========================================================

    public async Task
        DeliveredForSaleAsync
        (
            long salesInvoiceLineId,
            DateOnly deliveredDate,
            long userId
        )
    {
        MembershipEntity? m =
            await OfSaleLineAsync(salesInvoiceLineId);

        if (m == null || !m.AwaitingDelivery)
        {
            return;
        }

        m.AwaitingDelivery = false;
        m.StartDate = deliveredDate;
        m.ExpiryDate = deliveredDate.AddMonths(m.ValidityMonths).AddDays(-1);
        m.StatusReason = string.Empty;

        // Fee settled (Complimentary, or collected already) : Active
        if (m.Status == Pending && m.FeeCollected)
        {
            m.Status = Active;
            m.StatusDate = deliveredDate;
        }

        m.ModifiedBy = userId;
        m.ModifiedDate = DateTime.UtcNow;

        AddHistory(m, "Update", $"Started On The Delivery Date {deliveredDate:dd-MMM-yyyy}", userId);

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Delivery undone : waiting again (no period)
    //===========================================================

    public async Task
        UndeliveredForSaleAsync
        (
            long salesInvoiceLineId,
            long userId
        )
    {
        MembershipEntity? m =
            await OfSaleLineAsync(salesInvoiceLineId);

        // only a membership the sale made : one enrolled by hand
        // on Membership Status keeps its own dates
        if (m == null || !m.GivenWithSale || m.AwaitingDelivery || m.Status == Suspended)
        {
            return;
        }

        m.AwaitingDelivery = true;
        m.Status = Pending;
        m.StatusDate = null;
        m.StatusReason = WaitingForDelivery;
        m.ModifiedBy = userId;
        m.ModifiedDate = DateTime.UtcNow;

        AddHistory(m, "Update", "Waiting For The Delivery Again (Delivery Undone)", userId);

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Invoice cancelled (every chassis) / bike returned (one
    // chassis) : Cancelled. Works with the switch OFF too, so a
    // membership never stays on a bike that came back.
    //===========================================================

    public async Task
        CancelForSaleAsync
        (
            long salesInvoiceId,
            string reason,
            long userId,
            string? chassisNo = null,
            bool invoiceCancelled = false
        )
    {
        string chassis =
            CleanCode(chassisNo);

        List<MembershipEntity> rows =
            await _context.Set<MembershipEntity>()
                .Where(x => !x.IsDeleted
                            && x.SalesInvoiceId == salesInvoiceId
                            && (x.Status == Pending || x.Status == Active || x.Status == Suspended)
                            && (chassis == "" || x.ChassisNo == chassis))
                .ToListAsync();

        if (rows.Count == 0)
        {
            return;
        }

        DateOnly today = Today;

        // The fees charged on the invoice itself (FeeType "Sale")
        List<long> ids =
            rows.Select(x => x.MembershipId).ToList();

        List<AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipFeesCollection> saleFees =
            await _context.Set<AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipFeesCollection>()
                .Where(x => ids.Contains(x.MembershipId)
                            && x.FeeType == MembershipFeesCollectionRepository.FeeWithSale
                            && x.Status == "Paid")
                .ToListAsync();

        foreach (MembershipEntity m in rows)
        {
            bool onInvoice =
                saleFees.Any(x => x.MembershipId == m.MembershipId);

            m.Status = Cancelled;
            m.StatusDate = today;
            m.StatusReason =
                m.FeeCollected && m.FeeAmount > 0 && !onInvoice
                    ? $"{reason}. Its fee was collected : refund it in Membership Fees Collection."
                    : reason;
            m.AwaitingDelivery = false;
            m.ModifiedBy = userId;
            m.ModifiedDate = DateTime.UtcNow;

            AddHistory(m, "Update", "Cancelled", userId);
        }

        // Invoice cancelled : its journal (the fee with it) went
        // back, so the fee rows are Cancelled - nothing to refund
        if (invoiceCancelled)
        {
            foreach (var fee in saleFees)
            {
                fee.Status = "Cancelled";
                fee.CancelReason = reason.Length > 500 ? reason.Substring(0, 500) : reason;
                fee.CancelledBy = userId;
                fee.CancelledDate = DateTime.UtcNow;
                fee.ModifiedBy = userId;
                fee.ModifiedDate = DateTime.UtcNow;
            }
        }

        await _context.SaveChangesAsync();
    }
}
