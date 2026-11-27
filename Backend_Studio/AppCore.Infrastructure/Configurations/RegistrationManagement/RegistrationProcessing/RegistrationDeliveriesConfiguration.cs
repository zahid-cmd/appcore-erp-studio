//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Completed / Delivered : EF configuration (tables
// made by RegistrationDelivery_Engine.sql; hand-written pages).
// No database defaults for booleans : EF would skip a 'false'.
//===============================================================

public class RegistrationDeliveriesConfiguration
    : IEntityTypeConfiguration<RegistrationCompletions>,
      IEntityTypeConfiguration<RegistrationDeliveries>
{
    public void Configure(EntityTypeBuilder<RegistrationCompletions> builder)
    {
        builder.ToTable("RegistrationCompletions");
        builder.HasKey(x => x.CompletionId);
        builder.Property(x => x.CompletionId).ValueGeneratedOnAdd();
        builder.HasIndex(x => x.RegistrationProfileId).IsUnique().HasDatabaseName("UX_RegistrationCompletions_Profile");
        builder.Property(x => x.RegistrationNo).IsRequired().HasMaxLength(60);
        builder.Property(x => x.RegistrationDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(300);
        builder.Property(x => x.CommissionAmount).HasPrecision(18, 2);
        builder.Property(x => x.SurplusAmount).HasPrecision(18, 2);
        builder.Property(x => x.JournalVoucherNo).IsRequired().HasMaxLength(30);
    }

    public void Configure(EntityTypeBuilder<RegistrationDeliveries> builder)
    {
        builder.ToTable("RegistrationDeliveries");
        builder.HasKey(x => x.DeliveryId);
        builder.Property(x => x.DeliveryId).ValueGeneratedOnAdd();
        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_RegistrationDeliveries_PublicId");
        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_RegistrationDeliveries_Code");
        builder.HasIndex(x => x.RegistrationProfileId).HasDatabaseName("IX_RegistrationDeliveries_Profile");
        builder.Property(x => x.Code).IsRequired().HasMaxLength(30);
        builder.Property(x => x.DeliveryDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.ProfileNo).IsRequired().HasMaxLength(60);
        builder.Property(x => x.RegistrationNo).IsRequired().HasMaxLength(60);
        builder.Property(x => x.ReceivedBy).IsRequired().HasMaxLength(10);
        builder.Property(x => x.ReceivedByName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.ReceivedByPhone).IsRequired().HasMaxLength(30);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(300);
        builder.Property(x => x.IsCancelled).IsRequired();
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
    }
}
