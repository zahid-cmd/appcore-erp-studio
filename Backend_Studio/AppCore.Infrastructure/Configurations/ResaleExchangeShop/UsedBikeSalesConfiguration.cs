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
        builder.Property(x => x.SalePrice).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.CostAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ReceivedAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ReceivedLedgerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.ReceivedLedgerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.DueAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.Note).IsRequired().HasMaxLength(300);
        builder.Property(x => x.TransferStatus).IsRequired().HasMaxLength(10);
        builder.Property(x => x.TransferDate).HasColumnType("date");
        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);
        builder.Property(x => x.IsDeleted).IsRequired();
    }
}
