//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.EnquiryManagement.EnquiryProfiles;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations;


//===============================================================
// Service Operations, the workshop : what the pages send and get
// (Workshop Configuration, Job Cards). Days are yyyy-MM-dd; times
// are UTC date-times.
//===============================================================

public class WsLookupDto
{
    public long Id { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public long BranchId { get; set; }

    // Employees of the workshop lists : the designation, shown with
    // the name on Assign Job Card (owner 2026-12-08); '' otherwise
    public string Note { get; set; } = string.Empty;

    // Employees : the workshop roles ticked on the employee's
    // designation (owner 2026-12-08). Assign Job Card fills its
    // three boxes by them.
    public bool CanEngineer { get; set; }

    public bool CanSupervisor { get; set; }

    public bool CanTechnician { get; set; }
}

public class WsReasonDto
{
    public string Reason { get; set; } = string.Empty;
}


//===============================================================
// Workshop Configuration
//===============================================================

public class WorkshopBayDto
{
    public long WorkshopBayId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}

// Bays made in one go : "Service Bay 4", "Service Bay 5" ... after the highest
// bay number of the service center
public class WorkshopBaysCreateDto
{
    // 1 .. 50 bays, in the order they were added on the page
    public List<WorkshopBayNewDto> Bays { get; set; } = new();
}

public class WorkshopBayNewDto
{
    public long BranchId { get; set; }

    public string Remarks { get; set; } = string.Empty;
}

public class WorkshopTechnicianDto
{
    public long WorkshopTechnicianId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public long EmployeeId { get; set; }

    public string EmployeeCode { get; set; } = string.Empty;

