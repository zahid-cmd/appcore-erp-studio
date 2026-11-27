//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.EmiManagement.InHouseEmi;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Api.Extensions;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.EmiManagement.InHouseEmi;

//===============================================================
// EMI Collections Controller (hand-written page, NO Code Sync;
// EmiCollections_Engine.sql)
//
//   GET    ''                 the collections and the running
//                             agreements with their open
//                             instalments
//   GET    history
//   GET    {publicId}         one collection with its instalments
//   GET    next-no?date=      the Receipt Voucher number the next
//                             one will get
//   POST   ''                 saves and posts              (Add)
//   PUT    {publicId}/cancel  cancels the voucher (Delete /
//                             Update)
//   DELETE {publicId}         a cancelled one leaves the list
//                             (Delete)
//   PUT    restore            the last deleted one comes back
//                             (Restore / Delete)
//
// Errors : { message } with 403 (no permission), 404 (not found),
// 409 (rule broken), 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/emi-management/in-house-emi/emi-collections")]
public class EmiCollectionsController
    : ControllerBase
{
    private const string PageRoute =
        "/emi-management/%/emi-collections";

    private readonly IEmiCollectionsRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<EmiCollectionsController> _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();

    // The working branch (the branch of the voucher)
    private long BranchId =>
        this.CurrentBranchId()
        ?? throw new InvalidOperationException("Choose the working branch first.");

    public EmiCollectionsController(
        IEmiCollectionsRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<EmiCollectionsController> logger)
    {
        _repository = repository;
        _activityHistoryRepository = activityHistoryRepository;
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
            // EmiCollections_Engine.sql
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
            $"You do not have the \"{activities[0]}\" permission on EMI Collections.");
    }

    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetPageAsync()), "The EMI collections could not be loaded.");

    // The History drawer of the page
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() =>
        Run(async () => Ok(await _activityHistoryRepository.GetListHistoryAsync("EMI Management", "EmiCollections")), "The history of the EMI collections could not be loaded.");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The collection could not be loaded.");

    // The number the next collection will get (a preview)
    [HttpGet("next-no")]
    public Task<IActionResult> GetNextNo([FromQuery] string date) =>
        Run(async () => Ok(new { voucherNo = await _repository.PeekNoAsync(date, BranchId) }), "The next number could not be read.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveEmiCollectionDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Add" },
            async () => Ok(await _repository.CreateAsync(dto, BranchId, userId)),
            "The collection could not be saved.");
    }

    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CancelEmiCollectionDto dto)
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
                    ? (IActionResult)NoContent()
                    : Fail(StatusCodes.Status409Conflict, "No deleted collection to restore."),
            "The collection could not be restored.");
    }
}
