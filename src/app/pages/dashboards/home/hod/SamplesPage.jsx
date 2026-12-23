// New HOD dashboard (2026-12-10): sample list behind every number of the Department summary / Chemist-wise cards.
// Own URL (back / new tab / bookmark), filters kept in the URL, MM-list style table.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Select from "react-select";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { HodTable } from "./HodTable";
import { sampleColumns } from "./columns";
import { COL_LABELS, PERIODS, selectStyles, useHodDepartments } from "./common";

const LIST_TYPES = [
  { value: "assigned", label: "Assigned" },
  { value: "allotted", label: "Allotted" },
  { value: "overdue", label: "Overdue" },
  { value: "longtat", label: "Long TAT (pending)" },
  { value: "longtat_overdue", label: "Overdue in long TAT" },
];
const STAGES = ["Pending Acceptance", "Pending Assignment", "Under Testing", "Retest", "HOD Review", "QA / Signature", "Report Issued", "Under Calibration", "Under Review", "Certificate Issued", "Pending"];

export function HodBreadcrumb({ items }) {
  return (
    <nav className="mb-3 flex flex-wrap items-center gap-1 text-sm text-gray-500 dark:text-dark-300">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span className="text-gray-400">›</span>}
          {it.to ? (
            <Link to={it.to} className="text-primary-600 hover:underline dark:text-primary-400">{it.label}</Link>
          ) : (
            <span className="font-medium text-gray-700 dark:text-dark-100">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

const inputCls = "h-9 rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-primary-500 dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100";

export default function HodSamplesPage() {
  const [sp, setSp] = useSearchParams();
  const deps = useHodDepartments();
  const q = Object.fromEntries(sp.entries());
  const dept = q.dept || deps.list[0]?.key || "";
  const current = deps.list.find((d) => d.key === dept);
  const isCal = current?.source === "calibration";

  // Normalise chemist-grid columns to list type + period for the filter bar.
  const listType = q.col === "today" || q.col === "month" ? "allotted" : q.col || "allotted";
  const period = q.col === "today" ? "today" : q.col === "month" ? "month" : q.period || "fy";

  const [form, setForm] = useState({});
  useEffect(() => {
    setForm({ col: listType, period, chemist: q.chemist || "", from: q.from || "", to: q.to || "", lrn: q.lrn || "", product: q.product || "", stage: q.stage || "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp.toString()]);

  const [chemists, setChemists] = useState([]);
  useEffect(() => {
    if (!dept) return;
    axios.get("/dashboard/hod/chemists", { params: { dept } }).then((r) => setChemists(Array.isArray(r.data?.data) ? r.data.data : [])).catch(() => setChemists([]));
  }, [dept]);

  const [state, setState] = useState({ loading: true, data: [], error: "" });
  useEffect(() => {
    if (!dept) return;
    let alive = true;
    setState({ loading: true, data: [], error: "" });
    const params = { dept, col: listType, period };
    ["chemist", "from", "to", "lrn", "product"].forEach((k) => q[k] && (params[k] = q[k]));
    axios
      .get("/dashboard/hod/samples", { params })
      .then((r) => alive && setState({ loading: false, data: Array.isArray(r.data?.data) ? r.data.data : [], error: "" }))
      .catch((e) => alive && setState({ loading: false, data: [], error: e?.response?.data?.message || "Could not load the list" }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp.toString(), dept]);

  const rows = useMemo(() => (q.stage ? state.data.filter((r) => r.stage === q.stage) : state.data), [state.data, q.stage]);
  const columns = useMemo(() => sampleColumns(isCal), [isCal]);

  const apply = (next) => {
    const merged = { ...form, ...next };
    const out = { dept: next.dept || dept, col: merged.col, period: merged.period };
    ["chemist", "from", "to", "lrn", "product", "stage"].forEach((k) => merged[k] && (out[k] = merged[k]));
    if (merged.chemist) {
      const c = chemists.find((x) => String(x.chemist_id) === String(merged.chemist));
      if (c) out.chemist_name = c.chemist;
    }
    setSp(out);
  };
  const reset = () => setSp({ dept, col: "allotted", period: "fy" });

  const deptOpts = deps.list.map((d) => ({ value: d.key, label: d.name }));
  const isSales = current?.source === "sales";
  const chemOpts = [{ value: "", label: `All ${isSales ? "BDs" : isCal ? "engineers" : "chemists"}` }, ...chemists.map((c) => ({ value: String(c.chemist_id), label: c.chemist }))];
  const stageOpts = [{ value: "", label: "All stages" }, ...STAGES.map((s) => ({ value: s, label: s }))];
  const periodLabel = q.from || q.to ? `${q.from || "FY start"} to ${q.to || "today"}` : PERIODS.find((p) => p.value === period)?.label;
  const title = `${COL_LABELS[listType] || "Samples"} - ${periodLabel}${q.chemist_name ? ` - ${q.chemist_name}` : ""}`;

  if (!deps.loading && !deps.enabled) {
    return (
      <Page title="Department samples">
        <div className="p-6 text-sm text-gray-600">This page is part of the new HOD dashboard and is not enabled for your login. <Link className="text-primary-600 underline" to="/dashboards/home">Back to dashboard</Link></div>
      </Page>
    );
  }

  return (
    <Page title="Department samples">
      <div className="transition-content w-full px-4 pb-8 pt-5 sm:px-5 lg:pt-6">
        <HodBreadcrumb items={[{ label: "Dashboard", to: "/dashboards/home" }, { label: current?.name || dept }, { label: title }]} />
        <h2 className="mb-4 text-xl font-medium tracking-wide text-gray-800 dark:text-dark-50">{title}</h2>

        {/* Dedicated filters */}
        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 dark:border-dark-600 dark:bg-dark-800">
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Department
            <Select styles={selectStyles} options={deptOpts} value={deptOpts.find((o) => o.value === dept) || null} onChange={(o) => o && apply({ dept: o.value, chemist: "" })} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">List
            <Select styles={selectStyles} options={LIST_TYPES} value={LIST_TYPES.find((o) => o.value === form.col) || null} onChange={(o) => o && setForm((f) => ({ ...f, col: o.value }))} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Period
            <Select styles={selectStyles} options={PERIODS} value={PERIODS.find((o) => o.value === form.period) || null} onChange={(o) => o && setForm((f) => ({ ...f, period: o.value, from: "", to: "" }))} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">From
            <input type="date" className={`${inputCls} w-full`} value={form.from || ""} onChange={(e) => setForm((f) => ({ ...f, from: e.target.value }))} />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">To
            <input type="date" className={`${inputCls} w-full`} value={form.to || ""} onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))} />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">{isSales ? "BD" : isCal ? "Engineer" : "Chemist"}
            <Select styles={selectStyles} options={chemOpts} value={chemOpts.find((o) => o.value === String(form.chemist || "")) || chemOpts[0]} onChange={(o) => setForm((f) => ({ ...f, chemist: o?.value || "" }))} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">LRN
            <input className={`${inputCls} w-full`} value={form.lrn || ""} placeholder="LRN" onChange={(e) => setForm((f) => ({ ...f, lrn: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && apply({})} />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">{isCal ? "Instrument" : "Product"}
            <input className={`${inputCls} w-full`} value={form.product || ""} placeholder={isCal ? "Instrument" : "Product"} onChange={(e) => setForm((f) => ({ ...f, product: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && apply({})} />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Stage
            <Select styles={selectStyles} options={stageOpts} value={stageOpts.find((o) => o.value === (form.stage || "")) || stageOpts[0]} onChange={(o) => setForm((f) => ({ ...f, stage: o?.value || "" }))} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <div className="flex items-end gap-2">
            <button type="button" onClick={() => apply({})} className="h-9 rounded-md bg-primary-600 px-4 text-sm font-medium text-white hover:bg-primary-700">Apply</button>
            <button type="button" onClick={reset} className="h-9 rounded-md border border-gray-300 px-4 text-sm text-gray-700 hover:bg-gray-50 dark:border-dark-450 dark:text-dark-100 dark:hover:bg-dark-700">Reset</button>
          </div>
        </div>

        <HodTable exportName={title} key={sp.toString()} columns={columns} data={rows} loading={state.loading} error={state.error} pageSize={25} emptyText="No samples for these filters" />
      </div>
    </Page>
  );
}