    public string EmployeeName { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string Skill { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}

public class WorkshopChecklistItemDto
{
    public long WorkshopChecklistItemId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public int SortOrder { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}

public class WorkshopSwitchesDto
{
    public bool RequireKm { get; set; } = true;

    public bool RequireChecklist { get; set; }

    // A job card is made from an estimate only (not for Free
    // Service / Warranty / Rework / Internal jobs)
    public bool RequireEstimate { get; set; }

    // The customized service that is the Estimate Charge (null :
    // estimates are free)
    public long? EstimateChargeServiceId { get; set; }

    // The Estimate Charge set on the page (owner 2026-12-18) : its
    // name, its amount (0 : estimates are free) and its income
    // ledger. With an amount the service above is not used.
    // Switch "Estimate Charges Required in Estimate" : off, estimates
    // are free
    public bool EstimateChargeRequired { get; set; }

    public string EstimateChargeName { get; set; } = string.Empty;

    public decimal EstimateChargeAmount { get; set; }

    public string EstimateChargeIncomeLedgerCode { get; set; } = string.Empty;

    // Parts can be issued to a job card without a requisition
    public bool IssueWithoutRequisition { get; set; } = true;

    // Parts Issue To Multiple Job Cards : one MIS slip, several
    // job cards
    public bool IssueToMultipleJobs { get; set; }

    // Bulk Parts Issue Per Job : a picked job card brings all its
    // waiting parts (off : part by part)
    public bool IssueBulkPerJob { get; set; }

    // A service invoice can be posted with a due (by a user with
    // the page action Credit Sale)
    public bool AllowCreditInvoice { get; set; }

    // A bill that carries a membership discount can take an item
    // discount on top (owner 2026-12-09). Off : it cannot - the card
    // holder gets what his card gives.
    public bool ItemDiscountForMembers { get; set; }

    // The printed service invoice shows VAT (owner 2026-12-10) : the
    // columns Value excl. VAT / VAT % / VAT and "Includes VAT". Off :
    // they are left out of the print. Print only : the calculation
    // and the journal are not touched.
    public bool ShowVatOnInvoicePrint { get; set; } = true;

    // Picking a diagnosis on an estimate puts its labour and parts
    // on the estimate
    public bool DiagnosisSuggests { get; set; }

    // Service Cafe : Cafe Sale Max Discount % (0 - 100). Left out
    // of a save (null) : the value stays as it is.
    public decimal? CafeMaxDiscountPercent { get; set; }

    // Service Cafe : Purchase - Cafe unit cost with paisa. Left out
    // of a save (null) : it stays as it is.
    public bool? CafeCostFraction { get; set; }
}

// The whole page in one call
public class WorkshopSetupDto
{
    public List<WorkshopBayDto> Bays { get; set; } = new();

    public List<WorkshopTechnicianDto> Technicians { get; set; } = new();

    public List<WorkshopChecklistItemDto> ChecklistItems { get; set; } = new();

    public WorkshopSwitchesDto Switches { get; set; } = new();

    // Customized services (Service Setup) : one of them is picked
    // as the Estimate Charge. Name carries the rate.
    public List<WsLookupDto> ChargeServices { get; set; } = new();

    // The income ledgers (Account Class with Statement Type Income) :
    // one is picked for the Estimate Charge. Code : the ledger code.
    public List<WsLookupDto> ChargeLedgers { get; set; } = new();

    public List<WsLookupDto> Branches { get; set; } = new();

    // Active employees (a technician is one of them)
    public List<WsLookupDto> Employees { get; set; } = new();

    // The code the next new record gets (shown on the add form)
    public string NextBayCode { get; set; } = string.Empty;

    public string NextTechnicianCode { get; set; } = string.Empty;

    public string NextChecklistCode { get; set; } = string.Empty;
}


//===============================================================
// Job Cards
//===============================================================

public class JobCardComplaintDto
{
    public string Complaint { get; set; } = string.Empty;
}

// An observation of the opening desk
public class JobCardObservationDto
{
    public long? WorkshopObservationId { get; set; }

    public string Observation { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;
}

public class JobCardServiceDto
{
    public long JobCardServiceId { get; set; }

    // Scheduled / LaborChart / Customized / Membership / Other
    public string ItemKind { get; set; } = "Other";

    public long? ItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public decimal Quantity { get; set; } = 1;

    public decimal Rate { get; set; }

    public decimal Amount { get; set; }

    public bool IsFree { get; set; }

    public string Note { get; set; } = string.Empty;
}

public class JobCardPartDto
{
    public long JobCardPartId { get; set; }

    // SparePart / Accessory / Other
    public string ItemKind { get; set; } = "Other";

    public long? ItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public decimal Quantity { get; set; } = 1;

    public decimal Rate { get; set; }

    public decimal Amount { get; set; }

    public string Note { get; set; } = string.Empty;

    // Issued to the job, less what came back (the job card page shows
    // it before Work Done, owner 2026-12-06)
    public decimal Issued { get; set; }

    // What came back by Parts Returns (owner 2026-12-09)
    public decimal Returned { get; set; }
}

public class JobCardWorkEntryDto
{
    public long JobCardWorkEntryId { get; set; }

    public long WorkshopTechnicianId { get; set; }

    public string TechnicianName { get; set; } = string.Empty;

    public long? WorkshopBayId { get; set; }

    public string BayName { get; set; } = string.Empty;

    public string WorkNote { get; set; } = string.Empty;

    public DateTime StartAt { get; set; }

    // null : still working
    public DateTime? EndAt { get; set; }

    // Whole minutes worked (to now while still working)
    public int Minutes { get; set; }
}

public class JobCardChecklistDto
{
    public long WorkshopChecklistItemId { get; set; }

    public string ItemName { get; set; } = string.Empty;

    // '' (not marked) / OK / Not OK / N/A
    public string Result { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;
}

public class JobCardStatusDto
{
    public string Status { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    public string ChangedByName { get; set; } = string.Empty;

    // the moment the step was entered in the system
    public DateTime ChangedAt { get; set; }

    // The date of the document behind the step (owner 2026-12-11) :
    // the job card, the parts issue or return, the bill, the
    // delivery. '' : the step has no document of its own.
    public string DocumentDay { get; set; } = string.Empty;
}

// A job card : the list gets the head only, one card gets it all
public class JobCardDto
{
    public long JobCardId { get; set; }

    public Guid PublicId { get; set; }

    public string JobCardNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string JobDate { get; set; } = string.Empty;

    public DateTime CheckInAt { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long? ServiceVehicleId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public long? ModelId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public long? BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public int? KmReading { get; set; }

    public string FuelLevel { get; set; } = string.Empty;

    public string JobType { get; set; } = string.Empty;

    public long? ServiceVehicleScheduleId { get; set; }

    // Special Service (owner 2026-12-11) : the Customized Service
    // (Master Service ...) the job is opened for. Its charge goes on
    // the job by itself; no scheduled or General Service with it.
    public long? SpecialCustomizedServiceId { get; set; }

    // "2nd Free Service" ('' : none)
    public string ScheduleName { get; set; } = string.Empty;

    // The Scheduled Service of it : its service charge is put on
    // the job by Job Card Opening and stays (owner 2026-12-06)
    public long? ScheduleItemId { get; set; }

    // The membership free service claimed by the card (owner
    // 2026-11-30); Convert : it pays the paid scheduled service
    public bool MembershipClaim { get; set; }

    public bool MembershipConvert { get; set; }

    // "MC-01-002-00001 · free service 2" ('' : none)
    public string MembershipText { get; set; } = string.Empty;

    // The Service Campaign the bike falls under on the job date
    // (owner 2026-12-11); null : none
    public JobCardCampaignDto? Campaign { get; set; }

    // The checklist of the job's own Customized Service (General /
    // Special Service) : printed on the job card for the technician
    public string ServiceChecklistName { get; set; } = string.Empty;

    public List<JobCardCampaignWorkDto> ServiceWorks { get; set; } = new();

    public long? ServiceEnquiryId { get; set; }

    public string EnquiryNo { get; set; } = string.Empty;

    public long? AdvisorEmployeeId { get; set; }

    public string AdvisorName { get; set; } = string.Empty;

    public string BasicRequirement { get; set; } = string.Empty;

    public DateTime? PromisedAt { get; set; }

    public bool PickupDrop { get; set; }

    public string Status { get; set; } = string.Empty;

    public DateTime StatusDate { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public decimal LabourTotal { get; set; }

    public decimal PartsTotal { get; set; }

    public string Remarks { get; set; } = string.Empty;

    // Technicians working on it now (the list)
    public string WorkingNow { get; set; } = string.Empty;

    // The job waits (owner 2026-11-19) : its technician has an
    // earlier job that is not done - the no of that job ("" : it
    // does not wait). A mark only : the status stays as it is.
    public string WaitingBehind { get; set; } = string.Empty;

    // The lines may still be changed (Open / In Progress / Waiting
    // Parts)
    public bool CanEdit { get; set; }

    // The statuses it can go to from here
    public List<string> NextStatuses { get; set; } = new();

    // The stage the card has reached : 1 Opening, 2 Assignment,
    // 3 Work, 4 Closing, 5 Billing, 6 Delivery (0 : cancelled)
    public int StageNo { get; set; }

    // Assignment : the service engineer, the bay, the technicians
    // (the first : the lead)
    public long? ServiceEngineerEmployeeId { get; set; }

    public string ServiceEngineerName { get; set; } = string.Empty;

    public long? WorkshopBayId { get; set; }

    public string BayName { get; set; } = string.Empty;

    public DateTime? AssignedAt { get; set; }

    // the dates of the steps (yyyy-MM-dd; '' : not given yet)
    public string AssignDate { get; set; } = string.Empty;

    public string RequirementDate { get; set; } = string.Empty;

    // the date and time the work was done, as given on Work Done
    public DateTime? WorkDoneOn { get; set; }

    public List<JobCardTechnicianDto> Technicians { get; set; } = new();

    public string TechnicianNames { get; set; } = string.Empty;

    // The Assignment page : the foreman / supervisor, the technician
    // (an employee), the standard and the allowed time (minutes)
    public long? SupervisorEmployeeId { get; set; }

    public string SupervisorName { get; set; } = string.Empty;

    public long? TechnicianEmployeeId { get; set; }

    public string TechnicianName { get; set; } = string.Empty;

    public int StandardMinutes { get; set; }

    public int AllowedMinutes { get; set; }

    // The work of the job : started (null : it waits behind the
    // earlier job of its technician), marked Work Done, and the
    // minutes it took (to now while it is not done; null : not
    // started)
    public DateTime? WorkStartedAt { get; set; }

    public DateTime? WorkDoneAt { get; set; }

    public int? WorkMinutes { get; set; }

    // It can be marked Work Done (started, not done yet)
    public bool CanWorkDone { get; set; }

    // The Start (owner 2026-12-08). WaitingToStart : assigned, its
    // work not started yet. StartBlock : why it cannot start now
    // (its technician or its bay is on another job); '' : it can.
    // StartNote : told once, after an assignment whose start was
    // refused.
    public bool WaitingToStart { get; set; }

    public string StartBlock { get; set; } = string.Empty;

    public string StartNote { get; set; } = string.Empty;

    public bool NoPartsRequired { get; set; }

    // Reopen Work : the reworks so far, and it can be reopened (it
    // is Work Done, not closed yet)
    public int ReworkCount { get; set; }

    public bool CanReopenWork { get; set; }

    // It can be assigned / assigned again (Open ... Waiting Parts)
    public bool CanAssign { get; set; }

    // Job Card Requirements : its parts and service charges can be
    // allocated (Assigned, Allocated)
    public bool CanAllocate { get; set; }

    // Work, parts and outsourcing can go on (assigned, not done)
    public bool CanWorkOn { get; set; }

    // The tokens given at the opening ('' : none, an Internal job)
    public string WelcomeTokenNo { get; set; } = string.Empty;

    public string DeliveryTokenNo { get; set; } = string.Empty;

    // yyyy-MM-dd ('' : not known)
    public string PurchaseDate { get; set; } = string.Empty;

    public string LastServiceDate { get; set; } = string.Empty;

    // An outside bike : which service the last one was ('' : not told)
    public int? LastServiceTakenNo { get; set; }

    public string LastServiceTaken { get; set; } = string.Empty;

    public List<JobCardObservationDto> Observations { get; set; } = new();

    // Its live estimate : "EST-000001 v2" ('' : none), Draft / Sent
    // / Approved
    public string EstimateNo { get; set; } = string.Empty;

    public string EstimateStatus { get; set; } = string.Empty;

    public Guid? EstimatePublicId { get; set; }

    // The estimate is approved : the labour and part lines follow
    // it and cannot be changed on the job card
    public bool LinesLocked { get; set; }

    public List<JobCardComplaintDto> Complaints { get; set; } = new();

    public List<JobCardServiceDto> Services { get; set; } = new();

    public List<JobCardPartDto> Parts { get; set; } = new();

    public List<JobCardWorkEntryDto> WorkEntries { get; set; } = new();

    public List<JobCardChecklistDto> Checklist { get; set; } = new();

    public List<JobCardStatusDto> StatusHistory { get; set; } = new();
}

public class SaveJobCardDto
{
    // A service only bike was picked (New Job page) : its brand,
    // model and colour go on the card
    public long? ServiceBikeId { get; set; }

    // yyyy-MM-dd
    public string JobDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    // A Service Vehicle : the bike is read from it. null : the bike
    // is typed (a bike not sold by us)
    public long? ServiceVehicleId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public long? ModelId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public int? KmReading { get; set; }

    public string FuelLevel { get; set; } = string.Empty;

    public string JobType { get; set; } = string.Empty;

    public long? ServiceVehicleScheduleId { get; set; }

    // Special Service (owner 2026-12-11) : the Customized Service
    // (Master Service ...) the job is opened for. Its charge goes on
    // the job by itself; no scheduled or General Service with it.
    public long? SpecialCustomizedServiceId { get; set; }

    // Take the bike's membership free service (owner 2026-11-30);
    // Convert : it pays the paid scheduled service picked
    public bool MembershipClaim { get; set; }

    public bool MembershipConvert { get; set; }

    public long? ServiceEnquiryId { get; set; }

    public long? AdvisorEmployeeId { get; set; }

    public string BasicRequirement { get; set; } = string.Empty;

    public DateTime? PromisedAt { get; set; }

    public bool PickupDrop { get; set; }

    public string Remarks { get; set; } = string.Empty;

    // A new job card made from an estimate (null : not from one)
    public Guid? EstimatePublicId { get; set; }

    // The New Job page sends these (null : not sent, they stay as
    // they are). yyyy-MM-dd, '' : none.
    public string? PurchaseDate { get; set; }

    public string? LastServiceDate { get; set; }

    // A bike of another showroom, first time here : the service it
    // took last (0 : General Service; 1.. : that scheduled service
    // of the brand's policy; null : not told)
    public int? LastServiceTakenNo { get; set; }

    // ... and the scheduled service it takes on this first card,
    // picked from the preview (the SequenceNo of the policy). The
    // bike has no schedule row yet : it is made on save.
    public int? OutsideScheduleNo { get; set; }

    public List<JobCardObservationDto>? Observations { get; set; }

    public List<JobCardComplaintDto> Complaints { get; set; } = new();

    public List<JobCardServiceDto> Services { get; set; } = new();

    public List<JobCardPartDto> Parts { get; set; } = new();

    public List<JobCardChecklistDto> Checklist { get; set; } = new();
}

public class JobCardTechnicianDto
{
    public long WorkshopTechnicianId { get; set; }

    public string TechnicianName { get; set; } = string.Empty;

    public bool IsLead { get; set; }
}

// Job Card Assignment : the service engineer, the bay and the
// technicians (the first : the lead)
// Job Card Requirements : the parts and the service charges of a
// job (its projection)
public class SaveJobRequirementDto
{
    // The estimate the lines came from (it then carries the card)
    public Guid? EstimatePublicId { get; set; }

    public List<JobCardServiceDto> Services { get; set; } = new();

    public List<JobCardPartDto> Parts { get; set; } = new();

    public string Note { get; set; } = string.Empty;

    // The date of the requirement (yyyy-MM-dd; owner 2026-12-11) :
    // empty, the date the card has, else the assign date
    public string? RequirementDate { get; set; }
}

// Job Card Requirements : the discount each line is expected to
// take on the job bill (owner 2026-12-15); the lines come back in
// the order they were sent
public class JobRequirementProjectionDto
{
    public string CampaignNo { get; set; } = string.Empty;

    public string CampaignName { get; set; } = string.Empty;

    public string MembershipNo { get; set; } = string.Empty;

    public string MembershipCardName { get; set; } = string.Empty;

    public List<JobRequirementDiscountDto> Parts { get; set; } = new();

    public List<JobRequirementDiscountDto> Services { get; set; } = new();

    // The Estimate Charge the customer paid on the estimate of this
    // job : it comes off the bill only when the job is on the day of
    // the estimate (owner 2026-12-18). 0 : none comes off.
    public decimal EstimateChargeLess { get; set; }

    // "Estimate Charge paid on EST-..."
    public string EstimateChargeText { get; set; } = string.Empty;
}

public class JobRequirementDiscountDto
{
    public decimal Discount { get; set; }

    // Campaign / Member ('' : no discount)
    public string Source { get; set; } = string.Empty;

    public decimal Percent { get; set; }

    // the whole line is waived
    public bool IsFree { get; set; }
}

// Work Done : the date and time the work was done (null : now)
public class WorkDoneDto
{
    public DateTime? DoneAt { get; set; }
}

public class JobRequirementEstimateDto
{
    public Guid PublicId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    // The card was made from it / carries it already
    public bool Linked { get; set; }

    public decimal ChargeTotal { get; set; }

    public bool ChargeCollected { get; set; }

    public List<JobCardServiceDto> Services { get; set; } = new();

    public List<JobCardPartDto> Parts { get; set; } = new();
}

public class JobRequirementDto
{
    public JobCardDto Card { get; set; } = new();

    // The estimate of the job (switch Estimate Driven Job Card on);
    // null : none
    public JobRequirementEstimateDto? Estimate { get; set; }

    // Parts that are with the job now (issued less returned)
    public decimal IssuedQuantity { get; set; }

    // The same, part by part : such a part stays on the requirement
    public List<JobIssuedItemDto> IssuedItems { get; set; } = new();
}

public class JobIssuedItemDto
{
    public string ItemKind { get; set; } = string.Empty;

    public long ItemId { get; set; }

    public decimal Quantity { get; set; }
}

public class AssignJobCardDto
{
    public long? ServiceEngineerEmployeeId { get; set; }

    public long? WorkshopBayId { get; set; }

    public List<long> TechnicianIds { get; set; } = new();

    public string Note { get; set; } = string.Empty;

    // The Assignment page (true) : one technician (an employee), a
    // foreman / supervisor, the services with their standard time,
    // the allowed time and the expected delivery; the bay is not
    // required there
    public bool Simple { get; set; }

    public long? SupervisorEmployeeId { get; set; }

    public long? TechnicianEmployeeId { get; set; }

    public int StandardMinutes { get; set; }

    public int AllowedMinutes { get; set; }

    public DateTime? ExpectedAt { get; set; }

    // Assign Date (yyyy-MM-dd; owner 2026-12-11) : empty, the date
    // the card has, else the job card date
    public string? AssignDate { get; set; }

    // null : the services of the card stay
    public List<JobCardServiceDto>? Services { get; set; }

    // The Assignment page (owner 2026-12-08). The bay is required
    // there; Outside Bay : the job is done outside the bays (no bay).
    public bool OutsideBay { get; set; }

    // Start on Assignment : the work starts with the assignment when
    // the technician and the bay are free; else the job waits
    public bool StartNow { get; set; } = true;

    // No Parts Required : the Start takes the job to In Progress
    public bool NoPartsRequired { get; set; }
}

// A job that waits for its start (owner 2026-12-08) : the pop-up
// after Work Done, the Workshop Dashboard
public class JobCardStartDto
{
    public Guid PublicId { get; set; }

    public string JobCardNo { get; set; } = string.Empty;

    public string TokenNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string TechnicianName { get; set; } = string.Empty;

    // "Outside Bay" : no bay
    public string BayName { get; set; } = string.Empty;

    public DateTime? AssignedAt { get; set; }

    // '' : it can start now
    public string Block { get; set; } = string.Empty;

    // Change Bay in the pop-up (owner 2026-12-11) : the service
    // center of the job and the bay it holds (null : Outside Bay)
    public long BranchId { get; set; }

    public long? WorkshopBayId { get; set; }

    // the Assign Date of the job (yyyy-MM-dd)
    public string AssignDate { get; set; } = string.Empty;
}

// Change Bay : the bay a waiting job moves to (null : Outside Bay)
public class ChangeJobBayDto
{
    public long? WorkshopBayId { get; set; }
}

public class JobCardStartQueueDto
{
    // the waiting jobs, the oldest assignment first
    public List<JobCardStartDto> Jobs { get; set; } = new();

    // the bays : free, or the job that runs in it
    public List<WsTileDto> Bays { get; set; } = new();

    // Change Bay : the bays a waiting job can move to (Code : the
    // job that runs in it, '' : free)
    public List<WsLookupDto> BayOptions { get; set; } = new();
}

// The standard time of a service of the catalogue (Labor Chart,
// Customized Services)
public class ServiceMinutesDto
{
    public string Kind { get; set; } = string.Empty;

    public long Id { get; set; }

    public int Minutes { get; set; }
}

// What the user may do on the job cards (the page actions)
public class JobCardAccessDto
{
    // Opening : a new card (Add), changing it while Open (Update)
    public bool CanOpen { get; set; }

    public bool CanEditOpen { get; set; }

    // Assign Job Card
    public bool CanAssign { get; set; }

    // Job Card Work : the lines, the work and the statuses of an
    // assigned card
    public bool CanWork { get; set; }

    // Job Card Work Done : the foreman / supervisor takes the bike
    // back from the technician
    public bool CanWorkDone { get; set; }

    // Job Card Reopen Work
    public bool CanReopenWork { get; set; }
}

// The stages of a job card and who may act on them. A stage is
// a page action of Job Cards, given to roles in Activity
// Assignment; every desk is blocked from the other stages.
public static class JobCardStageRules
{
    public const string Open = "Open";

    public const string Assigned = "Assigned";

    public const string Allocated = "Allocated";

    public const string Cancelled = "Cancelled";

    // Job Card Requirements : Add / Update there
    public const string RequirementActivity = "Job Card Requirement";

    public const string RequirementRoute = "/service-operations/%/parts-requisitions";

    public const string AssignActivity = "Assign Job Card";

    public const string WorkActivity = "Job Card Work";

    // Work Done (owner 2026-12-05) : its own page action, for the
    // foreman / supervisor
    public const string WorkDoneActivity = "Job Card Work Done";

    // Reopen Work (owner 2026-12-06) : a job marked Work Done goes
    // back to work (rework) before it is closed
    public const string ReopenWorkActivity = "Job Card Reopen Work";

    // The desk pages : a waiting list each. A user of a desk page
    // has its stage without the page action on Job Cards :
    //   Job Card Opening      Add / Update there = opening
    //   Job Card Assignment   Add / Update there = Assign Job Card
    public const string OpeningRoute = "/service-operations/%/job-card-opening";

    public const string AssignmentRoute = "/service-operations/%/job-card-assignment";

    // Changing the card : the opening desk while it is Open, the
    // work desk afterwards
    public static string[] ToEdit(string status) =>
        status == Open ? new[] { "Update" } : new[] { WorkActivity };

    public static string[] ToChangeStatus(string current, string target) =>
        current == Assigned && target == Open ? new[] { AssignActivity }
        : current == Open || current == Cancelled ? new[] { "Update" }
        // the manager cancels an assigned job on Job Card Requirements
        : (current == Assigned || current == Allocated) && target == Cancelled ? new[] { WorkActivity, RequirementActivity }
        : new[] { WorkActivity };
}

public class JobCardStatusChangeDto
{
    public string Status { get; set; } = string.Empty;

    // Needed for Cancelled
    public string Note { get; set; } = string.Empty;
}

public class StartJobCardWorkDto
{
    public long WorkshopTechnicianId { get; set; }

    public long? WorkshopBayId { get; set; }

    public string WorkNote { get; set; } = string.Empty;
}

// A schedule position of a bike that is not taken yet
public class JobCardScheduleOptionDto
{
    public long ServiceVehicleScheduleId { get; set; }

    public long? ScheduledServiceId { get; set; }

    // Free / Paid
    public string ServiceType { get; set; } = string.Empty;

    public string ServiceName { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string DueDate { get; set; } = string.Empty;

    // yyyy-MM-dd : due + grace days; a FREE service lapses after it
    // (owner 2026-11-30 : compared with the membership free service)
    public string LastDate { get; set; } = string.Empty;

    // Due / Upcoming / Enquired / Missed / Out of warranty
    public string StatusText { get; set; } = string.Empty;

    public long? ServiceEnquiryId { get; set; }

    public string EnquiryNo { get; set; } = string.Empty;
}

// The Service Campaign a bike falls under on the job date (owner
// 2026-12-11) : shown on Job Card Opening and Job Card Closing, and
// its checklist is printed on the job card
public class JobCardCampaignDto
{
    public string OfferNo { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Period { get; set; } = string.Empty;

    public string FundedBy { get; set; } = string.Empty;

    // '' : a parts / lubricant discount campaign only
    public string FreeServiceName { get; set; } = string.Empty;

    public decimal FreeServiceCharge { get; set; }

    public string PartsText { get; set; } = string.Empty;

    // The works the campaign waives (the checklist of its free service)
    public List<JobCardCampaignWorkDto> Works { get; set; } = new();
}

public class JobCardCampaignWorkDto
{
    public long LaborChartId { get; set; }

    public string LaborCode { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Section { get; set; } = string.Empty;

    public int Minutes { get; set; }

    public decimal Charge { get; set; }
}

// The membership of a bike on Job Card Opening (owner 2026-11-30)
public class JobCardMembershipDto
{
    public long MembershipId { get; set; }

    public string MembershipNo { get; set; } = string.Empty;

    // Pending / Active / Suspended / Expired
    public string Status { get; set; } = string.Empty;

    public string CardName { get; set; } = string.Empty;

    public string CardDesign { get; set; } = string.Empty;

    public bool IsComplimentary { get; set; }

    // yyyy-MM-dd
    public string ExpiryDate { get; set; } = string.Empty;

    // The free services within the period
    public int TotalServices { get; set; }

    // The card's membership service ("Membership Services - Silver Card")
    public string ServiceName { get; set; } = string.Empty;

    // The free service can be claimed on the job date (or the card
    // holds it already)
    public bool Available { get; set; }

    // Why not ('' : available)
    public string Reason { get; set; } = string.Empty;

    // The service offered (or the next one); dates yyyy-MM-dd
    public int ServiceNo { get; set; }

    public string DueDate { get; set; } = string.Empty;

    public string FromDate { get; set; } = string.Empty;

    // Due + grace : it lapses after this day
    public string ToDate { get; set; } = string.Empty;

    // This job card holds the service already
    public bool IsHeld { get; set; }

    public bool IsConverted { get; set; }

    // Every free service of the membership, in order (owner
    // 2026-12-05 : the job card lists them all, like the schedule)
    public List<JobCardMembershipServiceDto> Services { get; set; } = new();
}


// One free service of the bike's membership, for the job card list
public class JobCardMembershipServiceDto
{
    public int ServiceNo { get; set; }

    // yyyy-MM-dd
    public string DueDate { get; set; } = string.Empty;

    public string FromDate { get; set; } = string.Empty;

    public string ToDate { get; set; } = string.Empty;

    // Taken / In Job / Available / Upcoming / Lapsed
    public string State { get; set; } = string.Empty;

    public string JobCardNo { get; set; } = string.Empty;
}


public class JobCardLastServiceOptionDto
{
    public long BrandManagementId { get; set; }

    // SequenceNo of the policy
    public int No { get; set; }

    // "2nd service - Free"
    public string Text { get; set; } = string.Empty;
}

// A bike found for a new job card : a Service Vehicle, or a bike of
// an earlier job card (ServiceVehicleId null)
public class JobCardBikeDto
{
    public long? ServiceVehicleId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public long? ModelId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public long? BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public int? LastKm { get; set; }

    public bool InWarranty { get; set; }

    // The last day of the warranty, yyyy-MM-dd ('' : none, or the
    // warranty km is passed). The New Job page tells the warranty
    // on the Job Card date by it, not on today (owner 2026-12-08).
    public string WarrantyUntil { get; set; } = string.Empty;

    // yyyy-MM-dd ('' : not sold by us)
    public string SaleDate { get; set; } = string.Empty;

    // A bike not sold by us, kept from its first job card
    public bool Outside { get; set; }

    // An open job card of the bike ('' : none)
    public string OpenJobCardNo { get; set; } = string.Empty;

    // yyyy-MM-dd : when the bike was bought and serviced last, as
    // far as the service center knows ('' : not known)
    public string PurchaseDate { get; set; } = string.Empty;

    public string LastServiceDate { get; set; } = string.Empty;

    // A customer of Customer Profiles the service center knows no
    // bike of yet : the row carries the customer only
    public bool CustomerOnly { get; set; }

    public List<JobCardScheduleOptionDto> Schedules { get; set; } = new();
}

// Every list of the job card form in one call
// A Motor Bike of Product Settings : one model in one colour
public class JobCardMotorBikeDto
{
    public long Id { get; set; }

    public string Code { get; set; } = string.Empty;

    // "<model> - <colour>"
    public string Name { get; set; } = string.Empty;

    // Product Sub Category (the model of the job card); 0 : a
    // service only bike
    public long ModelId { get; set; }

    public string ColorName { get; set; } = string.Empty;

    // A bike we do not sell, added from the New Job page (Id is
    // then the one of the workshop's own list) : its brand and model
    public bool ServiceOnly { get; set; }

    public long? BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;
}

// New Job page, Add of the Bike section : a bike we do not sell
public class SaveServiceBikeDto
{
    public long BrandManagementId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public long ColorManagementId { get; set; }
}

public class JobCardLookupsDto
{
    // yyyy-MM-dd (the business day)
    public string Today { get; set; } = string.Empty;

    public string NextJobCardNo { get; set; } = string.Empty;

    // Service center id : the number the next job card of today
    // gets there (a preview : nothing is reserved)
    public Dictionary<long, string> NextJobCardNos { get; set; } = new();

    // Service center id : the token serial the next job card of
    // today gets there (a service center not in it : 1)
    public Dictionary<long, int> NextTokens { get; set; } = new();

    public List<WsLookupDto> Branches { get; set; } = new();

    // Bike models with their brand
    public List<EnquiryModelOptionDto> Models { get; set; } = new();

    // Motor Bikes (Product Settings) : one model in one colour. The
    // New Job page picks the bike from it - the model and the colour
    // come from the picked one.
    public List<JobCardMotorBikeDto> MotorBikes { get; set; } = new();

    // Brand Management and Color Management (Add of the Bike section)
    public List<WsLookupDto> Brands { get; set; } = new();

    public List<WsLookupDto> Colors { get; set; } = new();

    // Scheduled Services (configured), Labor Chart, Customized and
    // Membership Services (active)
    public List<ServiceItemOptionDto> ServiceItems { get; set; } = new();

    // Active employees (the service advisor)
    public List<WsLookupDto> Employees { get; set; } = new();

    // Active technicians and bays (BranchId : their service center)
    public List<WsLookupDto> Technicians { get; set; } = new();

    public List<WsLookupDto> Bays { get; set; } = new();

    // The employees of the service center departments (the service
    // engineer of an assignment)
    public List<WsLookupDto> Engineers { get; set; } = new();

    // The Assignment page : the standard time of the services, and
    // who is busy - bay id / employee id : the job card that has it
    // (Assigned, In Progress or Waiting Parts)
    public List<ServiceMinutesDto> ServiceMinutes { get; set; } = new();

    // The Customized Services picked as General Service on the
    // Service Policies (owner 2026-12-11) : they come from Job Card
    // Opening only, Job Card Requirements does not offer them
    public List<long> GeneralServiceIds { get; set; } = new();

    public Dictionary<long, string> BusyBays { get; set; } = new();

    public Dictionary<long, string> BusyTechnicians { get; set; } = new();

    // The scheduled services of the Service Policies, by brand : the
    // box Last Service Taken of an outside bike (General Service is
    // added on the page)
    public List<JobCardLastServiceOptionDto> LastServices { get; set; } = new();

    // What the user may do (set by the controller)
    public JobCardAccessDto Access { get; set; } = new();

    // The active check-in checklist, in order
    public List<JobCardChecklistDto> Checklist { get; set; } = new();

    public WorkshopSwitchesDto Switches { get; set; } = new();

    public List<string> JobTypes { get; set; } = new();

    public List<string> FuelLevels { get; set; } = new();
}


// General Service Follow-up (Service Operations > Workshop
// Management, owner 2026-12-05) : one sold bike and the day its
// next general service is to be followed up. Days are yyyy-MM-dd.
public class GeneralServiceFollowUpDto
{
    public long ServiceVehicleId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string SaleDate { get; set; } = string.Empty;

    // The due date of the last scheduled service
    public string ScheduleEndDate { get; set; } = string.Empty;

    // The last general service taken after the schedule ('' : none)
    public string LastGeneralDate { get; set; } = string.Empty;

    public string LastJobCardNo { get; set; } = string.Empty;

    // A bike not sold by us
    public bool Outside { get; set; }

    // Last general service (or the schedule end) + the interval
    public string NextDate { get; set; } = string.Empty;

    // Sale date + the follow-up years
    public string FollowUpUntil { get; set; } = string.Empty;

    // "3 Months" / "90 Days"
    public string EveryText { get; set; } = string.Empty;

    // Overdue / Due / Upcoming
    public string Status { get; set; } = string.Empty;

    public int DaysLate { get; set; }
}
