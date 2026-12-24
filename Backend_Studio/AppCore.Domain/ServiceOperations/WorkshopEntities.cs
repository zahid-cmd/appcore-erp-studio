//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Operations : the workshop (ServiceOperations_Workshop_
// Engine.sql; hand-written pages, no Code Sync).
//
// WorkshopBays            BAY-0001 : a work bay of a service center
// WorkshopTechnicians     TEC-0001 : an employee who works on job
//                         cards
// WorkshopChecklistItems  CHK-0001 : checked when a bike comes in
// WorkshopConfiguration   one row : the workshop switches
// JobCards                JC-000001 : a bike taken in for work.
//                         Open -> Assigned -> In Progress ->
//                         Waiting Parts -> Work Done -> Ready;
//                         Cancelled. (Invoiced / Delivered come
//                         with Service Invoices.) The stages go
//                         strictly in this order (2026-11-17).
// JobCardTechnicians      the technicians a card is assigned to
//                         (ServiceOperations_JobCard_Stages.sql)
// JobCardComplaints       what the customer says
// JobCardServices         the labour lines
// JobCardParts            the parts the job needs (a list only)
// JobCardWorkEntries      a technician on the job, with time stamps
// JobCardChecklist        the check-in checklist as filled
// JobCardStatusHistory    every status change
//===============================================================

public class WorkshopBays
{
    public long WorkshopBayId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public long BranchId { get; set; }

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

public class WorkshopTechnicians
{
    public long WorkshopTechnicianId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    // An employee (Human Resource)
    public long EmployeeId { get; set; }

    // The service center the technician works at
    public long BranchId { get; set; }

    // e.g. Engine, Electrical, General
    public string Skill { get; set; } = string.Empty;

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

public class WorkshopChecklistItems
{
    public long WorkshopChecklistItemId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public int SortOrder { get; set; }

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

public class WorkshopConfiguration
{
    public long WorkshopConfigurationId { get; set; }

    // A job card cannot be saved without the km reading
    public bool RequireKm { get; set; } = true;

    // Every checklist item must be marked before work starts
    public bool RequireChecklist { get; set; }

    // Work cannot start without an approved estimate
    public bool RequireEstimate { get; set; }

    // Parts can be issued to a job card without a requisition
    public bool IssueWithoutRequisition { get; set; } = true;

    // Parts Issue To Multiple Job Cards : one MIS slip can carry
    // the parts of several job cards (off : one job card a slip)
    public bool IssueToMultipleJobs { get; set; }

    // Bulk Parts Issue Per Job : picking a job card on a slip puts
    // all its waiting parts on it (off : the store keeper adds the
    // parts one by one - job card, part, quantity)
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

    // The customized service that is the Estimate Charge (null :
    // estimates are free)
    public long? EstimateChargeServiceId { get; set; }

    // The Estimate Charge, set here (owner 2026-12-18 : a customized
    // service has a brand and a built name, it does not fit a charge
    // that is one for every bike). Amount 0 : estimates are free.
    // With an amount the service above is not used.
    // Switch "Estimate Charges Required in Estimate" (owner
    // 2026-12-18). Off : estimates are free, the name, amount and
    // ledger below are kept for when it is switched on again.
    public bool EstimateChargeRequired { get; set; }

    public string EstimateChargeName { get; set; } = string.Empty;

    public decimal EstimateChargeAmount { get; set; }

    public string EstimateChargeIncomeLedgerCode { get; set; } = string.Empty;

    // Picking a diagnosis on an estimate puts its labour and parts
    // on the estimate
    public bool DiagnosisSuggests { get; set; }

    // Service Cafe : the most a Cafe Sale may take off for a
    // customer with a Customer Profile (owner 2026-12-22)
    public decimal CafeMaxDiscountPercent { get; set; } = 10m;

