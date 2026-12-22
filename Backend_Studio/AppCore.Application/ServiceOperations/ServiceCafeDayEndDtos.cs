//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations;


//===============================================================
// Service Cafe > Day End - Cafe (owner 2026-12-19, built
// 2026-12-22)
//===============================================================

public class CafeDayEndLineDto
{
    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public decimal DisposeQuantity { get; set; }

    public decimal ReturnQuantity { get; set; }

    public decimal DisposeAmount { get; set; }

    public decimal ReturnAmount { get; set; }

    // The suppliers the returned part went back to (view)
    public string ReturnedTo { get; set; } = string.Empty;
}

public class CafeDayEndDto
{
    public long CafeDayEndId { get; set; }

    public Guid PublicId { get; set; }

    public string DayEndNo { get; set; } = string.Empty;

    public string DayEndDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public decimal DisposeAmount { get; set; }

    public decimal ReturnAmount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public int LineCount { get; set; }

    public List<CafeDayEndLineDto> Lines { get; set; } = new();
}

// An item with stock in hand
public class CafeDayEndItemDto
{
    public long CafeItemId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public string CategoryName { get; set; } = string.Empty;

    public bool IsOneDayValidity { get; set; }

    public decimal StockQuantity { get; set; }

    public decimal StockValue { get; set; }

    // The part that came from a purchase : only that can go back
    public decimal ReturnableQuantity { get; set; }
}

public class CafeDayEndSetupDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // Why nothing can be posted (not a service center)
    public string Block { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;

    public List<CafeDayEndItemDto> Items { get; set; } = new();
}

public class CafeDayEndCancelDto
{
    public string Reason { get; set; } = string.Empty;
}

public interface ICafeDayEndRepository
{
    Task<List<CafeDayEndDto>> GetListAsync(long branchId, string? from, string? to, string? search);

    Task<CafeDayEndSetupDto> GetSetupAsync(long branchId);

    Task<string> PeekNoAsync(long branchId);

    Task<CafeDayEndDto> GetAsync(Guid publicId);

    Task<CafeDayEndDto> SaveAsync(CafeDayEndDto dto, long userId, long branchId);

    Task CancelAsync(Guid publicId, string? reason, long userId);
}
