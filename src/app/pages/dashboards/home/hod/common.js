// New HOD dashboard (2026-12-10): shared helpers.
import { useEffect, useState } from "react";
import axios from "utils/axios";

export const DEPT_KEY = "hodDashboardDept";

export const PERIODS = [
  { value: "today", label: "Today" },
  { value: "month", label: "This month" },
  { value: "fy", label: "FY (from 01-04)" },
];

export const SUMMARY_COLS = [
  { value: "assigned", label: "Assigned", hint: "Samples assigned to the department" },
  { value: "allotted", label: "Allotted", hint: "Samples given to a chemist" },
  { value: "overdue", label: "Overdue", hint: "Tests pending past the due date" },
];

export const CHEMIST_COLS = [
  { value: "today", label: "Today" },
  { value: "month", label: "This month" },
  { value: "overdue", label: "Overdue" },
  { value: "longtat", label: "Long TAT" },
  { value: "longtat_overdue", label: "Overdue in long TAT" },
];

export const COL_LABELS = {
  assigned: "Assigned",
  allotted: "Allotted",
  overdue: "Overdue",
  today: "Allotted today",
  month: "Allotted this month",
  longtat: "Long TAT (pending)",
  longtat_overdue: "Overdue in long TAT",
  all: "All samples",
};

export const CONSUMABLE_CATS = [
  { value: "crm", label: "CRM" },
  { value: "secref", label: "Secondary Ref" },
  { value: "chemical", label: "Chemical" },
  { value: "glassware", label: "Glassware" },
];

// Section V Re-order Alerts (2026-12-10): stock below the minimum of item types the department uses.
export const REORDER_CATS = [
  { value: "chemical", label: "Chemical" },
  { value: "crm", label: "CRM" },
  { value: "secref", label: "Secondary Ref" },
  { value: "glassware", label: "Glassware" },
  // "Calibration" (notes) is unclear - skipped for now, to be added later (user 10-Dec)
];
// 10-Dec-2026 (Dharmendra sir): Equipment List opens on "Overdue + Due in 30 days"; other statuses by the filter.
export const EQUIP_STATUS = [
  { value: "due", label: "Overdue + Due in 30 days" },
  { value: "Overdue", label: "Overdue" },
  { value: "Due in 30 days", label: "Due in 30 days" },
  { value: "due2m", label: "Due in next 2 months" }, // 15-Dec-2026 (card layout)
  { value: "Valid", label: "Valid" },
  { value: "No calibration record", label: "No calibration record" },
  { value: "Calibration not required", label: "Calibration not required" },
  { value: "all", label: "All" },
];
export function equipMatch(row, status) {
  if (!status || status === "all") return true;
  if (status === "due") return row.status === "Overdue" || row.status === "Due in 30 days";
  if (status === "due2m") {
    const t = new Date();
    const p = (n) => String(n).padStart(2, "0");
    const iso = (d) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    const lim = new Date();
    lim.setMonth(lim.getMonth() + 2);
    return !!row.cal_due && row.status !== "Calibration not required" && row.cal_due >= iso(t) && row.cal_due <= iso(lim);
  }
  return row.status === status;
}
/** yyyy-mm-dd value within [from, to] (empty bound = open). Rows without a date pass only when no bound is set. */
export function inDateRange(v, from, to) {
  if (!from && !to) return true;
  const d = v ? String(v).slice(0, 10) : "";
  if (!d) return false;
  return (!from || d >= from) && (!to || d <= to);
}

export const INDENT_URL = "/dashboards/inventory/purchase-requisition/add-indent";
// 17-Dec-2026: the numbers on the Indent card open the indent LIST (own indents, this financial year); only the Raise Indent button opens the form
export const INDENT_LIST_URL = (show) => `/dashboards/inventory/purchase-requisition?mine=1&show=${show}`;

export const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: "36px",
    minWidth: "180px",
    borderColor: state.isFocused ? "#3b82f6" : "#d1d5db",
    boxShadow: state.isFocused ? "0 0 0 1px rgba(59, 130, 246, 0.5)" : "none",
    "&:hover": { borderColor: "#3b82f6" },
    borderRadius: "0.375rem",
    fontSize: "0.875rem",
  }),
  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  menu: (base) => ({ ...base, fontSize: "0.875rem" }),
  // Readable in light and dark theme (the menu is always white).
  option: (base, state) => ({
    ...base,
    color: state.isSelected ? "#ffffff" : "#1f2937",
    backgroundColor: state.isSelected ? "#2563eb" : state.isFocused ? "#eff6ff" : "#ffffff",
  }),
  singleValue: (base) => ({ ...base, color: "#1f2937" }),
};

/** Departments of the signed-in user: { loading, enabled, list }. */
export function useHodDepartments() {
  const [state, setState] = useState({ loading: true, enabled: false, list: [] });
  useEffect(() => {
    let alive = true;
    axios
      .get("/dashboard/hod/departments")
      .then((r) => {
        if (!alive) return;
        const list = Array.isArray(r.data?.data) ? r.data.data : [];
        setState({ loading: false, enabled: !!r.data?.enabled && list.length > 0, list });
      })
      .catch(() => alive && setState({ loading: false, enabled: false, list: [] }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

export function rememberedDept(list) {
  const saved = typeof window !== "undefined" ? window.localStorage.getItem(DEPT_KEY) : null;
  if (saved && list.some((d) => d.key === saved)) return saved;
  return list[0]?.key || "";
}

export function fmtDate(v) {
  if (!v) return "-";
  const s = String(v).slice(0, 10);
  const [y, m, d] = s.split("-");
  return y && m && d ? `${d}-${m}-${y}` : s;
}

const BADGE = {
  red: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  gray: "bg-gray-100 text-gray-600 dark:bg-dark-600 dark:text-dark-200",
};

export function badgeTone(text) {
  const t = String(text || "").toLowerCase();
  if (t.includes("overdue") || t.includes("expired") || t.includes("retest")) return "red";
  if (t.includes("due in") || t.includes("expiring") || t.includes("pending")) return "amber";
  if (t === "valid" || t.includes("issued")) return "green";
  if (t.includes("under") || t.includes("review") || t.includes("qa")) return "blue";
  return "gray";
}

export function badgeClass(text) {
  return `inline-block rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[badgeTone(text)]}`;
}

// 15-Dec-2026: "3D" raised card look for the Department Dashboard cards (visible border, coloured bottom edge, layered shadow, lifts on hover).
export const CARD_3D =
  "rounded-xl border-2 border-gray-300 border-b-[5px] border-b-primary-500 bg-white shadow-[0_2px_0_0_rgba(0,0,0,0.05),0_10px_18px_-6px_rgba(0,0,0,0.25)] transition duration-150 hover:-translate-y-0.5 hover:border-primary-400 hover:shadow-[0_2px_0_0_rgba(0,0,0,0.05),0_14px_22px_-6px_rgba(0,0,0,0.3)] dark:border-dark-500 dark:border-b-primary-500 dark:bg-dark-800";
