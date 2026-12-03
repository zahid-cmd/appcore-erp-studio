//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.SalesOperations.Shared;
using AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Namespace (as registered by Code Synchronization)
//===============================================================

namespace AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;


//===============================================================
// Sales Enquiries Repository : Referrer Sales (owner 2026-12-03)
//
// A referrer's enquiry is never used up; the sales he brought are
// read through EnquirySaleLink, the one place that knows Sales.
//===============================================================

public partial class SalesEnquiriesRepository
{
    public Task<List<ReferrerSaleDto>>
        GetReferrerSalesAsync
        (
            DateOnly? from,
            DateOnly? to
        )
    {
        return EnquirySaleLink.ReferrerSalesAsync(_context, from, to);
    }
}
