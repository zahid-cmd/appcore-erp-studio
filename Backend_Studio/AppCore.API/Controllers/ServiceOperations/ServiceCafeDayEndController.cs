//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.ServiceOperations;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe > Day End - Cafe (hand-written,
// owner 2026-12-19, built 2026-12-22 : NEVER run Code Sync; tables
// and page made by ServiceCafe_DayEnd.sql). The service center is
// the working branch of the user.
//
//   api/service-operations/service-cafe/day-end
//       GET ''?from=&to=&search=   the list of the service center
//       GET setup                  the items with stock in hand
//       GET next-no                the number a new day end gets
//       GET history
//       GET {publicId}
//       POST ''                    saves and posts at once
//       POST {publicId}/cancel
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-cafe/day-end")]
public class CafeDayEndController
    : WsControllerBase
{
    private readonly ICafeDayEndRepository _repository;

    public CafeDayEndController(ICafeDayEndRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<CafeDayEndController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/day-end-cafe";

    protected override string PageName => "Day End - Cafe";

    private long BranchId => this.CurrentBranchId() ?? 0;

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? search) =>
        Run(async () => Ok(await _repository.GetListAsync(BranchId, from, to, search)), "The day ends could not be loaded.");

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup() =>
        Run(async () => Ok(await _repository.GetSetupAsync(BranchId)), "The day end form could not be loaded.");

    [HttpGet("next-no")]
    public Task<IActionResult> NextNo() =>
        Run(async () => Ok(new { DayEndNo = await _repository.PeekNoAsync(BranchId) }), "The next number could not be worked out.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("Day End - Cafe");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> GetOne(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The day end could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] CafeDayEndDto? dto)
    {
        long branchId = BranchId;

        return Save("Add", userId => _repository.SaveAsync(dto ?? new CafeDayEndDto(), userId, branchId), "The day end could not be posted.");
    }

    [HttpPost("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CafeDayEndCancelDto? dto) =>
        Change("Cancel", userId => _repository.CancelAsync(publicId, dto?.Reason, userId), "The day end could not be cancelled.");
}
