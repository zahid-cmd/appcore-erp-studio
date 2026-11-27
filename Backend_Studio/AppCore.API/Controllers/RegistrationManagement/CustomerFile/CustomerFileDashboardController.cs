//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.RegistrationManagement.CustomerFile;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.RegistrationManagement.CustomerFile;


//===============================================================
// Customer File Dashboard Controller (hand-written page,
// 2026-11-26; NEVER run Code Sync for it). Read only.
//
//   GET ?branchId=&period=   branchId 0 / missing = all;
//                            period month (default) / fy / 30d
//===============================================================

[ApiController]
[Route("api/registration-management/customer-file/customer-file-dashboard")]
public class CustomerFileDashboardController
    : ControllerBase
{
    private readonly ICustomerFileDashboardRepository _repository;

    private readonly ILogger<CustomerFileDashboardController> _logger;


    public CustomerFileDashboardController(
        ICustomerFileDashboardRepository repository,
        ILogger<CustomerFileDashboardController> logger)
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
            return Ok(await _repository.GetAsync(branchId ?? 0, period ?? "month"));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load the customer file dashboard.");

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"The customer file dashboard could not be loaded. {ex.GetBaseException().Message}" });
        }
    }
}
