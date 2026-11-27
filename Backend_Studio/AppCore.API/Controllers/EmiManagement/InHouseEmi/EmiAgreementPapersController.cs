using Microsoft.AspNetCore.Mvc;

using AppCore.Application.EmiManagement.InHouseEmi;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Api.Extensions;

namespace AppCore.Api.Controllers.EmiManagement.InHouseEmi;

//===============================================================
// EMI Agreement Papers (2026-11-26) : EMI Agreements > tab
// "Agreement". The paper printed on stamp papers and signed.
// The tab is part of the page EMI Agreements : its "Update"
// permission saves a paper.
//===============================================================

[ApiController]
[Route("api/emi-management/in-house-emi/emi-agreement-papers")]
public class EmiAgreementPapersController
    : ControllerBase
{
    private readonly IEmiAgreementPapersRepository _repository;
    private readonly ILogger<EmiAgreementPapersController> _logger;
    private readonly IEffectiveAccessRepository _effectiveAccess;

    private const string PageRoute =
        "/emi-management/%/emi-agreements";

    private long UserId => this.CurrentUserId();

    public EmiAgreementPapersController(
        IEmiAgreementPapersRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<EmiAgreementPapersController> logger)
    {
        _repository = repository;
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
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }

    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetListAsync()), "The agreement papers could not be loaded.");

    // Who signs for the company, by branch (EMI Configuration >
    // Agreement Paper)
    [HttpGet("signatories")]
    public Task<IActionResult> GetSignatories() =>
        Run(async () => Ok(await _repository.GetSignatoriesAsync()), "The signatories could not be loaded.");

    [HttpPut("signatories")]
    public async Task<IActionResult> SaveSignatories([FromBody] List<EmiAgreementSignatoryDto> rows)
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
                await _repository.SaveSignatoriesAsync(rows, userId);

                return NoContent();
            },
            "The signatories could not be saved.");
    }

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The agreement paper could not be loaded.");

    [HttpPut("{publicId:guid}")]
    public async Task<IActionResult> Save(Guid publicId, [FromBody] EmiAgreementPaperFieldsDto dto)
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
                await _repository.SaveAsync(publicId, dto, userId);

                return NoContent();
            },
            "The agreement paper could not be saved.");
    }

    [HttpPost("{publicId:guid}/printed")]
    public Task<IActionResult> Printed(Guid publicId) =>
        Run(
            async () =>
            {
                await _repository.MarkPrintedAsync(publicId, UserId);

                return NoContent();
            },
            "The print could not be counted.");

    // "Signed and received" : the invoice can then be approved
    [HttpPost("{publicId:guid}/signed")]
    public async Task<IActionResult> Signed(Guid publicId)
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
                await _repository.MarkSignedAsync(publicId, userId);

                return NoContent();
            },
            "The agreement paper could not be marked signed.");
    }
}
