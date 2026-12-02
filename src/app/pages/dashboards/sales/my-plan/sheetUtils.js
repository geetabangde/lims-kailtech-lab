// 2026-12-01: shared helpers for My Monthly Plan in management's Executive Monthly Plan layout.
import dayjs from "dayjs";

export const VERT = [
  ["testing", "Testing"],
  ["calibration", "Calibration"],
  ["environment", "Environment"],
];
export const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
export const inrBlank = (v) => (Number(v) ? inr(v) : "");
export const vsum = (o) => VERT.reduce((t, [k]) => t + (Number(o?.[k]) || 0), 0);
export const zeroV = () => ({ testing: 0, calibration: 0, environment: 0 });
export const addV = (a, b) => Object.fromEntries(VERT.map(([k]) => [k, (Number(a?.[k]) || 0) + (Number(b?.[k]) || 0)]));
export const plannedOf = (r) => {
  const p = r?.details?.planned;
  return p && typeof p === "object" && VERT.some(([k]) => Number(p[k]) > 0) ? p : null;
};
export const pctOf = (a, b) => (Number(b) ? `${Math.round((Number(a) / Number(b)) * 1000) / 10}%` : "");

// management sheet colours: blue = from LIMS, green = YTD from LIMS, yellow = typed by the salesperson
export const TONE = {
  yellow: "bg-[#FFF2CC] dark:bg-yellow-900/30",
  blue: "bg-[#DDEBF7] dark:bg-sky-900/30",
  green: "bg-[#E2EFDA] dark:bg-green-900/30",
  head: "bg-[#1F3864] text-white",
  sub: "bg-[#F2F2F2] dark:bg-dark-700",
};

export const SHEET_SECTIONS = {
  B: { blueKey: "last_year", blueLabel: "Last year", section: "repeat" },
  C: { blueKey: "last_year", blueLabel: "Last year", section: "repeat" },
  D: { blueKey: "last_month", blueLabel: "Last month", section: "billing" },
  E: { blueKey: null, blueLabel: null, section: "new" },
  O: { blueKey: "last_month", blueLabel: "Last month", section: "sales" },
  UT: { blueKey: "unbilled", blueLabel: "Unbilled value", section: "unbilled_t" },
  UC: { blueKey: "unbilled", blueLabel: "Unbilled value", section: "unbilled_c" },
};

export function sheetTitles(month) {
  const m = dayjs(`${month}-01`);
  const n = m.add(1, "month");
  return {
    B: `B. Calibration due ${m.format("MMM YYYY")} (done ${m.subtract(12, "month").format("MMM YYYY")})`,
    C: `C. Calibration due ${n.format("MMM YYYY")} (done ${n.subtract(12, "month").format("MMM YYYY")})`,
    D: "D. Last month's billing customers",
    U: "E. Previous unbilled customers",
    UT: "E1. Previous unbilled customers in Testing",
    UC: "E2. Previous unbilled customers in Calibration",
    E: "F. Additional planning",
    F: "G. Payment collection - outstanding customers",
    O: "Other planned sales (earlier table 3 - not in the management sheet)",
  };
}


// 2026-12-02: behind pace = red, on pace or ahead = green (pace = share of the month gone: day of month / days in month)
export const PACE_CLS = {
  red: "bg-red-100 text-red-800 font-semibold dark:bg-red-900/30 dark:text-red-300",
  green: "bg-green-100 text-green-800 font-semibold dark:bg-green-900/30 dark:text-green-300",
};
export const paceTone = (percent, expected) => (percent === null || percent === undefined || expected === null || expected === undefined ? "" : Number(percent) < Number(expected) ? PACE_CLS.red : PACE_CLS.green);
