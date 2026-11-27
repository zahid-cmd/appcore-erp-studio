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
// Registration Fees : EF configuration (table made by
// RegistrationFees_Engine.sql; hand-written page). No database
// defaults for booleans / numbers : EF would skip a 'false' / 0.
//===============================================================

public class RegistrationFeeEntriesConfiguration
    : IEntityTypeConfiguration<RegistrationFeeEntries>
{
    public void Configure(EntityTypeBuilder<RegistrationFeeEntries> builder)
    {
        builder.ToTable("RegistrationFeeEntries");

        builder.HasKey(x => x.FeeEntryId);

        builder.Property(x => x.FeeEntryId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_RegistrationFeeEntries_PublicId");

        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_RegistrationFeeEntries_Code");

        builder.HasIndex(x => x.RegistrationProfileId).HasDatabaseName("IX_RegistrationFeeEntries_Profile");

        builder.Property(x => x.Code).IsRequired().HasMaxLength(30);

        builder.Property(x => x.EntryType).IsRequired().HasMaxLength(15);

        builder.Property(x => x.EntryDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.ProfileNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.PaymentModes).IsRequired().HasMaxLength(60);

        builder.Property(x => x.VoucherType).IsRequired().HasMaxLength(10);

        builder.Property(x => x.VoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.IsCancelled).IsRequired();

        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
    }
}
