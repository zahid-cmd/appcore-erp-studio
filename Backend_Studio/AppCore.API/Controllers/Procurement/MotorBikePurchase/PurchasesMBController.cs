//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.Procurement.MotorBikePurchase;
using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Api.Extensions;
using AppCore.Api.Controllers.Procurement.Shared;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Procurement.MotorBikePurchase;


//===============================================================
// Purchases - MB : the shared Purchases endpoints
//===============================================================

[ApiController]

[Route("api/procurement/motor-bike-purchase/purchases-mb")]

public class PurchasesMbController
    : PurchaseControllerBase
{
    // the supplier's Mushak 6.3 copy : PDF, JPG or PNG up to 10 MB
    private const long MaxCopyBytes = 11L * 1024 * 1024;

    // the Documents Portal's kind of this file
    private const string MushakKind = "mushak";

    private readonly IEffectiveAccessRepository _access;

    private readonly IDocumentsPortalRepository _documents;

    private readonly ILogger<PurchasesMbController> _log;

    public PurchasesMbController(
        IPurchasesMbRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<PurchasesMbController> logger,
        IDocumentsPortalRepository documents)
        : base(
            repository,
            activityHistoryRepository,
            effectiveAccess,
            logger)
    {
        _access = effectiveAccess;
        _documents = documents;
        _log = logger;
    }


    protected override string PageType =>
        "MB";


    protected override string PageRoute =>
        "/procurement/%/purchases-mb";

    //===========================================================
    // Supplier Mushak 6.3 copy (owner 2026-12-16) : the same one
    // file per purchase the Documents Portal keeps, uploaded from
    // the purchase page too
    //   GET  {publicId}/mushak-copy/info   has a copy + its name
    //   GET  {publicId}/mushak-copy        the file
    //   POST {publicId}/mushak-copy        upload (replace)
    //===========================================================
    // every purchase that has a copy : PublicId -> file name
    [HttpGet("mushak-copies")]
    public async Task<IActionResult> MushakCopies()
    {
        try
        {
            Dictionary<Guid, string> names = await _documents.GetMushakCopyNamesAsync();

            return Ok(names.Select(x => new { PublicId = x.Key, FileName = x.Value }));
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "The Mushak 6.3 copies could not be listed.");

            return StatusCode(StatusCodes.Status500InternalServerError, "The Mushak 6.3 copies could not be listed.");
        }
    }

    [HttpGet("{publicId:guid}/mushak-copy/info")]
    public async Task<IActionResult> MushakCopyInfo(Guid publicId)
    {
        try
        {
            PortalFileContentDto? copy = await _documents.GetFileAsync(MushakKind, publicId);

            return Ok(new
            {
                HasFile = copy != null,
                FileName = copy?.FileName ?? string.Empty,
                Locked = copy != null && await _documents.IsMushakCopyLockedAsync(publicId)
            });
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "The Mushak 6.3 copy could not be checked.");

            return StatusCode(StatusCodes.Status500InternalServerError, "The Mushak 6.3 copy could not be checked.");
        }
    }

    [HttpGet("{publicId:guid}/mushak-copy")]
    public async Task<IActionResult> MushakCopy(Guid publicId)
    {
        try
        {
            PortalFileContentDto? copy = await _documents.GetFileAsync(MushakKind, publicId);

            return copy == null
                ? NotFound("No Mushak 6.3 copy uploaded yet.")
                : File(copy.Content, copy.ContentType, copy.FileName);
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "The Mushak 6.3 copy could not be loaded.");

            return StatusCode(StatusCodes.Status500InternalServerError, "The Mushak 6.3 copy could not be loaded.");
        }
    }

    [HttpPost("{publicId:guid}/mushak-copy")]
    [RequestSizeLimit(MaxCopyBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxCopyBytes)]
    public async Task<IActionResult> UploadMushakCopy(Guid publicId, IFormFile? file)
    {
        long userId = this.CurrentUserId();

        // whoever may add or edit a Purchase - MB may attach its 6.3
        if (!await _access.HasActivityAsync(userId, PageRoute, "Add")
            && !await _access.HasActivityAsync(userId, PageRoute, "Edit"))
        {
            return StatusCode(StatusCodes.Status403Forbidden, "You do not have the \"Add\" or \"Edit\" permission on this Purchases page.");
        }

        try
        {
            if (file == null || file.Length == 0)
            {
                throw new InvalidOperationException("Choose the file (PDF, JPG or PNG).");
            }

            using MemoryStream memory = new();

            await file.CopyToAsync(memory);

            await _documents.SaveFileAsync(MushakKind, publicId, file.FileName, memory.ToArray(), userId);

            return Ok(new { message = "Mushak 6.3 copy saved." });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "The Mushak 6.3 copy could not be saved.");

            return StatusCode(StatusCodes.Status500InternalServerError, "The Mushak 6.3 copy could not be saved.");
        }
    }
}
