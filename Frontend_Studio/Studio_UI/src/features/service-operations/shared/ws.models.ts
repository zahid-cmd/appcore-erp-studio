//===============================================================
// Service Operations, the workshop : models (Workshop
// Configuration, Job Cards). The API answers in camelCase; the
// service turns everything into this PascalCase. Days are
// yyyy-MM-dd; times are ISO date-times (UTC).
//===============================================================

export const WS_EMPTY_GUID =
    '00000000-0000-0000-0000-000000000000';

export interface WsLookup
{
    Id: number;
    Code: string;
    Name: string;
    BranchId: number;
    // employees : the designation ('' : not told)
    Note?: string;
    // employees : the workshop roles ticked on the designation
    CanEngineer?: boolean;
    CanSupervisor?: boolean;
    CanTechnician?: boolean;
}


//===============================================================
// Workshop Configuration
//===============================================================

export interface WorkshopBay
{
    WorkshopBayId: number;
    PublicId: string;
    Code: string;
    Name: string;
    BranchId: number;
    BranchName: string;
    Remarks: string;
    IsActive: boolean;
}

export interface WorkshopTechnician
{
    WorkshopTechnicianId: number;
    PublicId: string;
    Code: string;
    EmployeeId: number;
    EmployeeCode: string;
    EmployeeName: string;
    BranchId: number;
    BranchName: string;
    Skill: string;
    Remarks: string;
    IsActive: boolean;
}

export interface WorkshopChecklistItem
{
    WorkshopChecklistItemId: number;
    PublicId: string;
    Code: string;
    Name: string;
    SortOrder: number;
    Remarks: string;
    IsActive: boolean;
}

export interface WorkshopSwitches
{
    RequireKm: boolean;
    RequireChecklist: boolean;
    // A job card is made from an estimate only
    RequireEstimate: boolean;
    IssueWithoutRequisition: boolean;
    // Parts Issue To Multiple Job Cards : one MIS slip, several jobs
    IssueToMultipleJobs?: boolean;
    // Bulk Parts Issue Per Job : a picked job brings all its parts
    IssueBulkPerJob?: boolean;
    AllowCreditInvoice: boolean;
    // an item discount on top of a membership discount (2026-12-09)
    ItemDiscountForMembers?: boolean;
    // the service invoice print shows VAT (2026-12-10); print only
    ShowVatOnInvoicePrint?: boolean;

    // The customized service that is the Estimate Charge (null :
    // estimates are free)
    EstimateChargeServiceId: number | null;

    // The Estimate Charge set on the page (owner 2026-12-18) : name,
    // amount (0 : estimates are free) and income ledger
    // Switch "Estimate Charges Required in Estimate"
    EstimateChargeRequired?: boolean;
    EstimateChargeName?: string;
    EstimateChargeAmount?: number;
    EstimateChargeIncomeLedgerCode?: string;

    // Picking a diagnosis on an estimate puts its labour and parts
    // on the estimate
    DiagnosisSuggests?: boolean;
    CafeMaxDiscountPercent?: number | null;
    CafeCostFraction?: boolean | null;
}

// A problem seen on a bike or told by the customer
export interface WorkshopObservation
{
    // the default one (one only) : a new job card and a new estimate
    // start with it
    IsDefault?: boolean;
    WorkshopObservationId: number;
    PublicId: string;
    Code: string;
    Name: string;
    Remarks: string;
    IsActive: boolean;
}

// A labour or a part a diagnosis suggests
export interface WorkshopDiagnosisItem
{
    // Service / Part
    LineType: string;
    ItemKind: string;
    ItemId: number;
    ItemCode: string;
    ItemName: string;
    Quantity: number;
}

// What was found
export interface WorkshopDiagnosis
{
    WorkshopDiagnosisId: number;
    PublicId: string;
    Code: string;
    Name: string;

    // The observation it explains (null : any)
    WorkshopObservationId: number | null;
    ObservationName: string;
    Remarks: string;
    IsActive: boolean;
    Items: WorkshopDiagnosisItem[];
}

// Workshop Configuration : the tabs Observations and Diagnoses
export interface WorkshopDiagnosisSetup
{
    Observations: WorkshopObservation[];
    Diagnoses: WorkshopDiagnosis[];
    NextObservationCode: string;
    NextDiagnosisCode: string;
    ServiceItems: WsServiceItem[];
    Parts: WsPartOption[];
}

// The estimate form : the active lists
export interface EstimateObservationLists
{
    Observations: WorkshopObservation[];
    Diagnoses: WorkshopDiagnosis[];

    // Switch : a picked diagnosis puts its labour and parts on the
    // estimate
    Suggest: boolean;

    // The user has the page action Add Observation
    CanAdd: boolean;
}

// An observation of an estimate, with what was found
export interface ServiceEstimateObservation
{
    WorkshopObservationId: number | null;
    Observation: string;
    WorkshopDiagnosisId: number | null;
    Diagnosis: string;
    Note: string;
}

export interface WorkshopSetup
{
    Bays: WorkshopBay[];
    Technicians: WorkshopTechnician[];
    ChecklistItems: WorkshopChecklistItem[];
    Switches: WorkshopSwitches;

    // Customized services (Service Setup) : one is the Estimate Charge
    ChargeServices: WsLookup[];
    // The income ledgers : one is picked for the Estimate Charge
    ChargeLedgers?: WsLookup[];
    Branches: WsLookup[];
    Employees: WsLookup[];
    NextBayCode: string;
    NextTechnicianCode: string;
    NextChecklistCode: string;
}


//===============================================================
// Job Cards
//===============================================================

export interface JobCardComplaint
{
    Complaint: string;
}

export interface JobCardService
{
    JobCardServiceId?: number;
    // Scheduled / LaborChart / Customized / Membership / Other
    ItemKind: string;
    ItemId: number | null;
    ItemCode: string;
    ItemName: string;
    Quantity: number;
    Rate: number;
    Amount: number;
    IsFree: boolean;
    Note: string;
}

export interface JobCardPart
{
    JobCardPartId?: number;
    // SparePart / Accessory / Other
    ItemKind: string;
    ItemId: number | null;
    ItemCode: string;
    ItemName: string;
    Quantity: number;
    Rate: number;
    Amount: number;
    Note: string;
    // issued to the job, less what came back
    Issued?: number;
    // came back by Parts Returns (Issued is already less this)
    Returned?: number;
}

export interface JobCardWorkEntry
{
    JobCardWorkEntryId: number;
    WorkshopTechnicianId: number;
    TechnicianName: string;
    WorkshopBayId: number | null;
    BayName: string;
    WorkNote: string;
    StartAt: string;
    EndAt: string | null;
    Minutes: number;
}

export interface JobCardChecklistLine
{
    WorkshopChecklistItemId: number;
    ItemName: string;
    // '' / OK / Not OK / N/A
    Result: string;
    Note: string;
}

export interface JobCardStatusLine
{
    Status: string;
    Note: string;
    // the moment the step was entered in the system
    ChangedAt: string;
    // the date of the document behind the step ('' : none)
    DocumentDay?: string;
}

// An observation of the opening desk (null id : not of the list)
export interface JobCardObservation
{
    WorkshopObservationId: number | null;
    Observation: string;
    Note: string;
}

