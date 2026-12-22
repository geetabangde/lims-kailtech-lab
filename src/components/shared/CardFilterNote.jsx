// 07-Dec-2026: banner shown on a list page opened from a dashboard card (?pending=1)
import PropTypes from "prop-types";

export function CardFilterNote({ shown, total, label, onShowAll }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200">
      <span>
        Showing <b>{shown}</b> {label} (same as the dashboard card) out of {total} records.
      </span>
      <button type="button" onClick={onShowAll} className="font-semibold underline hover:no-underline">
        Show all records
      </button>
    </div>
  );
}

CardFilterNote.propTypes = {
  shown: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
  onShowAll: PropTypes.func.isRequired,
};
