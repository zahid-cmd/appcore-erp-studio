//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.EmiManagement.InHouseEmi;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.EmiManagement.InHouseEmi;

//===============================================================
// EMI Collections and their lines : EF configuration (tables made
// by EmiCollections_Engine.sql; hand-written page, no Code Sync).
//===============================================================

public class EmiCollectionsConfiguration
    : IEntityTypeConfiguration<EmiCollections>
{
    public void Configure(EntityTypeBuilder<EmiCollections> builder)
    {
        builder.ToTable("EmiCollections");

        builder.HasKey(x => x.EmiCollectionId);

        builder.Property(x => x.EmiCollectionId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_EmiCollections_PublicId");

        builder.Property(x => x.CollectionNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.ChargeVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.AgreementNo).IsRequired().HasMaxLength(20);

        builder.Property(x => x.InvoiceNo).IsRequired().HasMaxLength(50);

        builder.Property(x => x.CustomerCode).IsRequired().HasMaxLength(50);

        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(250);

        builder.Property(x => x.Principal).HasPrecision(18, 2);

        builder.Property(x => x.Interest).HasPrecision(18, 2);

        builder.Property(x => x.Penalty).HasPrecision(18, 2);

        builder.Property(x => x.Amount).HasPrecision(18, 2);

        builder.Property(x => x.Rebate).HasPrecision(18, 2);

        builder.Property(x => x.ReceivedIn).IsRequired().HasMaxLength(500);

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
    }
}

public class EmiCollectionLinesConfiguration
    : IEntityTypeConfiguration<EmiCollectionLines>
{
    public void Configure(EntityTypeBuilder<EmiCollectionLines> builder)
    {
        builder.ToTable("EmiCollectionLines");

        builder.HasKey(x => x.EmiCollectionLineId);

        builder.Property(x => x.EmiCollectionLineId).ValueGeneratedOnAdd();

        builder.Property(x => x.Principal).HasPrecision(18, 2);

        builder.Property(x => x.Interest).HasPrecision(18, 2);

        builder.Property(x => x.Penalty).HasPrecision(18, 2);

        builder.Property(x => x.Rebate).HasPrecision(18, 2);
    }
}
