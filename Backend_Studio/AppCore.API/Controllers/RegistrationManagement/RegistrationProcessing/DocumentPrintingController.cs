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
// Document Printing (hand-written page, 2026-11-24; NO Code Sync)
// Registration Management > Registration Control > Document
// Printing : one row per chassis per invoice; the whole document
// set prints with one command.
//
//   GET  ''          the chassis (Documents Portal data) + the
//                    user's saved set
//   PUT  set         save the user's set { SetText }
//   POST log         a set sent to print (activity Print); printed
//                    before : IsReprint + Reason + Remarks
//   GET  history     the printed sets
//===============================================================

[ApiController]
[Route("api/registration-management/registration-control/document-printing")]
public class DocumentPrintingController
    : ControllerBase
{
    private const string PageRoute =
        "/registration-management/%/document-printing";

    private readonly IDocumentsPortalRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<DocumentPrintingController> _logger;


    private long UserId => this.CurrentUserId();


    public DocumentPrintingController(
        IDocumentsPortalRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<DocumentPrintingController> logger)
    {
        _repository = repository;
        _effectiveAccess = effectiveAccess;
        _logger = logger;
    }


    private ObjectResult Fail(int statusCode, string message) =>
        StatusCode(statusCode, new { message });


    private async Task<IActionResult> Run
    (
        string? activity,
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        if (activity != null && !await _effectiveAccess.HasActivityAsync(UserId, PageRoute, activity))
        {
            return Fail(StatusCodes.Status403Forbidden, $"You do not have the \"{activity}\" permission on Document Printing.");
        }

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
            return Fail(StatusCodes.Status400BadRequest, ex.Message);
        }
        catch (Exception ex)
        {
            // Usually the tables are missing : run DocumentPrinting_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(StatusCodes.Status500InternalServerError, $"{failure} {ex.GetBaseException().Message}");
        }
    }


    [HttpGet]
    public Task<IActionResult> GetPage()
    {
        return Run(
            null,
            async () => Ok(await _repository.GetPrintingPageAsync(UserId)),
            "The documents could not be loaded.");
    }


    [HttpPut("set")]
    public Task<IActionResult> SaveSet([FromBody] SaveDocumentPrintSetDto? dto)
    {
        return Run(
            null,
            async () =>
            {
                await _repository.SavePrintSetAsync(UserId, dto?.SetText ?? string.Empty);

                return NoContent();
            },
            "The document set could not be saved.");
    }


    [HttpPost("log")]
    public Task<IActionResult> AddLog([FromBody] SaveDocumentPrintLogDto? dto)
    {
        long userId = UserId;

        string userName = this.CurrentUserName();

        return Run(
            "Print",
            async () =>
            {
                await _repository.AddPrintLogAsync(dto ?? new SaveDocumentPrintLogDto(), userId, userName);

                return NoContent();
            },
            "The print could not be recorded.");
    }


    [HttpGet("history")]
    public Task<IActionResult> GetHistory()
    {
        return Run(
            null,
            async () => Ok(await _repository.GetPrintLogsAsync()),
            "The history could not be loaded.");
    }
}
