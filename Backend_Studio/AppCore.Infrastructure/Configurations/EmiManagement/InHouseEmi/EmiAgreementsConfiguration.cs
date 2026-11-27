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
// EMI Agreements and their instalments : EF configuration (tables
// made by EmiAgreements_Engine.sql; hand-written page, no Code
// Sync).
//===============================================================

public class EmiAgreementsConfiguration
    : IEntityTypeConfiguration<EmiAgreements>
{
    public void Configure(EntityTypeBuilder<EmiAgreements> builder)
    {
        builder.ToTable("EmiAgreements");

        builder.HasKey(x => x.EmiAgreementId);

        builder.Property(x => x.EmiAgreementId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();
        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_EmiAgreements_PublicId");

        builder.Property(x => x.AgreementNo).IsRequired().HasMaxLength(20);
        builder.HasIndex(x => x.AgreementNo).IsUnique().HasDatabaseName("UX_EmiAgreements_AgreementNo");

        builder.Property(x => x.BranchName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.InvoicePageType).IsRequired().HasMaxLength(10);
        builder.Property(x => x.InvoiceNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.CustomerCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.CustomerPhone).IsRequired().HasMaxLength(50);
        builder.Property(x => x.ReceivableLedgerCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.PlanCode).IsRequired().HasMaxLength(20);
        builder.Property(x => x.PlanName).IsRequired().HasMaxLength(100);
        builder.Property(x => x.InterestMethod).IsRequired().HasMaxLength(10);
        builder.Property(x => x.InterestRate).HasPrecision(7, 3);
        builder.Property(x => x.LumpBaseAmount).HasPrecision(18, 2);
        builder.Property(x => x.LumpInterestAmount).HasPrecision(18, 2);
        builder.Property(x => x.LumpBasis).IsRequired().HasMaxLength(15);
        builder.Property(x => x.PenaltyType).IsRequired().HasMaxLength(10);
        builder.Property(x => x.PenaltyValue).HasPrecision(18, 2);
        builder.Property(x => x.RebatePercent).HasPrecision(5, 2);
        builder.Property(x => x.InvoiceTotal).HasPrecision(18, 2);
        builder.Property(x => x.DownPayment).HasPrecision(18, 2);
        builder.Property(x => x.FinancedAmount).HasPrecision(18, 2);
        builder.Property(x => x.InstalmentAmount).HasPrecision(18, 2);
        builder.Property(x => x.InterestTotal).HasPrecision(18, 2);
        builder.Property(x => x.PrincipalPaid).HasPrecision(18, 2);
        builder.Property(x => x.InterestPaid).HasPrecision(18, 2);
        builder.Property(x => x.PenaltyPaid).HasPrecision(18, 2);

        builder.Property(x => x.InterestRebated).HasPrecision(18, 2);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(500);
    }
}

public class EmiAgreementInstalmentsConfiguration
    : IEntityTypeConfiguration<EmiAgreementInstalments>
{
    public void Configure(EntityTypeBuilder<EmiAgreementInstalments> builder)
    {
        builder.ToTable("EmiAgreementInstalments");

        builder.HasKey(x => x.EmiAgreementInstalmentId);

        builder.Property(x => x.EmiAgreementInstalmentId).ValueGeneratedOnAdd();

        builder.HasIndex(x => new { x.EmiAgreementId, x.InstalmentNo }).IsUnique().HasDatabaseName("UX_EmiAgreementInstalments_No");

        builder.Property(x => x.Principal).HasPrecision(18, 2);
        builder.Property(x => x.Interest).HasPrecision(18, 2);
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.PrincipalPaid).HasPrecision(18, 2);
        builder.Property(x => x.InterestPaid).HasPrecision(18, 2);
        builder.Property(x => x.PenaltyPaid).HasPrecision(18, 2);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);
    }
}
