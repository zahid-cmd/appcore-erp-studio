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
// Service Operations, service billing (hand-written pages : NEVER
// run Code Sync for them; tables made by ServiceOperations_Billing_
// Engine.sql)
//
//   api/service-operations/service-billing/service-invoices
//       GET ''   lookups   history   {publicId}
//       POST price          the figures of a job card, nothing saved
//       POST ''             posted at once (journal + receipt)
//       PUT {publicId}/deliver
//   api/service-operations/service-billing/service-returns
//       GET ''   invoices   history   {publicId}
//       POST ''             the whole invoice reversed
//   api/service-operations/service-billing/free-service-claims
//       GET ''   lookups   lines/{brandId}   history   {publicId}
//       POST ''   PUT {publicId}/settle   PUT {publicId}/cancel
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-billing/service-invoices")]
public class ServiceInvoicesController
    : WsControllerBase
{
    private const string CreditActivity = "Credit Sale";

    private readonly IServiceInvoicesRepository _repository;

    private readonly IEffectiveAccessRepository _access;

    public ServiceInvoicesController(IServiceInvoicesRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<ServiceInvoicesController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
        _access = effectiveAccess;
    }

    protected override string PageRoute => "/service-operations/%/service-invoices";

    protected override string PageName => "Service Invoices";

    // A due needs the page action Credit Sale
    private Task<bool> CanCreditAsync() => _access.HasActivityAsync(UserId, PageRoute, CreditActivity);

    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetAllAsync()), "Service invoices could not be loaded.");

    [HttpGet("lookups")]
    public Task<IActionResult> GetLookups() =>
        Run(async () => Ok(await _repository.GetLookupsAsync(await CanCreditAsync())), "The invoice lists could not be loaded.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("ServiceInvoices");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The service invoice could not be loaded.");

    // (Closing is the Job Closing page only : never from here)
    private static SaveServiceInvoiceDto Invoice(SaveServiceInvoiceDto? dto)
    {
        dto ??= new SaveServiceInvoiceDto();

        dto.Closing = false;

        return dto;
    }

    [HttpPost("price")]
    public Task<IActionResult> Price([FromBody] SaveServiceInvoiceDto? dto) =>
        Run(async () => Ok(await _repository.PriceAsync(Invoice(dto), await CanCreditAsync())), "The job card could not be priced.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveServiceInvoiceDto? dto) =>
        Save(
            "Add",
            async userId =>
            {
                ServiceInvoiceDto posted = await _repository.PostAsync(Invoice(dto), await CanCreditAsync(), userId);

                // the invoice keeps the Default Terms & Conditions
                // of "Service Invoice" (operation SVIN)
                await this.KeepTermsAsync("SV", "IN", posted.PublicId);

                return posted;
            },
            "The service invoice could not be posted.");

    [HttpPut("{publicId:guid}/deliver")]
    public Task<IActionResult> Deliver(Guid publicId, [FromBody] DeliverServiceInvoiceDto? dto) =>
        Save("Update", userId => _repository.DeliverAsync(publicId, userId, dto?.DeliveryDate), "The delivery could not be saved.");

    // Credit Allowed (owner 2026-12-08) : set from the Receive
    // Payment pop-up by a user with the page action Credit Sale,
    // while the switch Credit on Service Invoices is on
    [HttpGet("credit-access")]
    public Task<IActionResult> GetCreditAccess() =>
        Run(
            async () => Ok(new ServiceCreditAccessDto { AllowCredit = await _repository.CreditSwitchAsync(), CanCredit = await CanCreditAsync() }),
            "The credit permission could not be read.");

    [HttpPut("{publicId:guid}/allow-credit")]
    public async Task<IActionResult> AllowCredit(Guid publicId, [FromBody] AllowServiceCreditDto? dto)
    {
        bool canCredit = await CanCreditAsync();

        long userId = UserId;

        return await Run(
            async () => Ok(await _repository.AllowCreditAsync(publicId, dto?.Amount ?? 0m, canCredit, userId)),
            "The credit could not be saved.");
    }

    // Due Collection (owner 2026-12-01) : the Receive Payment icon
    // of a row on the list. The permission is the Receipt Voucher
    // page's own Add : without it the icon is not shown and the
    // call is refused.
    private const string ReceiptVoucherRoute = "/%/receipt-voucher";

    [HttpGet("due-collection-access")]
    public Task<IActionResult> GetDueCollectionAccess() =>
        Run(
            async () => Ok(new AppCore.Application.SalesOperations.Shared.SalesInvoiceDueAccessDto { Allowed = await CanOn(ReceiptVoucherRoute, "Add") }),
            "The due collection permission could not be read.");

    [HttpPut("{publicId:guid}/collect-due")]
    public async Task<IActionResult> CollectDue(Guid publicId, [FromBody] AppCore.Application.SalesOperations.Shared.CollectSalesInvoiceDueDto? dto)
    {
        if (!await CanOn(ReceiptVoucherRoute, "Add"))
        {
            return StatusCode(StatusCodes.Status403Forbidden, "You do not have the Add permission on the Receipt Voucher page.");
        }

        long userId = UserId;

        return await Run(
            async () => Ok(await _repository.CollectDueAsync(publicId, dto ?? new AppCore.Application.SalesOperations.Shared.CollectSalesInvoiceDueDto(), userId)),
            "The due could not be collected.");
    }
}


