//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.ServiceOperations.ServiceTools;

using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Api.Extensions;

using AppCore.Api.Platform.Tenancy;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ServiceOperations.ServiceTools;


//===============================================================
// Service Tools (Service Operations; owner 2026-12-13). Hand-
// written, NO Code Sync. Two pages :
//
// Tool Register  api/service-operations/service-tools/tool-register
//   GET    setup                         pickers, holders (View)
//   GET    list?search=&branchId=&holderId=&status=&due=&sort=&dir=&page=&pageSize=
//   GET    {publicId}                    one tool + history (View)
//   POST                                 add tool          (Add)
//   PUT    {publicId}                    change / move     (Update)
//   DELETE {publicId}                    delete (soft)     (Delete)
//   POST   holders                       add a holder      (Add)
//   PUT    holders/{publicId}            change a holder   (Update)
//   DELETE holders/{publicId}            delete a holder   (Delete)
//
// Tool Counts    api/service-operations/service-tools/tool-counts
//   GET    setup                         (View)
//   GET    list?search=&branchId=&type=&signed=&page=&pageSize=
//   GET    lines?branchId=&holderId=     what is to be found (View)
//   GET    {publicId}                    one count (View / Print)
//   POST                                 save a count      (Add)
//   PUT    {publicId}/signed             the sheet came back signed
//                                        (Update)
//
// Tools Setup    api/service-operations/service-tools/tools-setup
//   GET    setup                         categories, types (View)
//   POST   categories                    add               (Add)
//   PUT    categories/{publicId}         change            (Update)
//   DELETE categories/{publicId}         delete            (Delete)
//   POST   types | PUT types/{publicId} | DELETE types/{publicId}
//                                        (the Tools Master)
//   PUT    types/restore | categories/restore
//                                        the most recently deleted
//                                        one comes back   (Restore)
//   GET    history?entity=types|categories   the History drawer
//   POST   types/{publicId}/image        photo, multipart "file"
//                                        (JPG/PNG/WEBP/GIF, 2 MB ;
//                                        Add or Update) -> its path
//   DELETE types/{publicId}/image        remove the photo
//
// Tool Purchases & Disposals
//                api/service-operations/service-tools/tool-procurement
//   GET    setup                         (View)
//   GET    purchases?search=&branchId=&status=&page=&pageSize=
//   GET    purchases/{publicId}          (View / Print)
//   POST   purchases                     save a Draft      (Add)
//   PUT    purchases/{publicId}          change a Draft    (Update)
//   PUT    purchases/{publicId}/post     post              (Update)
//   PUT    purchases/{publicId}/unpost   unpost (reason)   (Update)
//   DELETE purchases/{publicId}          delete a Draft    (Delete)
//   GET    disposals?search=&branchId=&page=&pageSize=
//   GET    disposals/{publicId}
//   POST   disposals                     dispose (posted)  (Add)
//   PUT    disposals/{publicId}/reverse  reverse (reason)  (Delete)
//
// 400 : input or rule broken ; 403 : no permission ; 404 : not found
//===============================================================

public abstract class ServiceToolsControllerBase
    : ControllerBase
{
    protected abstract string PageRoute { get; }

    protected abstract string PageName { get; }

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger _logger;

    // Logged-in user (token)
    protected long UserId => this.CurrentUserId();

    protected ServiceToolsControllerBase(
        IEffectiveAccessRepository effectiveAccess,
        ILogger logger)
    {
        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }

    protected Task<bool> HasAsync
    (
        string activity
    )
    {
        return _effectiveAccess.HasActivityAsync(
            UserId,
            PageRoute,
            activity);
    }

    protected async Task<IActionResult> Guarded
    (
        string activity,
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        if (!await HasAsync(activity))
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                $"You do not have the \"{activity}\" permission on {PageName}.");
        }

        try
        {
            return await action();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "{Failure}", failure);

            // the database's own words (e.g. the tables when
            // ServiceTools_Engine.sql has not run)
            return StatusCode(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }
}


//===============================================================
// Tool Register
//===============================================================

[ApiController]

[Route("api/service-operations/service-tools/tool-register")]

