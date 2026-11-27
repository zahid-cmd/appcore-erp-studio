//===============================================================
// Namespaces
//===============================================================

using CustomerProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Bike sale customer (owner 2026-11-24)
//
// A motor bike may be quoted, booked or sold only to an Inbound
// customer whose profile holds what BRTA Form-17 and the Owner's
// Particulars sheet need:
//
//   Individual : Father's Name, Mother's Name, Sex, NID No,
//                Date of Birth, Present / Registration Address,
//                Location
//   Corporate / Institution : Contact Person, Contact Person NID,
//                Present / Registration Address, Location
//   Outside    : converted to Inbound first (then as Individual)
//
// The same rules are required on the Customer Profiles form for
// every Inbound save, and checked here by Sales Invoices - MB,
// Sales Quotations - MB and Bookings - MB.
//===============================================================

public static class BikeSaleCustomerRules
{
    // Outside : the conversion is the first step
    public const string Conversion = "Conversion to Inbound";

    // The fields still missing ([] = ready). An Outside customer
    // starts with "Conversion to Inbound", then the Individual
    // fields it lacks.
    public static List<string> Missing
    (
        CustomerProfilesEntity customer
    )
    {
        List<string> missing = new();

        bool outside =
            !string.Equals(customer.CustomerType, "Inbound", StringComparison.OrdinalIgnoreCase);

        if (outside)
        {
            missing.Add(Conversion);
        }

        bool corporate =
            !outside
            &&
            customer.IsCorporate;

        static bool Empty(string? value) => string.IsNullOrWhiteSpace(value);

        if (corporate)
        {
            if (Empty(customer.ContactPersonName)) missing.Add("Contact Person");
            if (Empty(customer.ContactPersonNid)) missing.Add("Contact Person NID");
        }
        else
        {
            if (Empty(customer.FatherName)) missing.Add("Father's Name");
            if (Empty(customer.MotherName)) missing.Add("Mother's Name");
            if (Empty(customer.Gender)) missing.Add("Sex");
            if (Empty(customer.NidNo)) missing.Add("NID No");
            if (customer.DateOfBirth == null) missing.Add("Date of Birth");
        }

        if (Empty(customer.PresentAddress)) missing.Add("Present Address");
        if (Empty(customer.RegistrationAddress)) missing.Add("Registration Address");
        if (!customer.LocationId.HasValue || customer.LocationId.Value <= 0) missing.Add("Location");

        return missing;
    }

    // '' = ready, else the message that blocks the bike sale
    public static string Message
    (
        CustomerProfilesEntity customer
    )
    {
        List<string> missing =
            Missing(customer);

        if (missing.Count == 0)
        {
            return string.Empty;
        }

        string name =
            string.IsNullOrWhiteSpace(customer.DisplayName)
                ? customer.CustomerName
                : customer.DisplayName;

        List<string> fields =
            missing.Where(x => x != Conversion).ToList();

        string list =
            fields.Count == 0 ? string.Empty : " and complete " + string.Join(", ", fields);

        return missing.Contains(Conversion)
            ? $"{name} is an Outside customer : convert to Inbound on Customer Profiles{list} before a bike sale."
            : $"{name} : complete the Customer Profile before a bike sale ({string.Join(", ", fields)}).";
    }
}
