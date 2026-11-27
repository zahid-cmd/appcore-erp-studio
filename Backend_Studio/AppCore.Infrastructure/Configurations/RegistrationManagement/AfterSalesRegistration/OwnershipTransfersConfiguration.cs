//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Ownership Transfers : EF configuration (table made by
// OwnershipTransfers_Engine.sql; hand-written page). No database
// defaults for booleans / numbers : EF would skip a 'false' / 0.
//===============================================================

public class OwnershipTransfersConfiguration
    : IEntityTypeConfiguration<OwnershipTransfers>
{
    public void Configure(EntityTypeBuilder<OwnershipTransfers> builder)
    {
        builder.ToTable("OwnershipTransfers");

        builder.HasKey(x => x.TransferId);

        builder.Property(x => x.TransferId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_OwnershipTransfers_PublicId");

        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_OwnershipTransfers_Code");

        builder.HasIndex(x => x.TaxTokenBikeId).HasDatabaseName("IX_OwnershipTransfers_Bike");

        builder.Property(x => x.Code).IsRequired().HasMaxLength(30);

        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);

        builder.Property(x => x.TransferDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.FromCustomerName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.FromCustomerPhone).IsRequired().HasMaxLength(30);

        builder.Property(x => x.ToCustomerName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.ToCustomerPhone).IsRequired().HasMaxLength(30);

        builder.Property(x => x.Documents).IsRequired().HasMaxLength(300);

        builder.Property(x => x.BrtaFee).HasPrecision(18, 2);

        builder.Property(x => x.ServiceCharge).HasPrecision(18, 2);

        builder.Property(x => x.Amount).HasPrecision(18, 2);

        builder.Property(x => x.PaymentModes).IsRequired().HasMaxLength(60);

        builder.Property(x => x.ReceiptVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.BrtaDate).HasColumnType("date");

        builder.Property(x => x.BrtaModes).IsRequired().HasMaxLength(60);

        builder.Property(x => x.BrtaVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.CompletedDate).HasColumnType("date");

        builder.Property(x => x.ReferenceNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.JournalVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.HandedOverDate).HasColumnType("date");

        builder.Property(x => x.HandedTo).IsRequired().HasMaxLength(10);

        builder.Property(x => x.HandedToName).IsRequired().HasMaxLength(150);

        builder.Property(x => x.HandedToPhone).IsRequired().HasMaxLength(30);

        builder.Property(x => x.RefundVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
    }
}