public class ToolRegisterController
    : ServiceToolsControllerBase
{
    protected override string PageRoute => "/service-operations/%/tool-register";

    protected override string PageName => "Tool Register";

    private readonly IServiceToolsRepository Repository;

    public ToolRegisterController(
        IServiceToolsRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<ToolRegisterController> logger)
        : base(effectiveAccess, logger)
    {
        Repository = repository;
    }

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup()
    {
        return Guarded(
            "View",
            async () =>
            {
                ServiceToolSetupDto setup =
                    await Repository.GetToolSetupAsync(UserId);

                setup.CanAdd = await HasAsync("Add");

                setup.CanUpdate = await HasAsync("Update");

                setup.CanDelete = await HasAsync("Delete");

                setup.CanPrint = await HasAsync("Print");

                return Ok(setup);
            },
            "Failed to load the tool register setup.");
    }

    [HttpGet("list")]
    public Task<IActionResult> GetList(
        [FromQuery] string? search,
        [FromQuery] long branchId = 0,
        [FromQuery] long holderId = 0,
        [FromQuery] string? status = null,
        [FromQuery] bool due = false,
        [FromQuery] string? sort = null,
        [FromQuery] string? dir = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetToolsAsync(search, branchId, holderId, status, due, sort, dir, page, pageSize)),
            "Failed to load the tools.");
    }

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetToolAsync(publicId)),
            "Failed to load the tool.");
    }

    [HttpPost]
    public Task<IActionResult> Create([FromBody] ServiceToolSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.CreateToolAsync(input, UserId)),
            "Failed to save the tool.");
    }

    [HttpPut("{publicId:guid}")]
    public Task<IActionResult> Update(Guid publicId, [FromBody] ServiceToolSaveDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.UpdateToolAsync(publicId, input, UserId)),
            "Failed to update the tool.");
    }

    [HttpDelete("{publicId:guid}")]
    public Task<IActionResult> Delete(Guid publicId)
    {
        return Guarded(
            "Delete",
            async () =>
            {
                await Repository.DeleteToolAsync(publicId, UserId);

                return NoContent();
            },
            "Failed to delete the tool.");
    }

    [HttpPost("holders")]
    public Task<IActionResult> CreateHolder([FromBody] ToolHolderSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.CreateHolderAsync(input, UserId)),
            "Failed to save the holder.");
    }

    [HttpPut("holders/{publicId:guid}")]
    public Task<IActionResult> UpdateHolder(Guid publicId, [FromBody] ToolHolderSaveDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.UpdateHolderAsync(publicId, input, UserId)),
            "Failed to update the holder.");
    }

    [HttpDelete("holders/{publicId:guid}")]
    public Task<IActionResult> DeleteHolder(Guid publicId)
    {
        return Guarded(
            "Delete",
            async () =>
            {
                await Repository.DeleteHolderAsync(publicId, UserId);

                return NoContent();
            },
            "Failed to delete the holder.");
    }

    //-----------------------------------------------------------
    // Allocation (owner 2026-12-18) : tools given from one holder
    // to another ; saved = done
    //-----------------------------------------------------------

    [HttpGet("allocations")]
    public Task<IActionResult> GetAllocations(
        [FromQuery] string? search,
        [FromQuery] long branchId = 0,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetAllocationsAsync(search, branchId, page, pageSize)),
            "Failed to load the allocations.");
    }

    // the number a new allocation will take (shown on the add form)
    [HttpGet("allocations/next-no")]
    public Task<IActionResult> PeekAllocationNo([FromQuery] long branchId, [FromQuery] DateOnly? date)
    {
        return Guarded(
            "View",
            async () => Ok(new { AllocationNo = await Repository.PeekAllocationNoAsync(branchId, date ?? DateOnly.FromDateTime(DateTime.Today)) }),
            "Failed to read the next allocation number.");
    }

    // what a holder has that can be given
    [HttpGet("allocations/stock")]
    public Task<IActionResult> GetAllocationStock([FromQuery] long branchId, [FromQuery] long holderId, [FromQuery] bool all = false)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetAllocationStockAsync(branchId, holderId, all)),
            "Failed to load the holder's tools.");
    }

    // the toolboxes that already have an allocation (not offered as "to")
    [HttpGet("allocations/allocated-holders")]
    public Task<IActionResult> GetAllocatedHolders([FromQuery] long branchId = 0)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetAllocatedHoldersAsync(branchId)),
            "Failed to load the allocated holders.");
    }

    // the edit form : the "from" holder's tools with this allocation undone
    [HttpGet("allocations/{publicId:guid}/stock")]
    public Task<IActionResult> GetAllocationEditStock(Guid publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetAllocationEditStockAsync(publicId)),
            "Failed to load the holder's tools.");
    }

    [HttpPut("allocations/{publicId:guid}")]
    public Task<IActionResult> UpdateAllocation(Guid publicId, [FromBody] ToolAllocationSaveDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.UpdateAllocationAsync(publicId, input, UserId)),
            "Failed to update the allocation.");
    }

    [HttpGet("allocations/{publicId:guid}")]
    public Task<IActionResult> GetAllocation(Guid publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetAllocationAsync(publicId)),
            "Failed to load the allocation.");
    }

    [HttpPost("allocations")]
    public Task<IActionResult> CreateAllocation([FromBody] ToolAllocationSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.CreateAllocationAsync(input, UserId)),
            "Failed to save the allocation.");
    }
}


