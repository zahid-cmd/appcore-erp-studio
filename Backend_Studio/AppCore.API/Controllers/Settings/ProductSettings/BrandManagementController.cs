//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.Paging;

using AppCore.Application.Common.ActivityHistory.DTOs;
using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.Settings.ProductSettings;
using AppCore.Application.Settings.ProductSettings.BrandManagement.DTOs;
using AppCore.Api.Platform.Tenancy;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.API.Controllers.Settings.ProductSettings;


//===============================================================
// Brand Management Controller
//
// Brand Image
//   POST   {id}/image   multipart field "file" (JPG/PNG/WEBP/GIF by
//                       content, any file name;
//                       max 2 MB) → saved to
//                       wwwroot/uploads/brand-images/, path stored
//                       on the brand, old file removed. Returns the
//                       new path as plain text.
//   DELETE {id}/image   removes the file and clears the path.
//===============================================================

[ApiController]

[Route("api/settings/product-settings/brand-management")]

public class BrandManagementController : ControllerBase
{
    //===========================================================
    // Constants
    //===========================================================

    private const string ImageFolder =
        "brand-images";

    private const long ImageMaxBytes =
        2 * 1024 * 1024;



    //===========================================================
    // Fields
    //===========================================================

    private readonly IBrandManagementRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IWebHostEnvironment _environment;

    private readonly ILogger<BrandManagementController> _logger;


    //===========================================================
    // Constructor
    //===========================================================

    public BrandManagementController(
        IBrandManagementRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IWebHostEnvironment environment,
        ILogger<BrandManagementController> logger)
    {
        _repository = repository;

        _activityHistoryRepository = activityHistoryRepository;

        _environment = environment;

        _logger = logger;
    }


    //===========================================================
    // Get All
    //===========================================================

    [HttpGet]

    public async Task<ActionResult<List<BrandManagementDto>>> GetAll()
    {
        return Ok(
            await _repository.GetAllAsync());
    }


    //===========================================================
    // Get Paged (the list page)
    //===========================================================

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<BrandManagementDto>>> GetPaged(
        [FromQuery] BrandManagementPageRequest request)
    {
        return Ok(
            await _repository.GetPagedAsync(
                request ?? new BrandManagementPageRequest()));
    }


    //===========================================================
    // Get Next Code
    //===========================================================

    [HttpGet("next-code")]

    public async Task<ActionResult<string>> GetNextCode(
        [FromQuery] string? kind = null)
    {
        return Ok(
            await _repository.GetNextCodeAsync(kind));
    }


    //===========================================================
    // Get Defaults
    //===========================================================

    [HttpGet("defaults")]

    public async Task<ActionResult<BrandManagementDefaultsDto>> GetDefaults(
        [FromQuery] string? kind = null)
    {
        return Ok(
            await _repository.GetDefaultsAsync(kind));
    }


    //===========================================================
    // Get By Id
    //===========================================================

    [HttpGet("{publicId:guid}")]
    public async Task<ActionResult<BrandManagementDto>> GetById(
        Guid publicId)
    {
        long? found =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (found == null)
        {
            return NotFound();
        }

        long id =
            found.Value;

        BrandManagementDto? brand =
            await _repository.GetByIdAsync(id);

        if (brand == null)
        {
            return NotFound();
        }

        return Ok(brand);
    }


    //===========================================================
    // Create
    //===========================================================

    // Returns the new row's Public Id
    [HttpPost]
    public async Task<ActionResult<Guid>> Create(
        CreateBrandManagementDto dto)
    {
           long userId = this.CurrentUserId();

        try
        {
            long newId =
                await _repository.CreateAsync(
                    dto,
                    userId);

            BrandManagementDto? created =
                await _repository.GetByIdAsync(newId);

            return Ok(created?.PublicId ?? Guid.Empty);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Brand create failed.");

            return StatusCode(500, "Brand could not be saved. Please try again.");
        }
    }


    //===========================================================
    // Update
    //===========================================================

    // The row comes from the link's Public Id; an id in the body
    // is ignored
    [HttpPut("{publicId:guid}")]
    public async Task<IActionResult> Update(
        Guid publicId,
        UpdateBrandManagementDto dto)
    {
        long? found =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (found == null)
        {
            return NotFound();
        }

        long id =
            found.Value;

        dto.BrandManagementId =
            id;

           long userId = this.CurrentUserId();

        try
        {
            await _repository.UpdateAsync(
                dto,
                userId);

            return NoContent();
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
            _logger.LogError(ex, "Brand update failed. Id {BrandManagementId}", dto.BrandManagementId);

            return StatusCode(500, "Brand could not be updated. Please try again.");
        }
    }


    //===========================================================
    // Upload Brand Image
    //===========================================================

    [HttpPost("{publicId:guid}/image")]

    [RequestSizeLimit(5 * 1024 * 1024)]

