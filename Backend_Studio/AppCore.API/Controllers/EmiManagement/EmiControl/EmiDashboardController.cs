//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.EmiManagement.EmiControl;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.EmiManagement.EmiControl;

//===============================================================
// EMI Dashboard Controller (hand-written page, NO Code Sync).
// Read only.
//
//   GET  ''   the figures and the two lists of the dashboard
//
// Errors : { message } with 500 (with the database's reason)
//===============================================================

[ApiController]
[Route("api/emi-management/emi-control/emi-dashboard")]
public class EmiDashboardController
    : ControllerBase
{
    private readonly IEmiDashboardRepository _repository;

    private readonly ILogger<EmiDashboardController> _logger;

    public EmiDashboardController(
        IEmiDashboardRepository repository,
        ILogger<EmiDashboardController> logger)
    {
        _repository = repository;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> Get()
    {
        try
        {
            return Ok(await _repository.GetAsync());
        }
        catch (Exception ex)
        {
            // Usually a table is missing : run the EMI engine
            // scripts (EmiAgreements, EmiCollections, EmiEarlyClose)
            _logger.LogError(ex, "The EMI dashboard could not be loaded.");

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"The EMI dashboard could not be loaded. {ex.GetBaseException().Message}" });
        }
    }
}
