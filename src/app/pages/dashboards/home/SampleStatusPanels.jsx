// Testing Sample Status / Calibration Sample Status search (17-Dec-2026) - replaces the old "Brn Status" panels, which never had a working search.
// Search by entry no, LRN, BRN, customer name and a date range; the result shows only: Sr, LRN, BRN, customer, product, status (current stage, as in MIS), person, department.
import { useEffect, useId, useState } from "react";
import PropTypes from "prop-types";
import axios from "utils/axios";
import { ExportButtons } from "components/shared/ExportButtons";

export const SAMPLE_STATUS_IDS = [31, 41, 34, 79, 33, 109]; // Ruby, Sushil, Dharmendra, Rituja, Anish, Alok (the server checks the same list)

const inputCls = "w-full rounded border border-gray-300 px-2 py-1.5 text-sm dark:border-dark-500 dark:bg-dark-700";
const EMPTY = { entry: "", lrn: "", brn: "", customer: "", from: "", to: "" };

// 17-Dec-2026: customer name type-ahead - after 2+ characters the matching customer names appear in the field's own drop-down (searchable); free typing still works as before
function CustomerInput({ value, onChange }) {
  const [opts, setOpts] = useState([]);
  const listId = useId();
  useEffect(() => {
    const q = String(value || "").trim();
    if (q.length < 2) {
      setOpts([]);
      return undefined;
    }
    let alive = true;
    const h = setTimeout(() => {
      axios
        .get("/dashboard/hod/sample-status-customers", { params: { q } })
        .then((r) => alive && setOpts(Array.isArray(r.data?.data) ? r.data.data : []))
        .catch(() => alive && setOpts([]));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(h);
    };
  }, [value]);
  return (
    <>
      <input className={inputCls} value={value} onChange={onChange} list={listId} autoComplete="off" placeholder="Type to search customers" />
      <datalist id={listId}>{opts.map((o) => <option key={o} value={o} />)}</datalist>
    </>
  );
}
CustomerInput.propTypes = { value: PropTypes.string, onChange: PropTypes.func };

function Panel({ type, title, entryLabel }) {
  const [f, setF] = useState(EMPTY);
  const [s, setS] = useState({ loading: false, rows: null, error: "" });
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const search = (e) => {
    e?.preventDefault();
    setS({ loading: true, rows: null, error: "" });
    axios
      .get("/dashboard/hod/sample-status", { params: { type, ...f } })
      .then((r) => setS({ loading: false, rows: r.data?.data || [], error: "", limit: r.data?.limit }))
      .catch((err) => setS({ loading: false, rows: null, error: err?.response?.data?.message || "Could not search" }));
  };
  const clear = () => {
    setF(EMPTY);
    setS({ loading: false, rows: null, error: "" });
  };
  return (
    <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-dark-600 dark:bg-dark-800">
      <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-dark-50">{title}</h4>
      <form onSubmit={search} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="text-xs text-gray-600 dark:text-dark-200">{entryLabel}<input className={inputCls} value={f.entry} onChange={set("entry")} inputMode="numeric" /></label>
        <label className="text-xs text-gray-600 dark:text-dark-200">LRN<input className={inputCls} value={f.lrn} onChange={set("lrn")} /></label>
        <label className="text-xs text-gray-600 dark:text-dark-200">BRN<input className={inputCls} value={f.brn} onChange={set("brn")} /></label>
        <label className="text-xs text-gray-600 dark:text-dark-200">Customer name<CustomerInput value={f.customer} onChange={set("customer")} /></label>
        <label className="text-xs text-gray-600 dark:text-dark-200">Date from<input type="date" className={inputCls} value={f.from} onChange={set("from")} /></label>
        <label className="text-xs text-gray-600 dark:text-dark-200">Date to<input type="date" className={inputCls} value={f.to} onChange={set("to")} /></label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-6">
          <button type="submit" disabled={s.loading} className="rounded-md bg-primary-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-60">{s.loading ? "Searching..." : "Search"}</button>
          <button type="button" onClick={clear} className="rounded-md border border-gray-300 px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-dark-500 dark:text-dark-100 dark:hover:bg-dark-700">Clear</button>
        </div>
      </form>
      {s.error ? <div className="mt-3 text-sm text-red-600">{s.error}</div> : null}
      {s.rows ? (
        <div className="mt-4 overflow-x-auto">
          <div className="mb-2 text-xs text-gray-500">{s.rows.length} record{s.rows.length === 1 ? "" : "s"}{s.rows.length >= (s.limit || 300) ? ` (showing the latest ${s.limit || 300} - narrow the search)` : ""}</div>
          {s.rows.length ? <ExportButtons name={title} className="mb-2 justify-end" getData={() => ({
            headers: ["Sr", "LRN", "BRN", "Customer name", "Product", "Status", "Person", "Department"],
            rows: s.rows.map((r) => [r.sr, r.lrn || "", r.brn || "", r.customer || "", r.product || "", r.status || "", r.person || "", r.department || ""]),
          })} /> : null}
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
              <tr>{["Sr", "LRN", "BRN", "Customer name", "Product", "Status", "Person", "Department"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {s.rows.length === 0 ? <tr><td colSpan={8} className="px-3 py-4 text-gray-500">No records found.</td></tr> : s.rows.map((r) => (
                <tr key={`${r.sr}-${r.lrn}`} className="border-t border-gray-100 dark:border-dark-600">
                  <td className="px-3 py-2">{r.sr}</td>
                  <td className="px-3 py-2 font-medium">{r.lrn || "-"}</td>
                  <td className="px-3 py-2">{r.brn || "-"}</td>
                  <td className="px-3 py-2">{r.customer || "-"}</td>
                  <td className="px-3 py-2">{r.product || "-"}</td>
                  <td className="px-3 py-2 font-medium text-primary-700 dark:text-primary-400">{r.status}</td>
                  <td className="px-3 py-2">{r.person || "-"}</td>
                  <td className="px-3 py-2">{r.department || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
Panel.propTypes = { type: PropTypes.string, title: PropTypes.string, entryLabel: PropTypes.string };

export function SampleStatusPanels() {
  return (
    <div className="w-full">
      <Panel type="testing" title="Testing Sample Status" entryLabel="Entry no (TRF)" />
      <Panel type="calibration" title="Calibration Sample Status" entryLabel="Entry no (Inward)" />
    </div>
  );
}
