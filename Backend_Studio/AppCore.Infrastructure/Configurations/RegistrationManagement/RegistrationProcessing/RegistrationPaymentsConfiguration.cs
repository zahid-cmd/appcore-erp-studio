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
// Registration Payments : EF configuration (tables made by
// RegistrationPayments_Engine.sql; hand-written page). No
// database defaults for booleans / numbers : EF would skip a
// 'false' / 0.
//===============================================================

public class RegistrationPaymentsConfiguration
    : IEntityTypeConfiguration<RegistrationPayments>,
      IEntityTypeConfiguration<RegistrationPaymentLines>
{
    public void Configure(EntityTypeBuilder<RegistrationPayments> builder)
    {
        builder.ToTable("RegistrationPayments");
        builder.HasKey(x => x.PaymentId);
        builder.Property(x => x.PaymentId).ValueGeneratedOnAdd();
        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_RegistrationPayments_PublicId");
        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_RegistrationPayments_Code");
        builder.Property(x => x.Code).IsRequired().HasMaxLength(30);
        builder.Property(x => x.PaymentType).IsRequired().HasMaxLength(10);
        builder.Property(x => x.PaymentDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.TotalAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.ProfileCount).IsRequired();
        builder.Property(x => x.PaymentModes).IsRequired().HasMaxLength(60);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
        builder.Property(x => x.PaymentVoucherNo).IsRequired().HasMaxLength(30);
        builder.Property(x => x.IsCancelled).IsRequired();
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
    }

    public void Configure(EntityTypeBuilder<RegistrationPaymentLines> builder)
    {
        builder.ToTable("RegistrationPaymentLines");
        builder.HasKey(x => x.PaymentLineId);
        builder.Property(x => x.PaymentLineId).ValueGeneratedOnAdd();
        builder.HasIndex(x => x.PaymentId).HasDatabaseName("IX_RegistrationPaymentLines_Payment");
        builder.HasIndex(x => x.RegistrationProfileId).HasDatabaseName("IX_RegistrationPaymentLines_Profile");
        builder.Property(x => x.ProfileNo).IsRequired().HasMaxLength(60);
        builder.Property(x => x.BrtaFees).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.SubmissionCharges).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.BrtaTips).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.RegistrationCommission).IsRequired().HasPrecision(18, 2);
        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);
    }
}
