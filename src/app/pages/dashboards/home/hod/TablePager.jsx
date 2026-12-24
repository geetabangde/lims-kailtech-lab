// Page-size drop-down (10 / 25 / 50 / 100 / All) with Previous / Next, for the lists opened from dashboard cards (24-Dec-2026).
import PropTypes from "prop-types";

export const PAGE_SIZES = [10, 25, 50, 100, "All"];

export function TablePager({ total, page, size, onPage, onSize }) {
  const per = size === "All" ? Math.max(total, 1) : size;
  const pages = Math.max(Math.ceil(total / per), 1);
  const from = total ? page * per + 1 : 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-xs">
      <label className="flex items-center gap-1">
        Show
        <select value={size} onChange={(e) => onSize(e.target.value === "All" ? "All" : Number(e.target.value))} className="h-7 rounded border border-gray-300 bg-white px-1 dark:border-dark-500 dark:bg-dark-800">
          {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        entries
      </label>
      <span>{from} - {Math.min((page + 1) * per, total)} of {total}</span>
      <div className="flex items-center gap-2">
        <button type="button" disabled={page <= 0} onClick={() => onPage(page - 1)} className="rounded border px-2 py-1 disabled:opacity-40">Previous</button>
        <span>Page {page + 1} of {pages}</span>
        <button type="button" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} className="rounded border px-2 py-1 disabled:opacity-40">Next</button>
      </div>
    </div>
  );
}

TablePager.propTypes = { total: PropTypes.number, page: PropTypes.number, size: PropTypes.oneOf(PAGE_SIZES), onPage: PropTypes.func, onSize: PropTypes.func };
