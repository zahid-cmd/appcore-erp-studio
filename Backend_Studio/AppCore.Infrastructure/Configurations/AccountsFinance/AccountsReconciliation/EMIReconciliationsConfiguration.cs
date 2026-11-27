//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.AccountsFinance.AccountsReconciliation;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.AccountsFinance.AccountsReconciliation;


//===============================================================
// EMI Reconciliations Configuration
//
// One class configures the EMI line state and everything around
// it (history, RRV settlement / reject vouchers and their lines,
// the Auto Settlement run log). EmiReconciliations comes FIRST :
// AppDbContext applies this class because that entity has a
// DbSet (EmiReconciliationss, from Code Sync), and the others
// come in with it.
//===============================================================

public class EmiReconciliationsConfiguration
    : IEntityTypeConfiguration<EmiReconciliations>,
      IEntityTypeConfiguration<EmiReconciliationHistory>,
      IEntityTypeConfiguration<EmiReconciliationVouchers>,
      IEntityTypeConfiguration<EmiReconciliationVoucherLines>,
      IEntityTypeConfiguration<EmiAutoSettlementRuns>
{
    //===========================================================
    // State (one row per Receipt Voucher EMI line)
    //===========================================================

    public void Configure(
        EntityTypeBuilder<EmiReconciliations> builder)
    {
        builder.ToTable("EmiReconciliations");

        builder.HasKey(x => x.EmiReconciliationId);

        builder.Property(x => x.EmiReconciliationId)
               .ValueGeneratedOnAdd();

        builder.Property(x => x.SourceVoucherType)
               .IsRequired()
               .HasMaxLength(5);

        builder.Property(x => x.SourceVoucherId)
               .IsRequired();

        builder.Property(x => x.SourceVoucherNo)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.SourcePaymentId)
               .IsRequired();

        builder.Property(x => x.ReceiptDate)
               .IsRequired();

        builder.Property(x => x.BranchId)
               .IsRequired();

        builder.Property(x => x.BranchName)
               .IsRequired()
               .HasMaxLength(200);

        builder.Property(x => x.PartyName)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.AccountCode)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.AccountName)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.CardName)
               .IsRequired()
               .HasMaxLength(150);

        builder.Property(x => x.TransactionRef)
               .IsRequired()
               .HasMaxLength(100);

        builder.Property(x => x.Amount)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.CustomerCharge)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.GrossAmount)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.SaleChargePercent)
               .IsRequired()
               .HasPrecision(9, 4);

        builder.Property(x => x.SaleChargeAmount)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.Status)
               .IsRequired()
               .HasMaxLength(20);

        builder.Property(x => x.SettlementVoucherNo)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.BankLedgerCode)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.BankLedgerName)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.FeePercent)
               .IsRequired()
               .HasPrecision(9, 4);

        builder.Property(x => x.Fee)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.StandardFee)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.FeeEdited)
               .IsRequired();

        builder.Property(x => x.FeeReason)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.NetAmount)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.IsAuto)
               .IsRequired();

        builder.Property(x => x.SkipAuto)
               .IsRequired();

        builder.Property(x => x.RejectReason)
               .IsRequired()
               .HasMaxLength(500);

        builder.Property(x => x.RejectVoucherNo)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.ShortNotes)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.CreatedBy)
               .IsRequired();

        builder.Property(x => x.CreatedDate)
               .IsRequired();

        // One row per EMI line of a voucher
        builder.HasIndex(x => new { x.SourceVoucherType, x.SourcePaymentId })
               .IsUnique()
               .HasDatabaseName("UX_EmiReconciliations_Source");

        builder.HasIndex(x => x.Status)
               .HasDatabaseName("IX_EmiReconciliations_Status");

        builder.HasIndex(x => new { x.SourceVoucherType, x.SourceVoucherId })
               .HasDatabaseName("IX_EmiReconciliations_Voucher");
    }


    //===========================================================
    // History
    //===========================================================

    public void Configure(
        EntityTypeBuilder<EmiReconciliationHistory> builder)
    {
        builder.ToTable("EmiReconciliationHistory");

        builder.HasKey(x => x.EmiReconciliationHistoryId);

        builder.Property(x => x.EmiReconciliationHistoryId)
               .ValueGeneratedOnAdd();

        builder.Property(x => x.EmiReconciliationId)
               .IsRequired();

        builder.Property(x => x.Action)
               .IsRequired()
               .HasMaxLength(30);

        builder.Property(x => x.ActionDate)
               .IsRequired();

        builder.Property(x => x.Status)
               .IsRequired()
               .HasMaxLength(20);

        builder.Property(x => x.LedgerCode)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.LedgerName)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.VoucherNo)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.Fee)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.StandardFee)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.FeeEdited)
               .IsRequired();

        builder.Property(x => x.FeeReason)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.Reason)
               .IsRequired()
               .HasMaxLength(500);

        builder.Property(x => x.IsAuto)
               .IsRequired();

        builder.Property(x => x.PerformedBy)
               .IsRequired();

        builder.Property(x => x.PerformedDate)
               .IsRequired();

        builder.HasIndex(x => x.EmiReconciliationId)
               .HasDatabaseName("IX_EmiReconciliationHistory_Line");
    }


    //===========================================================
    // Settlement / reject vouchers (RRV)
    //===========================================================

    public void Configure(
        EntityTypeBuilder<EmiReconciliationVouchers> builder)
    {
        builder.ToTable("EmiReconciliationVouchers");

        builder.HasKey(x => x.EmiReconciliationVoucherId);

        // Public Id (links and API calls; uuid v7)
        builder.Property(x => x.PublicId)
               .IsRequired()
               .HasDefaultValueSql("uuidv7()");

        builder.HasIndex(x => x.PublicId)
               .IsUnique()
               .HasDatabaseName("UX_EmiReconciliationVouchers_PublicId");

        builder.Property(x => x.EmiReconciliationVoucherId)
               .ValueGeneratedOnAdd();

        builder.Property(x => x.VoucherNo)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.VoucherType)
               .IsRequired()
               .HasMaxLength(5);

        builder.Property(x => x.Purpose)
               .IsRequired()
               .HasMaxLength(20);

        builder.Property(x => x.VoucherDate)
               .IsRequired();

        builder.Property(x => x.BranchId)
               .IsRequired();

        builder.Property(x => x.BranchName)
               .IsRequired()
               .HasMaxLength(200);

        builder.Property(x => x.BankLedgerCode)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.BankLedgerName)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.TransactionCount)
               .IsRequired();

        builder.Property(x => x.Amount)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.Charges)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.NetAmount)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.Narration)
               .IsRequired()
               .HasMaxLength(500);

        builder.Property(x => x.IsAuto)
               .IsRequired();

        builder.Property(x => x.Status)
               .IsRequired()
               .HasMaxLength(20);

        builder.Property(x => x.ReverseReason)
               .IsRequired()
               .HasMaxLength(500);

        builder.Property(x => x.CreatedBy)
               .IsRequired();

        builder.Property(x => x.CreatedDate)
               .IsRequired();

        builder.HasIndex(x => x.VoucherNo)
               .IsUnique()
               .HasDatabaseName("UX_EmiReconciliationVouchers_VoucherNo");
    }


    //===========================================================
    // Voucher lines
    //===========================================================

    public void Configure(
        EntityTypeBuilder<EmiReconciliationVoucherLines> builder)
    {
        builder.ToTable("EmiReconciliationVoucherLines");

        builder.HasKey(x => x.EmiReconciliationVoucherLineId);

        builder.Property(x => x.EmiReconciliationVoucherLineId)
               .ValueGeneratedOnAdd();

        builder.Property(x => x.EmiReconciliationVoucherId)
               .IsRequired();

        builder.Property(x => x.LineNo)
               .IsRequired();

        builder.Property(x => x.GroupNo)
               .IsRequired();

        builder.Property(x => x.TransactionRef)
               .IsRequired()
               .HasMaxLength(100);

        builder.Property(x => x.LedgerCode)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.LedgerName)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.SubGroupName)
               .IsRequired()
               .HasMaxLength(200);

        builder.Property(x => x.PartyCode)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.PartyType)
               .IsRequired()
               .HasMaxLength(20);

        builder.Property(x => x.Debit)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.Credit)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.Narration)
               .IsRequired()
               .HasMaxLength(500);

        builder.Property(x => x.IsCharge)
               .IsRequired();

        builder.HasIndex(x => x.EmiReconciliationVoucherId)
               .HasDatabaseName("IX_EmiReconciliationVoucherLines_Voucher");
    }


    //===========================================================
    // Auto Settlement run log
    //===========================================================

    public void Configure(
        EntityTypeBuilder<EmiAutoSettlementRuns> builder)
    {
        builder.ToTable("EmiAutoSettlementRuns");

        builder.HasKey(x => x.EmiAutoSettlementRunId);

        builder.Property(x => x.EmiAutoSettlementRunId)
               .ValueGeneratedOnAdd();

        builder.Property(x => x.RunDate)
               .IsRequired();

        builder.Property(x => x.BankLedgerCode)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.BankLedgerName)
               .IsRequired()
               .HasMaxLength(250);

        builder.Property(x => x.BranchId)
               .IsRequired();

        builder.Property(x => x.Outcome)
               .IsRequired()
               .HasMaxLength(20);

        builder.Property(x => x.VoucherNo)
               .IsRequired()
               .HasMaxLength(40);

        builder.Property(x => x.TransactionCount)
               .IsRequired();

        builder.Property(x => x.Amount)
               .IsRequired()
               .HasPrecision(18, 2);

        builder.Property(x => x.Message)
               .IsRequired()
               .HasMaxLength(500);

        builder.Property(x => x.CreatedDate)
               .IsRequired();

        // One Completed row per date (the table script also adds
        // IX_EmiAutoSettlementRuns_Date)
        builder.HasIndex(x => x.RunDate)
               .IsUnique()
               .HasFilter("\"Outcome\" = 'Completed'")
               .HasDatabaseName("UX_EmiAutoSettlementRuns_Completed");
    }
}