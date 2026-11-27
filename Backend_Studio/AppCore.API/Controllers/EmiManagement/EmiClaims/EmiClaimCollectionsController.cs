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
// EMI Claim Collections Controller (hand-written page, NO Code
// Sync; EmiClaimCollections_Engine.sql)
//
//   GET  ''                   the collections, the sheets that
//                             wait for money, their brands, the
//                             bank / cash accounts
//   GET  {publicId}           one collection with its sheets
//   GET  next-no?mode=&date=  the number the next one will get
//   POST ''                   saves and posts            (Add) :
//                             Bank / Cash = a Receipt Voucher
//   PUT  {publicId}/cancel    reverses the journal (Delete /
//                             Update)
//
// Errors : { message } with 403 (no permission), 404 (not found),
// 409 (rule broken), 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/emi-management/emi-claims/emi-claim-collections")]
public class EmiClaimCollectionsController
    : ControllerBase
{
    private const string PageRoute =
        "/emi-management/%/emi-claim-collections";

    private readonly IEmiClaimCollectionsRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<EmiClaimCollectionsController> _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();


    public EmiClaimCollectionsController(
        IEmiClaimCollectionsRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<EmiClaimCollectionsController> logger)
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
            // EmiClaimCollections_Engine.sql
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
            $"You do not have the \"{activities[0]}\" permission on EMI Claim Collections.");
    }


    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetPageAsync()), "The claim collections could not be loaded.");


    // The History drawer of the page
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() =>
        Run(async () => Ok(await _repository.GetHistoryAsync()), "The history of the claim collections could not be loaded.");


    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The collection could not be loaded.");


    // The working branch (the branch of the voucher)
    private long BranchId =>
        this.CurrentBranchId()
        ?? throw new InvalidOperationException("Choose the working branch first.");


    // The number the next collection will get (a preview)
    [HttpGet("next-no")]
    public Task<IActionResult> GetNextNo([FromQuery] string mode, [FromQuery] string date) =>
        Run(async () => Ok(new { voucherNo = await _repository.PeekNoAsync(mode, date, BranchId) }), "The next number could not be read.");


    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveEmiClaimCollectionDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Add" },
            async () => Ok(await _repository.CreateAsync(dto, BranchId, userId)),
            "The collection could not be saved.");
    }


    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CancelEmiClaimCollectionDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete", "Update" },
            async () =>
            {
                await _repository.CancelAsync(publicId, dto, userId);

                return NoContent();
            },
            "The collection could not be cancelled.");
    }


    // A cancelled collection leaves the list
    [HttpDelete("{publicId:guid}")]
    public Task<IActionResult> Delete(Guid publicId)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete" },
            async () =>
            {
                await _repository.DeleteAsync(publicId, userId);

                return NoContent();
            },
            "The collection could not be deleted.");
    }


    // The most recently deleted collection comes back
    [HttpPut("restore")]
    public Task<IActionResult> Restore()
    {
        long userId = UserId;

        return Guarded(
            new[] { "Restore", "Delete" },
            async () =>
                await _repository.RestoreAsync(userId)
                    ? NoContent()
                    : NotFound(new { message = "No deleted collection to restore." }),
            "The collection could not be restored.");
    }
}
