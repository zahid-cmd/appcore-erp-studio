//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.MembershipManagement.MembershipAssignment;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Service Uses Configuration (manual file)
// Table + unique indexes : Database\MembershipServiceUses.sql
//===============================================================

public class MembershipServiceUsesConfiguration
    : IEntityTypeConfiguration<MembershipServiceUses>
{
    public void Configure(
        EntityTypeBuilder<MembershipServiceUses> builder)
    {
        builder.ToTable("MembershipServiceUses");

        builder.HasKey(x => x.MembershipServiceUseId);

        builder.Property(x => x.MembershipServiceUseId)
               .ValueGeneratedOnAdd();

        builder.Property(x => x.MembershipId)
               .IsRequired();

        builder.Property(x => x.ServiceNo)
               .IsRequired();

        builder.HasIndex(x => new { x.MembershipId, x.ServiceNo })
               .IsUnique()
               .HasDatabaseName("UX_MembershipServiceUses_Service");

        builder.Property(x => x.DueDate)
               .IsRequired();

        builder.Property(x => x.UsedDate)
               .IsRequired();

        builder.Property(x => x.JobCardId);

        builder.HasIndex(x => x.JobCardId)
               .IsUnique()
               .HasFilter("\"JobCardId\" IS NOT NULL")
               .HasDatabaseName("UX_MembershipServiceUses_JobCard");

        builder.Property(x => x.JobCardNo)
               .IsRequired()
               .HasMaxLength(100);

        builder.Property(x => x.IsConverted)
               .IsRequired();

        builder.Property(x => x.CreatedBy)
               .IsRequired();

        builder.Property(x => x.CreatedDate)
               .IsRequired();
    }
}
