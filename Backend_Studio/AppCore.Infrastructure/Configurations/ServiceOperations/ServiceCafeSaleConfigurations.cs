//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.ServiceOperations;


//===============================================================
// Service Cafe > Cafe Sale (tables made by ServiceCafe_Sales.sql)
//===============================================================

public class CafeSalesConfigurations
    : IEntityTypeConfiguration<CafeSales>
{
    public void Configure(EntityTypeBuilder<CafeSales> builder)
    {
        builder.ToTable("CafeSales");
        builder.HasKey(x => x.CafeSaleId);
        builder.Property(x => x.CafeSaleId).ValueGeneratedOnAdd();
        builder.Property(x => x.SaleNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.CustomerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.CustomerPhone).IsRequired().HasMaxLength(30);
        builder.Property(x => x.GrossAmount).HasPrecision(18, 2);
        builder.Property(x => x.DiscountPercent).HasPrecision(9, 4);
        builder.Property(x => x.DiscountAmount).HasPrecision(18, 2);
        builder.Property(x => x.NetAmount).HasPrecision(18, 2);
        builder.Property(x => x.VatRate).HasPrecision(9, 4);
        builder.Property(x => x.VatAmount).HasPrecision(18, 2);
        builder.Property(x => x.CostAmount).HasPrecision(18, 2);
        builder.Property(x => x.PaymentText).IsRequired().HasMaxLength(200);
        builder.Property(x => x.ReceiptVoucherNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(300);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
        builder.HasIndex(x => x.PublicId).IsUnique();
        builder.HasIndex(x => x.SaleNo).IsUnique();
    }
}

public class CafeSaleLinesConfigurations
    : IEntityTypeConfiguration<CafeSaleLines>
{
    public void Configure(EntityTypeBuilder<CafeSaleLines> builder)
    {
        builder.ToTable("CafeSaleLines");
        builder.HasKey(x => x.CafeSaleLineId);
        builder.Property(x => x.CafeSaleLineId).ValueGeneratedOnAdd();
        builder.Property(x => x.ItemCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ItemName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.UnitName).IsRequired().HasMaxLength(30);
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitPrice).HasPrecision(18, 2);
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.CostAmount).HasPrecision(18, 2);
    }
}

public class CafeSaleBatchesConfigurations
    : IEntityTypeConfiguration<CafeSaleBatches>
{
    public void Configure(EntityTypeBuilder<CafeSaleBatches> builder)
    {
        builder.ToTable("CafeSaleBatches");
        builder.HasKey(x => x.CafeSaleBatchId);
        builder.Property(x => x.CafeSaleBatchId).ValueGeneratedOnAdd();
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 2);
    }
}
