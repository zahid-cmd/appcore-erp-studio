//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.ResaleExchangeShop;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.ResaleExchangeShop;


//===============================================================
// Used bike costs and sales : EF configuration (tables made by
// UsedBikeSales_Engine.sql; hand-written pages, no Code Sync).
//===============================================================

public class UsedBikeCostsConfiguration
    : IEntityTypeConfiguration<UsedBikeCosts>
{
    public void Configure(EntityTypeBuilder<UsedBikeCosts> builder)
    {
        builder.ToTable("UsedBikeCosts");

        builder.HasKey(x => x.UsedBikeCostId);

        builder.Property(x => x.UsedBikeCostId).ValueGeneratedOnAdd();

        builder.Property(x => x.CostNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.CostDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.Source).IsRequired().HasMaxLength(15);
        builder.Property(x => x.SourceNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.Note).IsRequired().HasMaxLength(300);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(200);
        builder.Property(x => x.PaidFromLedgerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.PaidFromLedgerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.IsCancelled).IsRequired();
        builder.Property(x => x.CreatedByName).IsRequired().HasMaxLength(150);
    }
}

public class UsedBikeSalesConfiguration
    : IEntityTypeConfiguration<UsedBikeSales>
{
    public void Configure(EntityTypeBuilder<UsedBikeSales> builder)
    {
        builder.ToTable("UsedBikeSales");

        builder.HasKey(x => x.UsedBikeSaleId);

        builder.Property(x => x.UsedBikeSaleId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).IsRequired();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_UsedBikeSales_PublicId");

        builder.Property(x => x.SaleNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.SaleDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.ChassisNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.EngineNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.ProductName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.CustomerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.CustomerPhone).IsRequired().HasMaxLength(30);
        builder.Property(x => x.ReceivableLedgerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.ListPrice).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.DiscountAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.PaymentTerm).IsRequired().HasMaxLength(15);
        builder.Property(x => x.EmiAccountCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.EmiAccountName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.CardSetupId).IsRequired();
        builder.Property(x => x.CardName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.EmiMonths).IsRequired();
        builder.Property(x => x.EmiTransactionRef).IsRequired().HasMaxLength(100);
        builder.Property(x => x.ReceiptVoucherNo).IsRequired().HasMaxLength(40);

        builder.Property(x => x.SalePrice).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.CostAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ReceivedAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ReceivedLedgerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.ReceivedLedgerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.DueAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.CreditAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.Note).IsRequired().HasMaxLength(300);
        builder.Property(x => x.TransferStatus).IsRequired().HasMaxLength(10);
        builder.Property(x => x.TransferDate).HasColumnType("date");
        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
        builder.Property(x => x.IsDeleted).IsRequired();
    }
}


// Payment Desk rows of a used bike sale (UsedBikeSales_Payments.sql)
public class UsedBikeSalePaymentsConfiguration
    : IEntityTypeConfiguration<UsedBikeSalePayments>
{
    public void Configure(EntityTypeBuilder<UsedBikeSalePayments> builder)
    {
        builder.ToTable("UsedBikeSalePayments");

        builder.HasKey(x => x.UsedBikeSalePaymentId);

        builder.Property(x => x.UsedBikeSalePaymentId).ValueGeneratedOnAdd();

        builder.Property(x => x.UsedBikeSaleId).IsRequired();
        builder.HasIndex(x => x.UsedBikeSaleId).HasDatabaseName("IX_UsedBikeSalePayments_Sale");
        builder.Property(x => x.LineNo).IsRequired();
        builder.Property(x => x.Mode).IsRequired().HasMaxLength(20);
        builder.Property(x => x.LedgerType).IsRequired().HasMaxLength(20);
        builder.Property(x => x.SubGroupCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.SubGroupName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.LedgerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.LedgerName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.AccountId).IsRequired();
        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ShortNotes).IsRequired().HasMaxLength(250);
        builder.Property(x => x.ChargePercent).IsRequired().HasPrecision(18, 4);
        builder.Property(x => x.ChargeAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ChargeBorneBy).IsRequired().HasMaxLength(20);
        builder.Property(x => x.CardSetupId).IsRequired();
        builder.Property(x => x.CardName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.TransactionRef).IsRequired().HasMaxLength(100);
        builder.Property(x => x.TenureMonths).IsRequired();
        builder.Property(x => x.InterestPercent).IsRequired().HasPrecision(18, 4);
        builder.Property(x => x.InterestAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.TotalCharged).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.CustomerChargeAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.CustomerInterestAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.EmiDeductionAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.CheckNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.CheckBank).IsRequired().HasMaxLength(200);
        builder.Property(x => x.CheckDate).HasColumnType("date");
    }
}
