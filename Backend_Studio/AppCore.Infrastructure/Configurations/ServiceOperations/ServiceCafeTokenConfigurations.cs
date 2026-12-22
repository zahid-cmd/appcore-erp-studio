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
// Service Cafe > Token Serve (tables made by
// ServiceCafe_TokenServe.sql)
//===============================================================

public class CafeTokenServesConfigurations
    : IEntityTypeConfiguration<CafeTokenServes>
{
    public void Configure(EntityTypeBuilder<CafeTokenServes> builder)
    {
        builder.ToTable("CafeTokenServes");
        builder.HasKey(x => x.CafeTokenServeId);
        builder.Property(x => x.CafeTokenServeId).ValueGeneratedOnAdd();
        builder.Property(x => x.ServeNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.JobCardNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.TokenNo).IsRequired().HasMaxLength(20);
        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);
        builder.Property(x => x.RegistrationNo).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ItemCode).IsRequired().HasMaxLength(40);
        builder.Property(x => x.ItemName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.UnitName).IsRequired().HasMaxLength(30);
        builder.Property(x => x.CostAmount).HasPrecision(18, 2);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
        builder.HasIndex(x => x.PublicId).IsUnique();
        builder.HasIndex(x => x.ServeNo).IsUnique();
    }
}

public class CafeTokenServeBatchesConfigurations
    : IEntityTypeConfiguration<CafeTokenServeBatches>
{
    public void Configure(EntityTypeBuilder<CafeTokenServeBatches> builder)
    {
        builder.ToTable("CafeTokenServeBatches");
        builder.HasKey(x => x.CafeTokenServeBatchId);
        builder.Property(x => x.CafeTokenServeBatchId).ValueGeneratedOnAdd();
        builder.Property(x => x.Quantity).HasPrecision(18, 2);
        builder.Property(x => x.UnitCost).HasPrecision(18, 2);
    }
}