//===============================================================
// Tool Counts
//===============================================================

[ApiController]

[Route("api/service-operations/service-tools/tool-counts")]

public class ToolCountsController
    : ServiceToolsControllerBase
{
    protected override string PageRoute => "/service-operations/%/tool-counts";

    protected override string PageName => "Tool Counts";

    private readonly IServiceToolsRepository Repository;

    public ToolCountsController(
        IServiceToolsRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<ToolCountsController> logger)
        : base(effectiveAccess, logger)
    {
        Repository = repository;
    }

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup()
    {
        return Guarded(
            "View",
            async () =>
            {
                ToolCountSetupDto setup =
                    await Repository.GetCountSetupAsync(UserId);

                setup.CanAdd = await HasAsync("Add");

                setup.CanUpdate = await HasAsync("Update");

                setup.CanPrint = await HasAsync("Print");

                return Ok(setup);
            },
            "Failed to load the tool count setup.");
    }

    [HttpGet("list")]
    public Task<IActionResult> GetList(
        [FromQuery] string? search,
        [FromQuery] long branchId = 0,
        [FromQuery] string? type = null,
        [FromQuery] string? signed = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetCountsAsync(search, branchId, type, signed, page, pageSize)),
            "Failed to load the counts.");
    }

    [HttpGet("lines")]
    public Task<IActionResult> GetLines(
        [FromQuery] long branchId,
        [FromQuery] long holderId = 0)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetCountLinesAsync(branchId, holderId)),
            "Failed to load the tools to count.");
    }

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetCountAsync(publicId)),
            "Failed to load the count.");
    }

    [HttpPost]
    public Task<IActionResult> Create([FromBody] ToolCountSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.CreateCountAsync(input, UserId)),
            "Failed to save the count.");
    }

    // the journal the shorts make (a preview while typing)
    [HttpPost("journal-preview")]
    public Task<IActionResult> PreviewJournal([FromBody] ToolCountJournalAskDto input)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.PreviewCountJournalAsync(input)),
            "Failed to work out the journal.");
    }

    [HttpGet("{publicId:guid}/journal")]
    public Task<IActionResult> GetJournal(Guid publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetCountJournalAsync(publicId)),
            "Failed to load the journal.");
    }

    [HttpPut("{publicId:guid}/unsign")]
    public Task<IActionResult> Unsign(Guid publicId, [FromBody] ToolReasonDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.UnsignCountAsync(publicId, input, UserId)),
            "Failed to unsign the count.");
    }

    [HttpPut("{publicId:guid}/signed")]
    public Task<IActionResult> MarkSigned(Guid publicId, [FromBody] ToolCountSignDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.MarkSignedAsync(publicId, input, UserId)),
            "Failed to mark the count signed.");
    }
}


//===============================================================
// Tool Purchases & Disposals
//===============================================================

[ApiController]

[Route("api/service-operations/service-tools/tool-procurement")]

