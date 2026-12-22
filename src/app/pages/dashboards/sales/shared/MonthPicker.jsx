// 07-Dec-2026 (management): Sales Targets / My Monthly Plan / Target vs Actual month chooser.
// The browser month box showed only the current year, so "Jan" picked January of THIS year (a past month)
// instead of next January. This list shows every month with its year (past 24 months, next 12 months) plus < > arrows.
import clsx from "clsx";
import dayjs from "dayjs";
import PropTypes from "prop-types";

const BACK = 24;
const AHEAD = 12;

export function MonthPicker({ value, onChange, className, label = "Month" }) {
  const now = dayjs().startOf("month");
  const cur = dayjs(`${value}-01`);
  const options = [];
  for (let i = AHEAD; i >= -BACK; i--) {
    const m = now.add(i, "month");
    options.push({ v: m.format("YYYY-MM"), t: m.format("MMM YYYY") + (i === 0 ? " (this month)" : i > 0 ? " - future" : "") });
  }
  if (value && !options.some((o) => o.v === value) && cur.isValid()) options.push({ v: value, t: cur.format("MMM YYYY") });
  const step = (n) => cur.isValid() && onChange(cur.add(n, "month").format("YYYY-MM"));
  const btn =
    "h-9 w-8 rounded-lg border border-gray-300 bg-white text-sm text-gray-600 hover:bg-gray-50 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100";

  return (
    <div className="text-xs font-semibold text-gray-500">
      {label}
      <div className="mt-1 flex items-center gap-1">
        <button type="button" className={btn} onClick={() => step(-1)} title="Previous month" aria-label="Previous month">
          &lsaquo;
        </button>
        <select
          className={clsx(
            "h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-700 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100",
            className,
          )}
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          aria-label={label}
        >
          {options.map((o) => (
            <option key={o.v} value={o.v}>
              {o.t}
            </option>
          ))}
        </select>
        <button type="button" className={btn} onClick={() => step(1)} title="Next month" aria-label="Next month">
          &rsaquo;
        </button>
        {value !== now.format("YYYY-MM") && (
          <button type="button" className="ml-1 text-xs font-medium text-primary-600 hover:underline" onClick={() => onChange(now.format("YYYY-MM"))}>
            This month
          </button>
        )}
      </div>
    </div>
  );
}

MonthPicker.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  className: PropTypes.string,
  label: PropTypes.string,
};
