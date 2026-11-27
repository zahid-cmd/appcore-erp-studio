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
// Tax Token Renewals : EF configuration (tables made by
// TaxTokenRenewals_Engine.sql; hand-written page). No database
// defaults for booleans / numbers : EF would skip a 'false' / 0.
//===============================================================

public class TaxTokenBikesConfiguration
    : IEntityTypeConfiguration<TaxTokenBikes>
{
    public void Configure(EntityTypeBuilder<TaxTokenBikes> builder)
    {
        builder.ToTable("TaxTokenBikes");

        builder.HasKey(x => x.TaxTokenBikeId);

        builder.Property(x => x.TaxTokenBikeId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_TaxTokenBikes_PublicId");

        builder.Property(x => x.Source).IsRequired().HasMaxLength(10);

        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.CustomerPhone).IsRequired().HasMaxLength(30);

        builder.Property(x => x.RegistrationNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.ChassisNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.EngineNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.ModelName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.RegistrationTypeName).IsRequired().HasMaxLength(150);

        builder.Property(x => x.RegisteredDate).HasColumnType("date");

        builder.Property(x => x.TokenExpiry).IsRequired().HasColumnType("date");

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
    }
}


public class TaxTokenRenewalsConfiguration
    : IEntityTypeConfiguration<TaxTokenRenewals>
{
    public void Configure(EntityTypeBuilder<TaxTokenRenewals> builder)
    {
        builder.ToTable("TaxTokenRenewals");

        builder.HasKey(x => x.RenewalId);

        builder.Property(x => x.RenewalId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_TaxTokenRenewals_PublicId");

        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_TaxTokenRenewals_Code");

        builder.HasIndex(x => x.TaxTokenBikeId).HasDatabaseName("IX_TaxTokenRenewals_Bike");

        builder.Property(x => x.Code).IsRequired().HasMaxLength(30);

        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);

        builder.Property(x => x.RenewalDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.OldExpiry).IsRequired().HasColumnType("date");

        builder.Property(x => x.BrtaFee).HasPrecision(18, 2);

        builder.Property(x => x.LateFine).HasPrecision(18, 2);

        builder.Property(x => x.ServiceCharge).HasPrecision(18, 2);

        builder.Property(x => x.Amount).HasPrecision(18, 2);

        builder.Property(x => x.PaymentModes).IsRequired().HasMaxLength(60);

        builder.Property(x => x.ReceiptVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.BrtaDate).HasColumnType("date");

        builder.Property(x => x.BrtaModes).IsRequired().HasMaxLength(60);

        builder.Property(x => x.BrtaVoucherNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.RenewedDate).HasColumnType("date");

        builder.Property(x => x.NewExpiry).HasColumnType("date");

        builder.Property(x => x.TokenNo).IsRequired().HasMaxLength(60);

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


public class TaxTokenCallsConfiguration
    : IEntityTypeConfiguration<TaxTokenCalls>
{
    public void Configure(EntityTypeBuilder<TaxTokenCalls> builder)
    {
        builder.ToTable("TaxTokenCalls");

        builder.HasKey(x => x.CallId);

        builder.Property(x => x.CallId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.TaxTokenBikeId).HasDatabaseName("IX_TaxTokenCalls_Bike");

        builder.Property(x => x.Result).IsRequired().HasMaxLength(30);

        builder.Property(x => x.Notes).IsRequired().HasMaxLength(300);

        builder.Property(x => x.NextDate).HasColumnType("date");

        builder.Property(x => x.CalledByName).IsRequired().HasMaxLength(150);
    }
}
