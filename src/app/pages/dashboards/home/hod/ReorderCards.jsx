// Re-order Alerts as cards (15-Dec-2026, staged): category cards (items below minimum per category) + one card per item.
// Same data as the table (/dashboard/hod/reorder); the Table view of the dashboard keeps the table.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import { CARD_3D, INDENT_URL } from "./common";

const n = (v) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const fmtDate = (v) => (v && !String(v).startsWith("0000") ? String(v).slice(0, 10).split("-").reverse().join("-") : "-");

export function ReorderCards({ rows, loading, error, counts, cats, cat, setCat }) {
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(12);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...rows].filter((r) => !t || String(r.name || "").toLowerCase().includes(t)).sort((a, b) => n(b.short_by) - n(a.short_by));
  }, [rows, q]);
  const shown = list.slice(0, limit);

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cats.map((c) => {
          const count = counts?.[c.value];
          const on = c.value === cat;
          return (
            <button
              key={c.value}
              type="button"
              onClick={() => { setCat(c.value); setLimit(12); }}
              className={`${CARD_3D} p-3 text-left ${on ? "ring-2 ring-primary-500" : ""}`}
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-dark-300">{c.label}</div>
              <div className={`mt-1 text-2xl font-bold ${count > 0 ? "text-red-600" : "text-gray-400"}`}>{count ?? "-"}</div>
              <div className="text-[11px] text-gray-500 dark:text-dark-300">below minimum</div>
            </button>
          );
        })}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search item..." className="w-full max-w-xs rounded border border-gray-300 px-3 py-1.5 text-sm dark:border-dark-500 dark:bg-dark-700" />
        <span className="text-xs text-gray-500 dark:text-dark-300">{list.length} item{list.length === 1 ? "" : "s"}, most short first</span>
      </div>

      {error ? (
        <div className="text-sm text-red-600">{error}</div>
      ) : loading ? (
        <div className="text-sm text-gray-500">Loading...</div>
      ) : list.length === 0 ? (
        <div className="text-sm text-gray-500">No alerts - stock is above the minimum for everything this department uses</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((r, i) => {
              const empty = n(r.dept_stock) <= 0;
              return (
                <div key={`${r.name}-${i}`} className={`${CARD_3D} p-3 ${empty ? "ring-2 ring-red-300" : ""}`}>
                  <div className="text-sm font-semibold text-gray-800 dark:text-dark-50">{r.name}</div>
                  <div className="text-[11px] text-gray-500 dark:text-dark-300">{[r.category, r.unit].filter(Boolean).join(" · ")}</div>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                    <div><div className="text-base font-bold text-gray-700 dark:text-dark-100">{r.minimum}</div><div className="text-[10px] uppercase text-gray-500">Minimum</div></div>
                    <div><div className={`text-base font-bold ${empty ? "text-red-600" : "text-amber-600"}`}>{r.dept_stock}</div><div className="text-[10px] uppercase text-gray-500">Dept stock</div></div>
                    <div><div className="text-base font-bold text-gray-700 dark:text-dark-100">{r.store_stock}</div><div className="text-[10px] uppercase text-gray-500">Store</div></div>
                    <div><div className="text-base font-bold text-red-600">{r.short_by}</div><div className="text-[10px] uppercase text-gray-500">Short by</div></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] text-gray-500 dark:text-dark-300">Last consumed: {fmtDate(r.last_consumed)}</span>
                    <Link to={INDENT_URL} className="rounded-md bg-primary-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-primary-700">Raise indent</Link>
                  </div>
                </div>
              );
            })}
          </div>
          {list.length > limit ? (
            <div className="mt-3 text-center">
              <button type="button" onClick={() => setLimit((l) => l + 12)} className="rounded-md border border-primary-500 px-4 py-1.5 text-sm font-medium text-primary-600 hover:bg-primary-50 dark:hover:bg-dark-700">
                Show more ({list.length - limit} left)
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

ReorderCards.propTypes = { rows: PropTypes.array, loading: PropTypes.bool, error: PropTypes.string, counts: PropTypes.object, cats: PropTypes.array, cat: PropTypes.string, setCat: PropTypes.func };
