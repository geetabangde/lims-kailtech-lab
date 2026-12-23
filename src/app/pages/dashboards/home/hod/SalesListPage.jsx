// Records behind a Sales dashboard card (15-Dec-2026): the list has exactly the rows counted on the card (same period / BD / status).
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "utils/axios";
import dayjs from "dayjs";
import { Page } from "components/shared/Page";
import { ExportButtons } from "components/shared/ExportButtons";

const TITLES = {
  enq_received: "Enquiries received", enq_pending: "Enquiries pending (no quotation yet)", enq_quoted: "Enquiries - quotation sent", enq_regretted: "Enquiries regretted",
  q_prepared: "Quotations prepared", q_won: "Quotations - order received", q_followup: "Quotations - follow-up (open)", q_lost: "Quotations - lost / closed", q_old: "Open quotations older than 30 days",
};
const PERIODS = { today: "Today", month: "This month", fy: "Financial year" };
const inr = (v) => (v === null || v === undefined ? "Not known" : `₹ ${Math.round(Number(v)).toLocaleString("en-IN")}`);

export default function SalesListPage() {
  const [sp] = useSearchParams();
  const dept = sp.get("dept") || "sales";
  const kind = sp.get("kind") || "";
  const period = sp.get("period") || "month";
  const type = sp.get("type") || "";
  const bd = sp.get("bd") || "";
  const bdName = sp.get("bd_name") || "";
  const [state, setState] = useState({ loading: true, rows: [], count: 0, total: 0, error: "" });
  const [q, setQ] = useState("");

  useEffect(() => {
    let alive = true;
    setState((o) => ({ ...o, loading: true, error: "" }));
    axios
      .get("/dashboard/hod/sales-list", { params: { dept, kind, period, type: type || undefined, bd: bd || undefined } })
      .then((r) => alive && setState({ loading: false, rows: r.data?.data || [], count: r.data?.count || 0, total: r.data?.total_value || 0, error: "", from: r.data?.from, to: r.data?.to }))
      .catch((e) => alive && setState({ loading: false, rows: [], count: 0, total: 0, error: e?.response?.data?.message || "Could not load the list" }));
    return () => {
      alive = false;
    };
  }, [dept, kind, period, type, bd]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? state.rows.filter((r) => [r.customer, r.ref, r.by, r.type, r.status].join(" ").toLowerCase().includes(t)) : state.rows;
  }, [state.rows, q]);

  const title = `${TITLES[kind] || "Sales"}${type ? ` - ${type === "calibration" ? "Calibration" : "Testing"}` : ""}`;
  return (
    <Page title="Sales dashboard - records">
      <div className="transition-content w-full px-[var(--margin-x)] pb-8 pt-5">
        <div className="mb-1 text-xs text-gray-500"><Link to="/dashboards/home" className="text-primary-600 hover:underline">Department Dashboard</Link> / Sales</div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-dark-50">{title}</h2>
        <p className="mb-4 text-sm text-gray-500 dark:text-dark-300">
          {PERIODS[period] || period}{state.from ? ` (${dayjs(state.from).format("DD-MM-YYYY")} to ${dayjs(state.to).format("DD-MM-YYYY")})` : ""}{bdName ? ` · ${bdName}` : bd ? "" : " · all BDs in your view"} ·{" "}
          <b>{state.count}</b> record{state.count === 1 ? "" : "s"} · value <b>{inr(state.total)}</b>
        </p>
        <div className="mb-3 flex items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer / reference / BD..." className="w-full max-w-sm rounded border border-gray-300 px-3 py-1.5 text-sm dark:border-dark-500 dark:bg-dark-700" />
          <Link to="/dashboards/home" className="rounded-md border border-primary-500 px-3 py-1.5 text-sm font-medium text-primary-600 hover:bg-primary-50 dark:hover:bg-dark-700">Back to dashboard</Link>
          <ExportButtons name={title} className="ml-auto" disabled={state.loading || !rows.length} getData={() => ({
            headers: ["S.No", "Date", "Type", "Reference", "Customer", "Status", "Note", "Value", "BD"],
            rows: rows.map((r, i) => [i + 1, r.date ? dayjs(r.date).format("DD-MM-YYYY") : "", r.type || "", r.ref, r.customer || "", r.status || "", r.note || "", r.value === null || r.value === undefined ? "Not known" : Math.round(Number(r.value)), r.by || ""]),
          })} />
        </div>
        {state.error ? <div className="text-sm text-red-600">{state.error}</div> : state.loading ? <div className="text-sm text-gray-500">Loading...</div> : (
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white dark:border-dark-600 dark:bg-dark-800">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
                <tr>{["S.No", "Date", "Type", "Reference", "Customer", "Status", "Value", "BD", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={9} className="px-3 py-4 text-gray-500">No records.</td></tr> : rows.map((r, i) => (
                  <tr key={`${r.kind}-${r.type}-${r.id}`} className="border-t border-gray-100 dark:border-dark-600">
                    <td className="px-3 py-2">{i + 1}</td>
                    <td className="whitespace-nowrap px-3 py-2">{r.date ? dayjs(r.date).format("DD-MM-YYYY") : "-"}</td>
                    <td className="px-3 py-2">{r.type || "-"}</td>
                    <td className="px-3 py-2 font-medium">{r.ref}</td>
                    <td className="px-3 py-2">{r.customer || "-"}</td>
                    <td className="px-3 py-2">{r.status}{r.note ? <span className="block text-[11px] text-gray-500">{r.note}</span> : null}</td>
                    <td className="whitespace-nowrap px-3 py-2">{inr(r.value)}</td>
                    <td className="px-3 py-2">{r.by || "-"}</td>
                    <td className="px-3 py-2">
                      {r.kind === "Quotation" ? (
                        <Link to={`/dashboards/sales/${r.quotation_type}-quotations/view/${r.id}`} className="rounded-md bg-sky-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-700">View</Link>
                      ) : (
                        <Link to={`/dashboards/sales/enquiry/follow-up/${r.id}`} className="rounded-md bg-sky-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-700">Open</Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Page>
  );
}
