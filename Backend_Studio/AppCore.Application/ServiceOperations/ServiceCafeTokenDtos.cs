//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations;


//===============================================================
// Service Cafe > Token Serve (owner 2026-12-19, built 2026-12-22)
//===============================================================

// One job card token of the list : waiting, or served
public class CafeTokenRowDto
{
    public long JobCardId { get; set; }

    public string TokenNo { get; set; } = string.Empty;

    public string JobCardNo { get; set; } = string.Empty;

    public string JobDate { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    // Waiting (today, not served) / Served / Expired (an older
    // day, never served)
    public string Status { get; set; } = string.Empty;

    // The serve, when there is one
    public Guid? ServePublicId { get; set; }

    public string ServeNo { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public decimal CostAmount { get; set; }
}

// A drink the cafe may serve : an active item ticked Welcome Drink
public class CafeTokenDrinkDto
{
    public long CafeItemId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public bool IsStockItem { get; set; }

    public decimal StockQuantity { get; set; }
}

public class CafeTokenListDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // Why nothing can be served (not a service center)
    public string Block { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;

    public List<CafeTokenRowDto> Rows { get; set; } = new();

    public List<CafeTokenDrinkDto> Drinks { get; set; } = new();
}

public class CafeTokenServeDto
{
    public long JobCardId { get; set; }

    public long CafeItemId { get; set; }
}

public interface ICafeTokenServeRepository
{
    Task<CafeTokenListDto> GetListAsync(long branchId, string? from, string? to, string? search);

    Task<CafeTokenRowDto> ServeAsync(CafeTokenServeDto dto, long userId, long branchId);

    Task CancelAsync(Guid publicId, long userId);
}
