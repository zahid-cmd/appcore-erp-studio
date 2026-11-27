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
// Used Bikes : EF configuration (table made by
// UsedBikes_Engine.sql; hand-written page, no Code Sync). No
// database defaults for booleans : EF would skip a 'false' value
// on insert.
//===============================================================

public class UsedBikesConfiguration
    : IEntityTypeConfiguration<UsedBikes>
{
    public void Configure(EntityTypeBuilder<UsedBikes> builder)
    {
        builder.ToTable("UsedBikes");

        builder.HasKey(x => x.UsedBikeId);

        builder.Property(x => x.UsedBikeId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).IsRequired();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_UsedBikes_PublicId");

        builder.Property(x => x.ProductId).IsRequired();
        builder.Property(x => x.ProductCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ProductName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.ChassisNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.EngineNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.BranchId).IsRequired();
        builder.Property(x => x.Source).IsRequired().HasMaxLength(15);
        builder.Property(x => x.SourceNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.SourceDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.CustomerCode).IsRequired().HasMaxLength(30);
        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.AcquiredValue).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.MakeReadyCost).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.MakeReadyNote).IsRequired().HasMaxLength(300);
        builder.Property(x => x.ResalePrice).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);
        builder.Property(x => x.IsDeleted).IsRequired();
        builder.Property(x => x.CreatedBy).IsRequired();
        builder.Property(x => x.CreatedDate).IsRequired();
    }
}
