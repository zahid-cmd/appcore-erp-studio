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

    // Both vouchers cancelled; the chassis pending again
    Task<VatPaymentResultDto> CancelAsync(
        Guid publicId,
        VatPaymentReasonDto dto,
        long userId);

    // The challan copy : PDF / JPG / PNG up to 10 MB (replaces)
    Task SaveCopyAsync(
        Guid publicId,
        string fileName,
        string contentType,
        byte[] content,
        long userId);

    // null = no copy
    Task<VatChallanCopyDto?> GetCopyAsync(
        Guid publicId);
}
