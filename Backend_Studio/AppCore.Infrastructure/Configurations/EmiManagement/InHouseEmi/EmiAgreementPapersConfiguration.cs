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
// EMI Agreement Papers and their cheques : EF configuration
// (tables made by EmiAgreementPapers_Engine.sql; hand-written
// page, no Code Sync).
//===============================================================

public class EmiAgreementPapersConfiguration
    : IEntityTypeConfiguration<EmiAgreementPapers>
{
    public void Configure(EntityTypeBuilder<EmiAgreementPapers> builder)
    {
        builder.ToTable("EmiAgreementPapers");

        builder.HasKey(x => x.EmiAgreementPaperId);

        builder.Property(x => x.EmiAgreementPaperId).ValueGeneratedOnAdd();

        builder.HasIndex(x => x.EmiAgreementId).IsUnique().HasDatabaseName("UX_EmiAgreementPapers_Agreement");

        builder.Property(x => x.CustomerFatherName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.CustomerMotherName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.CustomerNidNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.CustomerAddress).IsRequired().HasMaxLength(500);

        builder.Property(x => x.GuarantorName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.GuarantorFatherName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.GuarantorMotherName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.GuarantorNidNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.GuarantorAddress).IsRequired().HasMaxLength(500);
        builder.Property(x => x.GuarantorPhone).IsRequired().HasMaxLength(50);
        builder.Property(x => x.GuarantorRelation).IsRequired().HasMaxLength(100);

        builder.Property(x => x.Witness1Name).IsRequired().HasMaxLength(250);
        builder.Property(x => x.Witness1Address).IsRequired().HasMaxLength(500);
        builder.Property(x => x.Witness1Phone).IsRequired().HasMaxLength(50);
        builder.Property(x => x.Witness2Name).IsRequired().HasMaxLength(250);
        builder.Property(x => x.Witness2Address).IsRequired().HasMaxLength(500);
        builder.Property(x => x.Witness2Phone).IsRequired().HasMaxLength(50);
        builder.Property(x => x.Witness3Name).IsRequired().HasMaxLength(250);
        builder.Property(x => x.Witness3Address).IsRequired().HasMaxLength(500);
        builder.Property(x => x.Witness3Phone).IsRequired().HasMaxLength(50);

        builder.Property(x => x.SignatoryName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.SignatoryTitle).IsRequired().HasMaxLength(100);
    }
}

public class EmiAgreementSignatoriesConfiguration
    : IEntityTypeConfiguration<EmiAgreementSignatories>
{
    public void Configure(EntityTypeBuilder<EmiAgreementSignatories> builder)
    {
        builder.ToTable("EmiAgreementSignatories");

        builder.HasKey(x => x.BranchId);

        builder.Property(x => x.BranchId).ValueGeneratedNever();

        builder.Property(x => x.SignatoryName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.SignatoryTitle).IsRequired().HasMaxLength(100);
        builder.Property(x => x.PaperLanguage).IsRequired().HasMaxLength(20);
    }
}

public class EmiAgreementChequesConfiguration
    : IEntityTypeConfiguration<EmiAgreementCheques>
{
    public void Configure(EntityTypeBuilder<EmiAgreementCheques> builder)
    {
        builder.ToTable("EmiAgreementCheques");

        builder.HasKey(x => x.EmiAgreementChequeId);

        builder.Property(x => x.EmiAgreementChequeId).ValueGeneratedOnAdd();

        builder.HasIndex(x => new { x.EmiAgreementId, x.LineNo }).HasDatabaseName("IX_EmiAgreementCheques_Agreement");

        builder.Property(x => x.ChequeType).IsRequired().HasMaxLength(15);
        builder.Property(x => x.BankName).IsRequired().HasMaxLength(250);
        builder.Property(x => x.ChequeNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(250);
    }
}
