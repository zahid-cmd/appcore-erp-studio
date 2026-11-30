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
// Purchase - Used Bikes : EF configuration (tables made by
// UsedBikePurchases_Engine.sql; hand-written page, no Code Sync).
//===============================================================

public class UsedBikePurchasesConfiguration
    : IEntityTypeConfiguration<UsedBikePurchases>
{
    public void Configure(EntityTypeBuilder<UsedBikePurchases> builder)
    {
        builder.ToTable("UsedBikePurchases");

        builder.HasKey(x => x.UsedBikePurchaseId);

        builder.Property(x => x.UsedBikePurchaseId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).IsRequired();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_UsedBikePurchases_PublicId");

        builder.Property(x => x.PurchaseNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.PurchaseDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.CustomerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.CustomerPhone).IsRequired().HasMaxLength(30);
        builder.Property(x => x.CustomerLedgerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.TotalAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.Narration).IsRequired().HasMaxLength(1000);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);

        // Exchange (UsedBikeExchange_Engine.sql)
        builder.Property(x => x.ExchangeSalesInvoiceNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.ExchangeAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ExchangeDate).HasColumnType("date");
    }
}


public class UsedBikePurchaseExchangesConfiguration
    : IEntityTypeConfiguration<UsedBikePurchaseExchanges>
{
    public void Configure(EntityTypeBuilder<UsedBikePurchaseExchanges> builder)
    {
        builder.ToTable("UsedBikePurchaseExchanges");

        builder.HasKey(x => x.UsedBikePurchaseExchangeId);

        builder.Property(x => x.UsedBikePurchaseExchangeId).ValueGeneratedOnAdd();

        builder.Property(x => x.SalesInvoiceNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.ExchangeDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);
    }
}


public class UsedBikePurchaseLinesConfiguration
    : IEntityTypeConfiguration<UsedBikePurchaseLines>
{
    public void Configure(EntityTypeBuilder<UsedBikePurchaseLines> builder)
    {
        builder.ToTable("UsedBikePurchaseLines");

        builder.HasKey(x => x.UsedBikePurchaseLineId);

        builder.Property(x => x.UsedBikePurchaseLineId).ValueGeneratedOnAdd();

        builder.Property(x => x.Brand).IsRequired().HasMaxLength(80);
        builder.Property(x => x.Model).IsRequired().HasMaxLength(80);
        builder.Property(x => x.Color).IsRequired().HasMaxLength(50);
        builder.Property(x => x.ProductName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.ChassisNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.EngineNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.RegistrationNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.RegistrationDate).HasColumnType("date");
        builder.Property(x => x.PurchasePrice).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.Papers).IsRequired().HasMaxLength(300);
    }
}
