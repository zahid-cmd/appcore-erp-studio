//===============================================================
// HR Progress : now shared (2026-11-27). The service lives in
// shared/components/utilities/progress-dialog/progress-bar.service
// as AppProgressService; this name stays for the HR pages.
//===============================================================

export
{
    AppProgressService as HrProgressService
}
from '../../../shared/components/utilities/progress-dialog/progress-bar.service';
