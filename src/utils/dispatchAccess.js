// Who may use the "Send Reports & Invoice" email dispatch (calibration inward screen, testing signed reports, other lists).
// The server enforces the same rule (EmailDispatchController::dispatchManagerGate, env DISPATCH_ALLOWED_USER_IDS) - keep both lists in sync.
// Management = directors, managers, deputy/assistant managers, HODs. Add dispatch / customer-care staff to EXTRA_DISPATCH_USER_IDS
// (and to DISPATCH_ALLOWED_USER_IDS on the server) once the user names them.
export const DISPATCH_MANAGEMENT_IDS = [31, 113, 65, 37, 32, 90, 97, 41, 34, 33, 110, 136];
export const EXTRA_DISPATCH_USER_IDS = [];
// Testing team: may use the TESTING report email (Signed Reports page) only. Keep in sync with server env DISPATCH_TESTING_USER_IDS (default 43 = Anita Dhakad, 79 = Rituja Jawade).
export const DISPATCH_TESTING_USER_IDS = [43, 79];

// "Mark as Sent (offline)": the dispatch managers PLUS this named list (Anita Dhakad 43, Rituja Jawade 79, Manish Rathore 160). Keep in sync with the server env
// DISPATCH_MARK_SENT_USER_IDS (EmailDispatchController::markSentGate). It does NOT allow sending e-mails.
export const MARK_SENT_EXTRA_IDS = [43, 79, 160];

// Role-based rights (2026-11-25): permissions of the module "MIS - Sample Flow Tracker", ticked in Role Management / HRM > Extra Permissions.
// They ADD to the fixed lists above (the server applies the same "old list OR permission" rule). The ids are the rows created on 2026-11-25.
export const PERM_SEND_REPORTS = 498; // MIS: Action - Send / Resend Reports to Customers
export const PERM_MARK_SENT = 499; // MIS: Action - Mark Reports as Sent (offline)
function hasPerm(id) {
  try {
    const raw = localStorage.getItem("userPermissions") || "";
    const trimmed = raw.trim();
    if (!trimmed) return false;
    const list = trimmed.startsWith("[") ? JSON.parse(trimmed) : trimmed.split(",");
    return Array.isArray(list) && list.map(Number).includes(id);
  } catch {
    return false;
  }
}

export function canMarkSentOffline() {
  try {
    if (MARK_SENT_EXTRA_IDS.includes(Number(localStorage.getItem("userId")))) return true;
  } catch {
    /* ignore */
  }
  return hasPerm(PERM_MARK_SENT) || canSendDispatchEmail();
}

export function canSendTestingDispatchEmail() {
  try {
    return DISPATCH_TESTING_USER_IDS.includes(Number(localStorage.getItem("userId")));
  } catch {
    return false;
  }
}

export function canSendDispatchEmail() {
  let userId = NaN;
  let role = null;
  try {
    userId = Number(localStorage.getItem("userId"));
    role = localStorage.getItem("userRole");
  } catch {
    return false;
  }
  return DISPATCH_MANAGEMENT_IDS.includes(userId) || EXTRA_DISPATCH_USER_IDS.includes(userId) || role === "admin" || role === "4" || hasPerm(PERM_SEND_REPORTS);
}