//===============================================================
// Job Closing (owner 2026-11-19) : stage 4 of a job card - the job
// in work is priced and billed to the receivable of the customer;
// no money (the Billing stage collects it). The bill is a service
// invoice.
//
//   api/service-operations/workshop-management/job-closing
//       GET ''   lookups   history   {publicId}
//       POST price   POST ''
//===============================================================

[ApiController]
[Route("api/service-operations/workshop-management/job-closing")]
public class JobClosingController
    : WsControllerBase
{
    private readonly IServiceInvoicesRepository _repository;

    private readonly IJobCardsRepository _cards;

    public JobClosingController(IServiceInvoicesRepository repository, IJobCardsRepository cards, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<JobClosingController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
        _cards = cards;
    }

    protected override string PageRoute => "/service-operations/%/job-closing";

    protected override string PageName => "Job Card Closing";

    private static SaveServiceInvoiceDto Closing(SaveServiceInvoiceDto? dto)
    {
        dto ??= new SaveServiceInvoiceDto();

        dto.Closing = true;
        dto.Deliver = false;
        dto.Payments = new();

        return dto;
    }

    // the bills (service invoices)
    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetAllAsync()), "The closed jobs could not be loaded.");

    [HttpGet("lookups")]
    public Task<IActionResult> GetLookups() =>
        Run(
            async () =>
            {
                ClosingLookupsDto lookups = await _repository.GetClosingLookupsAsync();

                // Reopen Work on a row (owner 2026-12-06) : the
                // permission of the Job Cards page
                lookups.CanReopenWork = await CanOn("/service-operations/%/job-cards", JobCardStageRules.ReopenWorkActivity);

                return Ok(lookups);
            },
            "The jobs could not be loaded.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("ServiceInvoices");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The bill could not be loaded.");

    // The whole job before it is closed : the job card, its parts
    // (allocated, issued, returned, remaining), the issues, the
    // returns, the complaints and observations
    [HttpGet("job/{publicId:guid}")]
    public Task<IActionResult> GetJob(Guid publicId) =>
        Run(async () =>
        {
            ClosingDetailDto detail = await _repository.GetClosingDetailAsync(publicId);

            detail.Card = await _cards.GetAsync(publicId);

            return Ok(detail);
        }, "The job could not be loaded.");

    [HttpPost("price")]
    public Task<IActionResult> Price([FromBody] SaveServiceInvoiceDto? dto) =>
        Run(async () => Ok(await _repository.PriceAsync(Closing(dto), false)), "The job could not be priced.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveServiceInvoiceDto? dto) =>
        Save("Add", async userId => await _repository.PostAsync(Closing(dto), false, userId), "The job could not be closed.");
}


