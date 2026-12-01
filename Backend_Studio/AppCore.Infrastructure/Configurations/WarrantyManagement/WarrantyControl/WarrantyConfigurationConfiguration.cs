//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.WarrantyManagement.WarrantyControl;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.WarrantyManagement.WarrantyControl;


//===============================================================
// Warranty Configuration : EF configurations of the three
// tables (made by WarrantyConfiguration_Tables.sql; hand-written
// page, no Code Synchronization). The DbSets are in AppDbContext
// (a configuration is applied only for a type with a DbSet).
// No database defaults for booleans : EF would skip a 'false'
// value on insert.
//===============================================================

public class WarrantyPartsConfiguration
    : IEntityTypeConfiguration<WarrantyParts>
{
    public void Configure(EntityTypeBuilder<WarrantyParts> builder)
    {
        builder.ToTable("WarrantyParts");

        builder.HasKey(x => x.WarrantyPartId);

        builder.Property(x => x.WarrantyPartId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_WarrantyParts_PublicId");

        builder.Property(x => x.Code).IsRequired().HasMaxLength(20);

        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_WarrantyParts_Code");

        builder.Property(x => x.Name).IsRequired().HasMaxLength(100);

        builder.Property(x => x.DisplayOrder).IsRequired();

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.IsActive).IsRequired();

        builder.Property(x => x.IsDeleted).IsRequired();

        builder.Property(x => x.CreatedBy).IsRequired();

        builder.Property(x => x.CreatedDate).IsRequired();
    }
}


public class WarrantyPoliciesConfiguration
    : IEntityTypeConfiguration<WarrantyPolicies>
{
    public void Configure(EntityTypeBuilder<WarrantyPolicies> builder)
    {
        builder.ToTable("WarrantyPolicies");

        builder.HasKey(x => x.WarrantyPolicyId);

        builder.Property(x => x.WarrantyPolicyId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_WarrantyPolicies_PublicId");

        builder.Property(x => x.Code).IsRequired().HasMaxLength(20);

        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_WarrantyPolicies_Code");

        builder.Property(x => x.Name).IsRequired().HasMaxLength(100);

        builder.Property(x => x.BrandManagementId).IsRequired();

        builder.Property(x => x.EffectiveFrom).IsRequired().HasColumnType("date");

        builder.Property(x => x.EffectiveTo).HasColumnType("date");

        builder.Property(x => x.PeriodValue).IsRequired();

        builder.Property(x => x.PeriodUnit).IsRequired().HasMaxLength(10);

        builder.Property(x => x.ContactPhone).IsRequired().HasMaxLength(50);

        builder.Property(x => x.ContactHours).IsRequired().HasMaxLength(100);

        builder.Property(x => x.Terms).IsRequired();

        builder.Property(x => x.Exclusions).IsRequired();

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.IsActive).IsRequired();

        builder.Property(x => x.IsDeleted).IsRequired();

        builder.Property(x => x.CreatedBy).IsRequired();

        builder.Property(x => x.CreatedDate).IsRequired();
    }
}


public class WarrantyCoveragesConfiguration
    : IEntityTypeConfiguration<WarrantyCoverages>
{
    public void Configure(EntityTypeBuilder<WarrantyCoverages> builder)
    {
        builder.ToTable("WarrantyCoverages");

        builder.HasKey(x => x.WarrantyCoverageId);

        builder.Property(x => x.WarrantyCoverageId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_WarrantyCoverages_PublicId");

        builder.Property(x => x.Code).IsRequired().HasMaxLength(20);

        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UX_WarrantyCoverages_Code");

        builder.Property(x => x.WarrantyPolicyId).IsRequired();

        builder.Property(x => x.WarrantyPartId).IsRequired();

        builder.Property(x => x.PeriodValue).IsRequired();

        builder.Property(x => x.PeriodUnit).IsRequired().HasMaxLength(10);

        builder.Property(x => x.Notes).IsRequired().HasMaxLength(200);

        builder.Property(x => x.IsActive).IsRequired();

        builder.Property(x => x.IsDeleted).IsRequired();

        builder.Property(x => x.CreatedBy).IsRequired();

        builder.Property(x => x.CreatedDate).IsRequired();
    }
}


//===============================================================
// (2026-12-01, WarrantyConfiguration_Rework.sql) coverage models,
// benefits, conditions
//===============================================================

public class WarrantyCoverageModelsConfiguration
    : IEntityTypeConfiguration<WarrantyCoverageModels>
{
    public void Configure(EntityTypeBuilder<WarrantyCoverageModels> builder)
    {
        builder.ToTable("WarrantyCoverageModels");
        builder.HasKey(x => x.WarrantyCoverageModelId);
        builder.Property(x => x.WarrantyCoverageModelId).ValueGeneratedOnAdd();
        builder.Property(x => x.WarrantyCoverageId).IsRequired();
        builder.Property(x => x.BikeModelId).IsRequired();
    }
}

public class WarrantyBenefitsConfiguration
    : IEntityTypeConfiguration<WarrantyBenefits>
{
    public void Configure(EntityTypeBuilder<WarrantyBenefits> builder)
    {
        builder.ToTable("WarrantyBenefits");
        builder.HasKey(x => x.WarrantyBenefitId);
        builder.Property(x => x.WarrantyBenefitId).ValueGeneratedOnAdd();
        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();
        builder.Property(x => x.Code).IsRequired().HasMaxLength(20);
        builder.Property(x => x.BenefitType).IsRequired().HasMaxLength(30);
        builder.Property(x => x.Title).IsRequired().HasMaxLength(150);
        builder.Property(x => x.PeriodUnit).IsRequired().HasMaxLength(10);
        builder.Property(x => x.Notes).IsRequired().HasMaxLength(500);
        builder.Property(x => x.IsActive).IsRequired();
        builder.Property(x => x.IsDeleted).IsRequired();
        builder.Property(x => x.CreatedBy).IsRequired();
        builder.Property(x => x.CreatedDate).IsRequired();
    }
}

public class WarrantyConditionsConfiguration
    : IEntityTypeConfiguration<WarrantyConditions>
{
    public void Configure(EntityTypeBuilder<WarrantyConditions> builder)
    {
        builder.ToTable("WarrantyConditions");
        builder.HasKey(x => x.WarrantyConditionId);
        builder.Property(x => x.WarrantyConditionId).ValueGeneratedOnAdd();
        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();
        builder.Property(x => x.Code).IsRequired().HasMaxLength(20);
        builder.Property(x => x.Kind).IsRequired().HasMaxLength(20);
        builder.Property(x => x.RuleText).IsRequired().HasMaxLength(200);
        builder.Property(x => x.Impact).IsRequired().HasMaxLength(500);
        builder.Property(x => x.IsActive).IsRequired();
        builder.Property(x => x.IsDeleted).IsRequired();
        builder.Property(x => x.CreatedBy).IsRequired();
        builder.Property(x => x.CreatedDate).IsRequired();
    }
}

public class WarrantyConditionPartsConfiguration
    : IEntityTypeConfiguration<WarrantyConditionParts>
{
    public void Configure(EntityTypeBuilder<WarrantyConditionParts> builder)
    {
        builder.ToTable("WarrantyConditionParts");
        builder.HasKey(x => x.WarrantyConditionPartId);
        builder.Property(x => x.WarrantyConditionPartId).ValueGeneratedOnAdd();
        builder.Property(x => x.WarrantyConditionId).IsRequired();
        builder.Property(x => x.WarrantyPartId).IsRequired();
    }
}
