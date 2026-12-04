//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.ServiceSettings;


//===============================================================
// Service Policy Schedule
//
// One position in a Service Policy's schedule : the n-th free or
// paid service, due IntervalDays after the previous service (row 1 :
// after the sale date), plus GraceDays. Km is reference only.
// Rows are replaced as a whole when the policy is saved.
//===============================================================

public class ServicePolicySchedule
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long ServicePolicyScheduleId
    {
        get;
        set;
    }


    //===========================================================
    // Parent
    //===========================================================

    public long ServicePolicyId
    {
        get;
        set;
    }


    //===========================================================
    // Order
    //===========================================================

    // 1, 2, 3 ... (set by the server from the row order)
    public int SequenceNo
    {
        get;
        set;
    }


    //===========================================================
    // Service
    //===========================================================

    // Free / Paid
    public string ServiceType
    {
        get;
        set;
    } = string.Empty;


    // 1st, 2nd ... of its type (set by the server)
    public int ServiceTypeNo
    {
        get;
        set;
    }


    // e.g. "4th Free Service" (set by the server)
    public string ServiceName
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Due : this many days after the previous service (row 1 :
    // after the sale date). Days control the schedule.
    //===========================================================

    public int IntervalDays
    {
        get;
        set;
    }


    //===========================================================
    // Reference only : the usual km for this service (not enforced)
    //===========================================================

    public int IntervalKm
    {
        get;
        set;
    }


    //===========================================================
    // Grace days allowed after the due date
    //===========================================================

    public int GraceDays
    {
        get;
        set;
    }


    //===========================================================
    // Amount of the service (owner 2026-12-04 : priced on the
    // policy). Free : what the brand reimburses. Paid : what the
    // customer is charged. Carried to Scheduled Services.
    //===========================================================

    public decimal Amount
    {
        get;
        set;
    }


    //===========================================================
    // Audit Information
    //===========================================================

    public long CreatedBy
    {
        get;
        set;
    }


    public DateTime CreatedDate
    {
        get;
        set;
    }
}