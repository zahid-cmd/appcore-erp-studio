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
// Registration Profiles Controller (hand-written page, NO Code
// Sync). The profiles are made by Sales Invoices - MB.
//
//   GET ?branchId=  rows + stages (branchId 0 / missing = all)
//   GET {publicId}  one profile : payments, completion, delivery
//                   (the full page view and its print)
//   PUT {publicId}/complete       Submitted To BRTA -> Registration
//                                 Completed (number and date of BRTA)
//   PUT {publicId}/undo-complete  back to Submitted To BRTA
//   (RegistrationDelivery_Engine.sql; 409 : rule broken)
//===============================================================

[ApiController]
[Route("api/registration-management/registration-processing/registration-profiles")]
public class RegistrationProfilesController
    : ControllerBase
{
    private const string PageRoute =
        "/registration-management/%/registration-profiles";

    private readonly IRegistrationProfilesRepository _repository;

    private readonly IRegistrationDeliveriesRepository _deliveries;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<RegistrationProfilesController> _logger;


    public RegistrationProfilesController(
        IRegistrationProfilesRepository repository,
        IRegistrationDeliveriesRepository deliveries,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<RegistrationProfilesController> logger)
    {
        _repository = repository;

        _deliveries = deliveries;

        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }


    // A stage step of a profile : Update (or Add) on the page
    private async Task<IActionResult> Step(Func<long, Task> action, string failure)
    {
        long userId = this.CurrentUserId();

        if (!await _effectiveAccess.HasActivityAsync(userId, PageRoute, "Update")
            && !await _effectiveAccess.HasActivityAsync(userId, PageRoute, "Add"))
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new { message = "You do not have the \"Update\" permission on Registration Profiles." });
        }

        try
        {
            await action(userId);

            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return StatusCode(StatusCodes.Status404NotFound, new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(StatusCodes.Status409Conflict, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            // Usually the tables are missing : run
            // RegistrationDelivery_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"{failure} {ex.GetBaseException().Message}" });
        }
    }


    // CKD documents of the profile's chassis : Yes / No (as on
    // Inventory Status > CKD Documents Status)
    //   PUT ckd { ChassisNo, CkdStatus, Remarks }
    [HttpPut("ckd")]
    public Task<IActionResult> SetCkd([FromBody] AppCore.Application.InventoryManagement.CkdDocuments.SetChassisCkdStatusDto? dto)
    {
        string userName = this.CurrentUserName();

        AppCore.Application.InventoryManagement.CkdDocuments.ICkdDocumentsRepository ckd =
            HttpContext.RequestServices.GetRequiredService<AppCore.Application.InventoryManagement.CkdDocuments.ICkdDocumentsRepository>();

        return Step(
            userId => ckd.SetChassisStatusAsync(dto?.ChassisNo ?? string.Empty, dto ?? new(), userId, userName),
            "The CKD status could not be changed.");
    }
    [HttpPut("{publicId:guid}/complete")]
    public Task<IActionResult> Complete(Guid publicId, [FromBody] CompleteRegistrationDto dto) =>
        Step(userId => _deliveries.CompleteAsync(publicId, dto, userId), "The registration could not be marked completed.");


    // Registered in the name of the company (In-House EMI) : the
    // transfer to the customer is done
    [HttpPut("{publicId:guid}/customer-transfer")]
    public Task<IActionResult> CustomerTransfer(Guid publicId) =>
        Step(userId => _repository.MarkCustomerTransferAsync(publicId, userId), "The transfer could not be marked.");


    [HttpPut("{publicId:guid}/undo-complete")]
    public Task<IActionResult> UndoComplete(Guid publicId) =>
        Step(userId => _deliveries.UndoCompleteAsync(publicId, userId), "The completion could not be taken back.");


    [HttpGet("{publicId:guid}")]
    public async Task<IActionResult> GetDetail(Guid publicId)
    {
        try
        {
            return Ok(await _repository.GetDetailAsync(publicId));
        }
        catch (KeyNotFoundException ex)
        {
            return StatusCode(StatusCodes.Status404NotFound, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load the registration profile.");

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"Failed to load the registration profile. {ex.GetBaseException().Message}" });
        }
    }


    [HttpGet]
    public async Task<IActionResult> GetList(
        [FromQuery] long? branchId)
    {
        try
        {
            return Ok(await _repository.GetListAsync(branchId ?? 0));
        }
        catch (Exception ex)
        {
            // Usually the table is missing : run
            // RegistrationOnSale_Engine.sql
            _logger.LogError(ex, "Failed to load the registration profiles.");

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"Failed to load the registration profiles. {ex.GetBaseException().Message}" });
        }
    }
}
