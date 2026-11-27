//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Profiles repository (hand-written page, NO Code
// Synchronization). Profiles are made by the Sales Invoice - MB
// on posting; this page lists them (the Registration Collection /
// stage pages come later).
//===============================================================

public interface IRegistrationProfilesRepository
{
    // branchId 0 = all branches
    Task<RegistrationProfilesListDto> GetListAsync(
        long branchId);

    // One profile with its payments, completion and delivery
    // (KeyNotFoundException : not found)
    Task<RegistrationProfileDetailDto> GetDetailAsync(
        Guid publicId);

    // Registration in the name of the company : the transfer to the
    // customer is done (InvalidOperationException : not in the
    // company's name, the EMI is not paid yet, or done before)
    Task MarkCustomerTransferAsync(
        Guid publicId,
        long userId);
}
