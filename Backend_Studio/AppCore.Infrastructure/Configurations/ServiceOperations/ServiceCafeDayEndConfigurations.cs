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
// Service Cafe > Day End - Cafe (tables made by
// ServiceCafe_DayEnd.sql)
//===============================================================

public class CafeDayEndsConfigurations
    : IEntityTypeConfiguration<CafeDayEnds>
{
    public void Configure(EntityTypeBuilder<CafeDayEnds> builder)
    {
        builder.ToTable("CafeDayEnds");
        builder.HasKey(x => x.CafeDayEndId);
        builder.Property(x => x.CafeDayEndId).ValueGeneratedOnAdd();
        builder.Property(x => x.DayEndNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.DisposeAmount).HasPrecision(18, 2);
        builder.Property(x => x.ReturnAmount).HasPrecision(18, 2);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(300);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
        builder.HasIndex(x => x.PublicId).IsUnique();
        builder.HasIndex(x => x.DayEndNo).IsUnique();
    }
}

public class CafeDayEndLinesConfigurations
    : IEntityTypeConfiguration<CafeDayEndLines>
{
    public void Configure(EntityTypeBuilder<CafeDayEndLines> builder)
    {
        builder.ToTable("CafeDayEndLines");
        builder.HasKey(x => x.CafeDayEndLineId);
        builder.Property(x => x.CafeDayEndLineId).ValueGeneratedOnAdd();
        builder.Property(x => x.ItemCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ItemName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.UnitName).IsRequired().HasMaxLength(30);
        builder.Property(x => x.DisposeQuantity).HasPrecision(18, 2);
        builder.Property(x => x.ReturnQuantity).HasPrecision(18, 2);
        builder.Property(x => x.DisposeAmount).HasPrecision(18, 2);
        builder.Property(x => x.ReturnAmount).HasPrecision(18, 2);
    }
}

public class CafeDayEndBatchesConfigurations
    : IEntityTypeConfiguration<CafeDayEndBatches>
{
    public void Configure(EntityTypeBuilder<CafeDayEndBatches> builder)
    {
        builder.ToTable("CafeDayEndBatches");
        builder.HasKey(x => x.CafeDayEndBatchId);
        builder.Property(x => x.CafeDayEndBatchId).ValueGeneratedOnAdd();
        builder.Property(x => x.Kind).IsRequired().HasMaxLength(10);
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 2);
        builder.Property(x => x.SupplierCode).IsRequired().HasMaxLength(30);
    }
}
