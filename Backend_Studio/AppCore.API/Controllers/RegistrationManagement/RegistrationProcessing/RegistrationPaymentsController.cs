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
// Registration Payments Controller (hand-written page, NO Code
// Sync; RegistrationPayments_Engine.sql)
//
//   GET  ''                  the payments
//   GET  payables?type=      the profiles a payment of the type
//                            (Fees / Tips) can still pay
//   GET  next-number?branchId=&date=   the number the next
//                            payment would get (a preview)
//   GET  {publicId}          one payment
//   POST ''                  pays (writes the Payment Voucher)
//   PUT  {publicId}/cancel   cancels (the voucher too)
//
// Errors : { message } with 403 (no permission), 404 (not found),
// 409 (rule broken), 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/registration-management/registration-processing/registration-payments")]
public class RegistrationPaymentsController
    : ControllerBase
{
    private const string PageRoute =
        "/registration-management/%/registration-payments";


    private readonly IRegistrationPaymentsRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<RegistrationPaymentsController> _logger;


    // Logged-in user (token)
    private long UserId => this.CurrentUserId();


    public RegistrationPaymentsController(
        IRegistrationPaymentsRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<RegistrationPaymentsController> logger)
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
            // RegistrationPayments_Engine.sql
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
            $"You do not have the \"{activities[0]}\" permission on Registration Payments.");
    }


    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetListAsync()), "The registration payments could not be loaded.");


    [HttpGet("payables")]
    public Task<IActionResult> GetPayables([FromQuery] string type) =>
        Run(async () => Ok(await _repository.GetPayablesAsync(type)), "What can be paid could not be loaded.");


    [HttpGet("next-number")]
    public Task<IActionResult> GetNextNumber([FromQuery] long branchId, [FromQuery] string date) =>
        Run(async () => Ok(new { code = await _repository.GetNextCodeAsync(branchId, date) }), "The payment number could not be read.");


    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The registration payment could not be loaded.");


    [HttpPost]
    public Task<IActionResult> Create([FromBody] CreateRegistrationPaymentDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Add" },
            async () => Ok(await _repository.CreateAsync(dto, userId)),
            "The registration payment could not be saved.");
    }


    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CancelRegistrationPaymentDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Delete", "Update" },
            async () =>
            {
                await _repository.CancelAsync(publicId, dto, userId);

                return NoContent();
            },
            "The registration payment could not be cancelled.");
    }
}
