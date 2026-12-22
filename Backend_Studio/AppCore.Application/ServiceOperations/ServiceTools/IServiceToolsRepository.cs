//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations.ServiceTools;


//===============================================================
// Service Tools (Service Operations; owner 2026-12-13)
//   Tool Register : tools + holders
//   Tool Counts   : counts and bay handovers
//===============================================================

public interface IServiceToolsRepository
{
    //-----------------------------------------------------------
    // Tool Register
    //-----------------------------------------------------------

    // the pickers ; makes the tool room, the bays and their
    // toolboxes that are missing
    Task<ServiceToolSetupDto> GetToolSetupAsync(long userId);

    Task<ServiceToolListDto> GetToolsAsync(
        string? search,
        long branchId,
        long holderId,
        string? status,
        bool dueOnly,
        string? sort,
        string? dir,
        int page,
        int pageSize);

    Task<ServiceToolDto> GetToolAsync(Guid publicId);

    Task<ServiceToolDto> CreateToolAsync(ServiceToolSaveDto input, long userId);

    Task<ServiceToolDto> UpdateToolAsync(Guid publicId, ServiceToolSaveDto input, long userId);

    Task DeleteToolAsync(Guid publicId, long userId);

    Task<ToolHolderDto> CreateHolderAsync(ToolHolderSaveDto input, long userId);

    Task<ToolHolderDto> UpdateHolderAsync(Guid publicId, ToolHolderSaveDto input, long userId);

    Task DeleteHolderAsync(Guid publicId, long userId);

    //-----------------------------------------------------------
    // Tool Counts
    //-----------------------------------------------------------

    Task<ToolCountSetupDto> GetCountSetupAsync(long userId);

    Task<ToolCountListDto> GetCountsAsync(
        string? search,
        long branchId,
        string? type,
        string? signed,
        int page,
        int pageSize);

    // what the register says is there (a new count)
    Task<List<ToolCountLineDto>> GetCountLinesAsync(long branchId, long holderId);

    Task<ToolCountDto> GetCountAsync(Guid publicId);

    Task<ToolCountDto> CreateCountAsync(ToolCountSaveDto input, long userId);

    Task<ToolCountDto> MarkSignedAsync(Guid publicId, ToolCountSignDto input, long userId);

    // the journal of a count : a preview of the lines typed, or of a
    // saved count, or what was posted when it was marked signed
    Task<ToolCountJournalDto> PreviewCountJournalAsync(ToolCountJournalAskDto input);

    Task<ToolCountJournalDto> GetCountJournalAsync(Guid publicId);

    // undo the signing : Fixed Assets deletes the disposals it made
    Task<ToolCountDto> UnsignCountAsync(Guid publicId, ToolReasonDto input, long userId);

    //-----------------------------------------------------------
    // Tool allocation (owner 2026-12-18)
    //-----------------------------------------------------------

    // the number a new allocation will take (TALC-...), "" when none
    Task<string> PeekAllocationNoAsync(long branchId, DateOnly date);

    // what a holder has that can be given
    Task<List<ToolStockDto>> GetAllocationStockAsync(long branchId, long holderId, bool all = false);

    Task<ToolAllocationListDto> GetAllocationsAsync(string? search, long branchId, int page, int pageSize);

    Task<ToolAllocationDto> GetAllocationAsync(Guid publicId);

    // saved = done : the register changes at once
    Task<ToolAllocationDto> CreateAllocationAsync(ToolAllocationSaveDto input, long userId);

    // the "to" holders that already have an allocation (one each)
    Task<List<long>> GetAllocatedHoldersAsync(long branchId);

    // the edit form's stock : the "from" holder with this allocation undone
    Task<List<ToolStockDto>> GetAllocationEditStockAsync(Guid publicId);

    // edit : the tools, given / received by and remarks
    Task<ToolAllocationDto> UpdateAllocationAsync(Guid publicId, ToolAllocationSaveDto input, long userId);
}
