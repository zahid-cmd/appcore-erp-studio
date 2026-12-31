//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Infrastructure.Persistence;
using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;
using WingsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Wings;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;


//===============================================================
// Enquiry Branch (owner 2026-12-03)
//
// A Sales Enquiry is made from a Sales Center branch (wing 01), a
// Service Enquiry from a Service Center branch (wing 02). The wing
// is read by CODE (WNG-<company>-<wing>, else the branch code
// BRN-<company>-<wing>-<n>), never by name.
//
// Checked when a NEW enquiry is saved from the form; an enquiry
// saved earlier keeps its branch, website enquiries pick their own
// branch.
//===============================================================

public static class EnquiryBranch
{
    public const int SalesCenter = 1;

    public const int ServiceCenter = 2;


    // "" = the branch may make this enquiry; else what to tell the user
    public static async Task<string>
        IssueAsync
        (
            AppDbContext context,
            long branchId,
            int wingNo,
            string? pageName = null
        )
    {
        // pageName : another page under the same rule (Service
        // Warranty claims, owner 2026-12-31)
        string page =
            pageName ?? (wingNo == ServiceCenter ? "Service enquiries" : "Sales enquiries");

        string center =
            wingNo == ServiceCenter ? "Service Center" : "Sales Center";

        BranchesEntity? branch =
            await context.Set<BranchesEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.BranchId == branchId && !x.IsDeleted);

        if (branch == null)
        {
            return "Branch not found. Log in to a branch first.";
        }

        string wingCode =
            await context.Set<WingsEntity>()
                .AsNoTracking()
                .Where(x => x.WingId == branch.WingId)
                .Select(x => x.WingCode)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        return WingNo(wingCode, branch.BranchCode) == wingNo
            ? string.Empty
            : $"{page} are made from a {center} branch. {branch.BranchName} is not one : change the working branch (top bar) to a {center} first.";
    }


    public static async Task
        RequireAsync
        (
            AppDbContext context,
            long branchId,
            int wingNo,
            string? pageName = null
        )
    {
        string issue =
            await IssueAsync(context, branchId, wingNo, pageName);

        if (issue.Length > 0)
        {
            throw new InvalidOperationException(issue);
        }
    }


    // WNG-<company>-<wing>, else BRN-<company>-<wing>-<n>; 0 : not told
    private static int WingNo(string? wingCode, string? branchCode)
    {
        string[] wing =
            (wingCode ?? string.Empty).Trim().Split('-');

        if (wing.Length >= 3 && wing[2].Length > 0 && wing[2].All(char.IsDigit) && int.TryParse(wing[2], out int byWing))
        {
            return byWing;
        }

        string[] branch =
            (branchCode ?? string.Empty).Trim().Split('-');

        return branch.Length >= 4 && branch[2].Length > 0 && branch[2].All(char.IsDigit) && int.TryParse(branch[2], out int byBranch)
            ? byBranch
            : 0;
    }
}
