//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.AccountsReconciliation;


//===============================================================
// EMI Reconciliations Repository
//
// EMI receipts come from POSTED Receipt Vouchers (Mode EMI).
// Every action runs in one transaction and locks the source
// voucher(s), so a Cancel of the voucher never runs at the same
// time.
//
// InvalidOperationException : rule broken (409 / 400)
// KeyNotFoundException      : transaction / voucher not found
//                             (404)
//===============================================================

public interface IEmiReconciliationsRepository
{
    //===========================================================
    // Read
    //===========================================================

    Task<List<EmiReconciliationDto>> GetAllAsync();

    Task<List<EmiReconciliationHistoryDto>> GetHistoryAsync(
        long paymentId);

    // EMI Settlement Center : next RRV preview
    Task<EmiCenterDefaultsDto> GetDefaultsAsync(
        long branchId,
        DateOnly date);

    // Bank accounts that EMI accounts are linked to (by code),
    // each with its EMI accounts : one settlement batch per bank
    Task<List<EmiBankDto>> GetBanksAsync();

    // Print (by id)
    Task<EmiReconciliationVoucherDto?> GetVoucherAsync(
        long id);

    // Auto Settlement log, newest first
    Task<List<EmiAutoSettlementRunDto>> GetAutoRunsAsync(
        int days);


    //===========================================================
    // Actions
    //===========================================================

    Task<EmiActionResultDto> SettleAsync(
        EmiSettleDto dto,
        long userId);

    Task<EmiActionResultDto> RejectAsync(
        EmiRejectDto dto,
        long userId);

    // Undo Settle (whole RRV) or Undo Reject, by the line's
    // status
    Task<EmiActionResultDto> UndoAsync(
        EmiUndoDto dto,
        long userId);


    //===========================================================
    // Auto Settlement (nightly job, switch 0054)
    //
    // Runs every date from the day after the last Completed run
    // up to today (today only after 23:59 Bangladesh time).
    // Safe to call any number of times.
    //===========================================================

    Task<EmiAutoSettlementResultDto> RunAutoSettlementAsync(
        CancellationToken cancellationToken);


    // Reconciliation voucher : uuid -> internal id (null = not found)
    Task<long?> GetVoucherIdByPublicIdAsync(
        Guid publicId);
}
