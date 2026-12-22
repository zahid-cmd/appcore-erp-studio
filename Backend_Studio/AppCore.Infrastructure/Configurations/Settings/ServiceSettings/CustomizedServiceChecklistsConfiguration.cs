//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.Settings.ServiceSettings;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.Settings.ServiceSettings;


//===============================================================
// Customized Service Checklist (MANUAL; NO Code Sync)
//===============================================================

public class CustomizedServiceChecklistsConfiguration :
    IEntityTypeConfiguration<CustomizedServiceChecklists>
{
    public void Configure(EntityTypeBuilder<CustomizedServiceChecklists> builder)
    {
        builder.ToTable("CustomizedServiceChecklists");

        builder.HasKey(x => x.CustomizedServiceChecklistId);

        builder.Property(x => x.CustomizedServiceChecklistId).ValueGeneratedOnAdd();

        builder.HasIndex(x => new { x.CustomizedServiceId, x.LaborChartId }).IsUnique();
    }
}