public class ToolProcurementController
    : ServiceToolsControllerBase
{
    protected override string PageRoute => "/service-operations/%/tool-procurement";

    protected override string PageName => "Tool Purchases & Disposals";

    private readonly IToolProcurementRepository Repository;

    public ToolProcurementController(
        IToolProcurementRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<ToolProcurementController> logger)
        : base(effectiveAccess, logger)
    {
        Repository = repository;
    }

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup()
    {
        return Guarded(
            "View",
            async () =>
            {
                ToolProcurementSetupDto setup =
                    await Repository.GetSetupAsync(UserId);

                setup.CanAdd = await HasAsync("Add");

                setup.CanUpdate = await HasAsync("Update");

                setup.CanDelete = await HasAsync("Delete");

                setup.CanPrint = await HasAsync("Print");

                return Ok(setup);
            },
            "Failed to load the tool purchases setup.");
    }

    [HttpGet("purchases")]
    public Task<IActionResult> GetPurchases(
        [FromQuery] string? search,
        [FromQuery] long branchId = 0,
        [FromQuery] string? status = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetPurchasesAsync(search, branchId, status, page, pageSize)),
            "Failed to load the tool purchases.");
    }

    // the number a new purchase will take (shown on the add form)
    [HttpGet("purchases/next-no")]
    public Task<IActionResult> PeekPurchaseNo([FromQuery] long branchId, [FromQuery] DateOnly? date)
    {
        return Guarded(
            "View",
            async () => Ok(new { PurchaseNo = await Repository.PeekPurchaseNoAsync(branchId, date ?? DateOnly.FromDateTime(DateTime.Today)) }),
            "Failed to read the next purchase number.");
    }

    [HttpGet("purchases/{publicId:guid}")]
    public Task<IActionResult> GetPurchase(Guid publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetPurchaseAsync(publicId)),
            "Failed to load the tool purchase.");
    }

    [HttpPost("purchases")]
    public Task<IActionResult> CreatePurchase([FromBody] ToolPurchaseSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.SavePurchaseAsync(null, input, UserId)),
            "Failed to save the tool purchase.");
    }

    [HttpPut("purchases/{publicId:guid}")]
    public Task<IActionResult> UpdatePurchase(Guid publicId, [FromBody] ToolPurchaseSaveDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.SavePurchaseAsync(publicId, input, UserId)),
            "Failed to update the tool purchase.");
    }

    [HttpPut("purchases/{publicId:guid}/post")]
    public Task<IActionResult> PostPurchase(Guid publicId)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.PostPurchaseAsync(publicId, UserId)),
            "Failed to post the tool purchase.");
    }

    [HttpPut("purchases/{publicId:guid}/unpost")]
    public Task<IActionResult> UnpostPurchase(Guid publicId, [FromBody] ToolReasonDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.UnpostPurchaseAsync(publicId, input, UserId)),
            "Failed to unpost the tool purchase.");
    }

    [HttpDelete("purchases/{publicId:guid}")]
    public Task<IActionResult> DeletePurchase(Guid publicId)
    {
        return Guarded(
            "Delete",
            async () =>
            {
                await Repository.DeletePurchaseAsync(publicId, UserId);

                return NoContent();
            },
            "Failed to delete the tool purchase.");
    }

    [HttpGet("disposals")]
    public Task<IActionResult> GetDisposals(
        [FromQuery] string? search,
        [FromQuery] long branchId = 0,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetDisposalsAsync(search, branchId, page, pageSize)),
            "Failed to load the tool disposals.");
    }

    [HttpGet("disposals/{publicId:guid}")]
    public Task<IActionResult> GetDisposal(Guid publicId)
    {
        return Guarded(
            "View",
            async () => Ok(await Repository.GetDisposalAsync(publicId)),
            "Failed to load the tool disposal.");
    }

    [HttpPost("disposals")]
    public Task<IActionResult> CreateDisposal([FromBody] ToolDisposalSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.CreateDisposalAsync(input, UserId)),
            "Failed to save the tool disposal.");
    }

    [HttpPut("disposals/{publicId:guid}/reverse")]
    public Task<IActionResult> ReverseDisposal(Guid publicId, [FromBody] ToolReasonDto input)
    {
        return Guarded(
            "Delete",
            async () =>
            {
                await Repository.ReverseDisposalAsync(publicId, input, UserId);

                return NoContent();
            },
            "Failed to reverse the tool disposal.");
    }
}


