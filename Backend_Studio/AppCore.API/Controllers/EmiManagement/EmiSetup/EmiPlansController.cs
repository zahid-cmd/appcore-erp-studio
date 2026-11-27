//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.EmiManagement.EmiSetup;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Api.Extensions;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.EmiManagement.EmiSetup;

//===============================================================
// EMI Plans Controller (hand-written page, NO Code Sync;
// EmiPlans_Engine.sql)
//
//   GET    ''             list
//   GET    defaults       next code
//   GET    history
//   GET    {publicId}     one plan
//   POST   ''             PUT {publicId}
//   DELETE {publicId}     PUT restore
//
// Errors : { message } with 403 (no permission), 404 (not found),
// 409 (rule broken), 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/emi-management/emi-setup/emi-plans")]
public class EmiPlansController
    : ControllerBase
{
    private const string PageRoute =
        "/emi-management/%/emi-plans";

    private readonly IEmiPlansRepository _repository;
    private readonly IActivityHistoryRepository _activityHistoryRepository;
    private readonly IEffectiveAccessRepository _effectiveAccess;
    private readonly ILogger<EmiPlansController> _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();

    public EmiPlansController(
        IEmiPlansRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<EmiPlansController> logger)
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
            // Usually the table is missing : run EmiPlans_Engine.sql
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
            $"You do not have the \"{activities[0]}\" permission on EMI Plans.");
    }


    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetListAsync()), "The EMI plans could not be loaded.");


    [HttpGet("defaults")]
    public Task<IActionResult> GetDefaults() =>
        Run(async () => Ok(await _repository.GetDefaultsAsync()), "The EMI plan defaults could not be loaded.");


    // The History drawer of the page
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() =>
        Run(async () => Ok(await _activityHistoryRepository.GetListHistoryAsync("EMI Management", "EmiPlans")), "The history of the EMI plans could not be loaded.");


    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The EMI plan could not be loaded.");


    [HttpPost]
    public Task<IActionResult> Create([FromBody] EmiPlanDto? dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Add" },
            async () => Ok(await _repository.CreateAsync(dto ?? new EmiPlanDto(), userId)),
            "The EMI plan could not be saved.");
    }


    [HttpPut("{publicId:guid}")]
    public Task<IActionResult> Update(Guid publicId, [FromBody] EmiPlanDto? dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update" },
            async () =>
            {
                await _repository.UpdateAsync(publicId, dto ?? new EmiPlanDto(), userId);

                return NoContent();
            },
            "The EMI plan could not be updated.");
    }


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
            "The EMI plan could not be deleted.");
    }


    // The most recently deleted plan comes back
    [HttpPut("restore")]
    public Task<IActionResult> Restore()
    {
        long userId = UserId;

        return Guarded(
            new[] { "Restore", "Delete" },
            async () =>
            {
                string? code = await _repository.RestoreAsync(userId);

                return code == null
                    ? Fail(StatusCodes.Status404NotFound, "There is no deleted EMI plan to restore.")
                    : Ok(new { Code = code, message = $"{code} restored." });
            },
            "The EMI plan could not be restored.");
    }
}
