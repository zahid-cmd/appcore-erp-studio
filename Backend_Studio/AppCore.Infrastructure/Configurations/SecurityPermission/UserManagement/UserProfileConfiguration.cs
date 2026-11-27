//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.SecurityPermission.UserManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Persistence.Configurations.SecurityPermission.UserManagement;


//===============================================================
// User Profile Configuration
//===============================================================

public class UserProfileConfiguration
    : IEntityTypeConfiguration<UserProfile>
{
    //===============================================================
    // Configure
    //===============================================================

    public void Configure(
        EntityTypeBuilder<UserProfile> builder)
    {
        //===========================================================
        // Table
        //===========================================================

        builder.ToTable("UserProfiles");


        //===========================================================
        // Primary Key
        //===========================================================

        builder.HasKey(x => x.UserProfileId);


        // Public Id (links and API calls; uuid v7)

        builder.Property(x => x.PublicId)

               .IsRequired()

               .HasDefaultValueSql("uuidv7()");


        builder.HasIndex(x => x.PublicId)

               .IsUnique()

               .HasDatabaseName("UX_UserProfiles_PublicId");

        builder.Property(x => x.UserProfileId)
               .ValueGeneratedOnAdd();


        //===========================================================
        // Profile Code
        //===========================================================

        builder.Property(x => x.ProfileCode)
               .IsRequired()
               .HasMaxLength(30);

        builder.HasIndex(x => x.ProfileCode)
               .IsUnique();


        //===========================================================
        // User Name / Login ID
        //===========================================================

        builder.Property(x => x.UserName)
               .IsRequired()
               .HasMaxLength(100);

        builder.HasIndex(x => x.UserName)
               .IsUnique();


        //===========================================================
        // Display Name
        //===========================================================

        builder.Property(x => x.DisplayName)
               .IsRequired()
               .HasMaxLength(150);


        //===========================================================
        // Full Name
        //===========================================================

        builder.Property(x => x.FullName)
               .IsRequired()
               .HasMaxLength(200);


        //===========================================================
        // Designation
        //===========================================================

        builder.Property(x => x.DesignationId);


        //===========================================================
        // Contact Information
        //===========================================================

        builder.Property(x => x.Email)
               .IsRequired()
               .HasMaxLength(200);

        builder.Property(x => x.MobileNo)
               .IsRequired()
               .HasMaxLength(30);


        //===========================================================
        // User Profile Photo
        //===========================================================

        builder.Property(x => x.UserPhotoPath)
               .IsRequired()
               .HasMaxLength(500);


        //===========================================================
        // Status
        //===========================================================

        builder.Property(x => x.IsActive)
               .IsRequired()
               .HasDefaultValue(true);

        // Document Signing Authority (OurMushak63_Engine.sql)
        builder.Property(x => x.IsDocumentSigningAuthority)
               .IsRequired()
               .HasDefaultValue(false);


        //===========================================================
        // Soft Delete
        //===========================================================

        builder.Property(x => x.IsDeleted)
               .IsRequired();

        builder.Property(x => x.DeletedBy);

        builder.Property(x => x.DeletedDate);


        //===========================================================
        // Audit Information
        //===========================================================

        builder.Property(x => x.CreatedBy)
               .IsRequired();

        builder.Property(x => x.CreatedDate)
               .IsRequired();

        builder.Property(x => x.ModifiedBy);

        builder.Property(x => x.ModifiedDate);
    }
}