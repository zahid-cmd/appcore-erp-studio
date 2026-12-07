//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.DTOs;
using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.HumanResourceManangement.HumanResourceSetup;
using AppCore.Application.HumanResourceManangement.HumanResourceSetup.Department.DTOs;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.API.Controllers.HumanResourceManangement.HumanResourceSetup;


//===============================================================
// Department Controller
//===============================================================

[ApiController]

[Route("api/human-resource-manangement/human-resource-setup/department")]

public class DepartmentController : ControllerBase
{
    //===============================================================
    // Fields
    //===============================================================

    private readonly IDepartmentRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;


    //===============================================================
    // Constructor
    //===============================================================

    public DepartmentController(
        IDepartmentRepository repository,
        IActivityHistoryRepository activityHistoryRepository)
    {
        _repository = repository;

        _activityHistoryRepository = activityHistoryRepository;
    }


    //===============================================================
    // Get All
    //===============================================================

    [HttpGet]

    public async Task<ActionResult<List<DepartmentDto>>> GetAll()
    {
        List<DepartmentDto> departments =
            await _repository.GetAllAsync();

        return Ok(departments);
    }


    //===============================================================
    // Get Next Code
    //===============================================================

    [HttpGet("next-code")]

    public async Task<ActionResult<string>> GetNextCode()
    {
        return Ok(
            await _repository.GetNextCodeAsync());
    }


    //===============================================================
    // The wings a department can belong to
    //===============================================================

    [HttpGet("wings")]

    public async Task<ActionResult<List<DepartmentWingDto>>> GetWings()
    {
        return Ok(
            await _repository.GetWingsAsync());
    }


    //===============================================================
    // Get Defaults
    //===============================================================

    [HttpGet("defaults")]

    public async Task<ActionResult<DepartmentDefaultsDto>> GetDefaults()
    {
        return Ok(
            await _repository.GetDefaultsAsync());
    }


    //===============================================================
    // Get By Id
    //===============================================================

    [HttpGet("{publicId:guid}")]

    public async Task<ActionResult<DepartmentDto>> GetById(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        DepartmentDto? department =
            await _repository.GetByIdAsync(id);

        if (department == null)
        {
            return NotFound();
        }

        return Ok(department);
    }


    //===============================================================
    // Create
    //===============================================================

    [HttpPost]

    public async Task<ActionResult<long>> Create(
        CreateDepartmentDto dto)
    {
        // Wing is required (owner 2026-12-08) : the departments go
        // by Head Office, Sales Center, Service Center, Accessory
        // Shop and Resale & Exchange, and the operation pages offer
        // the employees by it
        if (!(dto.WingId > 0))
        {
            return BadRequest("Wing is required.");
        }

           long userId = this.CurrentUserId();

        long id =
            await _repository.CreateAsync(
                dto,
                userId);

        return Ok(id);
    }


    //===============================================================
    // Update
    //===============================================================

    // The row comes from the link's Public Id; an id in the body
    // is ignored
    [HttpPut("{publicId:guid}")]

    public async Task<IActionResult> Update(
        Guid publicId,
        UpdateDepartmentDto dto)
    {
        // Wing is required (owner 2026-12-08) : the departments go
        // by Head Office, Sales Center, Service Center, Accessory
        // Shop and Resale & Exchange, and the operation pages offer
        // the employees by it
        if (!(dto.WingId > 0))
        {
            return BadRequest("Wing is required.");
        }

        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        dto.DepartmentId =
            id;

        if (!await _repository.ExistsAsync(
                dto.DepartmentId))
        {
            return NotFound();
        }

           long userId = this.CurrentUserId();

        await _repository.UpdateAsync(
            dto,
            userId);

        return NoContent();
    }


    //===============================================================
    // Delete
    //===============================================================

    [HttpDelete("{publicId:guid}")]

    public async Task<IActionResult> Delete(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        //===========================================================
        // Verify Department Exists
        //===========================================================

        if (!await _repository.ExistsAsync(id))
        {
            return NotFound();
        }


        //===========================================================
        // Current User
        //===========================================================

           long userId = this.CurrentUserId();


        //===========================================================
        // Delete
        //===========================================================

        try
        {
            await _repository.DeleteAsync(
                id,
                userId);
        }
        catch
        (
            InvalidOperationException ex
        )
        {
            return Conflict(ex.Message);
        }


        //===========================================================
        // Delete Successful
        //===========================================================

        return NoContent();
    }


    //===============================================================
    // Restore
    //===============================================================

    [HttpPut("restore")]

    public async Task<IActionResult> Restore()
    {
           long userId = this.CurrentUserId();

        bool restored =
            await _repository.RestoreAsync(
                userId);

        if (!restored)
        {
            return NotFound(
                "There are no deleted departments available to restore.");
        }

        return NoContent();
    }


    //===============================================================
    // Get History
    //===============================================================

    [HttpGet("history")]

    public async Task<ActionResult<List<ActivityHistoryDto>>> GetHistory()
    {
        return Ok(
            await _activityHistoryRepository.GetListHistoryAsync(
                "Human Resource Setup",
                "Department"));
    }
}