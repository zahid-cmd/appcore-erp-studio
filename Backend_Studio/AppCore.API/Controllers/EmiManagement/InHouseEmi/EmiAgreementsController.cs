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
// EMI Agreements Controller (hand-written page, NO Code Sync;
// EmiAgreements_Engine.sql). Read only : an agreement is made by
// posting an In-House EMI Sales Invoice.
//
//   GET  ''            the agreements
//   GET  history
//   GET  {publicId}    one agreement with its instalments
//   PUT  {publicId}/reschedule   the unpaid instalments are
//                                replaced by new ones (Update)
//
// Errors : { message } with 404 (not found), 500 (with the
// database's reason)
//===============================================================

[ApiController]
[Route("api/emi-management/in-house-emi/emi-agreements")]
public class EmiAgreementsController
    : ControllerBase
{
    private readonly IEmiAgreementsRepository _repository;
    private readonly IActivityHistoryRepository _activityHistoryRepository;
    private readonly ILogger<EmiAgreementsController> _logger;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private const string PageRoute =
        "/emi-management/%/emi-agreements";

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();

    public EmiAgreementsController(
        IEmiAgreementsRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<EmiAgreementsController> logger)
    {
        _repository = repository;
        _activityHistoryRepository = activityHistoryRepository;
        _logger = logger;
        _effectiveAccess = effectiveAccess;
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
        catch (InvalidOperationException ex)
        {
            return Fail(StatusCodes.Status409Conflict, ex.Message);
        }
        catch (Exception ex)
        {
            // Usually the tables are missing : run
            // EmiAgreements_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }


    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetListAsync()), "The EMI agreements could not be loaded.");


    // The History drawer of the page
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() =>
        Run(async () => Ok(await _activityHistoryRepository.GetListHistoryAsync("EMI Management", "EmiAgreements")), "The history of the EMI agreements could not be loaded.");


    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The EMI agreement could not be loaded.");

    // Reschedule : what is unpaid goes on new instalments
    [HttpPut("{publicId:guid}/reschedule")]
    public async Task<IActionResult> Reschedule(Guid publicId, [FromBody] RescheduleEmiAgreementDto dto)
    {
        long userId = UserId;

        if (!await _effectiveAccess.HasActivityAsync(userId, PageRoute, "Update"))
        {
            return Fail(
                StatusCodes.Status403Forbidden,
                "You do not have the \"Update\" permission on EMI Agreements.");
        }

        return await Run(
            async () =>
            {
                await _repository.RescheduleAsync(publicId, dto, userId);

                return NoContent();
            },
            "The EMI agreement could not be rescheduled.");
    }
}
