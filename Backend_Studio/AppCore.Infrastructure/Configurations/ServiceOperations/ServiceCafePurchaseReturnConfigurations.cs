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
// Service Cafe > Purchase Return - Cafe (tables made by
// ServiceCafe_PurchaseReturns.sql)
//===============================================================

public class CafePurchaseReturnsConfigurations
    : IEntityTypeConfiguration<CafePurchaseReturns>
{
    public void Configure(EntityTypeBuilder<CafePurchaseReturns> builder)
    {
        builder.ToTable("CafePurchaseReturns");
        builder.HasKey(x => x.CafePurchaseReturnId);
        builder.Property(x => x.CafePurchaseReturnId).ValueGeneratedOnAdd();
        builder.Property(x => x.ReturnNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.PurchaseNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.SupplierCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.SupplierName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.TotalAmount).HasPrecision(18, 2);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(300);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
        builder.HasIndex(x => x.PublicId).IsUnique();
        builder.HasIndex(x => x.ReturnNo).IsUnique();
    }
}

public class CafePurchaseReturnLinesConfigurations
    : IEntityTypeConfiguration<CafePurchaseReturnLines>
{
    public void Configure(EntityTypeBuilder<CafePurchaseReturnLines> builder)
    {
        builder.ToTable("CafePurchaseReturnLines");
        builder.HasKey(x => x.CafePurchaseReturnLineId);
        builder.Property(x => x.CafePurchaseReturnLineId).ValueGeneratedOnAdd();
        builder.Property(x => x.ItemCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ItemName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.UnitName).IsRequired().HasMaxLength(30);
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 2);
        builder.Property(x => x.Amount).HasPrecision(18, 2);
    }
}

public class CafePurchaseReturnBatchesConfigurations
    : IEntityTypeConfiguration<CafePurchaseReturnBatches>
{
    public void Configure(EntityTypeBuilder<CafePurchaseReturnBatches> builder)
    {
        builder.ToTable("CafePurchaseReturnBatches");
        builder.HasKey(x => x.CafePurchaseReturnBatchId);
        builder.Property(x => x.CafePurchaseReturnBatchId).ValueGeneratedOnAdd();
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 2);
    }
}
