/* ============================================================
   User Profile
============================================================ */

export interface UserProfile
{
    // The id used in links and API calls (uuid v7)
    PublicId?:
        string;

    UserProfileId:
        number;

    ProfileCode:
        string;

    UserName:
        string;

    DisplayName:
        string;

    FullName:
        string;

    Email:
        string;

    MobileNo:
        string;

    //===========================================================
    // Designation
    //===========================================================

    DesignationId?:
        number | null;

    DesignationName?:
        string;

    //===========================================================
    // User Profile Photo
    //===========================================================

    UserPhotoPath?:
        string;

    UserPhotoData?:
        string;

    //===========================================================
    // Role Assignment
    //===========================================================

    HasRoleAssignment?:
        boolean;

    RoleProfileCount?:
        number;

    PrimaryRoleName?:
        string;

    //===========================================================
    // Status
    //===========================================================

    IsActive:
        boolean;

    // may sign printed documents (Mushak 6.3)
    IsDocumentSigningAuthority?:
        boolean;
}



/* ============================================================
   Create User Profile
============================================================ */

export interface CreateUserProfile
{
    ProfileCode:
        string;

    UserName:
        string;

    DisplayName:
        string;

    FullName:
        string;

    Email:
        string;

    MobileNo:
        string;

    //===========================================================
    // Designation
    //===========================================================

    DesignationId?:
        number | null;

    //===========================================================
    // User Profile Photo
    //===========================================================

    UserPhotoPath?:
        string;

    IsActive:
        boolean;

    // may sign printed documents (Mushak 6.3)
    IsDocumentSigningAuthority?:
        boolean;
}



/* ============================================================
   Update User Profile
============================================================ */

export interface UpdateUserProfile
{
    UserProfileId:
        number;

    ProfileCode:
        string;

    UserName:
        string;

    DisplayName:
        string;

    FullName:
        string;

    Email:
        string;

    MobileNo:
        string;

    //===========================================================
    // Designation
    //===========================================================

    DesignationId?:
        number | null;

    //===========================================================
    // User Profile Photo
    //===========================================================

    UserPhotoPath?:
        string;

    IsActive:
        boolean;

    // may sign printed documents (Mushak 6.3)
    IsDocumentSigningAuthority?:
        boolean;
}


/* ============================================================
   User Profile Defaults
============================================================ */

export interface UserProfileDefaults
{
    Code:
        string;
}