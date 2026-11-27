//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.EmiManagement.EmiClaims;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Api.Extensions;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.EmiManagement.EmiClaims;

//===============================================================
// EMI Claim Sheets Controller (hand-written page, NO Code Sync;
// EmiClaimSheets_Engine.sql)
//
//   GET  ''                     the sheets, the brands
//   GET  candidates?brandId=&from=&to=&sheet=
//                               the EMI sales that wait for a sheet
//   GET  {publicId}             one sheet with its lines
//   POST ''                     a new Draft           (Add)
//   PUT  {publicId}             changes a Draft       (Update)
//   PUT  {publicId}/submit      Draft -> Submitted    (Update)
//   PUT  {publicId}/approve     Submitted -> Approved (Approve /
//                               Update)
//   PUT  {publicId}/cancel      Draft / Submitted -> Cancelled
//                               (Delete / Update)
//   PUT  {publicId}/close       Close Balance : Approved / Partly
//                               Collected -> Closed (Approve /
//                               Update)
//
// Errors : { message } with 403 (no permission), 404 (not found),
// 409 (rule broken), 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/emi-management/emi-claims/emi-claim-sheets")]
public class EmiClaimSheetsController
    : ControllerBase
{
    private const string PageRoute =
        "/emi-management/%/emi-claim-sheets";

    private readonly IEmiClaimSheetsRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<EmiClaimSheetsController> _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();


    public EmiClaimSheetsController(
        IEmiClaimSheetsRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<EmiClaimSheetsController> logger)
    {
        _repository = repository;
        _effectiveAccess = effectiveAccess;
        _logger = logger;
    }


    private ObjectResult Fail(int statusCode, string message) =>
        StatusCode(statusCode, new { message });


    private async Task<IActionResult> Run
    (
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        try
        {
            return await action();
        }
        catch (KeyNotFoundException ex)
        {
            return Fail(StatusCodes.Status404NotFound, ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Fail(StatusCodes.Status403Forbidden, ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Fail(StatusCodes.Status409Conflict, ex.Message);
        }
        catch (Exception ex)
        {
            // Usually the tables are missing : run
            // EmiClaimSheets_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }


    // Any one of the activities is enough
    private async Task<IActionResult> Guarded
    (
        string[] activities,
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        foreach (string activity in activities)
        {
            if (await _effectiveAccess.HasActivityAsync(UserId, PageRoute, activity))
            {
                return await Run(action, failure);
            }
        }

        return Fail(
            StatusCodes.Status403Forbidden,
            $"You do not have the \"{activities[0]}\" permission on EMI Claim Sheets.");
    }


    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetPageAsync()), "The claim sheets could not be loaded.");


    [HttpGet("candidates")]
    public Task<IActionResult> GetCandidates(
        [FromQuery] long brandId,
        [FromQuery] string from,
        [FromQuery] string to,
        [FromQuery] Guid? sheet) =>
        Run(async () => Ok(await _repository.GetCandidatesAsync(brandId, from, to, sheet)), "The EMI sales could not be loaded.");


    // The History drawer of the page
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() =>
        Run(async () => Ok(await _repository.GetHistoryAsync()), "The history of the claim sheets could not be loaded.");


    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The claim sheet could not be loaded.");


    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveEmiClaimSheetDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Add" },
            async () => Ok(await _repository.CreateAsync(dto, userId)),
            "The claim sheet could not be saved.");
    }


    [HttpPut("{publicId:guid}")]
    public Task<IActionResult> Update(Guid publicId, [FromBody] SaveEmiClaimSheetDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update" },
            async () => Ok(await _repository.UpdateAsync(publicId, dto, userId)),
            "The claim sheet could not be saved.");
    }


    [HttpPut("{publicId:guid}/submit")]
    public Task<IActionResult> Submit(Guid publicId)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update", "Add" },
            async () =>
            {
                await _repository.SubmitAsync(publicId, userId);

                return NoContent();
            },
            "The claim sheet could not be submitted.");
    }


    [HttpPut("{publicId:guid}/approve")]
    public Task<IActionResult> Approve(Guid publicId, [FromBody] ApproveEmiClaimSheetDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Approve", "Update" },
            async () => Ok(await _repository.ApproveAsync(publicId, dto, userId)),
            "The claim sheet could not be approved.");
    }


    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CancelEmiClaimSheetDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete", "Update" },
            async () =>
            {
                await _repository.CancelAsync(publicId, dto, userId);

                return NoContent();
            },
            "The claim sheet could not be cancelled.");
    }


    [HttpPut("{publicId:guid}/close")]
    public Task<IActionResult> Close(Guid publicId, [FromBody] CloseEmiClaimSheetDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Approve", "Update" },
            async () => Ok(await _repository.CloseAsync(publicId, dto, userId)),
            "The balance of the claim sheet could not be closed.");
    }
}