//===============================================================
// Tools Setup
//===============================================================

[ApiController]

[Route("api/service-operations/service-tools/tools-setup")]

public class ToolsSetupController
    : ServiceToolsControllerBase
{
    protected override string PageRoute => "/service-operations/%/tools-setup";

    protected override string PageName => "Tools Setup";

    private const string ImageFolder = "tool-images";

    private const long ImageMaxBytes = 2 * 1024 * 1024;

    private readonly IToolSetupRepository Repository;

    private readonly IWebHostEnvironment WebHost;

    private readonly ILogger<ToolsSetupController> Log;

    private readonly IActivityHistoryRepository History;

    public ToolsSetupController(
        IToolSetupRepository repository,
        IActivityHistoryRepository history,
        IWebHostEnvironment environment,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<ToolsSetupController> logger)
        : base(effectiveAccess, logger)
    {
        Repository = repository;

        History = history;

        WebHost = environment;

        Log = logger;
    }

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup()
    {
        return Guarded(
            "View",
            async () =>
            {
                ToolSetupDto setup =
                    await Repository.GetSetupAsync();

                setup.CanAdd = await HasAsync("Add");

                setup.CanUpdate = await HasAsync("Update");

                setup.CanDelete = await HasAsync("Delete");

                return Ok(setup);
            },
            "Failed to load the tools setup.");
    }

    [HttpGet("history")]
    public Task<IActionResult> GetHistory([FromQuery] string? entity)
    {
        return Guarded(
            "View",
            async () => Ok(await History.GetListHistoryAsync(
                "Service Tools",
                string.Equals(entity, "categories", StringComparison.OrdinalIgnoreCase) ? "Tool Categories" : "Tools Master")),
            "Failed to load the history.");
    }

    [HttpPut("types/restore")]
    public Task<IActionResult> RestoreType()
    {
        return Guarded(
            "Restore",
            async () => Ok(await Repository.RestoreTypeAsync(UserId)),
            "Failed to restore the tool.");
    }

    [HttpPut("categories/restore")]
    public Task<IActionResult> RestoreCategory()
    {
        return Guarded(
            "Restore",
            async () => Ok(await Repository.RestoreCategoryAsync(UserId)),
            "Failed to restore the tool category.");
    }

    [HttpPost("categories")]
    public Task<IActionResult> CreateCategory([FromBody] ToolCategorySaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.SaveCategoryAsync(null, input, UserId)),
            "Failed to save the tool category.");
    }

    [HttpPut("categories/{publicId:guid}")]
    public Task<IActionResult> UpdateCategory(Guid publicId, [FromBody] ToolCategorySaveDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.SaveCategoryAsync(publicId, input, UserId)),
            "Failed to update the tool category.");
    }

    [HttpDelete("categories/{publicId:guid}")]
    public Task<IActionResult> DeleteCategory(Guid publicId)
    {
        return Guarded(
            "Delete",
            async () =>
            {
                await Repository.DeleteCategoryAsync(publicId, UserId);

                return NoContent();
            },
            "Failed to delete the tool category.");
    }

    [HttpPost("types")]
    public Task<IActionResult> CreateType([FromBody] ToolTypeSaveDto input)
    {
        return Guarded(
            "Add",
            async () => Ok(await Repository.SaveTypeAsync(null, input, UserId)),
            "Failed to save the tool type.");
    }

    [HttpPut("types/{publicId:guid}")]
    public Task<IActionResult> UpdateType(Guid publicId, [FromBody] ToolTypeSaveDto input)
    {
        return Guarded(
            "Update",
            async () => Ok(await Repository.SaveTypeAsync(publicId, input, UserId)),
            "Failed to update the tool type.");
    }

    [HttpDelete("types/{publicId:guid}")]
    public Task<IActionResult> DeleteType(Guid publicId)
    {
        return Guarded(
            "Delete",
            async () =>
            {
                await Repository.DeleteTypeAsync(publicId, UserId);

                return NoContent();
            },
            "Failed to delete the tool type.");
    }

    //===========================================================
    // The tool's photo (as Accessories : by its content, 2 MB,
    // wwwroot/uploads/tool-images/, the old file removed)
    //===========================================================

    [HttpPost("types/{publicId:guid}/image")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public Task<IActionResult> UploadTypeImage(Guid publicId, IFormFile file)
    {
        return Guarded(
            "View",
            async () =>
            {
                if (!await HasAsync("Add") && !await HasAsync("Update"))
                {
                    return StatusCode(StatusCodes.Status403Forbidden, "You do not have the \"Add\" or \"Update\" permission on Tools Setup.");
                }

                string? code =
                    await Repository.GetTypeCodeAsync(publicId);

                if (code is null)
                {
                    return NotFound("The tool was not found.");
                }

                if (file is null || file.Length == 0)
                {
                    return BadRequest("Choose the photo.");
                }

                if (file.Length > ImageMaxBytes)
                {
                    return BadRequest("The photo cannot be larger than 2 MB.");
                }

                string? extension =
                    await DetectImageExtensionAsync(file);

                if (extension is null)
                {
                    return BadRequest("The photo must be a JPG, PNG, WEBP or GIF file.");
                }

                string folder =
                    Path.Combine(WebRoot(), "uploads", ImageFolder);

                Directory.CreateDirectory(folder);

                string safeCode =
                    string.Concat(code.Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_'));

                string fileName =
                    $"{safeCode}-{DateTime.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid():N}{extension}";

                await using (FileStream stream = new(Path.Combine(folder, fileName), FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    await file.CopyToAsync(stream);
                }

                string imagePath =
                    $"/uploads/{ImageFolder}/{fileName}";

                DeleteImageFile(await Repository.SetTypeImageAsync(publicId, imagePath, UserId));

                return Content(imagePath, "text/plain");
            },
            "The tool's photo could not be saved.");
    }

    [HttpDelete("types/{publicId:guid}/image")]
    public Task<IActionResult> DeleteTypeImage(Guid publicId)
    {
        return Guarded(
            "View",
            async () =>
            {
                if (!await HasAsync("Add") && !await HasAsync("Update"))
                {
                    return StatusCode(StatusCodes.Status403Forbidden, "You do not have the \"Update\" permission on Tools Setup.");
                }

                DeleteImageFile(await Repository.SetTypeImageAsync(publicId, string.Empty, UserId));

                return NoContent();
            },
            "The tool's photo could not be removed.");
    }

    // JPEG / PNG / GIF / WEBP by the file's first bytes, else null
    private static async Task<string?> DetectImageExtensionAsync(IFormFile file)
    {
        byte[] h = new byte[12];

        int read;

        await using (Stream stream = file.OpenReadStream())
        {
            read = await stream.ReadAsync(h.AsMemory(0, h.Length));
        }

        if (read >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF)
        {
            return ".jpg";
        }

        if (read >= 8 && h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47
            && h[4] == 0x0D && h[5] == 0x0A && h[6] == 0x1A && h[7] == 0x0A)
        {
            return ".png";
        }

        if (read >= 6 && h[0] == 0x47 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x38)
        {
            return ".gif";
        }

        if (read >= 12 && h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46
            && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50)
        {
            return ".webp";
        }

        return null;
    }

    private string WebRoot()
    {
        string tenant =
            TenantWebRoot.Of(HttpContext, WebHost);

        return string.IsNullOrWhiteSpace(tenant)
            ? Path.Combine(WebHost.ContentRootPath, "wwwroot")
            : tenant;
    }

    // removes a stored photo (only inside its folder)
    private void DeleteImageFile(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
        {
            return;
        }

        try
        {
            string folder =
                Path.GetFullPath(Path.Combine(WebRoot(), "uploads", ImageFolder));

            string fullPath =
                Path.GetFullPath(Path.Combine(WebRoot(), relativePath.TrimStart('/', '\\')));

            if (fullPath.StartsWith(folder, StringComparison.OrdinalIgnoreCase) && System.IO.File.Exists(fullPath))
            {
                System.IO.File.Delete(fullPath);
            }
        }
        catch (Exception ex)
        {
            Log.LogWarning(ex, "Could not remove an old tool photo {Path}", relativePath);
        }
    }
}