export interface JobCard
{
    // The Assignment page : the foreman / supervisor, the technician
    // (an employee), the standard and the allowed time (minutes)
    SupervisorEmployeeId?: number | null;
    SupervisorName?: string;
    TechnicianEmployeeId?: number | null;
    TechnicianName?: string;
    StandardMinutes?: number;
    AllowedMinutes?: number;
    JobCardId: number;
    PublicId: string;
    JobCardNo: string;
    JobDate: string;
    CheckInAt: string;
    BranchId: number;
    BranchName: string;
    ServiceVehicleId: number | null;
    ChassisNo: string;
    EngineNo: string;
    RegistrationNo: string;
    ModelId: number | null;
    ModelName: string;
    BrandManagementId: number | null;
    BrandName: string;
    ColorName: string;
    CustomerId: number | null;
    CustomerName: string;
    Mobile: string;
    KmReading: number | null;
    FuelLevel: string;
    JobType: string;
    ServiceVehicleScheduleId: number | null;
    // Special Service : the Customized Service of the job (2026-12-11)
    SpecialCustomizedServiceId?: number | null;
    ScheduleName: string;
    // the Scheduled Service of it : its charge stays on the job
    ScheduleItemId?: number | null;
    // The membership free service claimed (owner 2026-11-30)
    MembershipClaim?: boolean;
    MembershipConvert?: boolean;
    MembershipText?: string;
    // the Service Campaign of the bike on the job date, and the
    // checklist of the job's own Customized Service (2026-12-11)
    Campaign?: JobCardCampaign | null;
    ServiceChecklistName?: string;
    ServiceWorks?: JobCardCampaignWork[];
    ServiceEnquiryId: number | null;
    EnquiryNo: string;
    AdvisorEmployeeId: number | null;
    AdvisorName: string;
    BasicRequirement: string;
    PromisedAt: string | null;
    PickupDrop: boolean;
    Status: string;
    StatusDate: string;
    CancelReason: string;
    LabourTotal: number;
    PartsTotal: number;
    Remarks: string;
    WorkingNow: string;
    // the job waits : the earlier job of its technician ('' : no)
    WaitingBehind?: string;
    CanEdit: boolean;
    NextStatuses: string[];

    // The stage the card has reached : 1 Opening, 2 Assignment,
    // 3 Work, 4 Closing, 5 Billing, 6 Delivery (0 : cancelled)
    StageNo?: number;

    // Assignment : the service engineer, the bay, the technicians
    // (the first : the lead)
    ServiceEngineerEmployeeId?: number | null;
    ServiceEngineerName?: string;
    WorkshopBayId?: number | null;
    BayName?: string;
    AssignedAt?: string | null;

    // The tokens of the customer, given when the card is opened
    // (not for an internal job) : welcome drink, bike delivery
    // yyyy-MM-dd ('' : not known) : bought, serviced last
    PurchaseDate?: string;
    LastServiceDate?: string;
    // an outside bike : which service the last one was
    LastServiceTakenNo?: number | null;
    LastServiceTaken?: string;

    // What the opening desk saw on the bike
    Observations?: JobCardObservation[];

    WelcomeTokenNo?: string;
    DeliveryTokenNo?: string;
    Technicians?: JobCardTechnician[];
    TechnicianNames?: string;

    // The work of the job (owner 2026-12-05) : started (null : it
    // waits behind the earlier job of its technician), marked Work
    // Done, and the minutes it took (to now while it is not done)
    WorkStartedAt?: string | null;
    WorkDoneAt?: string | null;
    // the dates of the steps (2026-12-11) : yyyy-MM-dd
    AssignDate?: string;
    RequirementDate?: string;
    // the date and time the work was done, as given on Work Done
    WorkDoneOn?: string | null;
    WorkMinutes?: number | null;
    // it can be marked Work Done (started, not done yet)
    CanWorkDone?: boolean;
    // The Start (owner 2026-12-08). WaitingToStart : assigned, not
    // started yet. StartBlock : why it cannot start now ('' : it
    // can). StartNote : told once after an assignment whose start
    // was refused.
    WaitingToStart?: boolean;
    StartBlock?: string;
    StartNote?: string;
    NoPartsRequired?: boolean;
    // Reopen Work : the reworks so far; it can be reopened (Work
    // Done, not closed yet)
    ReworkCount?: number;
    CanReopenWork?: boolean;

    // It can be assigned (again); work, parts and outsourcing can
    // go on (assigned, not done)
    CanAssign?: boolean;
    CanWorkOn?: boolean;

    // Job Card Requirements : its parts and service charges can be
    // allocated (Assigned, Allocated)
    CanAllocate?: boolean;

    // The estimate the card was made from ('' : none). LinesLocked is
    // not used any more (always false)
    EstimateNo: string;
    EstimateStatus: string;
    EstimatePublicId: string | null;
    LinesLocked: boolean;

    Complaints: JobCardComplaint[];
    Services: JobCardService[];
    Parts: JobCardPart[];
    WorkEntries: JobCardWorkEntry[];
    Checklist: JobCardChecklistLine[];
    StatusHistory: JobCardStatusLine[];
}

export interface SaveJobCard
{
    // a bike we do not sell was picked (New Job page)
    ServiceBikeId?: number | null;
    // The New Job page sends these (null : not sent)
    PurchaseDate?: string | null;
    LastServiceDate?: string | null;
    // an outside bike, first time here : 0 General Service, 1.. that
    // scheduled service of the brand's policy, null not told
    LastServiceTakenNo?: number | null;
    // ... and the scheduled service of the preview it takes on this
    // first card (the policy's SequenceNo; null : none)
    OutsideScheduleNo?: number | null;
    Observations?: JobCardObservation[] | null;
    JobDate: string;
    BranchId: number;
    ServiceVehicleId: number | null;
    ChassisNo: string;
    EngineNo: string;
    RegistrationNo: string;
    ModelId: number | null;
    ModelName: string;
    BrandName: string;
    ColorName: string;
    CustomerId: number | null;
    CustomerName: string;
    Mobile: string;
    KmReading: number | null;
    FuelLevel: string;
    JobType: string;
    ServiceVehicleScheduleId: number | null;
    // Special Service : the Customized Service of the job (2026-12-11)
    SpecialCustomizedServiceId?: number | null;
    // Take the bike's membership free service; Convert : it pays the
    // paid scheduled service picked
    MembershipClaim: boolean;
    MembershipConvert: boolean;
    ServiceEnquiryId: number | null;
    AdvisorEmployeeId: number | null;
    BasicRequirement: string;
    PromisedAt: string | null;
    PickupDrop: boolean;
    Remarks: string;

    // A new job card made from an estimate (null : not from one)
    EstimatePublicId: string | null;
    Complaints: JobCardComplaint[];
    Services: JobCardService[];
    Parts: JobCardPart[];
    Checklist: JobCardChecklistLine[];
}

// The Service Campaign a bike falls under on the job date (owner
// 2026-12-11); OfferNo missing : none
export interface JobCardCampaign
{
    OfferNo: string;
    Name: string;
    Period: string;
    FundedBy: string;
    // '' : a parts / lubricant discount campaign only
    FreeServiceName: string;
    FreeServiceCharge: number;
    PartsText: string;
    Works: JobCardCampaignWork[];
}

export interface JobCardCampaignWork
{
    LaborChartId: number;
    LaborCode: string;
    Name: string;
    Section: string;
    Minutes: number;
    Charge: number;
}

