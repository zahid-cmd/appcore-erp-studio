//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.RegistrationManagement.RegistrationControl;


//===============================================================
// Registration Dashboard Controller (hand-written page,
// 2026-11-25; NEVER run Code Sync for it). Read only.
//
//   GET ?branchId=&period=   branchId 0 / missing = all;
//                            period month (default) / fy / 30d
//===============================================================

[ApiController]
[Route("api/registration-management/registration-control/registration-dashboard")]
public class RegistrationDashboardController
    : ControllerBase
{
    private readonly IRegistrationDashboardRepository _repository;

    private readonly ILogger<RegistrationDashboardController> _logger;


    public RegistrationDashboardController(
        IRegistrationDashboardRepository repository,
        ILogger<RegistrationDashboardController> logger)
    {
        _repository = repository;
        _logger = logger;
    }


    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] long? branchId,
        [FromQuery] string? period)
    {
        try
        {
            return Ok(await _repository.GetAsync(branchId ?? 0, period ?? "month", this.CurrentUserId()));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load the registration dashboard.");

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"The registration dashboard could not be loaded. {ex.GetBaseException().Message}" });
        }
    }
}
