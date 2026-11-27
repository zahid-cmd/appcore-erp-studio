//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Settings.GeneralSettings;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Extensions;


//===============================================================
// Document Terms (2026-11-21)
//
// After a document is created or updated, its controller calls
// KeepTermsAsync : the document keeps the Default Terms &
// Conditions set of its operation (Settings > General Settings >
// Terms & Conditions) from then on. A document that already has
// its copy keeps it.
//
//   prefix   : SI sales invoice, SQ sales quotation, BK booking,
//              PO purchase order, SV service
//   pageType : MB / SP / AC (service : ES estimate, IN invoice)
//
// It never fails the save : a problem (e.g. the table is missing :
// run TermsConditions_DocumentTerms.sql) is only logged.
//===============================================================

public static class DocumentTermsExtensions
{
    public static async Task KeepTermsAsync
    (
        this ControllerBase controller,
        string prefix,
        string pageType,
        Guid documentPublicId
    )
    {
        try
        {
            ITermsConditionsRepository terms =
                controller.HttpContext.RequestServices.GetRequiredService<ITermsConditionsRepository>();

            await terms.KeepForDocumentAsync(
                $"{prefix}{pageType}",
                documentPublicId,
                controller.CurrentUserId());
        }
        catch (Exception ex)
        {
            controller.HttpContext.RequestServices
                .GetService<ILoggerFactory>()?
                .CreateLogger("DocumentTerms")
                .LogError(ex, "The terms of {Prefix}{PageType} {Document} could not be kept.", prefix, pageType, documentPublicId);
        }
    }
}