// The bike's membership on Job Card Opening (owner 2026-11-30)
export interface JobCardMembership
{
    MembershipId: number;
    MembershipNo: string;
    Status: string;
    CardName: string;
    CardDesign: string;
    IsComplimentary: boolean;
    ExpiryDate: string;
    TotalServices: number;
    ServiceName: string;
    // can be claimed on the job date (or the card holds it)
    Available: boolean;
    // why not ('' : available)
    Reason: string;
    ServiceNo: number;
    DueDate: string;
    FromDate: string;
    // due + grace : it lapses after this day
    ToDate: string;
    IsHeld: boolean;
    IsConverted: boolean;
    // every free service of the membership, in order
    Services?: JobCardMembershipService[];
}

export interface JobCardMembershipService
{
    ServiceNo: number;
    DueDate: string;
    FromDate: string;
    ToDate: string;
    // Taken / In Job / Available / Upcoming / Lapsed
    State: string;
    JobCardNo: string;
}

export interface JobCardScheduleOption
{
    ServiceVehicleScheduleId: number;
    ScheduledServiceId: number | null;
    ServiceType: string;
    ServiceName: string;
    DueDate: string;
    // due + grace : a free service lapses after it
    LastDate: string;
    StatusText: string;
    ServiceEnquiryId: number | null;
    EnquiryNo: string;
}

export interface JobCardBike
{
    // yyyy-MM-dd ('' : not known)
    PurchaseDate?: string;
    LastServiceDate?: string;
    // not sold by us, kept from its first job card
    Outside?: boolean;

    // a customer of Customer Profiles with no bike here yet
    CustomerOnly?: boolean;
    ServiceVehicleId: number | null;
    ChassisNo: string;
    EngineNo: string;
    RegistrationNo: string;
    ModelId: number | null;
    ModelName: string;
    BrandManagementId: number | null;
    BrandName: string;
    ColorName: string;
    CustomerId: number | null;
    CustomerName: string;
    Mobile: string;
    LastKm: number | null;
    InWarranty: boolean;
    // the last day of the warranty, yyyy-MM-dd ('' : none)
    WarrantyUntil?: string;
    SaleDate: string;
    OpenJobCardNo: string;
    Schedules: JobCardScheduleOption[];
}

export interface JobCardMotorBike
{
    Id: number;
    Code: string;
    // "<model> - <colour>"
    Name: string;
    // the model (Product Sub Category); 0 : a service only bike
    ModelId: number;
    ColorName: string;

    // a bike we do not sell, added from the New Job page (the
    // workshop's own list) : its brand and model
    ServiceOnly?: boolean;
    BrandManagementId?: number | null;
    BrandName?: string;
    ModelName?: string;
}

// What the Assignment page sends
export interface AssignJobCardSimple
{
    Simple: true;
    ServiceEngineerEmployeeId: number;
    SupervisorEmployeeId: number | null;
    TechnicianEmployeeId: number;
    WorkshopBayId: number | null;
    StandardMinutes: number;
    AllowedMinutes: number;
    // the delivery date, the time of the assignment + the allowed time
    ExpectedAt: string;
    // Assign Date (yyyy-MM-dd) : it follows the job card date
    AssignDate?: string;
    // null : the services of the card stay as they are
    Services: { ItemKind: string; ItemId: number }[] | null;
    Note: string;
    // (owner 2026-12-08) the bay is required; Outside Bay : no bay
    OutsideBay: boolean;
    // Start on Assignment : starts when the technician and the bay
    // are free, else the job waits
    StartNow: boolean;
    // No Parts Required : the Start takes the job to In Progress
    NoPartsRequired: boolean;
}

export interface WsModelOption
{
    Id: number;
    Code: string;
    Name: string;
    BrandName: string;
    BrandManagementId: number | null;
}

export interface WsServiceItem
{
    // Scheduled / LaborChart / Customized / Membership
    Kind: string;
    Id: number;
    Code: string;
    Name: string;
    BrandManagementId: number | null;
    Rate: number;
    IsFree: boolean;
    Info: string;
}

// The list of outside works (Workshop Configuration, tab Outside
// Works) : picked on the estimate and the job card
export interface WorkshopOutsideWork
{
    WorkshopOutsideWorkId: number;
    PublicId: string;
    Code: string;
    Name: string;
    // the usual charge to the customer
    Rate: number;
    Remarks: string;
    IsActive: boolean;
}

export interface WorkshopOutsideWorksSetup
{
    OutsideWorks: WorkshopOutsideWork[];
    NextCode: string;
}

// Parts Outsourcing : a part bought from a local vendor for one job
// card (no stock). An outside work done by a vendor is kept the same
// way (ItemKind OutsideWork)
export interface OutsourcedPart
{
    Id: number;
    PublicId: string;
    PurchaseNo: string;
    PurchaseDate: string;
    // SparePart / Accessory / Other (typed) / OutsideWork (ItemId :
    // the work of the list)
    ItemKind: string;
    ItemId: number | null;
    ItemCode: string;
    ItemName: string;
    SupplierId: number | null;
    VendorName: string;
    BillNo: string;
    Quantity: number;
    CostRate: number;
    CostAmount: number;
    Mrp: number | null;
    SellRate: number;
    SellAmount: number;
    // Posted / Cancelled
    Status: string;
    CancelReason: string;
    Note: string;
}

export interface OutsourcedSupplier
{
    SupplierId: number;
    Code: string;
    Name: string;
}

export interface OutsourcedParts
{
    JobCardNo: string;
    CanAdd: boolean;
    // page action Sell Above MRP
    CanAboveMrp: boolean;
    Today: string;
    Suppliers: OutsourcedSupplier[];
    Lines: OutsourcedPart[];
    CostTotal: number;
    SellTotal: number;
}

export interface SaveOutsourcedPart
{
    PurchaseDate: string;
    ItemKind: string;
    ItemId: number | null;
    ItemCode: string;
    ItemName: string;
    SupplierId: number | null;
    VendorName: string;
    BillNo: string;
    Quantity: number;
    CostRate: number;
    SellRate: number;
    Note: string;
}

export interface WsPartOption
{
    // SparePart / Accessory
    Kind: string;
    Id: number;
    Code: string;
    PartNumber: string;
    Name: string;
    Unit: string;
    BrandManagementId: number | null;
    BrandName: string;
    Price: number | null;
    OnHand: number;
}

export interface JobCardTechnician
{
    WorkshopTechnicianId: number;
    TechnicianName: string;
    IsLead: boolean;
}

// What the user may do on the job cards : every stage is a page
// action of Job Cards (Activity Assignment)
export interface JobCardAccess
{
    CanOpen: boolean;
    CanEditOpen: boolean;
    CanAssign: boolean;
    CanWork: boolean;
    // Job Card Work Done
    CanWorkDone?: boolean;
    // Job Card Reopen Work
    CanReopenWork?: boolean;
}

export interface JobCardLookups
{
    Today: string;
    NextJobCardNo: string;

    // service center id : the number the next job card of today
    // gets there (a preview)
    NextJobCardNos?: { [branchId: number]: string };

    // service center id : the token serial the next job card of
    // today gets there
    NextTokens?: { [branchId: number]: number };
    Branches: WsLookup[];
    Models: WsModelOption[];

    // Motor Bikes (one model in one colour) : the New Job page picks
    // the bike from them
    MotorBikes?: JobCardMotorBike[];

    // Brand Management and Color Management (Add of the Bike section)
    Brands?: WsLookup[];
    Colors?: WsLookup[];

