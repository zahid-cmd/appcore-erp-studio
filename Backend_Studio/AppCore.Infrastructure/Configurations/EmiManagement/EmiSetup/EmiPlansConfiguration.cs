//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.EmiManagement.EmiSetup;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.EmiManagement.EmiSetup;

//===============================================================
// EMI Plans : EF configuration (table made by EmiPlans_Engine.sql;
// hand-written page, no Code Sync). No database defaults for
// booleans : EF would skip a 'false' value on insert.
//===============================================================

public class EmiPlansConfiguration
    : IEntityTypeConfiguration<EmiPlans>
{
    public void Configure(EntityTypeBuilder<EmiPlans> builder)
    {
        builder.ToTable("EmiPlans");

        builder.HasKey(x => x.EmiPlanId);

        builder.Property(x => x.EmiPlanId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();
        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_EmiPlans_PublicId");

        builder.Property(x => x.Code).IsRequired().HasMaxLength(20);
        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_EmiPlans_Code");

        builder.Property(x => x.Name).IsRequired().HasMaxLength(100);
        builder.Property(x => x.InterestMethod).IsRequired().HasMaxLength(10);
        builder.Property(x => x.InterestRate).IsRequired().HasPrecision(7, 3);
        builder.Property(x => x.LumpBaseAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.LumpInterestAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.LumpBasis).IsRequired().HasMaxLength(15);
        builder.Property(x => x.MinMonths).IsRequired();
        builder.Property(x => x.MaxMonths).IsRequired();
        builder.Property(x => x.MinDownPaymentPercent).IsRequired().HasPrecision(5, 2);
        builder.Property(x => x.DownPaymentType).IsRequired().HasMaxLength(10);
        builder.Property(x => x.MinDownPaymentAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.PenaltyType).IsRequired().HasMaxLength(10);
        builder.Property(x => x.PenaltyValue).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.GraceDays).IsRequired();
        builder.Property(x => x.RebatePercent).IsRequired().HasPrecision(5, 2);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
        builder.Property(x => x.IsActive).IsRequired();
        builder.Property(x => x.IsDeleted).IsRequired();
        builder.Property(x => x.CreatedBy).IsRequired();
        builder.Property(x => x.CreatedDate).IsRequired();
    }
}
