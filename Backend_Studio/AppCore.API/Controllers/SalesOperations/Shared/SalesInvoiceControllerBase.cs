//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

using AppCore.Application.Common.ActivityHistory.DTOs;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.InventoryManagement.CkdDocuments;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.SalesOperations.Shared;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.SalesOperations.Shared;


//===============================================================
// Sales Invoices Controller : the endpoints of every Sales
// Invoices page. Each page's controller (SP / AC / MB) only gives
// its route, page type and repository.
//
// The page type is always the controller's own (a PageType sent
// by the page is ignored); the branch is the login branch (token)
// when there is one.
//
// 400 : input or rule broken ; 403 : no permission ;
// 404 : not found
//
// Every change checks the user's activity on the invoice's page
// (Role Assignment + Special Assignment) :
//   Create : Add          Update : Update      Delete : Delete
//   Restore : Restore     Approve : Approve    Return : Return
//   Post : Post           Cancel : Cancel      Walk-in : Add
//
// Point 2 (07-11) : save (PUT) and every action address the
// invoice by its uuid (PublicId) ; the number stays inside.
//   Any special discount on Create / Update : Give Special
//   Discount (the quote reports it as an error instead)
//===============================================================

public abstract class SalesInvoiceControllerBase : ControllerBase
{
    private const string ActivitySpecial =
        "Give Special Discount";

    // Payment term tabs (2026-11-10)
    private const string ActivityCredit =
        "Credit Sale";

    private const string ActivityEmi =
        "EMI Sale";

    // Credit Sale pop-up : change the customer's credit limit
    private const string ActivityEditCreditLimit =
        "Edit Credit Limit";

    // MB : reverse the registration of a posted invoice (admin)
    private const string ActivityReverseRegistration =
        "Reverse Registration";

    private readonly ISalesInvoiceRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();


    protected SalesInvoiceControllerBase(
        ISalesInvoiceRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger logger)
    {
        _repository = repository;

        _activityHistoryRepository = activityHistoryRepository;

        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }


    //===========================================================
    // This page (found by route, so the submenu code is never
    // written here)
    //===========================================================

    // SP / AC / MB
    protected abstract string PageType { get; }

    // "/sales-operations/%/sales-invoices-sp"
    protected abstract string PageRoute { get; }


    //===========================================================
    // Permission
    //===========================================================

    private Task<bool> HasAsync
    (
        string activity
    )
    {
        return _effectiveAccess.HasActivityAsync(
            UserId,
            PageRoute,
            activity);
    }


    // null when allowed, else the 403 answer
    private async Task<IActionResult?> DenyAsync
    (
        string activity
    )
    {
        return await HasAsync(activity)
            ? null
            : StatusCode(
                StatusCodes.Status403Forbidden,
                $"You do not have the \"{activity}\" permission on this Sales Invoices page.");
    }


    // The invoice's own page decides (an id never trusts the client)
    private async Task<IActionResult?> DenyForInvoiceAsync
    (
        long id,
        string activity
    )
    {
        SalesInvoiceDto? invoice =
            await _repository.GetByIdAsync(id);

        if (invoice == null || invoice.PageType != PageType)
        {
            return NotFound("Sales invoice not found.");
        }

        return await DenyAsync(
            activity);
    }


    // A special discount (line % or invoice level) is asked for
    private static bool HasSpecial
    (
        CreateSalesInvoiceDto dto
    )
    {
        return (dto.Lines ?? new List<CreateSalesInvoiceLineDto>()).Any(x => (x.SpecialDiscountPercent ?? 0m) != 0m)
               ||
               (
                   !string.IsNullOrWhiteSpace(dto.InvoiceSpecialType)
                   &&
                   !string.Equals(dto.InvoiceSpecialType.Trim(), "None", StringComparison.OrdinalIgnoreCase)
                   &&
                   dto.InvoiceSpecialValue != 0m
               );
    }


    // The payment term's activity (Credit Sale / EMI Sale); null
    // when allowed or Cash / old invoices
    private async Task<IActionResult?> DenyTermAsync
    (
        CreateSalesInvoiceDto dto
    )
    {
        string term =
            (dto.PaymentTerm ?? string.Empty).Trim();

        if (string.Equals(term, "Credit", StringComparison.OrdinalIgnoreCase))
        {
            return await DenyAsync(ActivityCredit);
        }

        if (string.Equals(term, "EMI", StringComparison.OrdinalIgnoreCase))
        {
            return await DenyAsync(ActivityEmi);
        }

        return null;
    }


