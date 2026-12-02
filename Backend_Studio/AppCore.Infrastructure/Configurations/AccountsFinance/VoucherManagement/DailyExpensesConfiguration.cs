//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using AppCore.Domain.Entities.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.AccountsFinance.VoucherManagement;


//===============================================================
// Daily Expenses : EF configuration (tables made by
// DailyExpenses_Engine.sql; hand-written page, no Code Sync).
//===============================================================

public class DailyExpensesConfiguration
    : IEntityTypeConfiguration<DailyExpenses>
{
    public void Configure(EntityTypeBuilder<DailyExpenses> builder)
    {
        builder.ToTable("DailyExpenses");

        builder.HasKey(x => x.DailyExpenseId);

        builder.Property(x => x.DailyExpenseId).ValueGeneratedOnAdd();

        builder.Property(x => x.PublicId).IsRequired();

        builder.HasIndex(x => x.PublicId).IsUnique().HasDatabaseName("UX_DailyExpenses_PublicId");

        builder.Property(x => x.ExpenseNo).IsRequired().HasMaxLength(40);

        builder.Property(x => x.ExpenseDate).IsRequired().HasColumnType("date");

        builder.Property(x => x.PettyCashCode).IsRequired().HasMaxLength(30);

        builder.Property(x => x.PettyCashName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.TotalAmount).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.Narration).IsRequired().HasMaxLength(500);

        builder.Property(x => x.Status).IsRequired().HasMaxLength(15);

        builder.Property(x => x.CancelReason).IsRequired().HasMaxLength(300);
    }
}


public class DailyExpenseLinesConfiguration
    : IEntityTypeConfiguration<DailyExpenseLines>
{
    public void Configure(EntityTypeBuilder<DailyExpenseLines> builder)
    {
        builder.ToTable("DailyExpenseLines");

        builder.HasKey(x => x.DailyExpenseLineId);

        builder.Property(x => x.DailyExpenseLineId).ValueGeneratedOnAdd();

        builder.Property(x => x.LedgerCode).IsRequired().HasMaxLength(30);

        builder.Property(x => x.LedgerName).IsRequired().HasMaxLength(200);

        builder.Property(x => x.Amount).IsRequired().HasPrecision(18, 2);

        builder.Property(x => x.SpentOn).IsRequired().HasMaxLength(200);
    }
}
