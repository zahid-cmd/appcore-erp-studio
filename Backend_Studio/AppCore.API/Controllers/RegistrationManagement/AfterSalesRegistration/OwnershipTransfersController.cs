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
// Ownership Transfers Controller (hand-written page, 2026-11-25;
// NEVER run Code Sync for it; OwnershipTransfers_Engine.sql)
//
//   GET  ''                     transfers, bikes, settings
//   GET  {publicId}             one transfer
//   POST ''                     collect                   (Add)
//   PUT  {id}/documents         the checklist             (Update / Add)
//   PUT  {id}/pay-brta          BRTA paid                 (Update / Add)
//   PUT  {id}/completed         the new owner everywhere  (Update / Add)
//   PUT  {id}/handed-over       papers handed over        (Update / Add)
//   PUT  {id}/cancel            refund (Collected only)   (Delete / Update)
//   PUT  {id}/undo              one step back             (Delete / Update)
//===============================================================

[ApiController]
[Route("api/registration-management/after-sales-registration/ownership-transfers")]
public class OwnershipTransfersController
    : ControllerBase
{
    private const string PageRoute =
        "/registration-management/%/ownership-transfers";

    private readonly IOwnershipTransfersRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<OwnershipTransfersController> _logger;


    public OwnershipTransfersController(
        IOwnershipTransfersRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<OwnershipTransfersController> logger)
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
            // OwnershipTransfers_Engine.sql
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
            $"You do not have the \"{activities[0]}\" permission on Ownership Transfers.");
    }


    [HttpGet]
    public Task<IActionResult> GetPage() =>
        Run(async () => Ok(await _repository.GetPageAsync()), "The ownership transfers could not be loaded.");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The transfer could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Collect([FromBody] CollectOwnershipDto dto)
    {
        long userId = UserId;

        return Guarded(new[] { "Add" }, async () => Ok(await _repository.CollectAsync(dto, userId)), "The transfer could not be saved.");
    }

    private Task<IActionResult> Step(string[] activities, Func<long, Task> action, string failure)
    {
        long userId = UserId;

        return Guarded(
            activities,
            async () =>
            {
                await action(userId);
                return NoContent();
            },
            failure);
    }

    [HttpPut("{publicId:guid}/documents")]
    public Task<IActionResult> Documents(Guid publicId, [FromBody] OwnershipDocumentsDto dto) =>
        Step(new[] { "Update", "Add" }, u => _repository.SetDocumentsAsync(publicId, dto, u), "The documents could not be saved.");

    [HttpPut("{publicId:guid}/pay-brta")]
    public Task<IActionResult> PayBrta(Guid publicId, [FromBody] PayTaxTokenDto dto) =>
        Step(new[] { "Update", "Add" }, u => _repository.PayBrtaAsync(publicId, dto, u), "The BRTA payment could not be saved.");

    [HttpPut("{publicId:guid}/completed")]
    public Task<IActionResult> Completed(Guid publicId, [FromBody] CompleteOwnershipDto dto) =>
        Step(new[] { "Update", "Add" }, u => _repository.CompleteAsync(publicId, dto, u), "The transfer could not be completed.");

    [HttpPut("{publicId:guid}/handed-over")]
    public Task<IActionResult> HandedOver(Guid publicId, [FromBody] HandOverTaxTokenDto dto) =>
        Step(new[] { "Update", "Add" }, u => _repository.HandOverAsync(publicId, dto, u), "The handover could not be saved.");

    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] PayTaxTokenDto dto) =>
        Step(new[] { "Delete", "Update" }, u => _repository.CancelAsync(publicId, dto, u), "The transfer could not be cancelled.");

    [HttpPut("{publicId:guid}/undo")]
    public Task<IActionResult> Undo(Guid publicId, [FromBody] UndoTaxTokenDto dto) =>
        Step(new[] { "Delete", "Update" }, u => _repository.UndoAsync(publicId, dto, u), "The step could not be taken back.");
}
