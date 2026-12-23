import { Fragment, useState, useEffect, useCallback } from "react";
import dayjs from "dayjs";
import clsx from "clsx";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { downloadCsv, downloadExcel } from "utils/exportList";
import { MonthPicker } from "../shared/MonthPicker"; // 07-Dec-2026 future months

// Sales Target & Planning - Step 1 (2026-11-30): Target vs Actual. Management sees the whole team, a salesperson only himself.
// Sales achieved = invoiced value before GST (line-wise to each job's salesperson); Collection = payments received.
const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
const PACE = {
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  red: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

const VERT = [
  ["testing", "Testing"],
  ["calibration", "Calibration"],
  ["environment", "Environment"],
];
const SEC = [
  ["B", "B. Calibration due this month"],
  ["C", "C. Calibration due next month"],
  ["D", "D. Last month's billing customers"],
  ["UT", "E1. Previous unbilled in Testing"],
  ["UC", "E2. Previous unbilled in Calibration"],
  ["E", "F. Additional planning"],
  ["O", "Other planned sales"],
  ["F", "G. Payment collection"],
];
const pctOf = (a, b) => (Number(b) ? `${Math.round((Number(a) / Number(b)) * 1000) / 10}%` : "-");

// 2026-12-01 Executive Monthly Plan: per salesperson split by vertical + summary of sections (opened with +)
function BdBreakdown({ r }) {
  const cell = "px-2 py-1 text-right whitespace-nowrap tabular-nums";
  return (
    <div className="grid grid-cols-1 gap-4 p-3 lg:grid-cols-2">
      <table className="text-xs">
        <thead>
          <tr className="bg-[#1F3864] text-white">
            <th className="px-2 py-1 text-left">Sales by vertical</th>
            {VERT.map(([k, l]) => (
              <th key={k} className="px-2 py-1 text-right">
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[
            ["Target (optional)", r.sales_target_v],
            ["Planned", r.sales_planned_v],
            ["Achieved", r.sales_achieved_v],
          ].map(([l, v]) => (
            <tr key={l} className="border-t border-gray-100 dark:border-dark-600">
              <td className="bg-[#F2F2F2] px-2 py-1 font-semibold dark:bg-dark-700">{l}</td>
              {VERT.map(([k]) => (
                <td key={k} className={cell}>
                  {Number(v?.[k]) ? inr(v[k]) : "-"}
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-gray-100 dark:border-dark-600">
            <td className="bg-[#F2F2F2] px-2 py-1 font-semibold dark:bg-dark-700">Unplanned billing</td>
            <td className={cell} colSpan={3}>
              {inr(r.unplanned)} <span className="text-[10px] text-gray-400">achieved minus customers in B to E</span>
            </td>
          </tr>
        </tbody>
      </table>
      <table className="text-xs">
        <thead>
          <tr className="bg-[#1F3864] text-white">
            <th className="px-2 py-1 text-left">Summary of sections</th>
            <th className="px-2 py-1 text-right">Customers</th>
            <th className="px-2 py-1 text-right">Planned</th>
            <th className="px-2 py-1 text-right">Achieved</th>
            <th className="px-2 py-1 text-right">Achieved %</th>
            <th className="px-2 py-1 text-right">Gap</th>
          </tr>
        </thead>
        <tbody>
          {SEC.filter(([x]) => x !== "O" || r.sections?.O?.rows).map(([x, l]) => {
            const v = r.sections?.[x] || { planned: 0, achieved: 0, rows: 0 };
            return (
              <tr key={x} className="border-t border-gray-100 dark:border-dark-600">
                <td className="bg-[#F2F2F2] px-2 py-1 font-semibold dark:bg-dark-700">{l}</td>
                <td className={cell}>{v.rows}</td>
                <td className={cell}>{inr(v.planned)}</td>
                <td className={cell}>{inr(v.achieved)}</td>
                <td className={cell}>{pctOf(v.achieved, v.planned)}</td>
                <td className={cell}>{inr((Number(v.planned) || 0) - (Number(v.achieved) || 0))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Pct({ value, pace }) {
  if (value === null || value === undefined) return <span className="text-gray-400">no target</span>;
  return <span className={clsx("rounded-full px-2 py-0.5 text-xs font-semibold", PACE[pace] || "")}>{value}%</span>;
}

export default function TargetVsActual() {
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null); // {bd_id, name, kind}
  const [rows, setRows] = useState({ loading: false, data: [], total: 0 });
  // 18-Dec-2026: opened from a name on the Personal dashboard card (?bd=ID) -> this page shows only that salesperson (no other BDs)
  const [onlyBd] = useState(() => Number(new URLSearchParams(window.location.search).get("bd")) || null);
  const [openBd, setOpenBd] = useState(() => Number(new URLSearchParams(window.location.search).get("bd")) || null); // one salesperson breakdown open at a time

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get("/sales-target/tracker", { params: { month } });
      setData(res.data);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load Target vs Actual");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  // opened from the Personal dashboard (?bd=ID): bring that salesperson's row (already expanded) into view
  useEffect(() => {
    if (data && openBd) document.getElementById(`bd-row-${openBd}`)?.scrollIntoView({ block: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    if (!detail) return undefined;
    let live = true;
    setRows({ loading: true, data: [], total: 0 });
    axios
      .get("/sales-target/details", { params: { month, bd_id: detail.bd_id, kind: detail.kind } })
      .then((res) => live && setRows({ loading: false, data: res.data?.data || [], total: res.data?.total || 0 }))
      .catch((e) => {
        if (!live) return;
        setRows({ loading: false, data: [], total: 0 });
        toast.error(e?.response?.data?.message || "Failed to load the list");
      });
    return () => {
      live = false;
    };
  }, [detail, month]);

  const list = (data?.data || []).filter((r) => !onlyBd || Number(r.bd_id) === onlyBd);
  const t = onlyBd ? list[0] || null : data?.totals;
  const unassigned = onlyBd ? null : data?.unassigned;
  const manage = !!data?.can_manage;
  const th = "px-3 py-2.5";
  const num = "px-3 py-2 text-right whitespace-nowrap";
  const open = (r, kind) => setDetail({ bd_id: r.bd_id, name: r.name, kind });
  const link = "cursor-pointer text-primary-600 hover:underline";

  // Step 4: bell reminders to salespersons with a target who have not submitted their plan / are more than 10 points behind pace
  const [sending, setSending] = useState(false);
  const sendReminders = async () => {
    if (!window.confirm("Send a reminder (bell notification) to every salesperson whose plan is not submitted or who is far behind pace this month?")) return;
    try {
      setSending(true);
      const res = await axios.post("/sales-target/send-reminders", { month });
      if (res.data?.status) {
        const s = res.data.sent || {};
        const who = [
          s.not_submitted?.length ? `plan not submitted: ${s.not_submitted.join(", ")}` : "",
          s.behind_pace?.length ? `behind pace: ${s.behind_pace.join(", ")}` : "",
        ].filter(Boolean);
        toast.success(`${res.data.message}${who.length ? ` (${who.join("; ")})` : ""}`);
      } else toast.error(res.data?.message || "Could not send reminders");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not send reminders");
    } finally {
      setSending(false);
    }
  };

  // Step 4: clean printable report for the monthly meeting (browser "Save as PDF")
  const printReport = () => {
    const esc = (v) => String(v ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    const p = (v) => (v === null || v === undefined ? "-" : `${v}%`);
    const rowsHtml = list
      .map(
        (r) => `<tr><td>${esc(r.name)}</td><td>${r.has_target ? inr(r.sales_target) : "-"}</td><td>${inr(r.sales_planned)}</td><td>${inr(r.sales_achieved)}</td><td>${r.has_target ? inr(r.sales_shortfall) : "-"}</td><td class="${r.sales_pace || ""}">${p(r.sales_percent)}</td><td>${inr(r.unplanned)}</td><td>${r.has_target ? inr(r.payment_target) : "-"}</td><td>${inr(r.payment_planned)}</td><td>${inr(r.payment_achieved)}</td><td>${r.has_target ? inr(r.payment_shortfall) : "-"}</td><td class="${r.payment_pace || ""}">${p(r.payment_percent)}</td><td>${r.plan_submitted_on ? dayjs(r.plan_submitted_on).format("DD/MM") : "no"}</td></tr>`,
      )
      .join("");
    const un = unassigned ? `<tr class="un"><td>Unassigned</td><td></td><td></td><td>${inr(unassigned.sales_achieved)}</td><td></td><td></td><td></td><td></td><td></td><td>${inr(unassigned.payment_achieved)}</td><td></td><td></td><td></td></tr>` : "";
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Target vs Actual ${month}</title><style>
      body{font-family:Arial,sans-serif;font-size:12px;margin:24px;color:#111}h1{font-size:18px;margin:0 0 4px}p{margin:0 0 12px;color:#555}
      table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:right}th{background:#e5e7eb}
      td:first-child,th:first-child{text-align:left}.green{background:#d1fae5}.amber{background:#fef3c7}.red{background:#fee2e2}.un td{font-style:italic;color:#555}
      tfoot td{font-weight:bold;background:#f3f4f6}@media print{body{margin:8mm}}</style></head><body>
      <h1>Sales Target vs Actual - ${dayjs(`${month}-01`).format("MMMM YYYY")}</h1>
      <p>Sales = invoiced value before GST, credited to the salesperson of each job. Collection = payments received. Expected by today: ${data?.expected_percent}%. Printed ${dayjs().format("DD/MM/YYYY HH:mm")}.</p>
      <table><thead><tr><th>Salesperson</th><th>Sales target</th><th>Planned</th><th>Achieved</th><th>Shortfall</th><th>%</th><th>Unplanned</th><th>Collection target</th><th>Planned</th><th>Collected</th><th>Shortfall</th><th>%</th><th>Plan submitted</th></tr></thead>
      <tbody>${rowsHtml}${un}</tbody>
      <tfoot><tr><td>Total</td><td>${inr(t?.sales_target)}</td><td></td><td>${inr(t?.sales_achieved)}</td><td></td><td></td><td></td><td>${inr(t?.payment_target)}</td><td></td><td>${inr(t?.payment_achieved)}</td><td></td><td></td><td></td></tr></tfoot></table>
      <script>window.onload=function(){window.print()}</script></body></html>`;
    const w = window.open("", "_blank");
    if (!w) return toast.error("Please allow pop-ups for this site to print");
    w.document.write(html);
    w.document.close();
  };

  const exportSheet = (excel) => {
    const head = ["Salesperson", "Sales target", "Sales planned", "Sales achieved", "Sales shortfall", "Sales %", "Collection target", "Collection planned", "Collected", "Collection shortfall", "Collection %", "Plan submitted", "Unplanned billing", ...VERT.flatMap(([, l]) => [`${l} target`, `${l} planned`, `${l} achieved`]), ...SEC.flatMap(([x]) => [`${x} planned`, `${x} achieved`])];
    const lines = list.map((r) =>
      [
        r.name, r.sales_target, r.sales_planned ?? 0, r.sales_achieved, r.sales_shortfall, r.sales_percent ?? "", r.payment_target, r.payment_planned ?? 0, r.payment_achieved, r.payment_shortfall, r.payment_percent ?? "", r.plan_submitted_on ?? "",
        r.unplanned ?? 0,
        ...VERT.flatMap(([k]) => [r.sales_target_v?.[k] ?? 0, r.sales_planned_v?.[k] ?? 0, r.sales_achieved_v?.[k] ?? 0]),
        ...SEC.flatMap(([x]) => [r.sections?.[x]?.planned ?? 0, r.sections?.[x]?.achieved ?? 0]),
      ],
    );
    if (unassigned) lines.push(["Unassigned", "", "", unassigned.sales_achieved, "", "", "", "", unassigned.payment_achieved, "", "", ""]);
    const rows = lines.map((l) => head.map((_, i) => l[i] ?? ""));
    (excel ? downloadExcel : downloadCsv)(`target vs actual ${month}`, head, rows);
  };

  return (
    <Page title="Target vs Actual">
      <div className="transition-content px-[var(--margin-x)] pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <h1 className="text-xl font-bold text-gray-800 dark:text-dark-50">Target vs Actual{onlyBd && list[0] ? ` - ${list[0].name}` : ""}</h1>
            {onlyBd && manage && (<Link to="/dashboards/sales/target-vs-actual" className="text-xs font-medium text-primary-600 hover:underline">Show all salespersons</Link>)}
            <p className="text-xs text-gray-500">
              Sales = invoiced value before GST, credited to the salesperson of each job. Collection = payments received. Click a figure to see the
              invoices / payments behind it.
            </p>
          </div>
          <div className="flex items-end gap-3">
            <MonthPicker value={month} onChange={setMonth} />
            {manage && !onlyBd && (
              <Link to="/dashboards/sales/sales-targets" className="flex h-9 items-center rounded-lg bg-primary-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-700">
                Set targets
              </Link>
            )}
            {manage && !onlyBd && (
              <button onClick={sendReminders} disabled={!list.length || sending} className="h-9 rounded-lg border border-amber-400 bg-amber-50 px-4 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50">
                {sending ? "Sending..." : "Send reminders"}
              </button>
            )}
            <button onClick={printReport} disabled={!list.length} className="h-9 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-dark-500 dark:text-dark-100">
              Print / PDF
            </button>
            <button onClick={() => exportSheet(false)} disabled={!list.length} className="h-9 rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">
              Export CSV
            </button>
            <button onClick={() => exportSheet(true)} disabled={!list.length} className="h-9 rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">
              Export Excel
            </button>
          </div>
        </div>

        {data && (
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-dark-500 dark:bg-dark-800">
              <div className="text-xs text-gray-500">Expected by today</div>
              <div className="text-2xl font-bold text-gray-800 dark:text-dark-50">{data.expected_percent}%</div>
              <div className="text-[11px] text-gray-400">green = on pace, amber = up to 10 points behind, red = more</div>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-dark-500 dark:bg-dark-800">
              <div className="text-xs text-gray-500">{manage ? "Team sales" : "My sales"}</div>
              <div className="text-2xl font-bold text-gray-800 dark:text-dark-50">{inr(t?.sales_achieved)}</div>
              <div className="text-[11px] text-gray-400">target {inr(t?.sales_target)}</div>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-dark-500 dark:bg-dark-800">
              <div className="text-xs text-gray-500">{manage ? "Team collection" : "My collection"}</div>
              <div className="text-2xl font-bold text-gray-800 dark:text-dark-50">{inr(t?.payment_achieved)}</div>
              <div className="text-[11px] text-gray-400">target {inr(t?.payment_target)}</div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-200 text-xs font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100">
              <tr>
                <th className={clsx(th, "w-8")} rowSpan={2} title="Open a salesperson: split by Testing / Calibration / Environment and summary of sections" />
                <th className={clsx(th, "text-left")} rowSpan={2}>
                  Salesperson
                </th>
                <th className={clsx(th, "border-l border-gray-300 text-center")} colSpan={7}>
                  Sales (invoiced, before GST)
                </th>
                <th className={clsx(th, "border-l border-gray-300 text-center")} colSpan={6}>
                  Collection (payments)
                </th>
                <th className={clsx(th, "border-l border-gray-300 text-center")} colSpan={5}>
                  Activities (done / target)
                </th>
                <th className={clsx(th, "border-l border-gray-300 text-center")} rowSpan={2}>
                  Plan
                </th>
              </tr>
              <tr>
                <th className={clsx(th, "border-l border-gray-300 text-right")}>Target</th>
                <th className={clsx(th, "text-right")}>Planned</th>
                <th className={clsx(th, "text-right")}>Planning gap</th>
                <th className={clsx(th, "text-right")}>Achieved</th>
                <th className={clsx(th, "text-right")}>Shortfall</th>
                <th className={clsx(th, "text-right")}>%</th>
                <th className={clsx(th, "text-right")} title="Achieved minus the customers planned in sections B to E">
                  Unplanned
                </th>
                <th className={clsx(th, "border-l border-gray-300 text-right")}>Target</th>
                <th className={clsx(th, "text-right")}>Planned</th>
                <th className={clsx(th, "text-right")}>Planning gap</th>
                <th className={clsx(th, "text-right")}>Collected</th>
                <th className={clsx(th, "text-right")}>Shortfall</th>
                <th className={clsx(th, "text-right")}>%</th>
                <th className={clsx(th, "border-l border-gray-300 text-right")}>Old contacted</th>
                <th className={clsx(th, "text-right")}>New approached</th>
                <th className={clsx(th, "text-right")}>New added</th>
                <th className={clsx(th, "text-right")}>ARC identified</th>
                <th className={clsx(th, "text-right")}>ARC signed</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={21} className="px-3 py-6 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={21} className="px-3 py-6 text-center text-gray-500">
                    No data for this month.
                  </td>
                </tr>
              ) : (
                list.map((r) => (
                  <Fragment key={r.bd_id}>
                  <tr id={`bd-row-${r.bd_id}`} className={clsx("border-t border-gray-100 dark:border-dark-600", openBd === r.bd_id && "bg-primary-50/60 dark:bg-dark-700")}>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        title={openBd === r.bd_id ? "Close" : "Split by Testing / Calibration / Environment and summary of sections"}
                        onClick={() => setOpenBd(openBd === r.bd_id ? null : r.bd_id)}
                        className={clsx(
                          "inline-flex h-5 w-5 items-center justify-center rounded border text-sm font-bold leading-none",
                          openBd === r.bd_id ? "border-primary-600 bg-primary-600 text-white" : "border-primary-400 text-primary-700 hover:bg-primary-50 dark:text-primary-300",
                        )}
                      >
                        {openBd === r.bd_id ? "\u2212" : "+"}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-medium text-gray-800 dark:text-dark-100">{r.name}</td>
                    <td className={clsx(num, "border-l border-gray-100 dark:border-dark-600")}>{r.has_target ? inr(r.sales_target) : "-"}</td>
                    <td className={num}>{inr(r.sales_planned)}</td>
                    <td className={clsx(num, r.sales_planning_gap > 0 && "text-amber-600")}>{r.sales_planning_gap === null || r.sales_planning_gap === undefined ? "-" : inr(r.sales_planning_gap)}</td>
                    <td className={num}>
                      <span className={link} onClick={() => open(r, "sales")}>
                        {inr(r.sales_achieved)}
                      </span>
                    </td>
                    <td className={num}>{r.has_target ? inr(r.sales_shortfall) : "-"}</td>
                    <td className={num}>
                      <Pct value={r.sales_percent} pace={r.sales_pace} />
                    </td>
                    <td className={clsx(num, Number(r.unplanned) > 0 && "text-sky-700")}>{inr(r.unplanned)}</td>
                    <td className={clsx(num, "border-l border-gray-100 dark:border-dark-600")}>{r.has_target ? inr(r.payment_target) : "-"}</td>
                    <td className={num}>{inr(r.payment_planned)}</td>
                    <td className={clsx(num, r.payment_planning_gap > 0 && "text-amber-600")}>{r.payment_planning_gap === null || r.payment_planning_gap === undefined ? "-" : inr(r.payment_planning_gap)}</td>
                    <td className={num}>
                      <span className={link} onClick={() => open(r, "payment")}>
                        {inr(r.payment_achieved)}
                      </span>
                    </td>
                    <td className={num}>{r.has_target ? inr(r.payment_shortfall) : "-"}</td>
                    <td className={num}>
                      <Pct value={r.payment_percent} pace={r.payment_pace} />
                    </td>
                    {["old_contacted", "new_approached", "new_added", "arc_identified", "arc_signed"].map((k, idx) => (
                      <td key={k} className={clsx(num, idx === 0 && "border-l border-gray-100 dark:border-dark-600")}>
                        {r[`${k}_achieved`] ?? 0} / {r.has_target ? r[`${k}_target`] : "-"}
                      </td>
                    ))}
                    <td className={clsx(num, "border-l border-gray-100 text-center dark:border-dark-600")}>
                      <Link to={`/dashboards/sales/my-plan?month=${month}&bd_id=${r.bd_id}`} className="text-xs font-semibold text-primary-600 hover:underline">
                        {r.plan_submitted_on ? `submitted ${dayjs(r.plan_submitted_on).format("DD/MM")}` : "not submitted"}
                      </Link>
                    </td>
                  </tr>
                  {openBd === r.bd_id && (
                    <tr className="border-t border-gray-100 bg-primary-50/30 dark:border-dark-600 dark:bg-dark-700/60">
                      <td colSpan={21}>
                        <BdBreakdown r={r} />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))
              )}
              {!loading && unassigned && (
                <tr className="border-t border-gray-100 italic text-gray-500 dark:border-dark-600">
                  <td />
                  <td className="px-3 py-2">Unassigned (no salesperson on the job / payment)</td>
                  <td className={num} colSpan={3} />
                  <td className={num}>
                    <span className={link} onClick={() => open({ bd_id: 0, name: "Unassigned" }, "sales")}>
                      {inr(unassigned.sales_achieved)}
                    </span>
                  </td>
                  <td className={num} colSpan={6} />
                  <td className={num}>
                    <span className={link} onClick={() => open({ bd_id: 0, name: "Unassigned" }, "payment")}>
                      {inr(unassigned.payment_achieved)}
                    </span>
                  </td>
                  <td colSpan={8} />
                </tr>
              )}
            </tbody>
            {!loading && list.length > 0 && manage && !onlyBd && (
              <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold dark:border-dark-500 dark:bg-dark-700">
                <tr>
                  <td />
                  <td className="px-3 py-2">Total</td>
                  <td className={num}>{inr(t?.sales_target)}</td>
                  <td className={num}>{inr(list.reduce((a, r) => a + (Number(r.sales_planned) || 0), 0))}</td>
                  <td className={num} />
                  <td className={num}>{inr(t?.sales_achieved)}</td>
                  <td className={num} colSpan={2} />
                  <td className={num}>{inr(list.reduce((a, r) => a + (Number(r.unplanned) || 0), 0))}</td>
                  <td className={num}>{inr(t?.payment_target)}</td>
                  <td className={num}>{inr(list.reduce((a, r) => a + (Number(r.payment_planned) || 0), 0))}</td>
                  <td className={num} />
                  <td className={num}>{inr(t?.payment_achieved)}</td>
                  <td colSpan={8} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {detail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setDetail(null)}>
            <div className="max-h-[85vh] w-full max-w-4xl overflow-hidden rounded-xl bg-white shadow-xl dark:bg-dark-800" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between bg-primary-600 px-4 py-3 text-white">
                <div className="font-semibold">
                  {detail.name} - {detail.kind === "sales" ? "invoices" : "payments"} - {dayjs(`${month}-01`).format("MMM YYYY")} - total {inr(rows.total)}
                </div>
                <button onClick={() => setDetail(null)} className="rounded px-2 text-lg leading-none hover:bg-primary-700">
                  ×
                </button>
              </div>
              <div className="max-h-[70vh] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-gray-200 text-xs font-semibold uppercase text-gray-800 dark:bg-dark-700 dark:text-dark-100">
                    {detail.kind === "sales" ? (
                      <tr>
                        <th className={clsx(th, "text-left")}>Invoice</th>
                        <th className={clsx(th, "text-left")}>Date</th>
                        <th className={clsx(th, "text-left")}>Type</th>
                        <th className={clsx(th, "text-left")}>Customer</th>
                        <th className={clsx(th, "text-right")}>Invoice value</th>
                        <th className={clsx(th, "text-right")}>Share</th>
                        <th className={clsx(th, "text-right")}>Credited</th>
                      </tr>
                    ) : (
                      <tr>
                        <th className={clsx(th, "text-left")}>Receipt</th>
                        <th className={clsx(th, "text-left")}>Date</th>
                        <th className={clsx(th, "text-left")}>Customer</th>
                        <th className={clsx(th, "text-right")}>Amount</th>
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {rows.loading ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-gray-500">
                          Loading...
                        </td>
                      </tr>
                    ) : rows.data.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-gray-500">
                          Nothing in this month.
                        </td>
                      </tr>
                    ) : detail.kind === "sales" ? (
                      rows.data.map((x, i) => (
                        <tr key={i} className="border-t border-gray-100 dark:border-dark-600">
                          <td className="px-3 py-1.5">{x.invoiceno}</td>
                          <td className="px-3 py-1.5">{dayjs(x.invoicedate).format("DD/MM/YYYY")}</td>
                          <td className="px-3 py-1.5">
                            {x.type}
                            {x.ref_id ? ` #${x.ref_id}` : ""}
                          </td>
                          <td className="px-3 py-1.5">{x.customer}</td>
                          <td className={num}>{inr(x.invoice_taxable)}</td>
                          <td className={num}>{x.share_percent}%</td>
                          <td className={num}>{inr(x.credited)}</td>
                        </tr>
                      ))
                    ) : (
                      rows.data.map((x, i) => (
                        <tr key={i} className="border-t border-gray-100 dark:border-dark-600">
                          <td className="px-3 py-1.5">{x.receiptno}</td>
                          <td className="px-3 py-1.5">{dayjs(x.paymentdate).format("DD/MM/YYYY")}</td>
                          <td className="px-3 py-1.5">{x.customer}</td>
                          <td className={num}>{inr(x.paymentamount)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
