// Shared bits of the management cards (22-Dec-2026): money formats, age groups, small table with search paging and CSV / Excel download.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExportButtons } from "components/shared/ExportButtons";
import { TablePager } from "./TablePager";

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

// items: [label, value, tone?, onClick?, selected?] - a card with onClick filters / opens the matching records
export function Kpis({ items }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map(([label, value, tone, onClick, selected]) => {
        const Box = onClick ? "button" : "div";
        return (
          <Box key={label} {...(onClick ? { type: "button", onClick } : {})}
            className={`rounded-xl border bg-white px-4 py-2.5 text-left shadow-sm dark:bg-dark-800 ${selected ? "border-primary-600 ring-1 ring-primary-600" : "border-gray-200 dark:border-dark-500"} ${onClick ? "cursor-pointer hover:border-primary-500" : ""}`}>
            <div className="text-xs text-gray-500">{label}</div>
            <div className={`text-lg font-bold ${tone || "text-gray-800 dark:text-dark-50"}`}>{value}</div>
          </Box>
        );
      })}
    </div>
  );
}

// Value used for sorting (raw value first, so numbers and ISO dates sort correctly) and for the column search (what is shown).
const sortValue = (c, r) => {
  if (c.sort) return c.sort(r);
  const v = r[c.key];
  return v === undefined || v === null || typeof v === "object" ? c.csv?.(r) ?? "" : v;
};
const searchText = (c, r) => String((c.csv ? c.csv(r) : r[c.key]) ?? "").toLowerCase();
const compare = (a, b) => (a !== "" && b !== "" && !Number.isNaN(Number(a)) && !Number.isNaN(Number(b)) ? Number(a) - Number(b) : String(a).localeCompare(String(b), undefined, { numeric: true }));

// columns: [{key, label, render?(row), csv?(row)}]; search looks at searchKeys
// opt-in print: the filtered rows (all pages) as a plain table in a new window
const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
function printRows(title, columns, rows) {
  const w = window.open("", "_blank");
  if (!w) return;
  const head = columns.map((c) => `<th>${esc(c.label)}</th>`).join("");
  const body = rows.map((r) => `<tr>${columns.map((c) => `<td>${esc(c.csv ? c.csv(r) : r[c.key])}</td>`).join("")}</tr>`).join("");
  w.document.write(`<html><head><title>${esc(title)}</title><style>@page{size:landscape;margin:8mm}body{font-family:Arial,sans-serif;font-size:9px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:3px;text-align:left;vertical-align:top}</style></head><body><h3>${esc(title)} (${rows.length})</h3><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

export function DataTable({ columns, rows, searchKeys = [], name, loading, foot, printTitle }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(100);
  const [sort, setSort] = useState(null); // { key, dir }
  const [filters, setFilters] = useState({});
  const needle = q.trim().toLowerCase();
  const active = columns.filter((c) => (filters[c.key] || "").trim());
  let list = needle ? rows.filter((r) => searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(needle))) : rows;
  if (active.length) list = list.filter((r) => active.every((c) => searchText(c, r).includes(filters[c.key].trim().toLowerCase())));
  const sortColumn = sort && columns.find((c) => c.key === sort.key);
  if (sortColumn) list = [...list].sort((a, b) => sort.dir * compare(sortValue(sortColumn, a), sortValue(sortColumn, b)));
  const filterKey = JSON.stringify(filters);
  useEffect(() => setPage(0), [rows.length, needle, filterKey, size]);
  const per = size === "All" ? Math.max(list.length, 1) : size;
  const safePage = Math.min(page, Math.max(Math.ceil(list.length / per) - 1, 0));
  const shown = list.slice(safePage * per, safePage * per + per);
  const toggleSort = (key) => setSort((v) => (v?.key !== key ? { key, dir: 1 } : v.dir === 1 ? { key, dir: -1 } : null));
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-dark-500 dark:bg-dark-800">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {searchKeys.length > 0 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search..." className="h-8 rounded-md border border-gray-300 bg-white px-2 text-sm dark:border-dark-500 dark:bg-dark-800" />}
        <span className="text-xs text-gray-500">{list.length} records</span>
        {printTitle && <button type="button" disabled={!list.length} onClick={() => printRows(printTitle, columns, list)} className="ml-auto rounded-md border border-primary-500 px-3 py-1 text-xs font-medium text-primary-600 disabled:opacity-40">Print</button>}
        <ExportButtons name={name} className={printTitle ? "" : "ml-auto"} disabled={!list.length} getData={() => ({ headers: columns.map((c) => c.label), rows: list.map((r) => columns.map((c) => (c.csv ? c.csv(r) : r[c.key]))) })} />
      </div>
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`${thCls} align-top`}>
                  <button type="button" onClick={() => toggleSort(c.key)} className="font-semibold uppercase">
                    {c.label} <span className="text-gray-500">{sort?.key === c.key ? (sort.dir === 1 ? "\u25B2" : "\u25BC") : "\u21C5"}</span>
                  </button>
                  <input value={filters[c.key] || ""} onChange={(e) => setFilters((v) => ({ ...v, [c.key]: e.target.value }))} placeholder="Search..." aria-label={`Search ${c.label}`}
                    className="mt-1 block h-7 w-full min-w-[70px] rounded border border-gray-300 bg-white px-1.5 text-xs font-normal normal-case dark:border-dark-500 dark:bg-dark-700" />
                </th>
              ))}
            </tr>
          </thead>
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
      <TablePager total={list.length} page={safePage} size={size} onPage={setPage} onSize={setSize} />
    </div>
  );
}
