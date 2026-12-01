//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.InventoryManagement;


//===============================================================
// Inventory document list : one page (GET paged)
//
// Used by Opening Stock and Product Pricing.
//
//   Type : product type ('' = every type)
//   Tab  : all · draft · posted · cancelled
//
// Counts : All / <status> (type + search applied),
//          Type_<type> / Type_All (search applied).
// Sort   : the list column fields; empty = newest first.
//===============================================================

public class InventoryDocumentPageRequest
    : AppCore.Application.Common.Paging.PagedRequest
{
    public string? Type { get; set; }

    public string? Tab { get; set; }

    // Date range (yyyy-MM-dd; empty = no limit). The list sends
    // none while a search text is typed.
    public string? From { get; set; }

    public string? To { get; set; }
}
