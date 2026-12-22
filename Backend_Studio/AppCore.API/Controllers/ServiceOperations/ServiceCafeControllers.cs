//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.ServiceOperations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe > Cafe Items (hand-written,
// owner 2026-12-19 : NEVER run Code Sync; tables and menu made by
// ServiceCafe_Engine.sql). One page with four tabs : Cafe Items,
// Item Sub Category, Item Category, Price Setup.
//
//   api/service-operations/service-cafe/cafe-items
//       GET ''                       the three lists
//       GET next-code?kind=&parent=  the code a new record gets
//       GET history
//       POST ''                      PUT / DELETE {publicId}
//       PUT prices                   the Price Setup tab
//       POST categories              PUT / DELETE categories/{publicId}
//       POST sub-categories          PUT / DELETE sub-categories/{publicId}
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-cafe/cafe-items")]
public class CafeItemsController
    : WsControllerBase
{
    private readonly ICafeItemsRepository _repository;

    public CafeItemsController(ICafeItemsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<CafeItemsController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/cafe-items";

    protected override string PageName => "Cafe Items";

    [HttpGet]
    public Task<IActionResult> Get() =>
        Run(async () => Ok(await _repository.GetSetupAsync()), "The cafe items could not be loaded.");

    [HttpGet("next-code")]
    public Task<IActionResult> NextCode([FromQuery] string? kind, [FromQuery] Guid? parent) =>
        Run(async () => Ok(await _repository.NextCodeAsync(kind ?? string.Empty, parent)), "The next code could not be worked out.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("Cafe Item");

    // ---------- items ----------

    [HttpPost]
    public Task<IActionResult> Create([FromBody] CafeItemDto? dto) =>
        Save("Add", userId => _repository.SaveAsync(null, dto ?? new CafeItemDto(), userId), "The cafe item could not be saved.");

    [HttpPut("{publicId:guid}")]
    public Task<IActionResult> Update(Guid publicId, [FromBody] CafeItemDto? dto) =>
        Save("Update", userId => _repository.SaveAsync(publicId, dto ?? new CafeItemDto(), userId), "The cafe item could not be updated.");

    [HttpDelete("{publicId:guid}")]
    public Task<IActionResult> Delete(Guid publicId) =>
        Change("Delete", userId => _repository.DeleteAsync(publicId, userId), "The cafe item could not be deleted.");

    // Price Setup tab
    [HttpPut("prices")]
    public Task<IActionResult> SavePrices([FromBody] List<CafeItemPriceDto>? prices) =>
        Save("Update", async userId => new { Changed = await _repository.SavePricesAsync(prices ?? new List<CafeItemPriceDto>(), userId) }, "The prices could not be saved.");

    // ---------- item categories ----------

    [HttpPost("categories")]
    public Task<IActionResult> CreateCategory([FromBody] CafeCategoryDto? dto) =>
        Save("Add", userId => _repository.SaveCategoryAsync(null, dto ?? new CafeCategoryDto(), userId), "The item category could not be saved.");

    [HttpPut("categories/{publicId:guid}")]
    public Task<IActionResult> UpdateCategory(Guid publicId, [FromBody] CafeCategoryDto? dto) =>
        Save("Update", userId => _repository.SaveCategoryAsync(publicId, dto ?? new CafeCategoryDto(), userId), "The item category could not be updated.");

    [HttpDelete("categories/{publicId:guid}")]
    public Task<IActionResult> DeleteCategory(Guid publicId) =>
        Change("Delete", userId => _repository.DeleteCategoryAsync(publicId, userId), "The item category could not be deleted.");

    // ---------- item sub categories ----------

    [HttpPost("sub-categories")]
    public Task<IActionResult> CreateSubCategory([FromBody] CafeSubCategoryDto? dto) =>
        Save("Add", userId => _repository.SaveSubCategoryAsync(null, dto ?? new CafeSubCategoryDto(), userId), "The item sub category could not be saved.");

    [HttpPut("sub-categories/{publicId:guid}")]
    public Task<IActionResult> UpdateSubCategory(Guid publicId, [FromBody] CafeSubCategoryDto? dto) =>
        Save("Update", userId => _repository.SaveSubCategoryAsync(publicId, dto ?? new CafeSubCategoryDto(), userId), "The item sub category could not be updated.");

    [HttpDelete("sub-categories/{publicId:guid}")]
    public Task<IActionResult> DeleteSubCategory(Guid publicId) =>
        Change("Delete", userId => _repository.DeleteSubCategoryAsync(publicId, userId), "The item sub category could not be deleted.");
}
