//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.Common.Paging;
using AppCore.Application.EnquiryManagement.FollowUpsAppointments;
using AppCore.Application.Public.Website;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EnquiryManagement.EnquiryProfiles;


//===============================================================
// Service Enquiries Repository Interface
//
// Rules broken → InvalidOperationException (400 / 409),
// missing row → KeyNotFoundException (404).
//===============================================================

public interface IServiceEnquiriesRepository
{
    Task<List<ServiceEnquiriesDto>> GetAllAsync();


    // One list page with the tab / chip counts
    Task<ServiceEnquiryPagedResult> GetPagedAsync(
        ServiceEnquiryPageRequest request);


    // Internal id of a live row (null when missing or deleted)
    Task<long?> GetIdByPublicIdAsync(
        Guid publicId);


    Task<ServiceEnquiriesDto?> GetByIdAsync(
        long id);


    // Next number for the date's month + every dropdown
    Task<ServiceEnquiriesDefaultsDto> GetDefaultsAsync(
        DateOnly? enquiryDate,
        long branchId = 0);


    // The job card lists : the models and the service items only
    // (the enquiry dropdowns and the next enquiry number are not read)
    Task<ServiceEnquiriesDefaultsDto> GetJobCardOptionsAsync();


    // Spare parts and accessories with MRP and stock
    Task<List<PartOptionDto>> GetPartsAsync();


    // Known enquirer, matching customer, earlier enquiries
    // (sales and service)
    Task<EnquirerLookupDto> LookupEnquirerAsync(
        string mobile,
        long excludeEnquiryId);


    Task<long> CreateAsync(
        CreateServiceEnquiriesDto dto,
        long userId);


    Task UpdateAsync(
        UpdateServiceEnquiriesDto dto,
        long userId);


    Task DeleteAsync(
        long id,
        long userId);


    // The most recently deleted enquiry; false when none
    Task<bool> RestoreAsync(
        long userId);


    // Public website : Book a service / Ask for a part
    Task<PublicEnquiryResultDto> CreateFromWebsiteAsync(
        PublicServiceEnquiryRequestDto dto);



    //===========================================================
    // Sold bikes (our outlet) : service schedules
    //===========================================================

    // Every live sold bike with its schedule
    Task<List<ServiceVehicleDto>> GetVehiclesAsync();

    Task<ServiceVehicleDto?> GetVehicleByIdAsync(
        long id);

    // The schedule a model would get from a sale date (Add form)
    Task<List<ServiceVehicleScheduleDto>> PreviewScheduleAsync(
        long modelId,
        DateOnly saleDate);

    // Sold before the ERP (by hand)
    Task<long> CreateVehicleAsync(
        SaveServiceVehicleDto dto,
        long userId);

    Task UpdateVehicleAsync(
        SaveServiceVehicleDto dto,
        long userId);

    Task DeleteVehicleAsync(
        long id,
        long userId);

    Task<bool> RestoreVehicleAsync(
        long userId);

    // Called by Sales Invoices - MB on save (one call per bike)
    Task<long> CreateScheduleForSaleAsync(
        SoldBikeInput input);

    // Called by the job card for a bike not sold by us, the first
    // time it comes : the bike is kept (SaleSource "Outside") with
    // its schedule. Returns the Service Vehicle (the one already
    // there for the chassis, untouched, when there is one).
    Task<long> RegisterOutsideBikeAsync(
        OutsideBikeInput input);

    // The schedule an outside bike will get when its first job card
    // is saved (nothing is stored)
    Task<List<OutsideSchedulePreviewDto>> PreviewOutsideScheduleAsync(
        long brandId,
        DateOnly? purchaseDate,
        DateOnly? lastServiceDate,
        int? lastServiceNo);

    // Called by Sales Returns - MB / the invoice's cancel : no more
    // reminders. chassisNo : only that bike of the invoice; reason :
    // what is written on the bike (default "the sale was returned")
    Task VoidScheduleForSaleAsync(
        string saleDocType,
        long saleDocId,
        long userId,
        string? chassisNo = null,
        string? reason = null);

    //===========================================================
    // Follow-ups : calls / visits logged on a service enquiry
    //===========================================================

    Task<List<ServiceFollowUpDto>> GetFollowUpsAsync(
        long serviceEnquiryId);

    Task<List<ServiceFollowUpDto>> GetRecentFollowUpsAsync(
        DateOnly fromDate);

    Task<long> LogFollowUpAsync(
        LogServiceFollowUpDto dto,
        long userId);


    //===========================================================
    // Appointments : workshop visits of Service enquiries, in
    // the slots of the default Service Appointment time slot
    //===========================================================

    Task<AppointmentDayDto> GetAppointmentDayAsync(
        DateOnly date,
        long branchId,
        DateOnly? weekFrom = null);

    Task<List<ActiveAppointmentDto>> GetActiveAppointmentsAsync(
        long branchId);

    Task<int> CountAppointmentsAsync(
        DateOnly date,
        long branchId);

    // Website : free slots of a day at a service centre
    Task<List<PublicServiceSlotDto>> GetWebsiteSlotsAsync(
        DateOnly date,
        string? branchCode);

    Task<List<ServiceAppointmentDto>> GetEnquiryAppointmentsAsync(
        long serviceEnquiryId);

    Task<long> BookAppointmentAsync(
        BookServiceAppointmentDto dto,
        long userId);

    Task RescheduleAppointmentAsync(
        RescheduleServiceAppointmentDto dto,
        long userId);

    Task SetAppointmentStatusAsync(
        ServiceAppointmentStatusDto dto,
        long userId);


    //===========================================================
    // Appointments : list and form (Follow-ups & Appointments ›
    // Service Appointments page)
    //===========================================================

    // One list page (period, status, branch, search) + counts
    Task<PagedResult<ServiceAppointmentDto>> GetAppointmentPageAsync(
        ServiceAppointmentsPageRequest request);

    // Internal id of a live row (null when missing or deleted)
    Task<long?> GetAppointmentIdByPublicIdAsync(
        Guid publicId);

    Task<ServiceAppointmentDto?> GetAppointmentAsync(
        long id);

    // The form's save : move, advisor / note, status
    Task UpdateAppointmentAsync(
        long id,
        UpdateServiceAppointmentsDto dto,
        long userId);

    // Closed appointments only
    Task DeleteAppointmentAsync(
        long id,
        long userId);

    // The most recently deleted appointment; false when none
    Task<bool> RestoreAppointmentAsync(
        long userId);


    // Raises a Service Enquiry for every sold bike whose next
    // service is near (also run by every list read)
    Task<int> RaiseDueSchedulesAsync();
}
