//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Service Uses (manual entity : not generated)
//
// Owner 2026-11-30 : the free-service windows are gone. A row is
// written ONLY when a free service of a membership is claimed on a
// job card (Job Card Opening). "In Job" / "Taken" are never stored :
// they are read from the job card and its posted service invoice.
// A cancelled job card does not count (its row is removed with it).
//
// Database rules (MembershipServiceUses.sql) :
//   one row per (MembershipId, ServiceNo)
//   one row per job card
//===============================================================

public class MembershipServiceUses
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long MembershipServiceUseId
    {
        get;
        set;
    }


    //===========================================================
    // The service
    //===========================================================

    public long MembershipId
    {
        get;
        set;
    }


    // 1 .. the membership's free services
    public int ServiceNo
    {
        get;
        set;
    }


    // The due date it was claimed against
    public DateOnly DueDate
    {
        get;
        set;
    }


    // The job date (the day the bike came in)
    public DateOnly UsedDate
    {
        get;
        set;
    }


    //===========================================================
    // The job card (null : moved from the old windows)
    //===========================================================

    public long? JobCardId
    {
        get;
        set;
    }


    public string JobCardNo
    {
        get;
        set;
    } = string.Empty;


    // Convert : this free service pays the paid regular service of
    // the same job card (Service Invoice waiver)
    public bool IsConverted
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
