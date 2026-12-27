//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.Settings.GeneralSettings;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Persistence.Configurations.Settings.GeneralSettings;


//===============================================================
// Operation Guideline Edits (owner 2026-12-25)
// MANUAL : OperationGuidelineEdits_Engine.sql; NO Code Sync.
//===============================================================

public class OperationGuidelineEditsConfiguration
    : IEntityTypeConfiguration<OperationGuidelineEdits>
{
    public void Configure
    (
        EntityTypeBuilder<OperationGuidelineEdits> builder
    )
    {
        builder.ToTable("OperationGuidelineEdits");

        builder.HasKey(x => x.OperationGuidelineEditId);

        builder.Property(x => x.OperationGuidelineEditId)
            .ValueGeneratedOnAdd();

        builder.Property(x => x.ModuleCode)
            .IsRequired()
            .HasMaxLength(60);

        builder.Property(x => x.OperationKey)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(x => x.Section)
            .IsRequired()
            .HasMaxLength(20);

        builder.Property(x => x.OriginalEn)
            .IsRequired();

        builder.Property(x => x.En)
            .IsRequired();

        builder.Property(x => x.Bn)
            .IsRequired();
    }
}
