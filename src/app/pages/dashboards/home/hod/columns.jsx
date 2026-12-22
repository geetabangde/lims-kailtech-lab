// New HOD dashboard (2026-12-10): column sets for the new tables.
import { badgeClass, fmtDate } from "./common";

const text = (key, header, extra = {}) => ({ id: key, accessorFn: (r) => r[key] ?? "", header, cell: (i) => i.getValue() || "-", ...extra });
const num = (key, header) => ({
  id: key,
  accessorFn: (r) => Number(r[key] ?? 0),
  header,
  filterFn: (row, id, v) => String(row.getValue(id)).includes(String(v)),
  cell: (i) => i.getValue(),
});
const date = (key, header) => ({
  id: key,
  accessorFn: (r) => r[key] || "",
  header,
  filterFn: (row, id, v) => fmtDate(row.getValue(id)).includes(String(v)),
  cell: (i) => fmtDate(i.getValue()),
});
const badge = (key, header) => ({ id: key, accessorFn: (r) => r[key] ?? "", header, cell: (i) => (i.getValue() ? <span className={badgeClass(i.getValue())}>{i.getValue()}</span> : "-") });

// Sr No is filled by HodTable from the row's position, so it stays 1, 2, 3 after filters / sorting.
const sr = (header = "Sr No") => ({ id: "sr", header, accessorFn: () => "", enableSorting: false, enableColumnFilter: false, cell: () => "" });
const clamp = (key, header) => ({
  id: key,
  accessorFn: (r) => r[key] ?? "",
  header,
  cell: (i) =>
    i.getValue() ? (
      <span className="line-clamp-2 min-w-[12rem]" title={i.getValue()}>{i.getValue()}</span>
    ) : (
      "-"
    ),
});

export const sampleColumns = (isCal) => [
  sr(),
  text("lrn", "LRN", { cell: (i) => <span className="font-medium text-primary-600 dark:text-primary-400">{i.getValue() || "-"}</span> }),
  text("brn", isCal ? "Inward" : "BRN"),
  text("product", isCal ? "Instrument" : "Product"),
  isCal ? text("tests", "Lab") : clamp("tests", "Test / Parameter"),
  text("chemist", isCal ? "Engineer" : "Chemist"),
  date("assigned_on", "Assigned On"),
  date("allotted_on", "Allotted On"),
  date("due_date", "Due Date"),
  {
    ...num("days_late", "Days Late"),
    cell: (i) => (i.getValue() > 0 ? <span className="font-semibold text-red-600">{i.getValue()}</span> : "0"),
  },
  badge("stage", "Stage"),
  text("progress", "Progress"),
  clamp("remark", "Remark"),
];

export const consumableColumns = (cat) => {
  const cols = [
    sr(),
    text("name", cat === "crm" ? "CRM" : cat === "glassware" ? "Glassware" : "Name"),
    text("id_no", "ID No"),
    text("lab", "Lab"),
    text("batch", "Batch"),
    date("expiry", "Expiry Date"),
    badge("expiry_status", "Expiry Status"),
    num("opening", "Opening Stock"),
    num("inward", "Inward (FY)"),
    num("consumed", cat === "glassware" ? "Breakage / Used (FY)" : "Consumed (FY)"),
    num("balance", cat === "glassware" ? "Final Qty" : cat === "chemical" ? "Closing Stock" : "Balance"),
  ];
  if (cat === "chemical") cols.push(badge("critical", "Critical Reagent"));
  if (cat === "glassware") {
    cols.push(badge("calibration", "Calibration"));
    cols.push(date("cal_due", "Calibration Due"));
  }
  return cols;
};

// Section V Re-order Alerts (2026-12-10)
export const reorderColumns = (cat) =>
  cat === "calibration"
    ? [sr("S.No"), text("name", "Equipment"), text("id_no", "ID"), text("lab", "Lab"), date("cal_due", "Calibration Due On"), badge("status", "Status"), text("action", "Action")]
    : [
        sr(),
        text("name", "Item"),
        text("category", "Category"),
        text("unit", "Unit"),
        num("minimum", "Minimum"),
        { ...num("dept_stock", "Department Stock"), cell: (i) => <span className="font-semibold text-red-600">{i.getValue()}</span> },
        num("store_stock", "Store Stock"),
        num("short_by", "Short By"),
        date("last_consumed", "Last Consumed"),
        badge("action", "Action"),
      ];

export const equipmentColumns = [
  sr("S.No"),
  text("name", "Equipment"),
  text("id_no", "ID"),
  text("make", "Make"),
  text("model", "Model"),
  text("serial", "Serial No"),
  text("lab", "Lab"),
  date("cal_due", "Calibration Due On"),
  badge("status", "Status"),
];