    // The login branch wins over the one sent
    private void UseLoginBranch
    (
        CreateSalesInvoiceDto dto
    )
    {
        dto.PageType = PageType;

        long? branchId =
            this.CurrentBranchId();

        if (branchId.HasValue && branchId.Value > 0)
        {
            dto.BranchId = branchId.Value;
        }
    }


    private static DateOnly DayOf
    (
        string? date
    )
    {
        return DateOnly.TryParseExact(
                   (date ?? string.Empty).Trim(),
                   "yyyy-MM-dd",
                   CultureInfo.InvariantCulture,
                   DateTimeStyles.None,
                   out DateOnly parsed)
            ? parsed
            : DateOnly.FromDateTime(DateTime.Now);
    }


    //===========================================================
    // Run an action with the standard error answers
    //===========================================================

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
            return NotFound(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "{Failure}", failure);

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }


    //===========================================================
    // Get All (one page)
    //   GET ?status=Draft
    //===========================================================

    [HttpGet]
    public Task<IActionResult> GetAll(
        [FromQuery] string? status)
    {
        return Run(
            async () => Ok(await _repository.GetAllAsync(PageType, status)),
            "Failed to load the sales invoices.");
    }


    //===========================================================
    // List page : one page + tab counts
    //   GET paged?page=1&pageSize=10&search=&sort=&dir=&tab=
    //===========================================================

    [HttpGet("paged")]
    public Task<IActionResult> GetPaged(
        [FromQuery] SalesInvoicePageRequest request)
    {
        return Run(
            async () => Ok(await _repository.GetPagedAsync(PageType, request ?? new SalesInvoicePageRequest())),
            "Failed to load the sales invoices.");
    }


    //===========================================================
    // Get Defaults : number preview, branch, warehouses, sales
    // persons, switches, the user's page activities
    //   GET defaults?date=2026-11-03&branchId=1
    //===========================================================

    [HttpGet("defaults")]
    public Task<IActionResult> GetDefaults(
        [FromQuery] string? date,
        [FromQuery] long? branchId)
    {
        return Run(
            async () =>
            {
                long branch =
                    this.CurrentBranchId() ?? branchId ?? 0;

                SalesInvoiceDefaultsDto defaults =
                    await _repository.GetDefaultsAsync(
                        PageType,
                        branch,
                        DayOf(date),
                        UserId);

                defaults.CanGiveSpecialDiscount = await HasAsync(ActivitySpecial);
                defaults.CanApprove = await HasAsync("Approve");
                defaults.CanReturn = await HasAsync("Return");
                defaults.CanPost = await HasAsync("Post");
                defaults.CanCancel = await HasAsync("Cancel");
                defaults.CanPrint = await HasAsync("Print");
                defaults.CanCreditSale = await HasAsync(ActivityCredit);
                defaults.CanEditCreditLimit = await HasAsync(ActivityEditCreditLimit);
                defaults.CanEmiSale = await HasAsync(ActivityEmi);
                // Owner 2026-12-09 : not reversed from the invoice any more
                defaults.CanReverseRegistration = false;

                return Ok(defaults);
            },
            "Failed to load the sales invoice defaults.");
    }


    //===========================================================
    // Products (code / part no / name / barcode), optionally
    // within a category / sub category
    //   GET products?warehouseId=3&search=piston&categoryId=2
    // browse=true : the full list for the product dropdown
    //===========================================================

    [HttpGet("products")]
    public Task<IActionResult> GetProducts(
        [FromQuery] long warehouseId,
        [FromQuery] string? search,
        [FromQuery] long? categoryId,
        [FromQuery] long? subCategoryId,
        [FromQuery] bool browse = false)
    {
        return Run(
            async () => Ok(await _repository.GetProductsAsync(PageType, warehouseId, search, categoryId, subCategoryId, browse)),
            "Failed to load the items.");
    }


    //===========================================================
    // Sales Invoices - MB : bikes in stock (model -> colour ->
    // chassis), oldest first
    //   GET bike-units?warehouseId=3&invoiceId=12
    //===========================================================

    [HttpGet("bike-units")]
    public Task<IActionResult> GetBikeUnits(
        [FromQuery] long warehouseId,
        [FromQuery] long invoiceId = 0)
    {
        return Run(
            async () => Ok(await _repository.GetBikeUnitsAsync(warehouseId, invoiceId)),
            "Failed to load the bikes in stock.");
    }


    //===========================================================
    // Sales Invoices - MB : Enquiry Driven Customer Setup (owner
    // 2026-12-03) : is it ON, and the open Sales Enquiries
    //   GET enquiry-link?invoiceId=12
    //===========================================================

    [HttpGet("enquiry-link")]
    public Task<IActionResult> GetEnquiryLink(
        [FromQuery] long invoiceId = 0)
    {
        return Run(
            async () => Ok(await _repository.GetEnquiryLinkAsync(invoiceId)),
            "Failed to load the sales enquiries.");
    }


    //===========================================================
    // Sales Invoices - MB : Membership Card On Bike Sale (switch
    // CFG-MOD-008-0122, owner 2026-12-04) : is it ON, and the cards
    //   GET membership-cards
    //===========================================================

    //===========================================================
    // Sales Invoices - MB : the service schedule of each bike sold
    // on the invoice (owner 2026-12-05 : printed with the invoice)
    //   GET service-schedule?invoiceId=12
    //===========================================================

    [HttpGet("service-schedule")]
    public Task<IActionResult> GetServiceSchedule(
        [FromQuery] long invoiceId = 0)
    {
        return Run(
            async () => Ok(await _repository.GetServiceSchedulesAsync(invoiceId)),
            "Failed to load the service schedule.");
    }


    // Sales Invoices - MB : the memberships given with the bikes of
    // the invoice, for the certificate print
    //   GET memberships?invoiceId=12
    [HttpGet("memberships")]
    public Task<IActionResult> GetMemberships(
        [FromQuery] long invoiceId = 0)
    {
        return Run(
            async () => Ok(await _repository.GetMembershipIdsAsync(invoiceId)),
            "Failed to load the memberships.");
    }


    [HttpGet("membership-cards")]
    public Task<IActionResult> GetMembershipCards()
    {
        return Run(
            async () => Ok(await _repository.GetMembershipCardsAsync()),
            "Failed to load the membership cards.");
    }


    //===========================================================
    // Sales Invoices - MB : every active bike (model and colour) :
    // the Motor Bike Shelf shows the ones out of stock too
    //   GET bike-models
    //===========================================================

    [HttpGet("bike-models")]
    public Task<IActionResult> GetBikeModels()
    {
        return Run(
            async () => Ok(await _repository.GetBikeModelsAsync()),
            "Failed to load the bike models.");
    }


    //===========================================================
    // Sales Invoices - MB : the free accessories that go with the
    // bikes on the invoice (and the stock of the branch)
    //   GET bike-gifts?warehouseId=3&productIds=5,8&date=2026-11-30&invoiceId=12
    //===========================================================

    [HttpGet("bike-gifts")]
    public Task<IActionResult> GetBikeGifts(
        [FromQuery] long warehouseId,
        [FromQuery] string? productIds = null,
        [FromQuery] string? date = null,
        [FromQuery] long invoiceId = 0)
    {
        return Run(
            async () => Ok(await _repository.GetBikeGiftsAsync(warehouseId, productIds, date, invoiceId)),
            "Failed to load the free accessories.");
    }


    //===========================================================
    // Sales Invoices - MB : change a chassis' CKD status from the
    // invoice (Add card / Motor Bike Shelf). Same rules and
    // history as CKD Documents Status (Yes -> No needs a reason);
    // the user needs Add on this invoice page.
    //   PUT bike-units/12/ckd { CkdStatus, Remarks }
    //===========================================================

    [HttpPut("bike-units/{id:long}/ckd")]
    public async Task<IActionResult> SetBikeCkd(
        long id,
        [FromBody] SetCkdStatusDto? dto)
    {
        long userId = UserId;

        IActionResult? denied =
            await DenyAsync("Add");

        if (denied != null)
        {
            return denied;
        }

        if (PageType != "MB")
        {
            return NotFound("The CKD status is changed on Sales Invoices - MB.");
        }

        ICkdDocumentsRepository ckd =
            HttpContext.RequestServices.GetRequiredService<ICkdDocumentsRepository>();

        string status =
            dto?.CkdStatus ?? string.Empty;

        return await Run(
            async () =>
            {
                // The year stays as it is (null = unchanged)
                await ckd.SetUnitStatusAsync(
                    id,
                    new SetCkdStatusDto
                    {
                        CkdStatus = status,
                        Remarks = dto?.Remarks ?? string.Empty,
                        ManufactureYear = null
                    },
                    userId,
                    this.CurrentUserName());

                return Ok(new { MotorBikeUnitId = id, CkdStatus = status });
            },
            "Failed to change the CKD status.");
    }


    //===========================================================
    // Customer live search
    //   GET customer-search?q=0171 (phone 1 / 2, name or code)
    //===========================================================

    //===========================================================
    // MB : the bike's warranty (Warranty Management)
    //   GET warranty?productId=12&date=2026-11-10
    //===========================================================

    [HttpGet("warranty")]
    public Task<IActionResult> GetWarranty(
        [FromQuery] long productId,
        [FromQuery] string? date)
    {
        return Run(
            async () =>
            {
                SalesInvoiceWarrantyDto? warranty =
                    await _repository.GetBikeWarrantyAsync(productId, DayOf(date));

                return warranty == null
                    ? NoContent()
                    : Ok(warranty);
            },
            "Failed to load the warranty.");
    }


    [HttpGet("customer-search")]
    public Task<IActionResult> SearchCustomers(
        [FromQuery] string? q)
    {
        return Run(
            async () => Ok(await _repository.SearchCustomersAsync(PageType, q)),
            "Failed to search the customers.");
    }


    //===========================================================
    // Customer by phone
    //   GET customer-lookup?phone=01711223344&date=2026-11-03
    //===========================================================

    [HttpGet("customer-lookup")]
    public Task<IActionResult> LookupCustomer(
        [FromQuery] string? phone,
        [FromQuery] string? date)
    {
        return Run(
            async () => Ok(await _repository.LookupCustomerAsync(PageType, phone, DayOf(date))),
            "Failed to find the customer.");
    }


    //===========================================================
    // Add Customer (walk-in)
    //   POST walk-in-customer { Name, Phone, Address }
    //===========================================================

    [HttpPost("walk-in-customer")]
    public async Task<IActionResult> CreateWalkInCustomer(
        SalesInvoiceWalkInDto dto)
    {
        long userId = UserId;

        IActionResult? denied =
            await DenyAsync("Add");

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () => Ok(await _repository.CreateWalkInCustomerAsync(PageType, dto, userId)),
            "Failed to add the customer.");
    }


    //===========================================================
    // Credit Sale pop-up : the customer's credit limit
    //   PUT customer-credit-limit { CustomerId, CreditLimit }
    //===========================================================
    [HttpPut("customer-credit-limit")]
    public async Task<IActionResult> SetCustomerCreditLimit(
        SalesInvoiceCreditLimitDto dto)
    {
        long userId = UserId;

        IActionResult? denied =
            await DenyAsync(ActivityCredit)
            ?? await DenyAsync(ActivityEditCreditLimit);

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () => Ok(await _repository.SetCreditLimitAsync(PageType, dto.CustomerId, dto.CreditLimit, userId)),
            "Failed to change the credit limit.");
    }
    //===========================================================
    // Quote : the priced invoice, nothing saved
    //   POST quote { same body as create }
    //===========================================================

    [HttpPost("quote")]
    public async Task<IActionResult> Quote(
        CreateSalesInvoiceDto dto,
        [FromQuery] bool quotation = false,
        [FromQuery] string? invoiceNo = null)
    {
        long userId = UserId;

        UseLoginBranch(dto);

        bool canSpecial =
            await HasAsync(ActivitySpecial);

        return await Run(
            async () => Ok(await _repository.QuoteAsync(dto, canSpecial, userId, quotation, invoiceNo ?? string.Empty)),
            "Failed to price the sales invoice.");
    }


    //===========================================================
    // Get By Id
    //===========================================================

    [HttpGet("{publicId:guid}")]
    public async Task<IActionResult> GetById(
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

        SalesInvoiceDto? item =
            await _repository.GetByIdAsync(id);

        return item == null || item.PageType != PageType
            ? NotFound("Sales invoice not found.")
            : Ok(item);
    }


    //===========================================================
    // Create / Update / Delete / Restore
    //===========================================================

    [HttpPost]
    public async Task<IActionResult> Create(
        CreateSalesInvoiceDto dto)
    {
        long userId = UserId;

        UseLoginBranch(dto);

        IActionResult? denied =
            await DenyAsync("Add");

        if (denied != null)
        {
            return denied;
        }

        if (HasSpecial(dto))
        {
            denied =
                await DenyAsync(ActivitySpecial);

            if (denied != null)
            {
                return denied;
            }
        }

        denied =
            await DenyTermAsync(dto);

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
            {
                var saved = await _repository.CreateAsync(dto, true, userId);

                // the invoice keeps today's Default terms
                await this.KeepTermsAsync("SI", PageType, saved.PublicId, DocumentTermsExtensions.TermsSaleType(dto.PaymentTerm, dto.EmiType));

                return Ok(saved);
            },
            "Failed to save the sales invoice.");
    }


    // Saved by the uuid in the address (point 2) : the uuid decides
    // the invoice, an id in the body is ignored
    [HttpPut("{publicId:guid}")]
    public async Task<IActionResult> Update(
        Guid publicId,
        UpdateSalesInvoiceDto dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Sales invoice not found.");
        }

        dto.SalesInvoiceId =
            foundId.Value;

        long userId = UserId;

        UseLoginBranch(dto);

        IActionResult? denied =
            await DenyForInvoiceAsync(dto.SalesInvoiceId, "Update");

        if (denied != null)
        {
            return denied;
        }

        if (HasSpecial(dto))
        {
            denied =
                await DenyAsync(ActivitySpecial);

            if (denied != null)
            {
                return denied;
            }
        }

        denied =
            await DenyTermAsync(dto);

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
            {
                var saved = await _repository.UpdateAsync(dto, true, userId);

                // an invoice without its own terms yet takes today's Default
                await this.KeepTermsAsync("SI", PageType, publicId, DocumentTermsExtensions.TermsSaleType(dto.PaymentTerm, dto.EmiType));

                return Ok(saved);
            },
            "Failed to update the sales invoice.");
    }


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

        long userId = UserId;

        IActionResult? denied =
            await DenyForInvoiceAsync(id, "Delete");

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
            {
                await _repository.DeleteAsync(id, userId);

                return NoContent();
            },
            "Failed to delete the sales invoice.");
    }


    [HttpPut("restore")]
    public async Task<IActionResult> Restore()
    {
        long userId = UserId;

        IActionResult? denied =
            await DenyAsync("Restore");

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
                await _repository.RestoreAsync(PageType, userId)
                    ? NoContent()
                    : NotFound("There are no deleted sales invoices available to restore."),
            "Failed to restore the sales invoice.");
    }


    //===========================================================
    // Workflow
    //===========================================================

    [HttpPut("{publicId:guid}/approve")]
    public async Task<IActionResult> Approve(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Sales invoice not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        IActionResult? denied =
            await DenyForInvoiceAsync(id, "Approve");

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
            {
                await _repository.ApproveAsync(id, userId);

                return NoContent();
            },
            "Failed to approve the sales invoice.");
    }


    [HttpPut("{publicId:guid}/return-to-draft")]
    public async Task<IActionResult> ReturnToDraft(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Sales invoice not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        IActionResult? denied =
            await DenyForInvoiceAsync(id, "Return");

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
            {
                await _repository.ReturnToDraftAsync(id, userId);

                return NoContent();
            },
            "Failed to return the sales invoice to draft.");
    }


    [HttpPut("{publicId:guid}/post")]
    public async Task<IActionResult> Post(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Sales invoice not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        IActionResult? denied =
            await DenyForInvoiceAsync(id, "Post");

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () => Ok(await _repository.PostAsync(id, userId)),
            "Failed to post the sales invoice.");
    }


    [HttpPut("{publicId:guid}/cancel")]
    public async Task<IActionResult> Cancel(
        Guid publicId,
        CancelSalesInvoiceDto dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Sales invoice not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        IActionResult? denied =
            await DenyForInvoiceAsync(id, "Cancel");

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
            {
                await _repository.CancelAsync(id, dto, userId);

                return NoContent();
            },
            "Failed to cancel the sales invoice.");
    }


    //===========================================================
    // Due Collection (owner 2026-12-01) : the Receive Payment icon
    // of a row on the list. The permission is the Receipt Voucher
    // page's own Add : without it the icon is not shown and the
    // call is refused.
    //   GET due-collection-access
    //   PUT {publicId}/collect-due
    //===========================================================

    private const string ReceiptVoucherRoute =
        "/%/receipt-voucher";

    private Task<bool> CanCollectDueAsync()
    {
        return _effectiveAccess.HasActivityAsync(
            UserId,
            ReceiptVoucherRoute,
            "Add");
    }


    [HttpGet("due-collection-access")]
    public Task<IActionResult> GetDueCollectionAccess()
    {
        return Run(
            async () =>
                Ok(
                    new SalesInvoiceDueAccessDto
                    {
                        Allowed = await CanCollectDueAsync()
                    }),
            "Failed to read the due collection permission.");
    }


    [HttpPut("{publicId:guid}/collect-due")]
    public async Task<IActionResult> CollectDue(
        Guid publicId,
        CollectSalesInvoiceDueDto dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Sales invoice not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        SalesInvoiceDto? invoice =
            await _repository.GetByIdAsync(id);

        if (invoice == null || invoice.PageType != PageType)
        {
            return NotFound("Sales invoice not found.");
        }

        if (!await CanCollectDueAsync())
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                "You do not have the Add permission on the Receipt Voucher page.");
        }

        return await Run(
            async () => Ok(await _repository.CollectDueAsync(id, dto, userId)),
            "Failed to collect the due.");
    }


    //===========================================================
    // MB : Reverse Registration (posted invoice; reason)
    //===========================================================

    [HttpPut("{publicId:guid}/reverse-registration")]
    public async Task<IActionResult> ReverseRegistration(
        Guid publicId,
        CancelSalesInvoiceDto dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Sales invoice not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        IActionResult? denied =
            await DenyForInvoiceAsync(id, ActivityReverseRegistration);

        if (denied != null)
        {
            return denied;
        }

        return await Run(
            async () =>
            {
                await _repository.ReverseRegistrationAsync(id, dto, userId);

                return NoContent();
            },
            "Failed to reverse the registration.");
    }


    //===========================================================
    // Daily Cash Remittance (owner 2026-12-02) : the cash button
    // of the list. The branch's cash collected / remitted / in
    // hand, and Transfer Now : a Fund Transfer from the branch
    // cash to the Central Cash. The permission of Transfer Now is
    // the Fund Transfer page's own Add.
    //   GET  cash-remittance?branchId=1
    //   POST cash-remittance
    //===========================================================

    private const string FundTransferRoute =
        "/%/fund-transfer";

    private Task<bool> CanRemitCashAsync()
    {
        return _effectiveAccess.HasActivityAsync(
            UserId,
            FundTransferRoute,
            "Add");
    }

    private AppCore.Application.AccountsFinance.CashRemittance.ICashRemittanceService CashRemittance =>
        HttpContext.RequestServices.GetRequiredService<AppCore.Application.AccountsFinance.CashRemittance.ICashRemittanceService>();

    [HttpGet("cash-remittance")]
    public Task<IActionResult> GetCashRemittance(
        [FromQuery] long? branchId)
    {
        return Run(
            async () =>
            {
                long branch =
                    this.CurrentBranchId() ?? branchId ?? 0;

                AppCore.Application.AccountsFinance.CashRemittance.CashRemittanceStatusDto status =
                    await CashRemittance.StatusAsync(branch, PageType);

                status.CanTransfer =
                    await CanRemitCashAsync();

                return Ok(status);
            },
            "Failed to read the cash position.");
    }

    [HttpPost("cash-remittance")]
    public async Task<IActionResult> RemitCash(
        AppCore.Application.AccountsFinance.CashRemittance.RemitCashDto dto)
    {
        if (!await CanRemitCashAsync())
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                "You do not have the Add permission on the Fund Transfer page.");
        }

        long userId = UserId;

        dto ??= new AppCore.Application.AccountsFinance.CashRemittance.RemitCashDto();

        dto.BranchId =
            this.CurrentBranchId() ?? dto.BranchId;

        return await Run(
            async () => Ok(await CashRemittance.RemitAsync(dto, userId)),
            "Failed to transfer the cash.");
    }


    //===========================================================
    // History (one page)
    //===========================================================

    [HttpGet("history")]
    public async Task<ActionResult<List<ActivityHistoryDto>>> GetHistory()
    {
        return Ok(
            await _activityHistoryRepository.GetListHistoryAsync(
                "Sales Operations",
                $"SalesInvoices{PageType}"));
    }
}