    // The Assignment page : the standard time of the services, and
    // who is busy (bay id / employee id : the job card that has it)
    ServiceMinutes?: { Kind: string; Id: number; Minutes: number }[];
    // the Customized Services that are a General Service (2026-12-11)
    GeneralServiceIds?: number[];
    BusyBays?: { [bayId: number]: string };
    BusyTechnicians?: { [employeeId: number]: string };
    // the scheduled services of the Service Policies, by brand (the
    // box Last Service Taken of an outside bike)
    LastServices?: { BrandManagementId: number; No: number; Text: string }[];
    ServiceItems: WsServiceItem[];
    Employees: WsLookup[];
    Technicians: WsLookup[];
    Bays: WsLookup[];
    // the employees of the service center departments
    Engineers?: WsLookup[];
    Access?: JobCardAccess;
    Checklist: JobCardChecklistLine[];
    Switches: WorkshopSwitches;
    JobTypes: string[];
    FuelLevels: string[];
}


//===============================================================
// Service Estimates
//===============================================================

export interface ServiceEstimateLine
{
    // Service : Scheduled / LaborChart / Customized / Membership /
    // Other. Part : SparePart / Accessory / Other
    ItemKind: string;
    ItemId: number | null;
    ItemCode: string;
    ItemName: string;
    Quantity: number;
    Rate: number;
    Amount: number;
    IsFree: boolean;
    Note: string;
    // The line the Service Type puts on by itself (owner
    // 2026-12-18) : made by the API, locked on the page
    IsOpening?: boolean;
    // As the job bill will count the line (owner 2026-12-17) : the
    // discount it is expected to take (Campaign / Member), the VAT
    // and what the customer pays for it
    Discount?: number;
    DiscountSource?: string;
    DiscountPercent?: number;
    VatRate?: number;
    VatAmount?: number;
    Total?: number;
}

// The estimate counted as the job bill will count it, before it is
// saved : the lines come back in the order they were sent
export interface ServiceEstimatePricing
{
    // Why the Service Type put no line on
    OpeningNote?: string;
    Services: ServiceEstimateLine[];
    Parts: ServiceEstimateLine[];
    LabourTotal: number;
    PartsTotal: number;
    GrandTotal: number;
    DiscountTotal: number;
    VatTotal: number;
    PayableTotal: number;
    CampaignNo: string;
    CampaignName: string;
    MembershipNo: string;
    MembershipCardName: string;
    Campaign: JobCardCampaign | null;
}

// An estimate is made for a customer and a bike; a job card can be
// made from it afterwards (it is Converted then)
export interface ServiceEstimate
{
    ServiceEstimateId: number;
    PublicId: string;
    EstimateNo: string;
    Version: number;
    EstimateDate: string;
    ValidUntil: string;
    BranchId: number;
    BranchName: string;

    // The customer of the customer profiles (null : typed only)
    CustomerId: number | null;
    CustomerCode: string;
    CustomerName: string;
    Mobile: string;

    // A bike the service center knows (null : typed)
    ServiceVehicleId: number | null;
    ModelId: number | null;
    BrandManagementId: number | null;
    BrandName: string;
    ModelName: string;
    ColorName: string;
    ChassisNo: string;
    EngineNo: string;
    RegistrationNo: string;
    KmReading: number | null;
    // The boxes of Job Card Opening (owner 2026-12-17; yyyy-MM-dd)
    PurchaseDate?: string;
    FuelLevel?: string;
    JobType?: string;
    LastServiceDate?: string;
    LastServiceTakenNo?: number | null;
    BasicRequirement: string;

    // The job card made from it (null : not converted)
    JobCardId: number | null;
    JobCardPublicId: string | null;
    JobCardNo: string;
    JobCardStatus: string;

    // Draft / Sent / Approved / Rejected / Revised / Converted
    Status: string;
    StatusDate: string;
    StatusNote: string;
    LabourTotal: number;
    PartsTotal: number;
    GrandTotal: number;
    DiscountTotal?: number;
    VatTotal?: number;
    PayableTotal?: number;
    CampaignNo?: string;
    CampaignName?: string;
    MembershipNo?: string;
    MembershipCardName?: string;
    Campaign?: JobCardCampaign | null;
    Remarks: string;

    // The Estimate Charge (Workshop Configuration). ChargeTotal is
    // what the customer pays (VAT on top of ChargeAmount)
    ChargeName: string;
    ChargeAmount: number;
    ChargeVatRate: number;
    ChargeVatAmount: number;
    ChargeTotal: number;
    ChargeCollected: boolean;
    ChargeCollectedDate: string;
    ChargeReceiptVoucherNo: string;

    // The service invoice the collected charge came off ('' : none)
    ChargeInvoiceNo: string;

    CanEdit: boolean;
    NextStatuses: string[];
    CanRevise: boolean;
    CanCollect: boolean;

    // Only when the charge was collected or a job card was made
    CanPrint: boolean;
    // Workshop Configuration, "Show VAT on Prints"
    ShowVatOnPrint?: boolean;
    CanConvert: boolean;
    Services: ServiceEstimateLine[];
    Parts: ServiceEstimateLine[];
    Observations?: ServiceEstimateObservation[];
}

export interface SaveServiceEstimate
{
    BranchId: number;
    EstimateDate: string;
    ValidUntil: string;
    CustomerId: number | null;
    CustomerName: string;
    Mobile: string;
    ServiceVehicleId: number | null;
    ChassisNo: string;
    EngineNo: string;
    RegistrationNo: string;
    ModelId: number | null;
    ModelName: string;
    BrandName: string;
    ColorName: string;
    KmReading: number | null;
    // The boxes of Job Card Opening (owner 2026-12-17; yyyy-MM-dd)
    PurchaseDate: string;
    FuelLevel: string;
    JobType: string;
    LastServiceDate: string;
    LastServiceTakenNo: number | null;
    BasicRequirement: string;
    Remarks: string;
    Services: ServiceEstimateLine[];
    Parts: ServiceEstimateLine[];
    Observations?: ServiceEstimateObservation[];
}

// The Estimate Charge as Workshop Configuration has it today
export interface EstimateCharge
{
    IsSet: boolean;
    Name: string;
    Amount: number;
    VatRate: number;
    VatAmount: number;
    Total: number;
}

export interface CollectEstimateCharge
{
    CollectDate: string;
    Payments: ServiceInvoicePayment[];
}

export interface ServiceEstimateLookups
{
    Today: string;
    ValidUntil: string;
    NextEstimateNo: string;
    Branches: WsLookup[];
    Models: WsModelOption[];
    ServiceItems: WsServiceItem[];
    Charge: EstimateCharge;
    // The lists of Job Card Opening (owner 2026-12-17)
    JobTypes?: string[];
    FuelLevels?: string[];
    LastServices?: { BrandManagementId: number; No: number; Text: string }[];
}

// A customer of the customer profiles (the estimate picks one)
export interface WsCustomerOption
{
    CustomerId: number;
    CustomerCode: string;
    Name: string;
    Mobile: string;
}

// EST-000001 for the first version, EST-000001 v2 afterwards
export function wsEstimateName(estimate: { EstimateNo: string; Version: number } | null | undefined): string
{
    if (!estimate)
    {
        return '';
    }

    return (Number(estimate.Version) || 1) > 1 ? `${estimate.EstimateNo} v${estimate.Version}` : (estimate.EstimateNo ?? '');
}


//===============================================================
// Parts Requisitions, Parts Issues, Parts Returns, Parts Back-
// Orders
//===============================================================

