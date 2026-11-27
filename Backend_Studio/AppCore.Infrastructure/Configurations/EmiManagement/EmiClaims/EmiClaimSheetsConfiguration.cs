//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.EmiManagement.EmiClaims;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.EmiManagement.EmiClaims;

//===============================================================
// EMI Claim Sheets : EF configuration (tables made by
// EmiClaimSheets_Engine.sql; hand-written page). No database
// defaults for booleans / numbers : EF would skip a 'false' / 0.
//===============================================================

public class EmiClaimSheetsConfiguration
    : IEntityTypeConfiguration<EmiClaimSheets>
{
    public void Configure(EntityTypeBuilder<EmiClaimSheets> builder)
    {
        builder.ToTable("EmiClaimSheets");

        builder.HasKey(x => x.EmiClaimSheetId);

        builder.Property(x => x.EmiClaimSheetId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_EmiClaimSheets_PublicId");

        builder.HasIndex(x => x.SheetNo).IsUnique().HasDatabaseName("UX_EmiClaimSheets_SheetNo");

        builder.HasIndex(x => x.BrandId).HasDatabaseName("IX_EmiClaimSheets_Brand");

        builder.Property(x => x.SheetNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.SheetDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.BrandCode).IsRequired().HasMaxLength(30);

        builder.Property(x => x.BrandName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.PeriodFrom).IsRequired().HasColumnType("date");

        builder.Property(x => x.PeriodTo).IsRequired().HasColumnType("date");

        builder.Property(x => x.ClaimCharge).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.ClaimInterest).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.ClaimTotal).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.ApprovedTotal).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.CutTotal).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.CollectedTotal).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.ApprovalDate).HasColumnType("date");

        builder.Property(x => x.CutVoucherNos).IsRequired().HasMaxLength(200);

        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);

        // Close Balance (EmiClaimCollections_Engine.sql)
        builder.Property(x => x.WrittenOffTotal).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.CloseDate).HasColumnType("date");

        builder.Property(x => x.CloseReason).IsRequired().HasMaxLength(300);

        builder.Property(x => x.CloseVoucherNo).IsRequired().HasMaxLength(30);
    }
}

public class EmiClaimSheetLinesConfiguration
    : IEntityTypeConfiguration<EmiClaimSheetLines>
{
    public void Configure(EntityTypeBuilder<EmiClaimSheetLines> builder)
    {
        builder.ToTable("EmiClaimSheetLines");

        builder.HasKey(x => x.EmiClaimSheetLineId);

        builder.Property(x => x.EmiClaimSheetLineId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.EmiClaimSheetId).HasDatabaseName("IX_EmiClaimSheetLines_Sheet");

        builder.Property(x => x.Source).IsRequired().HasMaxLength(5);

        builder.Property(x => x.InvoiceNo).IsRequired().HasMaxLength(40);

        builder.Property(x => x.InvoiceDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(250);

        builder.Property(x => x.CustomerPhone).IsRequired().HasMaxLength(40);

        builder.Property(x => x.ItemText).IsRequired().HasMaxLength(400);

        builder.Property(x => x.CardName).IsRequired().HasMaxLength(150);

        builder.Property(x => x.SchemeCode).IsRequired().HasMaxLength(20);

        builder.Property(x => x.ClaimLedgerCode).IsRequired().HasMaxLength(40);

        builder.Property(x => x.ClaimCharge).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.ClaimInterest).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.ClaimAmount).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.ApprovedAmount).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.CutReason).IsRequired().HasMaxLength(200);

        builder.Property(x => x.CutVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.IsActive).IsRequired();
    }
}
