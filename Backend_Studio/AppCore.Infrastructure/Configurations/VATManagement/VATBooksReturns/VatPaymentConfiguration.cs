//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.VATManagement.VATBooksReturns;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.VATManagement.VATBooksReturns;


//===============================================================
// VAT Payment : EF configurations (tables VatChallans,
// VatChallanLines, VatChallanFiles; VatPayment_Engine.sql;
// hand-written page). The partial unique indexes (live challan
// number, live chassis) live in the SQL only.
//===============================================================

public class VatChallansConfiguration
    : IEntityTypeConfiguration<VatChallans>
{
    public void Configure(EntityTypeBuilder<VatChallans> builder)
    {
        builder.ToTable("VatChallans");

        builder.HasKey(x => x.VatChallanId);

        builder.Property(x => x.VatChallanId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).HasDefaultValueSql("uuidv7()").ValueGeneratedOnAdd();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_VatChallans_PublicId");

        builder.Property(x => x.PaymentNo).IsRequired().HasMaxLength(20);

        builder.HasIndex(x => x.PaymentNo).IsUnique().HasDatabaseName("UX_VatChallans_PaymentNo");

        builder.Property(x => x.ProductType).IsRequired().HasMaxLength(5);

        builder.Property(x => x.ChallanNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.ChallanDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.VatPayable).HasPrecision(18, 2);

        builder.Property(x => x.Adjustment).HasPrecision(18, 2);

        builder.Property(x => x.PaidAmount).HasPrecision(18, 2);

        builder.Property(x => x.PayMode).IsRequired().HasMaxLength(20);

        builder.Property(x => x.PayLedgerCode).IsRequired().HasMaxLength(40);

        builder.Property(x => x.PayLedgerName).IsRequired().HasMaxLength(250);

        builder.Property(x => x.BankReference).IsRequired().HasMaxLength(100);

        builder.Property(x => x.PayableLedgerCode).IsRequired().HasMaxLength(40);

        builder.Property(x => x.ReimbursementLedgerCode).IsRequired().HasMaxLength(40);

        builder.Property(x => x.Narration).IsRequired().HasMaxLength(500);

        builder.Property(x => x.PaymentVoucherNo).IsRequired().HasMaxLength(50);

        builder.Property(x => x.JournalVoucherNo).IsRequired().HasMaxLength(50);

        builder.Property(x => x.Status).IsRequired().HasMaxLength(20);

        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(500);
    }
}


public class VatChallanLinesConfiguration
    : IEntityTypeConfiguration<VatChallanLines>
{
    public void Configure(EntityTypeBuilder<VatChallanLines> builder)
    {
        builder.ToTable("VatChallanLines");

        builder.HasKey(x => x.VatChallanLineId);

        builder.Property(x => x.VatChallanLineId).ValueGeneratedOnAdd();

        builder.Property(x => x.InvoiceNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.InvoiceDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.CustomerCode).IsRequired().HasMaxLength(40);

        builder.Property(x => x.CustomerName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.ModelName).IsRequired().HasMaxLength(250);

        builder.Property(x => x.ChassisNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.EngineNo).IsRequired().HasMaxLength(60);

        builder.Property(x => x.VatPayable).HasPrecision(18, 2);

        builder.HasIndex(x => x.VatChallanId).HasDatabaseName("IX_VatChallanLines_Challan");
    }
}


public class VatChallanFilesConfiguration
    : IEntityTypeConfiguration<VatChallanFiles>
{
    public void Configure(EntityTypeBuilder<VatChallanFiles> builder)
    {
        builder.ToTable("VatChallanFiles");

        builder.HasKey(x => x.VatChallanFileId);

        builder.Property(x => x.VatChallanFileId).ValueGeneratedOnAdd();

        builder.Property(x => x.FileName).IsRequired().HasMaxLength(255);

        builder.Property(x => x.ContentType).IsRequired().HasMaxLength(100);

        builder.Property(x => x.Content).IsRequired().HasColumnType("bytea");

        builder.HasIndex(x => x.VatChallanId).IsUnique().HasDatabaseName("UX_VatChallanFiles_Challan");
    }
}

public class VatChallanBranchesConfiguration
    : IEntityTypeConfiguration<VatChallanBranches>
{
    public void Configure(EntityTypeBuilder<VatChallanBranches> builder)
    {
        builder.ToTable("VatChallanBranches");

        builder.HasKey(x => x.VatChallanBranchId);

        builder.Property(x => x.VatChallanBranchId).ValueGeneratedOnAdd();

        builder.Property(x => x.BranchName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.VatPayable).HasPrecision(18, 2);

        builder.Property(x => x.Adjustment).HasPrecision(18, 2);

        builder.Property(x => x.PaidAmount).HasPrecision(18, 2);

        builder.Property(x => x.ServiceAmount).HasPrecision(18, 2);

        builder.Property(x => x.JournalVoucherNo).IsRequired().HasMaxLength(50);
    }
}