export type PartsKind =
    'requisition' | 'issue' | 'return';

// The page of each kind under api/service-operations
export const WS_PARTS_PAGES:
    Record<PartsKind, string> =
{
    requisition:'workshop-management/parts-requisitions',
    issue:'workshop-management/parts-issues',
    return:'workshop-management/parts-returns'
};

export interface PartsLine
{
    LineId: number;

    // An issue line : its requisition line. A return line : its
    // issue line
    SourceLineId: number | null;

    // SparePart (spare parts and lubricants) / Accessory
    ItemKind: string;
    ItemId: number;
    ItemCode: string;
    ItemName: string;
    Quantity: number;
    IssuedQuantity: number;
    ReturnedQuantity: number;
    Cost: number;
    Note: string;
}

// A requisition, an issue or a return
export interface PartsDocument
{
    Id: number;
    PublicId: string;
    DocumentNo: string;
    DocumentDate: string;
    BranchId: number;
    BranchName: string;
    WarehouseId: number | null;
    WarehouseName: string;
    JobCardPublicId: string;
    JobCardNo: string;
    JobCardStatus: string;
    CustomerName: string;
    Mobile: string;
    ModelName: string;
    BikeNo: string;
    SourcePublicId: string | null;
    SourceNo: string;
    PersonId: number | null;
    PersonName: string;
    Status: string;
    TotalQuantity: number;
    TotalCost: number;
    Remarks: string;
    CanEdit: boolean;
    NextStatuses: string[];
    CanReturn: boolean;
    Lines: PartsLine[];
}

export interface SavePartsRequisition
{
    JobCardPublicId: string;
    RequisitionDate: string;
    RequestedByEmployeeId: number | null;
    Remarks: string;
    Lines: PartsLine[];
}

export interface PostPartsIssue
{
    JobCardPublicId: string;
    RequisitionPublicId: string | null;
    WarehouseId: number;
    IssueDate: string;
    WorkshopTechnicianId: number | null;
    // Issued To : the employee (2026-12-09)
    IssuedToEmployeeId?: number | null;
    Remarks: string;
    Lines: PartsLine[];
}

export interface PostPartsReturn
{
    IssuePublicId: string;
    ReturnDate: string;
    Remarks: string;
    Lines: PartsLine[];
}

export interface PartsStock
{
    ItemKind: string;
    ItemId: number;
    OnHand: number;
}

export interface PartsOption
{
    PublicId: string;
    No: string;
    Text: string;
    BranchId: number;
    JobCardPublicId: string;
}

export interface PartsLookups
{
    Today: string;
    NextRequisitionNo: string;
    JobCards: PartsOption[];
    Requisitions: PartsOption[];
    Issues: PartsOption[];
    Warehouses: WsLookup[];
    Employees: WsLookup[];
    Technicians: WsLookup[];
    IssueWithoutRequisition: boolean;
}

// General Service Follow-up (owner 2026-12-05) : a sold bike and
// the day its next general service is to be followed up
export interface GeneralServiceFollowUp
{
    ServiceVehicleId: number;
    CustomerName: string;
    Mobile: string;
    BrandName: string;
    ModelName: string;
    ChassisNo: string;
    RegistrationNo: string;
    BranchName: string;
    SaleDate: string;
    ScheduleEndDate: string;
    LastGeneralDate: string;
    LastJobCardNo: string;
    // a bike not sold by us
    Outside?: boolean;
    NextDate: string;
    FollowUpUntil: string;
    EveryText: string;
    // Overdue / Due / Upcoming
    Status: string;
    DaysLate: number;
}

export interface PartsBackOrder
{
    RequisitionNo: string;
    RequisitionPublicId: string;
    RequisitionDate: string;
    BranchId: number;
    BranchName: string;
    JobCardNo: string;
    CustomerName: string;
    ItemKind: string;
    ItemId: number;
    ItemCode: string;
    ItemName: string;
    Requested: number;
    Issued: number;
    Waiting: number;
    Available: number;
    Short: number;
    ElsewhereOnHand: number;
}


//===============================================================
// Helpers
//===============================================================

// The dot of a status in a list
export function wsStatusColor(status: string): string
{
    switch (status)
    {
        case 'Active':
        case 'Ready':
        case 'Delivered':
        case 'Approved':
        case 'Issued':
        case 'Posted':
        case 'Settled':
            return '#16a34a';

        case 'Returned':
            return '#dc2626';

        case 'Converted':
            return '#0891b2';

        case 'Open':
        case 'Sent':
            return '#2563eb';

        case 'Draft':
            return '#d97706';

        case 'Rejected':
            return '#dc2626';

        case 'In Progress':
        case 'Partly Settled':
        case 'Partly Issued':
            return '#d97706';

        case 'Assigned':
            return '#2563eb';

        case 'Allocated':
            return '#0891b2';

        case 'Waiting Parts':
            return '#9333ea';

        case 'Work Done':
        case 'Invoiced':
            return '#0d9488';

        case 'Cancelled':
            return '#dc2626';

        default:
            return '#94a3b8';
    }
}

// The status of a job card as it is shown (owner 2026-12-06) : a
// job closed on Job Card Closing is kept as "Invoiced" (its bill is
// made); the screens and the print say "Closed". Shown only : the
// stored status and every check stay "Invoiced".
export function wsJobStatus(status: string | null | undefined): string
{
    const s = status ?? '';

    return s === 'Invoiced' ? 'Closed' : s;
}

// The model as it is shown and printed (owner 2026-12-05) :
// "REVOO - A04", not "REVOO Motor Bikes - REVOO - A04". The product
// type in front of the name goes; the brand is put in front only
// when the name does not start with it already.
export function wsModelText(brand: string | null | undefined, model: string | null | undefined): string
{
    const b = (brand ?? '').trim();

    const m = (model ?? '').trim().replace(/^motor\s*bikes?\s*-\s*/i, '');

    return !b || m.toLowerCase().startsWith(b.toLowerCase()) ? m || b : `${b} - ${m}`;
}

// 12,500.00
export function wsMoney(value: number | null | undefined): string
{
    return (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}

// yyyy-MM-dd -> 15-Nov-2026
export function wsDay(value: string | null | undefined): string
{
    const text = (value ?? '').substring(0, 10);

    const parts = text.split('-');

    if (parts.length !== 3)
    {
        return '';
    }

    const months =
        ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return `${parts[2]}-${months[Number(parts[1]) - 1] ?? ''}-${parts[0]}`;
}

// ISO date-time -> 15-Nov-2026 02:35 PM (local)
export function wsDateTime(value: string | null | undefined): string
{
    if (!value)
    {
        return '';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime()))
    {
        return '';
    }

    const pad = (n: number): string => String(n).padStart(2, '0');

    const local =
        `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

    const hour = date.getHours();

    return `${wsDay(local)} ${pad(hour % 12 || 12)}:${pad(date.getMinutes())} ${hour < 12 ? 'AM' : 'PM'}`;
}

// 95 -> 1 h 35 m
export function wsMinutes(value: number | null | undefined): string
{
    const minutes = Math.max(0, Math.round(Number(value) || 0));

    return minutes < 60 ? `${minutes} m` : `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
}


//===============================================================
// Service billing : Service Invoices, Service Returns, Free
// Service Claims
//===============================================================