    // Service Cafe : the unit cost of a Purchase - Cafe may hold
    // paisa (2 decimals). OFF : whole taka (owner 2026-12-23)
    public bool CafeCostFraction { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

public class JobCards
{
    public long JobCardId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // JC-000001
    public string JobCardNo { get; set; } = string.Empty;

    public DateOnly JobDate { get; set; }

    public DateTime CheckInAt { get; set; }

    public long BranchId { get; set; }

    // The bike : a Service Vehicle, or null for a bike typed on the
    // job card (not sold by us)
    public long? ServiceVehicleId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    // Product Sub Category of a Motor Bikes category (null : typed)
    public long? ModelId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public long? BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public int? KmReading { get; set; }

    // '' / Empty / Quarter / Half / Three Quarter / Full
    public string FuelLevel { get; set; } = string.Empty;

    // General Service / Schedule Free Service / Schedule Paid
    // Service / Membership Service / Warranty Service / Rework /
    // Internal (owner 2026-12-05)
    public string JobType { get; set; } = "General Service";

    // The schedule position a Free / Paid Service takes
    public long? ServiceVehicleScheduleId { get; set; }

    // Special Service (owner 2026-12-11) : the Customized Service
    // (Master Service ...) the job is opened for. Its charge goes on
    // the job by itself; no scheduled or General Service with it.
    public long? SpecialCustomizedServiceId { get; set; }

    public long? ServiceEnquiryId { get; set; }

    // The service advisor : an employee (Human Resource)
    public long? AdvisorEmployeeId { get; set; }

    // Assignment (stage 2) : the service engineer (an employee),
    // the bay, when and by whom. The technicians :
    // JobCardTechnicians.
    public long? ServiceEngineerEmployeeId { get; set; }

    public long? WorkshopBayId { get; set; }

    public DateTime? AssignedAt { get; set; }

    public long? AssignedBy { get; set; }

    // The dates of the steps (owner 2026-12-11) : the day of the
    // assignment (it follows the job card date, changeable), the day
    // of the requirement (it follows the assign date) and the date
    // and time the work was done, as given on Work Done. The clock
    // times (AssignedAt, WorkStartedAt, WorkDoneAt) stay for the
    // time of the technician.
    public DateOnly? AssignDate { get; set; }

    public DateOnly? RequirementDate { get; set; }

    public DateTime? WorkDoneOn { get; set; }

    // The work of the job (owner 2026-12-05). It starts with the
    // assignment when the technician is free, else when the earlier
    // job of the technician is marked Work Done; it ends when this
    // job is marked Work Done (the technician and the bay are free
    // again - Job Closing comes later, with the customer).
    public DateTime? WorkStartedAt { get; set; }

    public DateTime? WorkDoneAt { get; set; }

    // Reopen Work (owner 2026-12-06) : how many times the work was
    // taken back from Work Done for rework, before the job was closed
    public int ReworkCount { get; set; }

    // No Parts Required (owner 2026-12-08) : told on Assign Job Card
    // (on by itself for a free service). The Start of such a job
    // takes it straight to In Progress : nothing is allocated or
    // issued for it (Job Card Requirements is not needed).
    public bool NoPartsRequired { get; set; }

    // The Assignment page (2026-11-18) : the foreman / supervisor
    // and the technician (one, an employee for now), the standard
    // time of the picked services and the time allowed for the job
    // (minutes). The expected delivery : PromisedAt.
    public long? SupervisorEmployeeId { get; set; }

    public long? TechnicianEmployeeId { get; set; }

    public int StandardMinutes { get; set; }

    public int AllowedMinutes { get; set; }

    // Opening : the two tokens the customer gets (not on an
    // Internal job). The serial runs by service center and day :
    // Welcome Drink "W-017", Delivery "D-017-4821" (the last four
    // digits are a check code, asked for when the bike leaves).
    public int TokenSerial { get; set; }

    public string WelcomeTokenNo { get; set; } = string.Empty;

    public string DeliveryTokenNo { get; set; } = string.Empty;

    // The bike at the opening : when it was bought, and when it was
    // serviced last. A bike sold by us : from the records; a bike of
    // another showroom : asked from the customer (a new bike, never
    // serviced : the purchase date only).
    public DateOnly? PurchaseDate { get; set; }

    public DateOnly? LastServiceDate { get; set; }

    // A bike of another showroom, first time here : which service
    // that last one was (owner 2026-12-05). null : not told; 0 :
    // General Service; 1.. : that scheduled service of the brand's
    // Service Policy. The text as it was shown.
    public int? LastServiceTakenNo { get; set; }

    public string LastServiceTaken { get; set; } = string.Empty;

    // What the engineer finds the bike needs
    public string BasicRequirement { get; set; } = string.Empty;

    public DateTime? PromisedAt { get; set; }

    public bool PickupDrop { get; set; }

    // Open / Assigned / In Progress / Waiting Parts / Work Done / Ready /
    // Invoiced / Delivered / Cancelled
    public string Status { get; set; } = "Open";

    public DateTime StatusDate { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public decimal LabourTotal { get; set; }

    public decimal PartsTotal { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

public class JobCardComplaints
{
    public long JobCardComplaintId { get; set; }

    public long JobCardId { get; set; }

    public int LineNo { get; set; }

    public string Complaint { get; set; } = string.Empty;

    // Job Closing : '' (not marked) / Solved / Needs Further Work /
    // Not Done, with a note
    public string Result { get; set; } = string.Empty;

    public string ResultNote { get; set; } = string.Empty;
}

// What the opening desk sees on the bike (the observations of
// Workshop Configuration), each with a note
public class JobCardObservations
{
    public long JobCardObservationId { get; set; }

    public long JobCardId { get; set; }

    public int LineNo { get; set; }

    public long? WorkshopObservationId { get; set; }

    public string Observation { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    // Job Closing : '' (not marked) / Solved / Needs Further Work /
    // Not Done, with a note
    public string Result { get; set; } = string.Empty;

    public string ResultNote { get; set; } = string.Empty;
}

// A bike we do not sell (another brand, model or colour), added
// from the New Job page : a brand of Brand Management, a typed
// model, a colour of Color Management. Not a product : no code,
// no ledger, no stock - only the Motor Bike list of the job card.
public class WorkshopServiceBikes
{
    public long WorkshopServiceBikeId { get; set; }

    public long BrandManagementId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public long ColorManagementId { get; set; }

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}

public class JobCardServices
{
    public long JobCardServiceId { get; set; }

    public long JobCardId { get; set; }

    public int LineNo { get; set; }

    // Scheduled / LaborChart / Customized / Membership / Other
    public string ItemKind { get; set; } = "Other";

    public long? ItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public decimal Quantity { get; set; } = 1;

    // The customer charge (a free scheduled service : 0)
    public decimal Rate { get; set; }

    public decimal Amount { get; set; }

    // A free scheduled service : its charge is waived
    public bool IsFree { get; set; }

    public string Note { get; set; } = string.Empty;
}

public class JobCardParts
{
    public long JobCardPartId { get; set; }

    public long JobCardId { get; set; }

    public int LineNo { get; set; }

    // SparePart / Accessory / Other
    public string ItemKind { get; set; } = "Other";

    public long? ItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public decimal Quantity { get; set; } = 1;

    // The price at the time (an estimate)
    public decimal Rate { get; set; }

    public decimal Amount { get; set; }

    public string Note { get; set; } = string.Empty;
}

public class JobCardWorkEntries
{
    public long JobCardWorkEntryId { get; set; }

    public long JobCardId { get; set; }

    public long WorkshopTechnicianId { get; set; }

    public long? WorkshopBayId { get; set; }

    public string WorkNote { get; set; } = string.Empty;

    public DateTime StartAt { get; set; }

    // null : still working
    public DateTime? EndAt { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}

// A technician the job card is assigned to (the first : the lead)
public class JobCardTechnicians
{
    public long JobCardTechnicianId { get; set; }

    public long JobCardId { get; set; }

    public int LineNo { get; set; }

    public long WorkshopTechnicianId { get; set; }
}

public class JobCardChecklist
{
    public long JobCardChecklistId { get; set; }

    public long JobCardId { get; set; }

    public long WorkshopChecklistItemId { get; set; }

    public int LineNo { get; set; }

    public string ItemName { get; set; } = string.Empty;

    // '' (not marked) / OK / Not OK / N/A
    public string Result { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;
}

public class JobCardStatusHistory
{
    public long JobCardStatusHistoryId { get; set; }

    public long JobCardId { get; set; }

    public string Status { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    public long ChangedBy { get; set; }

    public DateTime ChangedAt { get; set; }
}
