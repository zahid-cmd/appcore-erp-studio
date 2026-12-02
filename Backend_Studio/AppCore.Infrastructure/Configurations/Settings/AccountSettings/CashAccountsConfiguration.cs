// PAGE-CLONED : Wings -> Cash Accounts
//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.Settings.AccountSettings;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Persistence.Configurations.Settings.AccountSettings;


//===============================================================
// CashAccounts Configuration
//===============================================================

public class CashAccountsConfiguration
    : IEntityTypeConfiguration<CashAccounts>
{
    //===============================================================
    // Configure
    //===============================================================

    public void Configure(
        EntityTypeBuilder<CashAccounts> builder)
    {
        //===========================================================
        // Table
        //===========================================================

        builder.ToTable("CashAccounts");


        //===========================================================
        // Primary Key
        //===========================================================

        builder.HasKey(x => x.CashAccountId);


        // Public Id (links and API calls; uuid v7)

        builder.Property(x => x.PublicId)

               .IsRequired()

               .HasDefaultValueSql("uuidv7()");


        builder.HasIndex(x => x.PublicId)

               .IsUnique()

               .HasDatabaseName("UX_CashAccounts_PublicId");

        builder.Property(x => x.CashAccountId)
               .ValueGeneratedOnAdd();


        //===========================================================
        // Account Sub Groups Id
        //===========================================================

        builder.Property(x => x.AccountSubGroupsId)
               .IsRequired();

        builder.HasIndex(x => x.AccountSubGroupsId);

        builder.HasOne<AccountSubGroup>()
               .WithMany()
               .HasForeignKey(x => x.AccountSubGroupsId)
               .OnDelete(DeleteBehavior.Restrict);

        //===========================================================
        // Cash Account Code
        //===========================================================

        builder.Property(x => x.CashAccountCode)
               .IsRequired()
               .HasMaxLength(30);

        // Unique among non-deleted rows only
        builder.HasIndex(x => x.CashAccountCode)
               .IsUnique()
               .HasFilter("\"IsDeleted\" = false")
               .HasDatabaseName("IX_CashAccounts_CashAccountCode");

        //===========================================================
        // Cash Account Name
        //===========================================================

        builder.Property(x => x.CashAccountName)
               .IsRequired()
               .HasMaxLength(200);

        // Unique within a branch, among non-deleted rows only
        builder.HasIndex(x => new { x.Branch, x.CashAccountName })
               .IsUnique()
               .HasFilter("\"IsDeleted\" = false")
               .HasDatabaseName("IX_CashAccounts_Branch_CashAccountName");

        //===========================================================
        // Remarks
        //===========================================================

        builder.Property(x => x.Remarks)
               .HasMaxLength(1000);

        //===========================================================
        // Status
        //===========================================================

        builder.Property(x => x.Status)
               .IsRequired();

        //===========================================================
        // Branch
        //===========================================================

        builder.Property(x => x.Branch)
               .IsRequired()
               .HasMaxLength(1000);

        //===========================================================
        // Display Name
        //===========================================================

        builder.Property(x => x.DisplayName)
               .HasMaxLength(100);

        //===========================================================
        // Collection Account
        //===========================================================

        builder.Property(x => x.CollectionAccount)
               .IsRequired();

        //===========================================================
        // Payment Account
        //===========================================================

        builder.Property(x => x.PaymentAccount)
               .IsRequired();

        //===========================================================
        // Central Cash
        //===========================================================

        builder.Property(x => x.IsCentralCash)
               .IsRequired();

        // Petty Cash (Daily Expenses)
        builder.Property(x => x.IsPettyCash)
               .IsRequired();

        // Petty Cash Limit : the most cash it may hold (0 = no limit)
        builder.Property(x => x.PettyCashLimit)
               .HasPrecision(18, 2)
               .IsRequired();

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