export const WS_BILLING_PAGES =
{
    // Job Closing : the bill of a job (a service invoice, no money)
    closing:'workshop-management/job-closing',
    invoices:'service-billing/service-invoices',
    returns:'service-billing/service-returns',
    claims:'service-billing/free-service-claims'
};

export interface ServiceInvoiceLine
{
    LineId: number;

    // the place of the line on the bill (1, 2, ...)
    LineNo?: number;

    // Service / Part / Outside
    LineType: string;
    ItemKind: string;
    ItemId: number | null;
    ItemCode: string;
    ItemName: string;
    Quantity: number;
    Rate: number;
    Amount: number;

    // the discount of the line : as typed ("10%" or "50.00") and
    // its amount; VAT is counted on Amount - Discount
    DiscountText?: string;
    Discount?: number;

    // the part of Discount that is the membership discount
    MemberDiscount?: number;
    // the part of Discount that is the Service Campaign's
    CampaignDiscount?: number;

    // a part of the category type Lubricants
    IsLubricant?: boolean;

    // the category and the sub category of a part (read only)
    CategoryName?: string;
    SubCategoryName?: string;
    IsFree: boolean;
    ClaimAmount: number;
    VatRate: number;
    VatAmount: number;
    Total: number;
    Cost: number;
    Note: string;

    // a part bought outside for the job (set when the job is priced)
    IsOutsourced?: boolean;
}

export interface ServiceInvoicePayment
{
    // Cash / Bank / MFS
    Mode: string;
    LedgerCode: string;
    LedgerName: string;
    Amount: number;
    TransactionRef: string;
}

export interface ServiceInvoice
{
    Id: number;
    PublicId: string;
    InvoiceNo: string;
    InvoiceDate: string;
    BranchId: number;
    BranchName: string;
    JobCardPublicId: string;
    JobCardNo: string;
    // the Bike Delivery Token as printed : 0708 001 1882
    DeliveryToken?: string;
    // Credit Allowed and what of it is still owed (owner
    // 2026-12-08); DueAmount is what must be collected now
    CreditAmount?: number;
    CreditLeft?: number;
    JobCardStatus: string;
    JobType: string;
    CustomerCode: string;
    CustomerName: string;
    Mobile: string;
    BrandName: string;
    ModelName: string;
    ChassisNo: string;
    EngineNo: string;
    RegistrationNo: string;
    KmReading: number | null;
    LabourTotal: number;
    PartsTotal: number;
    OutsideTotal: number;
    VatTotal: number;
    // the discount of the bill as a whole (the round off)
    Discount: number;
    // the discounts of the lines, together
    LineDiscount?: number;

    // the membership discount (a part of LineDiscount) and its card
    MembershipNo?: string;
    MembershipCardName?: string;
    // Workshop Configuration : the print shows VAT (2026-12-10)
    ShowVatOnPrint?: boolean;
    MembershipDiscount?: number;
    // the Service Campaign of the job and what it took off the bill
    // (a part of LineDiscount) (2026-12-11)
    CampaignNo?: string;
    CampaignName?: string;
    CampaignFreeService?: string;
    CampaignDiscount?: number;
    // membership discount given, the item discount is not taken
    ItemDiscountLocked?: boolean;

    // the lubricants in PartsTotal (the spare parts are the rest)
    LubricantTotal?: number;
    GrandTotal: number;
    PaidAmount: number;
    DueAmount: number;
    PartsCost: number;
    ReceiptVoucherNo: string;
    Status: string;
    IsDelivered: boolean;
    DeliveredAt: string | null;
    ReturnNo: string;
    Remarks: string;
    Warnings: string[];
    CanDeliver: boolean;
    CanReturn: boolean;
    Lines: ServiceInvoiceLine[];
    Payments: ServiceInvoicePayment[];
}

export interface SaveServiceInvoice
{
    JobCardPublicId: string;
    InvoiceDate: string;
    Discount: number;
    Remarks: string;
    Deliver: boolean;

    // ItemName (the work), Note (the vendor), Cost (the vendor's
    // charge), Amount (billed)
    OutsideLines: { ItemName: string; Note: string; Cost: number; Amount: number }[];
    Payments: ServiceInvoicePayment[];

    // the item discount : a percent every charged line takes, and
    // an amount the charged lines absorb by their value
    ItemDiscountPercent?: number;
    ItemDiscountAmount?: number;

    // Job Closing : what became of each complaint and observation
    Findings?: ClosingFinding[];
}

export interface ServiceInvoiceLookups
{
    Today: string;
    JobCards: PartsOption[];
    AllowCredit: boolean;
    CanCredit: boolean;
}

export interface ServiceReturn
{
    Id: number;
    PublicId: string;
    ReturnNo: string;
    ReturnDate: string;
    BranchName: string;
    InvoicePublicId: string;
    InvoiceNo: string;
    InvoiceDate: string;
    JobCardNo: string;
    CustomerName: string;
    Mobile: string;
    Amount: number;
    Reason: string;
    ReceiptCancelled: boolean;
    ReceiptVoucherNo: string;
    PartsReturned: boolean;
    Message: string;
}

export interface PostServiceReturn
{
    InvoicePublicId: string;
    ReturnDate: string;
    Reason: string;
    CancelReceipt: boolean;
    ReturnParts: boolean;
}

export interface FreeServiceClaimLine
{
    LineId: number;
    InvoiceNo: string;
    InvoiceDate: string;
    // the date of the job card : the date a claim row shows
    JobDate?: string;
    JobCardNo: string;
    CustomerName: string;
    ChassisNo: string;
    ModelName: string;
    ServiceName: string;
    Amount: number;
}

export interface FreeServiceClaim
{
    Id: number;
    PublicId: string;
    ClaimNo: string;
    ClaimDate: string;
    BrandManagementId: number;
    BrandName: string;
    ServiceCount: number;
    TotalAmount: number;
    Status: string;
    SettledDate: string;
    SettledLedgerCode: string;
    SettledLedgerName: string;
    SettlementNo: string;
    SettlementRef: string;
    Remarks: string;
    Lines: FreeServiceClaimLine[];
    // an open claim : the accounts it can be settled with
    MoneyAccounts?: FreeServiceClaimAccount[];
    SupplierAccounts?: FreeServiceClaimAccount[];
    // how it was settled : Money, Journal
    SettlementMode?: string;
    // part receipts (owner 2026-12-11) : received and cut so far,
    // what is still due, and the account a cut goes to
    ReceivedAmount?: number;
    CutAmount?: number;
    DueAmount?: number;
    CutLedgerCode?: string;
    CutLedgerName?: string;
    Receipts?: FreeServiceClaimReceipt[];
}

export interface FreeServiceClaimReceipt
{
    ReceiptDate: string;
    // Money, Journal, Cut
    Mode: string;
    LedgerCode: string;
    LedgerName: string;
    Amount: number;
    CutAmount: number;
    CutReason: string;
    VoucherNo: string;
    Reference: string;
}

export interface FreeServiceClaimAccount
{
    LedgerCode: string;
    LedgerName: string;
    // Cash, Bank, Supplier
    LedgerType: string;
}

export interface FreeServiceBrand
{
    BrandManagementId: number;
    BrandName: string;
    ServiceCount: number;
    Amount: number;
}

export interface FreeServiceClaimLookups
{
    Today: string;
    NextClaimNo: string;
    Brands: FreeServiceBrand[];
}

// A ledger of the chart of accounts (platform/accounting/ledgers)
export interface WsLedger
{
    LedgerCode: string;
    LedgerName: string;
    LedgerType: string;
    Branch: string;
    CollectionAccount: boolean;
    IsMoneyLedger: boolean;
    IsActive: boolean;
}


