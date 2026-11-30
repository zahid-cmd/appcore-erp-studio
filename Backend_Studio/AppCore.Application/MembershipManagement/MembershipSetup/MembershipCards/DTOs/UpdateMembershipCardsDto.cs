//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.MembershipManagement.MembershipSetup;


//===============================================================
// Update Membership Cards DTO
//
// Card Code and every ledger code are locked.
//===============================================================

public class UpdateMembershipCardsDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long MembershipCardId
    {
        get;
        set;
    }


    //===========================================================
    // Card Information
    //===========================================================

    // Typed; saved in UPPERCASE
    public string CardName
    {
        get;
        set;
    } = string.Empty;


    // 1 = lowest; unique
    public int CardRank
    {
        get;
        set;
    }


    // The look of the card (2026-11-29) : Silver / Gold / Platinum /
    // Blue / Emerald / Black
    public string CardDesign
    {
        get;
        set;
    } = "Gold";


    // Complimentary (owner 2026-11-30) : a card the company gives
    // free with a brand-new bike (assigned on its own page)
    public bool IsComplimentary
    {
        get;
        set;
    }


    //===========================================================
    // Status & Control
    //===========================================================

    public string Remarks
    {
        get;
        set;
    } = string.Empty;


    public bool IsActive
    {
        get;
        set;
    } = true;
}