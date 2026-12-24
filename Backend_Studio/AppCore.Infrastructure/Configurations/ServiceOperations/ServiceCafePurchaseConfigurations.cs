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
// Service Cafe > Purchase - Cafe (tables made by
// ServiceCafe_Purchases.sql)
//===============================================================

public class CafePurchasesConfigurations
    : IEntityTypeConfiguration<CafePurchases>
{
    public void Configure(EntityTypeBuilder<CafePurchases> builder)
    {
        builder.ToTable("CafePurchases");
        builder.HasKey(x => x.CafePurchaseId);
        builder.Property(x => x.CafePurchaseId).ValueGeneratedOnAdd();
        builder.Property(x => x.PurchaseNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.SupplierCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.SupplierName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.SupplierInvoiceNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
        builder.Property(x => x.TotalAmount).HasPrecision(18, 2);
        builder.Property(x => x.VatRate).HasPrecision(9, 4);
        builder.Property(x => x.VatAmount).HasPrecision(18, 2);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
        builder.Property(x => x.IsDeleted).IsRequired();
    }
}


public class CafePurchaseLinesConfigurations
    : IEntityTypeConfiguration<CafePurchaseLines>
{
    public void Configure(EntityTypeBuilder<CafePurchaseLines> builder)
    {
        builder.ToTable("CafePurchaseLines");
        builder.HasKey(x => x.CafePurchaseLineId);
        builder.Property(x => x.CafePurchaseLineId).ValueGeneratedOnAdd();
        builder.Property(x => x.ItemCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ItemName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.UnitName).IsRequired().HasMaxLength(30);
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 2);
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.VatAmount).HasPrecision(18, 2);
    }
}


public class CafeStockBatchesConfigurations
    : IEntityTypeConfiguration<CafeStockBatches>
{
    public void Configure(EntityTypeBuilder<CafeStockBatches> builder)
    {
        builder.ToTable("CafeStockBatches");
        builder.HasKey(x => x.CafeStockBatchId);
        builder.Property(x => x.CafeStockBatchId).ValueGeneratedOnAdd();
        builder.Property(x => x.BatchNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.SourceType).IsRequired().HasMaxLength(20);
        builder.Property(x => x.SourceNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.QuantityIn).HasPrecision(18, 2);
        builder.Property(x => x.QuantityOut).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 2);
        builder.Property(x => x.UnitVat).HasPrecision(18, 2);
        builder.Property(x => x.InventoryLedgerCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.IsCancelled).IsRequired();
    }
}