//===============================================================
// Workshop Dashboard and Service Reports (read-only)
//===============================================================

export interface WsReportColumn
{
    Header: string;
    Align: 'left' | 'right' | 'center';
    Width: string;
    // On the page : the small second line under the column of this
    // index, no column of its own (-1 / missing : its own column)
    Under?: number;
    // under another column, as the big figure of a serial token
    Figure?: boolean;
}

// A report : its columns, its rows as ready text, its closing row
export interface WsReport
{
    From: string;
    To: string;
    Branches: WsLookup[];
    Columns: WsReportColumn[];
    Rows: string[][];
    Totals: string[];
    Cut: boolean;
    // A grouped report (Work In Progress : job by job) : the first
    // GroupColumns columns tell the group; GroupTotals : the closing
    // row of every group, in the order the groups come
    GroupColumns?: number;
    GroupTotals?: string[][];
}

export interface WsTile
{
    Label: string;
    Value: string;
    Hint: string;
    Tone: string;
}

// A job that waits for its start (owner 2026-12-08)
export interface JobCardStart
{
    PublicId: string;
    JobCardNo: string;
    TokenNo?: string;
    CustomerName?: string;
    ModelName?: string;
    Status: string;
    TechnicianName?: string;
    BayName?: string;
    AssignedAt?: string | null;
    // '' : it can start now
    Block?: string;
    // Change Bay (2026-12-11) : its service center and its bay
    BranchId?: number;
    WorkshopBayId?: number | null;
    // the Assign Date of the job (yyyy-MM-dd)
    AssignDate?: string;
}

export interface JobCardStartQueue
{
    Jobs: JobCardStart[];
    Bays: WsTile[];
    // the bays a waiting job can move to (Code : the job that runs
    // in it, '' : free)
    BayOptions?: WsLookup[];
}

export interface WorkshopDashboardJob
{
    PublicId: string;
    JobCardNo: string;
    BranchName: string;
    CustomerName: string;
    Mobile: string;
    ModelName: string;
    BikeNo: string;
    JobType: string;
    Status: string;
    CheckInAt: string | null;
    PromisedAt: string | null;
    IsLate: boolean;
    Technicians: string;
    Bays: string;
}

export interface WorkshopDashboard
{
    Today: string;
    Branches: WsLookup[];
    Tiles: WsTile[];
    // what happened today : opened, assigned, parts, work done, billed, closed
    Activity?: WsTile[];
    Statuses: WsTile[];
    Jobs: WorkshopDashboardJob[];
    Bays: WsTile[];
    // the jobs of the technicians : in hand, waiting
    Queues?: WorkshopQueue[];
    // the service ramps (bays) with their jobs
    Ramps?: WorkshopRamp[];
}

export interface WorkshopRampJob
{
    PublicId: string;
    JobCardNo: string;
    CustomerName: string;
    BikeNo: string;
    ModelName: string;
    Status: string;
    TechnicianName: string;
    Working: boolean;
    PromisedAt: string | null;
    IsLate: boolean;
}

// the first job is on the ramp, the later ones wait for it
export interface WorkshopRamp
{
    Name: string;
    BranchName: string;
    Jobs: WorkshopRampJob[];
}

export interface WorkshopQueueJob
{
    PublicId: string;
    JobCardNo: string;
    CustomerName: string;
    Status: string;
}

export interface WorkshopQueue
{
    TechnicianName: string;
    InHand: WorkshopQueueJob;
    Waiting: WorkshopQueueJob[];
}


//===============================================================
// Job Card Requirements : the parts and the service charges of a
// job (its projection)
//===============================================================

export interface JobRequirementEstimate
{
    PublicId: string;
    Name: string;
    Status: string;
    // the card carries it already
    Linked: boolean;
    ChargeTotal: number;
    ChargeCollected: boolean;
    Services: JobCardService[];
    Parts: JobCardPart[];
}

export interface JobRequirement
{
    Card: JobCard;
    // the estimate of the job (switch Estimate Driven Job Card on)
    Estimate: JobRequirementEstimate | null;
    // parts that are with the job now (issued less returned)
    IssuedQuantity: number;
    // the same, part by part : such a part stays on the requirement
    IssuedItems?: JobIssuedItem[];
}

export interface JobIssuedItem
{
    ItemKind: string;
    ItemId: number;
    Quantity: number;
}

//===============================================================
// The Material Issue Slip (MIS) : the page Parts Issues
//===============================================================

// A part a job card still waits for
export interface MisPart
{
    ItemKind: string;
    ItemId: number;
    ItemCode: string;
    ItemName: string;
    Allocated: number;
    Issued: number;
    Remaining: number;
    Note: string;
    // rack - shelf - bin in the default warehouse ('' : not set)
    Location?: string;
}

// A job card with parts still to issue
export interface MisJob
{
    PublicId: string;
    BranchId: number;
    BranchName: string;
    JobCardNo: string;
    Status: string;
    CustomerName: string;
    Mobile: string;
    ModelName: string;
    BikeNo: string;
    // 1118004 : the month and the day of the job, then its serial
    SerialToken?: string;
    Parts: MisPart[];
}

export interface MisLookups
{
    Today: string;
    // Id : the service center, Code : its name, Name : its next MIS No
    NextNos: WsLookup[];
    Jobs: MisJob[];
    Warehouses: WsLookup[];
    Technicians: WsLookup[];
    // switch Parts Issue To Multiple Job Cards
    MultipleJobs: boolean;
    // switch Bulk Parts Issue Per Job
    BulkPerJob: boolean;
}

export interface PostMis
{
    IssueDate: string;
    WarehouseId: number;
    WorkshopTechnicianId: number | null;
    // Issued To : the employee (2026-12-09)
    IssuedToEmployeeId?: number | null;
    Remarks: string;
    Jobs: { JobCardPublicId: string; Lines: PartsLine[] }[];
}

// A slip : its head and the issue of every job card on it
export interface Mis
{
    PublicId: string;
    MisNo: string;
    DocumentDate: string;
    BranchId: number;
    BranchName: string;
    WarehouseName: string;
    PersonName: string;
    Remarks: string;
    JobCount: number;
    JobText: string;
    CustomerText: string;
    TotalQuantity: number;
    TotalCost: number;
    Status: string;
    Jobs: PartsDocument[];
}

// One bin of an item
export interface PartBin
{
    Zone: string;
    // "Rack A"
    Rack: string;
    // "SLF-A-03"
    Shelf: string;
    // "05"
    Bin: string;
    // "A-03-05"
    Code: string;
}

// Location Chart of a job : where its parts sit (Rack Management)
export interface PartPlace
{
    Bins?: PartBin[];
    ItemKind: string;
    ItemId: number;
    Zone: string;
    Rack: string;
    // "A-03-05"; more bins : "A-03-05, B-01-02"
    Location: string;
}

export interface LocationChartLine
{
    ItemKind: string;
    ItemId: number;
    ItemCode: string;
    ItemName: string;
    Zone: string;
    Rack: string;
    Location: string;
    Bins?: PartBin[];
    Allocated: number;
    Issued: number;
    Waiting: number;
    Stock: number;
}

