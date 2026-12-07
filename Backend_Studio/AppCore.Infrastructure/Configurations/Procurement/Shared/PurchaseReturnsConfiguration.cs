//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.Procurement.Shared;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.Procurement.Shared;


//===============================================================
// Purchase Returns / lines : EF configuration (tables made by
// PurchaseReturns_Engine.sql; hand-written pages)
//===============================================================

public class PurchaseReturnsConfiguration
    : IEntityTypeConfiguration<PurchaseReturns>
{
    public void Configure(EntityTypeBuilder<PurchaseReturns> builder)
    {
        builder.ToTable("PurchaseReturns");

        builder.HasKey(x => x.PurchaseReturnId);

        builder.Property(x => x.PurchaseReturnId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_PurchaseReturns_PublicId");

        builder.Property(x => x.PageType).IsRequired().HasMaxLength(2);
        builder.Property(x => x.ReturnNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ReturnDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.BranchCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.BranchName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.PurchaseNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.PurchaseDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.SupplierCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.SupplierName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.SupplierInvoiceNo).IsRequired().HasMaxLength(100);
        builder.Property(x => x.MushakNo).IsRequired().HasMaxLength(100);
        builder.Property(x => x.CreditNoteNo).IsRequired().HasMaxLength(100);
        builder.Property(x => x.CreditNoteDate).HasColumnType("date");
        builder.Property(x => x.Reason).IsRequired().HasMaxLength(500);
        builder.Property(x => x.TotalQuantity).HasPrecision(18, 2);
        builder.Property(x => x.TotalCost).HasPrecision(18, 2);
        builder.Property(x => x.TotalVat).HasPrecision(18, 2);
        builder.Property(x => x.TotalAmount).HasPrecision(18, 2);
        builder.Property(x => x.TotalCampaign).HasPrecision(18, 2);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
        builder.Property(x => x.VoucherNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(500);
    }
}


public class PurchaseReturnLinesConfiguration
    : IEntityTypeConfiguration<PurchaseReturnLines>
{
    public void Configure(EntityTypeBuilder<PurchaseReturnLines> builder)
    {
        builder.ToTable("PurchaseReturnLines");

        builder.HasKey(x => x.PurchaseReturnLineId);

        builder.Property(x => x.PurchaseReturnLineId).ValueGeneratedOnAdd();

        builder.Property(x => x.ProductType).IsRequired().HasMaxLength(20);
        builder.Property(x => x.ProductCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ProductName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.Unit).IsRequired().HasMaxLength(30);
        builder.Property(x => x.PurchasedQuantity).HasPrecision(18, 2);
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 4);
        builder.Property(x => x.CostAmount).HasPrecision(18, 2);
        builder.Property(x => x.VatRate).HasPrecision(9, 4);
        builder.Property(x => x.VatAmount).HasPrecision(18, 2);
        builder.Property(x => x.VatClaimed).HasPrecision(18, 2);
        builder.Property(x => x.LineTotal).HasPrecision(18, 2);
        builder.Property(x => x.CampaignAmount).HasPrecision(18, 2);
        builder.Property(x => x.TakenFrom).IsRequired();
        builder.Property(x => x.UnitIds).IsRequired();
        builder.Property(x => x.ChassisNos).IsRequired();
        builder.Property(x => x.ShortNotes).IsRequired().HasMaxLength(200);
    }
}
