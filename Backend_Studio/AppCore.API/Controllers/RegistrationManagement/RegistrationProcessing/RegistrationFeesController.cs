//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Fees Controller (hand-written page, NO Code Sync;
// RegistrationFees_Engine.sql)
//
//   GET  ''                  every entry (collections,
//                            cancellations, refunds, forfeitures)
//   GET  candidates?type=    the registrations an entry of the
//                            type can be made for
//   POST ''                  saves an entry (writes its voucher)
//   PUT  {publicId}/cancel   cancels an entry (its voucher too)
//
// Errors : { message } with 403 (no permission), 404 (not found),
// 409 (rule broken), 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/registration-management/registration-control/registration-fees")]
public class RegistrationFeesController
    : ControllerBase
{
    private const string PageRoute =
        "/registration-management/%/registration-fees";


    private readonly IRegistrationFeesRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<RegistrationFeesController> _logger;


    // Logged-in user (token)
    private long UserId => this.CurrentUserId();


    public RegistrationFeesController(
        IRegistrationFeesRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<RegistrationFeesController> logger)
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
            // Usually the table / columns are missing : run
            // RegistrationFees_Engine.sql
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
            $"You do not have the \"{activities[0]}\" permission on Registration Fees.");
    }


    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetPageAsync()), "The registration fees could not be loaded.");


    [HttpGet("candidates")]
    public Task<IActionResult> GetCandidates([FromQuery] string type) =>
        Run(async () => Ok(await _repository.GetCandidatesAsync(type)), "The registrations could not be loaded.");


    // The registration types a first collection can fix
    [HttpGet("types")]
    public Task<IActionResult> GetTypes([FromQuery] string date) =>
        Run(async () => Ok(await _repository.GetTypeOptionsAsync(date)), "The registration types could not be loaded.");


    [HttpPost]
    public Task<IActionResult> Create([FromBody] CreateRegistrationFeeEntryDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Add" },
            async () => Ok(await _repository.CreateAsync(dto, userId)),
            "The entry could not be saved.");
    }


    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CancelRegistrationFeeEntryDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete", "Update" },
            async () =>
            {
                await _repository.CancelAsync(publicId, dto, userId);

                return NoContent();
            },
            "The entry could not be cancelled.");
    }
}