    public async Task<IActionResult> UploadImage(
        Guid publicId,
        IFormFile file)
    {
        long? found =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (found == null)
        {
            return NotFound();
        }

        long id =
            found.Value;

           long userId = this.CurrentUserId();

        //=======================================================
        // Validate
        //=======================================================

        if (file == null || file.Length == 0)
        {
            return BadRequest("Brand Image file is required.");
        }

        if (file.Length > ImageMaxBytes)
        {
            return BadRequest("Brand Image cannot be larger than 2 MB.");
        }

        //=======================================================
        // Detect the real type from the file's first bytes.
        // The name / extension is ignored : Windows often saves
        // JPEGs as .jfif, and names can be wrong or missing.
        //=======================================================

        string? extension =
            await DetectImageExtensionAsync(file);

        if (extension == null)
        {
            return BadRequest("Brand Image must be a JPG, PNG, WEBP or GIF file.");
        }

        BrandManagementDto? brand =
            await _repository.GetByIdAsync(id);

        if (brand == null)
        {
            return NotFound("Brand not found.");
        }


        try
        {
            //===================================================
            // Save File : <BrandCode>-<timestamp>-<guid>.<ext>
            //===================================================

            string uploadDirectory =
                Path.Combine(
                    WebRoot(),
                    "uploads",
                    ImageFolder);

            Directory.CreateDirectory(
                uploadDirectory);

            string safeCode =
                string.Concat(
                    (brand.BrandCode ?? "BRAND")
                        .Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_'));

            string fileName =
                $"{safeCode}-{DateTime.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid():N}{extension}";

            await using
            (
                FileStream stream =
                    new FileStream(
                        Path.Combine(uploadDirectory, fileName),
                        FileMode.CreateNew,
                        FileAccess.Write,
                        FileShare.None)
            )
            {
                await file.CopyToAsync(stream);
            }


            //===================================================
            // Store Path, Remove Old File
            //===================================================

            string imagePath =
                $"/uploads/{ImageFolder}/{fileName}";

            string oldPath =
                await _repository.SetImagePathAsync(
                    id,
                    imagePath,
                    userId);

            DeleteImageFile(
                oldPath);

            return Content(
                imagePath,
                "text/plain");
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Brand image upload failed. Id {BrandManagementId}", id);

            return StatusCode(500, "Brand Image could not be saved. Please try again.");
        }
    }


    //===========================================================
    // Delete Brand Image
    //===========================================================

    [HttpDelete("{publicId:guid}/image")]

    public async Task<IActionResult> DeleteImage(
        Guid publicId)
    {
        long? found =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (found == null)
        {
            return NotFound();
        }

        long id =
            found.Value;

           long userId = this.CurrentUserId();

        try
        {
            string oldPath =
                await _repository.SetImagePathAsync(
                    id,
                    string.Empty,
                    userId);

            DeleteImageFile(
                oldPath);

            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Brand image delete failed. Id {BrandManagementId}", id);

            return StatusCode(500, "Brand Image could not be removed. Please try again.");
        }
    }


    //===========================================================
    // Delete
    //===========================================================

    [HttpDelete("{publicId:guid}")]

    public async Task<IActionResult> Delete(
        Guid publicId)
    {
        long? found =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (found == null)
        {
            return NotFound();
        }

        long id =
            found.Value;

           long userId = this.CurrentUserId();

        try
        {
            await _repository.DeleteAsync(
                id,
                userId);

            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }
    }


    //===========================================================
    // Restore
    //===========================================================

    [HttpPut("restore")]

    public async Task<IActionResult> Restore()
    {
           long userId = this.CurrentUserId();

        try
        {
            bool restored =
                await _repository.RestoreAsync(
                    userId);

            if (!restored)
            {
                return NotFound(
                    "There are no deleted brands available to restore.");
            }

            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }
    }


    //===========================================================
    // Get History
    //===========================================================

    [HttpGet("history")]

    public async Task<ActionResult<List<ActivityHistoryDto>>> GetHistory()
    {
        return Ok(
            await _activityHistoryRepository.GetListHistoryAsync(
                "Product Settings",
                "BrandManagement"));
    }


    //===========================================================
    // Helpers
    //===========================================================

    // Reads the file header : JPEG / PNG / GIF / WEBP → extension,
    // anything else → null.
    private static async Task<string?> DetectImageExtensionAsync(
        IFormFile file)
    {
        byte[] header =
            new byte[12];

        int read;

        await using (Stream stream = file.OpenReadStream())
        {
            read =
                await stream.ReadAsync(header.AsMemory(0, header.Length));
        }

        if (read >= 3
            && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
        {
            return ".jpg";
        }

        if (read >= 8
            && header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47
            && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
        {
            return ".png";
        }

        if (read >= 6
            && header[0] == 0x47 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x38)
        {
            return ".gif";
        }

        if (read >= 12
            && header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46
            && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
        {
            return ".webp";
        }

        return null;
    }


    private string WebRoot()
    {
        return string.IsNullOrWhiteSpace(TenantWebRoot.Of(HttpContext, _environment))
            ? Path.Combine(_environment.ContentRootPath, "wwwroot")
            : TenantWebRoot.Of(HttpContext, _environment);
    }


    // Removes a stored brand image file (only inside its folder)
    private void DeleteImageFile(
        string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
        {
            return;
        }

        try
        {
            string folder =
                Path.GetFullPath(
                    Path.Combine(WebRoot(), "uploads", ImageFolder));

            string fullPath =
                Path.GetFullPath(
                    Path.Combine(
                        WebRoot(),
                        relativePath.TrimStart('/', '\\')));

            if (fullPath.StartsWith(folder, StringComparison.OrdinalIgnoreCase)
                &&
                System.IO.File.Exists(fullPath))
            {
                System.IO.File.Delete(fullPath);
            }
        }
        catch (Exception ex)
        {
            // A leftover file is harmless; never fail the request
            _logger.LogWarning(ex, "Could not remove old brand image {Path}", relativePath);
        }
    }
}