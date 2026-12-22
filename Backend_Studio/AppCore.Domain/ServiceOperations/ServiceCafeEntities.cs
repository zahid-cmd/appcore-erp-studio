//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe (hand-written, owner
// 2026-12-19; NEVER run Code Sync; tables made by
// ServiceCafe_Engine.sql)
//
// The cafe has its own small product tree, apart from Spare Parts
// and Accessories (no brand, no model, no rack), with the same code
// format and the same accounts as the other products, without Work
// In Progress :
//
//   CafeCategories      CIT-001            Account Groups
//   CafeSubCategories   CIT-001-001        Account Sub Groups
//   CafeItems           CIT-001-001-00001  General Ledgers
//
//   one account per level in Inventory, Cost of Goods Sold and the
//   income class of the Service business line (sales).
//===============================================================

public class CafeCategories
{
    public long CafeCategoryId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // INV-ccc-ggg, COGS-ccc-ggg (the same ggg), GRP-ccc-ggg (sales)
    public string InventoryGroupCode { get; set; } = string.Empty;

    public string CogsGroupCode { get; set; } = string.Empty;

    public string SalesGroupCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class CafeSubCategories
{
    public long CafeSubCategoryId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public long CafeCategoryId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // INV-ccc-ggg-sss, COGS-ccc-ggg-sss, SUB-ccc-ggg-sss (sales)
    public string InventorySubGroupCode { get; set; } = string.Empty;

    public string CogsSubGroupCode { get; set; } = string.Empty;

    public string SalesSubGroupCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class CafeItems
{
    public long CafeItemId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // 0 : an item of the first version, before the categories. It
    // gets its place (and its code and ledgers) on its next update.
    public long CafeCategoryId { get; set; }

    public long CafeSubCategoryId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // Pcs, Bottle, Cup, Packet
    public string UnitName { get; set; } = string.Empty;

    // The price (VAT inside). A discount for a customer with a
    // Customer Profile is typed on the Cafe Sale, not kept here.
    public decimal SalePrice { get; set; }

    public decimal VatPercent { get; set; }

    // Bought and kept in stock (a bottle, a packet). Off : made at
    // the counter (a cup of tea) : sold without stock.
    public bool IsStockItem { get; set; } = true;

    // Can be given against a Welcome Drink token
    public bool IsWelcomeDrink { get; set; }

    // Good for one day only : what is left at the day end is
    // disposed or returned to the supplier
    public bool IsOneDayValidity { get; set; }

    // <INV / COGS sub group>-nnnnn, GLR-ccc-ggg-sss-nnnnn (sales)
    public string InventoryLedgerCode { get; set; } = string.Empty;

    public string CogsLedgerCode { get; set; } = string.Empty;

    public string SalesLedgerCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}
