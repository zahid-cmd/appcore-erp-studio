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
// Documents Portal : EF configurations (DocumentsPortal_Engine.sql)
//===============================================================

public class PurchaseMushakFilesConfiguration
    : IEntityTypeConfiguration<PurchaseMushakFiles>
{
    public void Configure(EntityTypeBuilder<PurchaseMushakFiles> builder)
    {
        builder.ToTable("PurchaseMushakFiles");

        builder.HasKey(x => x.PurchaseMushakFileId);

        builder.Property(x => x.PurchaseMushakFileId).ValueGeneratedOnAdd();

        builder.Property(x => x.FileName).IsRequired().HasMaxLength(255);

        builder.Property(x => x.ContentType).IsRequired().HasMaxLength(100);

        builder.Property(x => x.Content).IsRequired().HasColumnType("bytea");

        builder.HasIndex(x => x.PurchaseId).IsUnique().HasDatabaseName("UX_PurchaseMushakFiles_Purchase");
    }
}


public class SpecimenLettersConfiguration
    : IEntityTypeConfiguration<SpecimenLetters>
{
    public void Configure(EntityTypeBuilder<SpecimenLetters> builder)
    {
        builder.ToTable("SpecimenLetters");

        builder.HasKey(x => x.SpecimenLetterId);

        builder.Property(x => x.SpecimenLetterId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_SpecimenLetters_PublicId");

        builder.Property(x => x.LetterNo).IsRequired().HasMaxLength(40);

        // per brand (2026-11-23)
        builder.Property(x => x.BrandManagementId).IsRequired();

        builder.HasIndex(x => x.BrandManagementId).HasDatabaseName("IX_SpecimenLetters_Brand");

        builder.HasIndex(x => x.LetterNo).IsUnique().HasDatabaseName("UX_SpecimenLetters_LetterNo");

        builder.Property(x => x.EffectiveFrom).IsRequired().HasColumnType("date");

        builder.Property(x => x.EffectiveTo).HasColumnType("date");

        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.FileName).IsRequired().HasMaxLength(255);

        builder.Property(x => x.ContentType).IsRequired().HasMaxLength(100);

        builder.Property(x => x.Content).IsRequired().HasColumnType("bytea");
    }
}


public class DocumentPrintLogsConfiguration
    : IEntityTypeConfiguration<DocumentPrintLogs>
{
    public void Configure(EntityTypeBuilder<DocumentPrintLogs> builder)
    {
        builder.ToTable("DocumentPrintLogs");

        builder.HasKey(x => x.DocumentPrintLogId);

        builder.Property(x => x.DocumentPrintLogId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.Property(x => x.ChassisNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.InvoiceNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.Documents).IsRequired().HasMaxLength(1000);

        builder.Property(x => x.Reason).IsRequired().HasMaxLength(100);

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.PrintedByName).IsRequired().HasMaxLength(150);

        builder.HasIndex(x => x.MotorBikeUnitId).HasDatabaseName("IX_DocumentPrintLogs_Unit");
    }
}


public class DocumentPrintSetsConfiguration
    : IEntityTypeConfiguration<DocumentPrintSets>
{
    public void Configure(EntityTypeBuilder<DocumentPrintSets> builder)
    {
        builder.ToTable("DocumentPrintSets");

        builder.HasKey(x => x.DocumentPrintSetId);

        builder.Property(x => x.DocumentPrintSetId).ValueGeneratedOnAdd();

        builder.Property(x => x.SetText).IsRequired().HasMaxLength(500);

        builder.HasIndex(x => x.UserProfileId).IsUnique().HasDatabaseName("UX_DocumentPrintSets_User");
    }
}
