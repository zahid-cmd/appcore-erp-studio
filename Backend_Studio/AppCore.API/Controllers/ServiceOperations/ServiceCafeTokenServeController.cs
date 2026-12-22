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
// Service Operations > Service Cafe > Token Serve (hand-written,
// owner 2026-12-19, built 2026-12-22 : NEVER run Code Sync; tables
// and page made by ServiceCafe_TokenServe.sql). The service center
// is the working branch of the user.
//
//   api/service-operations/service-cafe/token-serve
//       GET ''?from=&to=&search=   the tokens of the job cards, and
//                                  the drinks that may be served
//       GET history
//       POST ''                    serve one drink for a token
//       POST {publicId}/cancel     a wrong serve
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-cafe/token-serve")]
public class CafeTokenServeController
    : WsControllerBase
{
    private readonly ICafeTokenServeRepository _repository;

    public CafeTokenServeController(ICafeTokenServeRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<CafeTokenServeController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/token-serve";

    protected override string PageName => "Token Serve";

    private long BranchId => this.CurrentBranchId() ?? 0;

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? search) =>
        Run(async () => Ok(await _repository.GetListAsync(BranchId, from, to, search)), "The tokens could not be loaded.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("Token Serve");

    [HttpPost]
    public Task<IActionResult> Serve([FromBody] CafeTokenServeDto? dto)
    {
        long branchId = BranchId;

        return Save("Add", userId => _repository.ServeAsync(dto ?? new CafeTokenServeDto(), userId, branchId), "The drink could not be served.");
    }

    [HttpPost("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId) =>
        Change("Cancel", userId => _repository.CancelAsync(publicId, userId), "The serve could not be cancelled.");
}
