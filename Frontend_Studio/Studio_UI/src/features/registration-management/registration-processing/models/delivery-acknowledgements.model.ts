//===============================================================
// Delivery Acknowledgements (hand-written page, NO Code Sync).
//
// The Registration Acknowledgement Slip of a Registration
// Completed profile is handed over : the profile moves to
// Delivered. Numbered as a voucher (RDA-010101-2627-11-00001).
// Never edited : cancelled (the profile goes back to Registration
// Completed). No accounting. Dates : yyyy-MM-dd.
//===============================================================

// An acknowledgement (list and view), or a profile that can be
// delivered (PublicId and Code empty)
export interface DeliveryAcknowledgement
{
    PublicId: string;
    // RDA-010101-2627-11-00001
    Code: string;
    BranchId: number;
    BranchName: string;
    DeliveryDate: string;
    RegistrationProfileId: number;
    ProfileNo: string;
    SalesInvoiceNo: string;
    CustomerName: string;
    CustomerPhone: string;
    ModelName: string;
    ChassisNo: string;
    EngineNo: string;
    ColorName: string;
    RegistrationTypeName: string;
    RegistrationNo: string;
    RegistrationDate: string;
    // Customer / Nominee
    ReceivedBy: string;
    ReceivedByName: string;
    ReceivedByPhone: string;
    Remarks: string;
    IsCancelled: boolean;
    CancelReason: string;
}
