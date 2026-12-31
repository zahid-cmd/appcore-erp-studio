//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.WarrantyManagement.SalesWarranty;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.WarrantyManagement.SalesWarranty;


//===============================================================
// Sales Warranty Claims : EF configurations (tables made by
// SalesWarrantyClaims_Engine.sql).
//===============================================================

public class SalesWarrantyClaimsConfiguration
    : IEntityTypeConfiguration<SalesWarrantyClaims>,
      IEntityTypeConfiguration<SalesWarrantyClaimParts>,
      IEntityTypeConfiguration<SalesWarrantyClaimImages>
{
    public void Configure(EntityTypeBuilder<SalesWarrantyClaims> builder)
    {
        builder.ToTable("SalesWarrantyClaims");

        builder.HasKey(x => x.SalesWarrantyClaimId);

        builder.Property(x => x.SalesWarrantyClaimId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_SalesWarrantyClaims_PublicId");

        builder.Property(x => x.ClaimNo).IsRequired().HasMaxLength(30);

        builder.HasIndex(x => x.ClaimNo).IsUnique().HasDatabaseName("UX_SalesWarrantyClaims_ClaimNo");

        builder.Property(x => x.ClaimDate).HasColumnType("date");

        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.CustomerPhone).IsRequired().HasMaxLength(20);

        builder.Property(x => x.ChassisNo).IsRequired().HasMaxLength(50);

        builder.Property(x => x.EngineNo).IsRequired().HasMaxLength(50);

        builder.Property(x => x.RegistrationNo).IsRequired().HasMaxLength(30);

        builder.Property(x => x.BrandName).IsRequired().HasMaxLength(100);

        builder.Property(x => x.ModelName).IsRequired().HasMaxLength(150);

        builder.Property(x => x.SaleDate).HasColumnType("date");

        builder.Property(x => x.PolicyName).IsRequired().HasMaxLength(100);

        builder.Property(x => x.WarrantyUntil).HasColumnType("date");

        builder.Property(x => x.Problem).IsRequired().HasMaxLength(500);

        builder.Property(x => x.Status).IsRequired().HasMaxLength(12);

        builder.Property(x => x.ManufacturerRef).IsRequired().HasMaxLength(60);

        builder.Property(x => x.DecisionDate).HasColumnType("date");

        builder.Property(x => x.DecisionNote).IsRequired().HasMaxLength(500);

        builder.Property(x => x.EmailDate).HasColumnType("date");

        builder.Property(x => x.EmailNote).IsRequired().HasMaxLength(500);

        builder.Property(x => x.ProcessDate).HasColumnType("date");

        builder.Property(x => x.ProcessNote).IsRequired().HasMaxLength(500);

        builder.Property(x => x.SettledDate).HasColumnType("date");

        builder.Property(x => x.SettleNote).IsRequired().HasMaxLength(500);

        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(500);

        builder.Property(x => x.Kind).IsRequired().HasMaxLength(10);

        builder.Property(x => x.SalesInvoiceNo).IsRequired().HasMaxLength(40);

        builder.Property(x => x.IsDeleted).IsRequired();

        builder.Property(x => x.CreatedBy).IsRequired();

        builder.Property(x => x.CreatedDate).IsRequired();

        builder.HasIndex(x => x.ChassisNo).HasDatabaseName("IX_SalesWarrantyClaims_Chassis");
    }

    public void Configure(EntityTypeBuilder<SalesWarrantyClaimParts> builder)
    {
        builder.ToTable("SalesWarrantyClaimParts");

        builder.HasKey(x => x.SalesWarrantyClaimPartId);

        builder.Property(x => x.SalesWarrantyClaimPartId).ValueGeneratedOnAdd();

        builder.Property(x => x.PartCode).IsRequired().HasMaxLength(60);

        builder.Property(x => x.PartNumber).IsRequired().HasMaxLength(100);

        builder.Property(x => x.PartName).IsRequired().HasMaxLength(250);

        builder.Property(x => x.Unit).IsRequired().HasMaxLength(30);

        builder.Property(x => x.Quantity).HasColumnType("numeric(12,2)");

        builder.Property(x => x.FaultNote).IsRequired().HasMaxLength(300);

        builder.Property(x => x.Action).IsRequired().HasMaxLength(20);

        builder.Property(x => x.Source).IsRequired().HasMaxLength(20);

        builder.Property(x => x.ReceivedDate).HasColumnType("date");

        builder.Property(x => x.ReceivedRef).IsRequired().HasMaxLength(100);

        builder.Property(x => x.ReceiptNo).IsRequired().HasMaxLength(40);

        builder.Property(x => x.FittedDate).HasColumnType("date");

        builder.Property(x => x.IssueNo).IsRequired().HasMaxLength(40);

        builder.Property(x => x.DonorChassisNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.DonorModelName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.DonorRefitDate).HasColumnType("date");

        builder.Property(x => x.IssueCost).HasColumnType("numeric(18,2)");

        builder.Property(x => x.WorkBy).IsRequired().HasMaxLength(20);

        builder.Property(x => x.WorkVendor).IsRequired().HasMaxLength(150);

        builder.Property(x => x.WorkCost).HasColumnType("numeric(18,2)");

        builder.Property(x => x.WorkDate).HasColumnType("date");

        builder.Property(x => x.WorkNote).IsRequired().HasMaxLength(300);

        builder.Property(x => x.WorkBorneBy).IsRequired().HasMaxLength(20);

        builder.Property(x => x.WorkVoucherNo).IsRequired().HasMaxLength(40);

        builder.Property(x => x.DefectiveStatus).IsRequired().HasMaxLength(20);

        builder.Property(x => x.DefectiveDate).HasColumnType("date");

        builder.Property(x => x.DisposeDate).HasColumnType("date");

        builder.Property(x => x.DisposeRef).IsRequired().HasMaxLength(100);

        builder.Property(x => x.DisposeNote).IsRequired().HasMaxLength(300);

        builder.HasIndex(x => x.SalesWarrantyClaimId).HasDatabaseName("IX_SalesWarrantyClaimParts_Claim");
    }

    public void Configure(EntityTypeBuilder<SalesWarrantyClaimImages> builder)
    {
        builder.ToTable("SalesWarrantyClaimImages");

        builder.HasKey(x => x.SalesWarrantyClaimImageId);

        builder.Property(x => x.SalesWarrantyClaimImageId).ValueGeneratedOnAdd();

        builder.Property(x => x.Caption).IsRequired().HasMaxLength(150);

        builder.Property(x => x.ContentType).IsRequired().HasMaxLength(40);

        builder.Property(x => x.Content).IsRequired().HasColumnType("bytea");

        builder.HasIndex(x => new { x.SalesWarrantyClaimId, x.SlotNo }).IsUnique().HasDatabaseName("UX_SalesWarrantyClaimImages_Claim_Slot");
    }
}