[ApiController]
[Route("api/service-operations/service-billing/service-returns")]
public class ServiceReturnsController
    : WsControllerBase
{
    private readonly IServiceInvoicesRepository _repository;

    public ServiceReturnsController(IServiceInvoicesRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<ServiceReturnsController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/service-returns";

    protected override string PageName => "Service Returns";

    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetReturnsAsync()), "Service returns could not be loaded.");

    // Posted invoices to pick
    [HttpGet("invoices")]
    public Task<IActionResult> GetInvoices() =>
        Run(async () => Ok(await _repository.GetReturnableAsync()), "The invoices could not be loaded.");

    // The invoice that is being returned
    [HttpGet("invoice/{publicId:guid}")]
    public Task<IActionResult> GetInvoice(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The service invoice could not be loaded.");

    // The number a new return would get
    [HttpGet("next-no")]
    public Task<IActionResult> GetNextNo([FromQuery] long branchId, [FromQuery] string? date) =>
        Run(async () => Ok(new { ReturnNo = await _repository.PeekReturnNoAsync(branchId, date) }), "The return number could not be loaded.");

    // The journal the return of the invoice posts (read only)
    [HttpGet("invoice/{publicId:guid}/journal")]
    public Task<IActionResult> GetJournal(Guid publicId, [FromQuery] bool cancelReceipt = false) =>
        Run(async () => Ok(await _repository.GetReturnJournalAsync(publicId, cancelReceipt)), "The journal of the return could not be loaded.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("ServiceReturns");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetReturnAsync(publicId)), "The service return could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] PostServiceReturnDto? dto) =>
        Save("Add", userId => _repository.PostReturnAsync(dto ?? new PostServiceReturnDto(), userId), "The service return could not be posted.");
}


[ApiController]
[Route("api/service-operations/service-billing/free-service-claims")]
public class FreeServiceClaimsController
    : WsControllerBase
{
    private readonly IFreeServiceClaimsRepository _repository;

    public FreeServiceClaimsController(IFreeServiceClaimsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<FreeServiceClaimsController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/free-service-claims";

    protected override string PageName => "Free Service Claims";

    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetAllAsync()), "Claims could not be loaded.");

    [HttpGet("lookups")]
    public Task<IActionResult> GetLookups() =>
        Run(async () => Ok(await _repository.GetLookupsAsync()), "The claim lists could not be loaded.");

    // the number the next claim of the brand gets on the date
    [HttpGet("next-no/{brandId:long}")]
    public Task<IActionResult> GetNextNo(long brandId, [FromQuery] string? date) =>
        Run(async () => Ok(new { ClaimNo = await _repository.NextClaimNoAsync(brandId, date) }), "The claim number could not be read.");

    [HttpGet("lines/{brandId:long}")]
    public Task<IActionResult> GetLines(long brandId) =>
        Run(async () => Ok(await _repository.GetOpenLinesAsync(brandId)), "The free services could not be loaded.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("FreeServiceClaims");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The claim could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveFreeServiceClaimDto? dto) =>
        Save("Add", userId => _repository.CreateAsync(dto ?? new SaveFreeServiceClaimDto(), userId), "The claim could not be saved.");

    [HttpPut("{publicId:guid}/settle")]
    public Task<IActionResult> Settle(Guid publicId, [FromBody] SettleFreeServiceClaimDto? dto) =>
        Save("Update", userId => _repository.SettleAsync(publicId, dto ?? new SettleFreeServiceClaimDto(), userId), "The claim could not be settled.");

    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId) =>
        Save("Update", userId => _repository.CancelAsync(publicId, userId), "The claim could not be cancelled.");
}
