//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.VATManagement.VATBooksReturns;


//===============================================================
// VAT Payment - MB repository (hand-written page, 2026-11-22)
//===============================================================

public interface IVatPaymentRepository
{
    // Pending + paid chassis, challans, reimbursement balance
    Task<VatPaymentPageDto> GetPageAsync(
        long branchId);

    // One challan for the ticked chassis : Payment Voucher (Cash /
    // Bank part) + Journal Voucher (adjustment); chassis cleared
    Task<VatPaymentResultDto> PayAsync(
        PayVatDto dto,
        long branchId,
        long userId);

    // Spare Parts & Lubricants (SP) / Accessories (AC), owner
    // 2026-12-15 : the VAT Payable balance of each branch, the
    // postings behind it, the challans of the type
    Task<VatPartsPageDto> GetPartsPageAsync(
        string? productType,
        long branchId);

    // One challan for the amounts typed against the branches (a
    // part payment is allowed) : Payment Voucher (paid part) +
    // one Journal Voucher a branch (adjustment)
    Task<VatPaymentResultDto> PayPartsAsync(
        PayPartsVatDto dto,
        long branchId,
        long userId);

    // Both vouchers cancelled; the chassis pending again
    Task<VatPaymentResultDto> CancelAsync(
        Guid publicId,
        VatPaymentReasonDto dto,
        long userId);

    // The next VAT Payment No (PVAT-010101-2627-12-00001) for a
    // payment date; nothing is reserved
    Task<string> GetNextPaymentNoAsync(
        long branchId,
        string? date);

    // The challan no and date of a paid payment : entered after
    // the money is paid (owner 2026-12-15)
    Task<VatPaymentResultDto> SaveChallanAsync(
        Guid publicId,
        VatChallanEntryDto dto,
        long userId);

    // The challan copy : PDF / JPG / PNG up to 10 MB (replaces)
    Task SaveCopyAsync(
        Guid publicId,
        string fileName,
        string contentType,
        byte[] content,
        long userId);

    // The challan copy is taken off (Paid payments only)
    Task RemoveCopyAsync(
        Guid publicId,
        long userId);

    // true = the challan copy is in a printed document set and the
    // re-upload switch is OFF (it cannot be replaced / removed)
    Task<bool> IsCopyLockedAsync(Guid publicId);

    // null = no copy
    Task<VatChallanCopyDto?> GetCopyAsync(
        Guid publicId);
}
