//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.Common.Paging;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Payment Voucher Repository Interface
//===============================================================

public interface IPaymentVoucherRepository
{
    //===========================================================
    // Read
    //===========================================================

    Task<List<PaymentVoucherDto>> GetAllAsync();

    // The list page : one page, filtered, sorted, with the counts
    Task<PagedResult<PaymentVoucherDto>> GetPagedAsync(
        VoucherPageRequest request);

    Task<PaymentVoucherDto?> GetByIdAsync(
        long id);

    // Next voucher number preview (Add form)
    Task<PaymentVoucherDefaultsDto> GetDefaultsAsync(
        long branchId,
        DateOnly voucherDate);

    // Central payments (owner 2026-12-02) : true when this branch
    // may pay General Ledger heads only
    Task<bool> IsGeneralLedgerOnlyAsync(
        long branchId);

    // Central payments, part 3 : the branches a Corporate Office
    // voucher can pay for (empty when the branch is not one)
    Task<List<PaymentVoucherForBranchDto>> GetForBranchesAsync(
        long branchId);

    // What each of the branches owes on a party ledger, and the
    // branch to select by itself (Supply Type, then the due)
    Task<PaymentVoucherBranchHintDto> GetBranchHintAsync(
        string ledgerCode,
        IReadOnlyCollection<long> branchIds);


    //===========================================================
    // Draft
    //===========================================================

    Task<PaymentVoucherSavedDto> CreateAsync(
        CreatePaymentVoucherDto dto,
        long userId);

    Task UpdateAsync(
        UpdatePaymentVoucherDto dto,
        long userId);

    Task DeleteAsync(
        long id,
        long userId);

    Task<bool> RestoreAsync(
        long userId);


    //===========================================================
    // Workflow
    //===========================================================

    Task ApproveAsync(
        long id,
        long userId);

    Task ReturnToDraftAsync(
        long id,
        long userId);

    Task PostAsync(
        long id,
        long userId);

    Task CancelAsync(
        long id,
        CancelPaymentVoucherDto dto,
        long userId);


    //===========================================================
    // Payment of another page (Payroll Payments, PF Payments) :
    // saves, approves and posts at once; runs in the caller's
    // transaction when there is one. The voucher carries the page
    // (sourceType) and its number (referenceNo), and is changed
    // from that page only : CancelBySourceAsync.
    //===========================================================

    Task<PaymentVoucherSavedDto> CreatePostedAsync(
        CreatePaymentVoucherDto dto,
        string sourceType,
        string referenceNo,
        long userId);

    Task CancelBySourceAsync(
        long id,
        CancelPaymentVoucherDto dto,
        long userId);


    //===========================================================
    // Exists
    //===========================================================

    Task<bool> ExistsAsync(
        long id);


    // Public Id -> internal id (live rows only; null = not found)
    Task<long?> GetIdByPublicIdAsync(
        Guid publicId);
}
