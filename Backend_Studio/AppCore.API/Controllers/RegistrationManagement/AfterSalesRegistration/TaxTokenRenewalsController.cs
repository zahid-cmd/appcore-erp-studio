//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.RegistrationManagement.AfterSalesRegistration;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Tax Token Renewals Controller (hand-written page, 2026-11-25;
// NEVER run Code Sync for it; TaxTokenRenewals_Engine.sql)
//
//   GET  ''                        bikes, renewals, settings
//   GET  bikes/{publicId}          one bike : renewals, calls
//   POST bikes                     an outside bike            (Add)
//   DELETE bikes/{publicId}        an outside bike removed    (Delete)
//   POST calls                     a call                     (Add / Update)
//   POST renewals                  collect                    (Add)
//   PUT  renewals/{id}/pay-brta    BRTA paid                  (Update)
//   PUT  renewals/{id}/renewed     new expiry                 (Update)
//   PUT  renewals/{id}/handed-over token handed over          (Update)
//   PUT  renewals/{id}/cancel      refund (Collected only)    (Delete)
//   PUT  renewals/{id}/undo        one step back              (Delete / Update)
//
// Errors : { message } with 403, 404, 409, 500
//===============================================================

[ApiController]
[Route("api/registration-management/after-sales-registration/tax-token-renewals")]
public class TaxTokenRenewalsController
    : ControllerBase
{
    private const string PageRoute =
        "/registration-management/%/tax-token-renewals";

    private readonly ITaxTokenRenewalsRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<TaxTokenRenewalsController> _logger;


    public TaxTokenRenewalsController(
        ITaxTokenRenewalsRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<TaxTokenRenewalsController> logger)
    {
        _repository = repository;
        _effectiveAccess = effectiveAccess;
        _logger = logger;
    }

    private long UserId => this.CurrentUserId();

    private ObjectResult Fail(int statusCode, string message) =>
        StatusCode(statusCode, new { message });

    private async Task<IActionResult> Run(Func<Task<IActionResult>> action, string failure)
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
            // TaxTokenRenewals_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(StatusCodes.Status500InternalServerError, $"{failure} {ex.GetBaseException().Message}");
        }
    }

    // Any one of the activities is enough
    private async Task<IActionResult> Guarded(string[] activities, Func<Task<IActionResult>> action, string failure)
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
            $"You do not have the \"{activities[0]}\" permission on Tax Token Renewals.");
    }


    [HttpGet]
    public Task<IActionResult> GetPage() =>
        Run(async () => Ok(await _repository.GetPageAsync()), "The tax token renewals could not be loaded.");

    [HttpGet("bikes/{publicId:guid}")]
    public Task<IActionResult> GetBike(Guid publicId) =>
        Run(async () => Ok(await _repository.GetBikeAsync(publicId)), "The bike could not be loaded.");

    [HttpPost("bikes")]
    public Task<IActionResult> AddBike([FromBody] SaveTaxTokenBikeDto dto)
    {
        long userId = UserId;

        return Guarded(new[] { "Add" }, async () => Ok(await _repository.AddBikeAsync(dto, userId)), "The bike could not be saved.");
    }

    [HttpDelete("bikes/{publicId:guid}")]
    public Task<IActionResult> RemoveBike(Guid publicId)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete" },
            async () =>
            {
                await _repository.RemoveBikeAsync(publicId, userId);
                return NoContent();
            },
            "The bike could not be removed.");
    }

    [HttpPost("calls")]
    public Task<IActionResult> AddCall([FromBody] SaveTaxTokenCallDto dto)
    {
        long userId = UserId;
        string userName = this.CurrentUserName();

        return Guarded(
            new[] { "Add", "Update" },
            async () =>
            {
                await _repository.AddCallAsync(dto, userId, userName);
                return NoContent();
            },
            "The call could not be saved.");
    }

    [HttpPost("renewals")]
    public Task<IActionResult> Collect([FromBody] CollectTaxTokenDto dto)
    {
        long userId = UserId;

        return Guarded(new[] { "Add" }, async () => Ok(await _repository.CollectAsync(dto, userId)), "The renewal could not be saved.");
    }

    [HttpPut("renewals/{publicId:guid}/pay-brta")]
    public Task<IActionResult> PayBrta(Guid publicId, [FromBody] PayTaxTokenDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update", "Add" },
            async () =>
            {
                await _repository.PayBrtaAsync(publicId, dto, userId);
                return NoContent();
            },
            "The BRTA payment could not be saved.");
    }

    [HttpPut("renewals/{publicId:guid}/renewed")]
    public Task<IActionResult> Renewed(Guid publicId, [FromBody] RenewTaxTokenDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update", "Add" },
            async () =>
            {
                await _repository.RenewAsync(publicId, dto, userId);
                return NoContent();
            },
            "The renewal could not be saved.");
    }

    [HttpPut("renewals/{publicId:guid}/handed-over")]
    public Task<IActionResult> HandedOver(Guid publicId, [FromBody] HandOverTaxTokenDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update", "Add" },
            async () =>
            {
                await _repository.HandOverAsync(publicId, dto, userId);
                return NoContent();
            },
            "The handover could not be saved.");
    }

    [HttpPut("renewals/{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] PayTaxTokenDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete", "Update" },
            async () =>
            {
                await _repository.CancelAsync(publicId, dto, userId);
                return NoContent();
            },
            "The renewal could not be cancelled.");
    }

    [HttpPut("renewals/{publicId:guid}/undo")]
    public Task<IActionResult> Undo(Guid publicId, [FromBody] UndoTaxTokenDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete", "Update" },
            async () =>
            {
                await _repository.UndoAsync(publicId, dto, userId);
                return NoContent();
            },
            "The step could not be taken back.");
    }
}
