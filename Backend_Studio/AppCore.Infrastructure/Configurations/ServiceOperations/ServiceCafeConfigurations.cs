//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe (tables made by
// ServiceCafe_Engine.sql; hand-written, no Code Sync). No database
// defaults for booleans : EF would skip a 'false' value on insert.
//===============================================================

public class CafeCategoriesConfigurations
    : IEntityTypeConfiguration<CafeCategories>
{
    public void Configure(EntityTypeBuilder<CafeCategories> builder)
    {
        builder.ToTable("CafeCategories");
        builder.HasKey(x => x.CafeCategoryId);
        builder.Property(x => x.CafeCategoryId).ValueGeneratedOnAdd();
        builder.Property(x => x.Code).IsRequired().HasMaxLength(20);
        builder.Property(x => x.Name).IsRequired().HasMaxLength(100);
        builder.Property(x => x.InventoryGroupCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.CogsGroupCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.SalesGroupCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
        builder.Property(x => x.IsActive).IsRequired();
        builder.Property(x => x.IsDeleted).IsRequired();
    }
}


public class CafeSubCategoriesConfigurations
    : IEntityTypeConfiguration<CafeSubCategories>
{
    public void Configure(EntityTypeBuilder<CafeSubCategories> builder)
    {
        builder.ToTable("CafeSubCategories");
        builder.HasKey(x => x.CafeSubCategoryId);
        builder.Property(x => x.CafeSubCategoryId).ValueGeneratedOnAdd();
        builder.Property(x => x.Code).IsRequired().HasMaxLength(30);
        builder.Property(x => x.Name).IsRequired().HasMaxLength(100);
        builder.Property(x => x.InventorySubGroupCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.CogsSubGroupCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.SalesSubGroupCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
        builder.Property(x => x.IsActive).IsRequired();
        builder.Property(x => x.IsDeleted).IsRequired();
    }
}


public class CafeItemsConfigurations
    : IEntityTypeConfiguration<CafeItems>
{
    public void Configure(EntityTypeBuilder<CafeItems> builder)
    {
        builder.ToTable("CafeItems");
        builder.HasKey(x => x.CafeItemId);
        builder.Property(x => x.CafeItemId).ValueGeneratedOnAdd();
        builder.Property(x => x.Code).IsRequired().HasMaxLength(40);
        builder.Property(x => x.Name).IsRequired().HasMaxLength(150);
        builder.Property(x => x.UnitName).IsRequired().HasMaxLength(30);
        builder.Property(x => x.SalePrice).HasPrecision(18, 2);
        builder.Property(x => x.VatPercent).HasPrecision(9, 2);
        builder.Property(x => x.IsStockItem).IsRequired();
        builder.Property(x => x.IsWelcomeDrink).IsRequired();
        builder.Property(x => x.IsOneDayValidity).IsRequired();
        builder.Property(x => x.InventoryLedgerCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.CogsLedgerCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.SalesLedgerCode).IsRequired().HasMaxLength(50);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);
        builder.Property(x => x.IsActive).IsRequired();
        builder.Property(x => x.IsDeleted).IsRequired();
    }
}
