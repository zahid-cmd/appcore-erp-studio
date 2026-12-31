//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Procurement.PurchaseAnalysis;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Procurement.PurchaseAnalysis;


//===============================================================
// Lifting pages (Procurement > Purchase Analysis; owner
// 2026-12-08, list / form redesign) : the shared actions.
// Hand-written, NO Code Sync. One controller per page sets its
// route, page route and type :
//   LiftingMBController  api/procurement/purchase-analysis/lifting-mb
//   LiftingSPController  api/procurement/purchase-analysis/lifting-sp
//   LiftingACController  api/procurement/purchase-analysis/lifting-ac
//
//   GET    setup                     pickers + CanAdd / CanUpdate /
//                                    CanDelete / CanPrint   (View)
//   GET    list?search=&status=&sort=&dir=&page=&pageSize=  (View)
//   GET    analysis?month=&print=    every lifting running in the
//                                    month                 (View / Print)
//   GET    {publicId}                one lifting            (View)
//   GET    {publicId}/analysis       its months, target vs actual
//                                    (View ; &print=true : Print)
//   POST                             add                    (Add)
//   PUT    {publicId}                change                 (Update)
//   DELETE {publicId}                delete (soft)          (Delete)
//   PUT    restore                   the most recently deleted
//                                    lifting comes back     (Restore)
//   GET    history                   every save / delete / restore
//                                    of the page            (View)
//
// 400 : input or rule broken ; 403 : no permission ; 404 : not found
//===============================================================

public abstract class LiftingControllerBase
    : ControllerBase
{
    // e.g. "/procurement/%/lifting-mb"
    protected abstract string PageRoute { get; }

    // MB / SP / AC
    protected abstract string PageType { get; }

    // e.g. "Lifting - Motor Bikes"
    protected abstract string PageName { get; }

    private readonly ILiftingRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();

    protected LiftingControllerBase(
        ILiftingRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger logger)
    {
        _repository = repository;

        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }


    //===========================================================
    // Permission
    //===========================================================

    private Task<bool> HasAsync
    (
        string activity
    )
    {
        return _effectiveAccess.HasActivityAsync(
            UserId,
            PageRoute,
            activity);
    }

    private async Task<IActionResult> Guarded
    (
        string activity,
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        if (!await HasAsync(activity))
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                $"You do not have the \"{activity}\" permission on {PageName}.");
        }

        try
        {
            return await action();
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
            _logger.LogError(ex, "{Failure}", failure);

            // the database's own words say what is missing (e.g. the
            // tables when Lifting_Engine.sql has not run)
            return StatusCode(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }


    //===========================================================
    // Setup
    //===========================================================

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup()
    {
        return Guarded(
            "View",
            async () =>
            {
                LiftingSetupDto setup =
                    await _repository.GetSetupAsync(PageType);

                setup.CanAdd = await HasAsync("Add");

                setup.CanUpdate = await HasAsync("Update");

                setup.CanDelete = await HasAsync("Delete");

                setup.CanPrint = await HasAsync("Print");

                return Ok(setup);
            },
            "Failed to load the lifting setup.");
    }


    //===========================================================
    // List
    //===========================================================

    [HttpGet("list")]
    public Task<IActionResult> GetList(
        [FromQuery] string? search = null,
        [FromQuery] string? status = null,
        [FromQuery] string? sort = null,
        [FromQuery] string? dir = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        return Guarded(
            "View",
            async () => Ok(await _repository.GetListAsync(PageType, search, status, sort, dir, page, pageSize)),
            "Failed to load the liftings.");
    }


    //===========================================================
    // Analysis of a month (the page's Analysis tab)
    //===========================================================

    [HttpGet("analysis")]
    public Task<IActionResult> GetAnalysis(
        [FromQuery] DateOnly? month = null,
        [FromQuery] bool print = false)
    {
        return Guarded(
            print ? "Print" : "View",
            async () => Ok(await _repository.GetAnalysisAsync(PageType, month)),
            "Failed to load the lifting analysis.");
    }


    //===========================================================
    // Restore and History (the list's command bar)
    //===========================================================

    [HttpPut("restore")]
    public Task<IActionResult> Restore()
    {
        return Guarded(
            "Restore",
            async () => Ok(await _repository.RestoreLastAsync(PageType, UserId)),
            "Failed to restore the lifting.");
    }

    [HttpGet("history")]
    public Task<IActionResult> GetHistory()
    {
        return Guarded(
            "View",
            async () => Ok(await _repository.GetHistoryAsync(PageType)),
            "Failed to load the lifting history.");
    }

    //===========================================================
    // One lifting
    //===========================================================

    [HttpGet("{publicId}")]
    public Task<IActionResult> Get(
        string publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await _repository.GetAsync(PageType, publicId)),
            "Failed to load the lifting.");
    }

    [HttpGet("{publicId}/analysis")]
    public Task<IActionResult> GetRecordAnalysis(
        string publicId,
        [FromQuery] bool print = false)
    {
        return Guarded(
            print ? "Print" : "View",
            async () => Ok(await _repository.GetRecordAnalysisAsync(PageType, publicId)),
            "Failed to load the lifting's months.");
    }

    [HttpPost]
    public Task<IActionResult> Create(
        [FromBody] LiftingSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await _repository.CreateAsync(PageType, input, UserId)),
            "Failed to save the lifting.");
    }

    [HttpPut("{publicId}")]
    public Task<IActionResult> Update(
        string publicId,
        [FromBody] LiftingSaveDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await _repository.UpdateAsync(PageType, publicId, input, UserId)),
            "Failed to save the lifting.");
    }

    [HttpDelete("{publicId}")]
    public Task<IActionResult> Delete(
        string publicId)
    {
        return Guarded(
            "Delete",
            async () =>
            {
                await _repository.DeleteAsync(PageType, publicId, UserId);

                return NoContent();
            },
            "Failed to delete the lifting.");
    }
}