export interface LocationChart
{
    PublicId: string;
    JobCardNo: string;
    SerialToken: string;
    JobDate: string;
    Status: string;
    BranchId: number;
    BranchName: string;
    WarehouseName: string;
    CustomerName: string;
    Mobile: string;
    ModelName: string;
    BikeNo: string;
    TechnicianName: string;
    Lines: LocationChartLine[];
    // every placed item of the warehouse
    Places: PartPlace[];
    // the chart of a posted slip : its MIS No (the lines are then
    // what the slip issued, in Waiting). Set by the print only
    MisNo?: string;
}

// The discount a requirement line is expected to take on the job
// bill (owner 2026-12-15) : the better of the campaign and the
// membership card, never both
export interface JobRequirementDiscount
{
    Discount: number;
    // Campaign / Member ('' : none)
    Source: string;
    Percent: number;
    IsFree: boolean;
}

export interface JobRequirementProjection
{
    CampaignNo: string;
    CampaignName: string;
    MembershipNo: string;
    MembershipCardName: string;
    Parts: JobRequirementDiscount[];
    Services: JobRequirementDiscount[];
    // The Estimate Charge paid on the estimate of the job : it comes
    // off the bill when the job is on the day of the estimate
    EstimateChargeLess?: number;
    EstimateChargeText?: string;
}

export interface SaveJobRequirement
{
    EstimatePublicId: string | null;
    Services: JobCardService[];
    Parts: JobCardPart[];
    Note: string;
    // the date of the requirement (yyyy-MM-dd) : it follows the
    // Assign Date
    RequirementDate?: string;
}


//===============================================================
// Parts Return by job (owner 2026-11-19)
//===============================================================

// A part that sits on a job
export interface ReturnPart
{
    ItemKind: string;
    ItemId: number;
    ItemCode: string;
    ItemName: string;
    Allocated: number;
    Issued: number;
    Returned: number;
    // issued less returned : what can still come back
    OnJob: number;
    // the unit cost of what sits on the job
    Rate: number;
    // rack - shelf - bin in the default warehouse ('' : not set)
    Location?: string;
}

// A job card with parts on it
export interface ReturnJob
{
    PublicId: string;
    BranchId: number;
    BranchName: string;
    JobCardNo: string;
    Status: string;
    CustomerName: string;
    ModelName: string;
    BikeNo: string;
    SerialToken: string;
    Parts: ReturnPart[];
}

export interface ReturnLookups
{
    Today: string;
    Jobs: ReturnJob[];
}

export interface PostJobReturns
{
    ReturnDate: string;
    Remarks: string;
    Jobs: { JobCardPublicId: string; Lines: { ItemKind: string; ItemId: number; Quantity: number }[] }[];
}

// The hover text of a part row : where it sits in the store
export function wsPlaceTitle(location: string | null | undefined): string
{
    const place = String(location ?? '').trim();

    // in full : zone, rack, shelf, bin - a bin a line
    return place ? `Location\n${place}` : 'Location : not set in Rack Management';
}

// A bin in full : "Zone : A   |   Rack : Rack A   |   Shelf : SLF-A-03   |   Bin : 05"
export function wsBinText(bin: PartBin): string
{
    return [
        bin.Zone ? `Zone : ${bin.Zone}` : '',
        bin.Rack ? `Rack : ${bin.Rack}` : '',
        bin.Shelf ? `Shelf : ${bin.Shelf}` : '',
        bin.Bin ? `Bin : ${bin.Bin}` : ''
    ].filter(x => !!x).join('   |   ');
}


//===============================================================
// Job Closing (owner 2026-11-19) : stage 4 of a job card
//===============================================================

// A job in work that can be closed
export interface ClosingJob
{
    PublicId: string;
    BranchId: number;
    BranchName: string;
    JobCardNo: string;
    JobDate: string;
    Status: string;
    JobType: string;
    CustomerName: string;
    Mobile: string;
    ModelName: string;
    BikeNo: string;
    SerialToken: string;
    // allocated and not issued : left out of the bill
    UnissuedParts: number;
    UnissuedQuantity: number;
}

export interface ClosingLookups
{
    Today: string;
    Jobs: ClosingJob[];
    // Reopen Work on a row : the permission of Job Cards
    CanReopenWork?: boolean;
}

// A complaint of the customer or an observation of the opening desk,
// with what became of it
export interface ClosingFinding
{
    // Complaint / Observation
    Kind: string;
    Id: number;
    Text: string;
    Note: string;
    // '' / Solved / Needs Further Work / Not Done
    Result: string;
    ResultNote: string;
}

export interface ClosingPart
{
    ItemKind: string;
    ItemCode: string;
    ItemName: string;
    Allocated: number;
    Issued: number;
    Returned: number;
    // issued less returned : what is billed
    OnJob: number;
    // allocated and not on the job : left out of the bill
    Remaining: number;
    Rate: number;
}

// A line of a parts issue or of a parts return of the job
export interface ClosingMove
{
    DocNo: string;
    // an issue : its slip. A return : the issue it came from
    RefNo: string;
    Date: string;
    ItemCode: string;
    ItemName: string;
    Quantity: number;
    Returned: number;
    Cost: number;
}

// An outside work (Kind Work) or a part bought outside (Kind Part)
export interface ClosingOutsourced
{
    Kind: string;
    DocNo: string;
    Date: string;
    ItemCode: string;
    ItemName: string;
    VendorName: string;
    BillNo: string;
    Quantity: number;
    Cost: number;
    Amount: number;
}

// The page Job Outsourcing : a job in work and what is outsourced
// for it so far (the posted entries)
export interface OutsourcingJob
{
    PublicId: string;
    BranchId: number;
    BranchName: string;
    JobCardNo: string;
    JobDate: string;
    Status: string;
    JobType: string;
    CustomerName: string;
    Mobile: string;
    ModelName: string;
    BikeNo: string;
    SerialToken: string;
    Entries: number;
    CostTotal: number;
    SellTotal: number;
}

export interface OutsourcingJobs
{
    Today: string;
    Jobs: OutsourcingJob[];
}

// The whole job before it is closed
export interface ClosingDetail
{
    Card: JobCard | null;
    Parts: ClosingPart[];
    Issues: ClosingMove[];
    Returns: ClosingMove[];
    Findings: ClosingFinding[];
    Outsourced?: ClosingOutsourced[];
}

// Whose discount a bill line carries (owner 2026-12-14) : the card
// or the campaign (the better of the two, never both), and the Item
// Discount given on top.
export function wsDiscountWord(line: { Discount?: number; MemberDiscount?: number; CampaignDiscount?: number } | null | undefined): string
{
    const member = Number(line?.MemberDiscount) || 0;
    const campaign = Number(line?.CampaignDiscount) || 0;
    const item = Math.round(((Number(line?.Discount) || 0) - member - campaign) * 100) / 100;

    return [
        member > 0 ? 'Membership' : '',
        campaign > 0 ? 'Campaign' : '',
        item > 0 ? 'Item' : ''
    ]
    .filter(x => !!x)
    .join(' + ');
}

// The journal a Service Return posts (owner 2026-12-14) : the
// journal of the invoice turned round, debit lines first
export interface ServiceReturnJournalLine
{
    Source: string;
    VoucherNo: string;
    Entry: number;
    LedgerCode: string;
    LedgerName: string;
    Debit: number;
    Credit: number;
}

export interface ServiceReturnJournal
{
    InvoiceNo: string;
    Posted: boolean;
    ReceiptVoucherNo: string;
    Lines: ServiceReturnJournalLine[];
    Debit: number;
    Credit: number;
}
