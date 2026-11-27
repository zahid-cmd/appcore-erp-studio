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
// Delivery Acknowledgements Controller (hand-written page, NO
// Code Sync; RegistrationDelivery_Engine.sql)
//
//   GET  ''                  the acknowledgements
//   GET  deliverables        the Registration Completed profiles
//   GET  next-number?branchId=&date=   the number the next
//                            acknowledgement would get (a preview)
//   GET  {publicId}          one acknowledgement
//   POST ''                  saves (the profile : Delivered)
//   PUT  {publicId}/cancel   cancels (the profile : back to
//                            Registration Completed)
//
// Errors : { message } with 403 (no permission), 404 (not found),
// 409 (rule broken), 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/registration-management/registration-processing/delivery-acknowledgements")]
public class RegistrationDeliveriesController
    : ControllerBase
{
    // The page Delivery Acknowledgements is removed (owner
    // 2026-11-23) : delivering is a row button of Registration
    // Profiles, so that page's permissions decide.
    private const string PageRoute =
        "/registration-management/%/registration-profiles";


    private readonly IRegistrationDeliveriesRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<RegistrationDeliveriesController> _logger;


    // Logged-in user (token)
    private long UserId => this.CurrentUserId();


    public RegistrationDeliveriesController(
        IRegistrationDeliveriesRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<RegistrationDeliveriesController> logger)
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
            // RegistrationDelivery_Engine.sql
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
            $"You do not have the \"{activities[0]}\" permission on Registration Profiles.");
    }


    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetListAsync()), "The delivery acknowledgements could not be loaded.");


    [HttpGet("deliverables")]
    public Task<IActionResult> GetDeliverables() =>
        Run(async () => Ok(await _repository.GetDeliverablesAsync()), "What can be delivered could not be loaded.");


    [HttpGet("next-number")]
    public Task<IActionResult> GetNextNumber([FromQuery] long branchId, [FromQuery] string date) =>
        Run(async () => Ok(new { code = await _repository.GetNextCodeAsync(branchId, date) }), "The acknowledgement number could not be read.");


    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The delivery acknowledgement could not be loaded.");


    [HttpPost]
    public Task<IActionResult> Create([FromBody] CreateRegistrationDeliveryDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update", "Add" },
            async () => Ok(await _repository.CreateAsync(dto, userId)),
            "The delivery acknowledgement could not be saved.");
    }


    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CancelRegistrationDeliveryDto dto)
    {
        long userId = UserId;

        return Guarded(
            new[] { "Update", "Add" },
            async () =>
            {
                await _repository.CancelAsync(publicId, dto, userId);

                return NoContent();
            },
            "The delivery acknowledgement could not be cancelled.");
    }
}
