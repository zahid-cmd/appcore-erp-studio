//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.SalesOperations.MotorBikeSales;


//===============================================================
// Gifts with a bike : EF configuration (table made by
// BikeGiftIssues_Engine.sql; hand-written, no Code Sync).
//===============================================================

public class BikeGiftIssuesConfiguration
    : IEntityTypeConfiguration<BikeGiftIssues>
{
    public void Configure(EntityTypeBuilder<BikeGiftIssues> builder)
    {
        builder.ToTable("BikeGiftIssues");

        builder.HasKey(x => x.BikeGiftIssueId);

        builder.Property(x => x.BikeGiftIssueId).ValueGeneratedOnAdd();

        builder.Property(x => x.SalesInvoiceNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.SalesInvoiceDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.SchemeCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.SchemeName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.SchemeKind).IsRequired().HasMaxLength(20);
        builder.Property(x => x.SchemeSource).IsRequired().HasMaxLength(20);
        builder.Property(x => x.ProductCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.ProductName).IsRequired().HasMaxLength(300);
        builder.Property(x => x.Quantity).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.IssuedQuantity).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.CostAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.VoucherNo).IsRequired().HasMaxLength(60);
        builder.Property(x => x.IssuedDate).HasColumnType("date");
        builder.Property(x => x.GivenQuantity).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.GivenDate).HasColumnType("date");
        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
    }
}
