//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ClientSettings;


//===============================================================
// Bike sale customer check (2026-11-24)
//
// GET api/settings/client-settings/customer-profiles/
//     bike-sale-check/{customerId}
//
// Asked by Sales Invoices - MB, Sales Quotations - MB and
// Bookings - MB when a customer is picked : an Outside customer
// needs conversion to Inbound, an Inbound one every Form-17 detail.
//===============================================================

public class BikeSaleCustomerCheckDto
{
    public long CustomerId { get; set; }

    // opens the customer's edit page
    public Guid PublicId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    // Inbound / Outside
    public string CustomerType { get; set; } = string.Empty;

    public bool IsCorporate { get; set; }

    // Outside : convert to Inbound first
    public bool NeedsConversion { get; set; }

    // the profile fields still missing (Father's Name, Sex, ...)
    public List<string> Missing { get; set; } = new();

    // true = the bike sale may go on
    public bool Ready { get; set; }

    // '' when ready, else the blocking message
    public string Message { get; set; } = string.Empty;
}
