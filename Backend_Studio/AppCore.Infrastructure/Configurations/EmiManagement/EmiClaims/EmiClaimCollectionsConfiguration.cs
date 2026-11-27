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
// EMI Claim Collections : EF configuration (tables made by
// EmiClaimCollections_Engine.sql; hand-written page). No database
// defaults for booleans / numbers : EF would skip a 'false' / 0.
//===============================================================

public class EmiClaimCollectionsConfiguration
    : IEntityTypeConfiguration<EmiClaimCollections>
{
    public void Configure(EntityTypeBuilder<EmiClaimCollections> builder)
    {
        builder.ToTable("EmiClaimCollections");

        builder.HasKey(x => x.EmiClaimCollectionId);

        builder.Property(x => x.EmiClaimCollectionId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_EmiClaimCollections_PublicId");

        builder.HasIndex(x => x.CollectionNo).IsUnique().HasDatabaseName("UX_EmiClaimCollections_No");

        builder.HasIndex(x => x.BrandId).HasDatabaseName("IX_EmiClaimCollections_Brand");

        builder.Property(x => x.CollectionNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.CollectionDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.BrandCode).IsRequired().HasMaxLength(30);

        builder.Property(x => x.BrandName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.ReceiveMode).IsRequired().HasMaxLength(15);

        builder.Property(x => x.DebitLedgerCode).IsRequired().HasMaxLength(40);

        builder.Property(x => x.DebitLedgerName).IsRequired().HasMaxLength(250);

        builder.Property(x => x.SupplierCode).IsRequired().HasMaxLength(40);

        builder.Property(x => x.SupplierName).IsRequired().HasMaxLength(250);

        builder.Property(x => x.ReferenceNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.SheetCount).IsRequired();

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.IsCancelled).IsRequired();

        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
        builder.Property(x => x.IsDeleted).IsRequired();
    }
}

public class EmiClaimCollectionLinesConfiguration
    : IEntityTypeConfiguration<EmiClaimCollectionLines>
{
    public void Configure(EntityTypeBuilder<EmiClaimCollectionLines> builder)
    {
        builder.ToTable("EmiClaimCollectionLines");

        builder.HasKey(x => x.EmiClaimCollectionLineId);

        builder.Property(x => x.EmiClaimCollectionLineId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.EmiClaimCollectionId).HasDatabaseName("IX_EmiClaimCollectionLines_Collection");

        builder.HasIndex(x => x.EmiClaimSheetId).HasDatabaseName("IX_EmiClaimCollectionLines_Sheet");

        builder.Property(x => x.SheetNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.BalanceBefore).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.ClaimLedgerCode).IsRequired().HasMaxLength(40);
    }
}
