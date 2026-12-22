// Shared bits of the management cards (22-Dec-2026): money formats, age groups, small table with search paging and Excel (CSV) download.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export const AGES = [["d30", "Up to 30 days"], ["d60", "31 - 60 days"], ["d90", "61 - 90 days"], ["d180", "91 - 180 days"], ["d365", "181 - 365 days"], ["dmore", "Over 365 days"]];
export const AGE_LABEL = Object.fromEntries(AGES);
export const SLOTS = [["d90", "Up to 90 days"], ["d180", "91 - 180 days"], ["d365", "181 - 365 days"], ["dmore", "Over 365 days"], ["new", "Bills of this period"], ["extra", "Extra / advance"]];

export const full = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
export const short = (v) => {
  const n = Number(v) || 0;
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return full(n);
};
export const dmy = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "-");

export const thCls = "bg-gray-200 px-2 py-2 text-right text-[11px] font-semibold uppercase text-gray-800 first:text-left dark:bg-dark-800 dark:text-dark-100";
export const tdCls = "border-b border-gray-200 px-2 py-2 text-right first:text-left dark:border-dark-500";

export function Tabs({ items, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([k, label]) => (
        <button key={k} type="button" onClick={() => onChange(k)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${value === k ? "border-primary-600 bg-primary-600 text-white" : "border-gray-300 bg-white text-gray-700 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Money({ value, to, onClick, tone = "text-primary-600" }) {
  const cls = `font-bold ${Number(value) ? tone : "text-gray-400"}`;
  if (to && Number(value)) return <Link to={to} title={full(value)} className={`${cls} underline-offset-4 hover:underline`}>{short(value)}</Link>;
  if (onClick && Number(value)) return <button type="button" onClick={onClick} title={full(value)} className={`${cls} underline-offset-4 hover:underline`}>{short(value)}</button>;
  return <span title={full(value)} className={cls}>{short(value)}</span>;
}

export function Kpis({ items }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map(([label, value, tone]) => (
        <div key={label} className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 shadow-sm dark:border-dark-500 dark:bg-dark-800">
          <div className="text-xs text-gray-500">{label}</div>
          <div className={`text-lg font-bold ${tone || "text-gray-800 dark:text-dark-50"}`}>{value}</div>
        </div>
      ))}
    </div>
  );
}

function downloadCsv(name, columns, rows) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`; // never let a text cell run as a formula
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [columns.map((c) => cell(c.label)).join(",")].concat(rows.map((r) => columns.map((c) => cell(c.csv ? c.csv(r) : r[c.key])).join(",")));
  const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// columns: [{key, label, render?(row), csv?(row)}]; search looks at searchKeys
export function DataTable({ columns, rows, searchKeys = [], name, loading, foot }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const needle = q.trim().toLowerCase();
  const list = needle ? rows.filter((r) => searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(needle))) : rows;
  const pages = Math.max(Math.ceil(list.length / 100), 1);
  useEffect(() => setPage(0), [rows, needle]);
  const shown = list.slice(page * 100, page * 100 + 100);
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-dark-500 dark:bg-dark-800">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {searchKeys.length > 0 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search..." className="h-8 rounded-md border border-gray-300 bg-white px-2 text-sm dark:border-dark-500 dark:bg-dark-800" />}
        <span className="text-xs text-gray-500">{list.length} records</span>
        <button type="button" onClick={() => downloadCsv(name, columns, list)} disabled={!list.length} className="ml-auto rounded-md border border-gray-300 px-3 py-1 text-xs font-medium disabled:opacity-50 dark:border-dark-500">Download Excel</button>
      </div>
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead><tr>{columns.map((c) => <th key={c.key} className={thCls}>{c.label}</th>)}</tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-gray-500">Loading...</td></tr>
            ) : !shown.length ? (
              <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-gray-500">No records.</td></tr>
            ) : (
              shown.map((r, i) => <tr key={r._key ?? i}>{columns.map((c) => <td key={c.key} className={tdCls}>{c.render ? c.render(r) : r[c.key]}</td>)}</tr>)
            )}
            {foot && !loading && shown.length > 0 && <tr className="bg-gray-50 font-semibold dark:bg-dark-700">{foot.map((v, i) => <td key={i} className={tdCls}>{v}</td>)}</tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-2 flex items-center justify-end gap-2 text-xs">
          <button type="button" disabled={!page} onClick={() => setPage(page - 1)} className="rounded border px-2 py-1 disabled:opacity-40">Previous</button>
          <span>Page {page + 1} of {pages}</span>
          <button type="button" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="rounded border px-2 py-1 disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
