// "Export CSV" + "Export Excel" pair (23-Dec-2026). getData() returns { headers, rows } at click time.
import clsx from "clsx";
import PropTypes from "prop-types";
import { toast } from "sonner";
import { downloadCsv, downloadExcel } from "utils/exportList";

const btn = "rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100";

export function ExportButtons({ name, getData, disabled, className }) {
  const run = (download) => {
    try {
      const { headers, rows } = getData();
      if (!rows.length) return toast.error("No records to export");
      download(name, headers, rows);
    } catch (e) {
      console.error("Export failed:", e);
      toast.error("Could not export the list");
    }
  };
  return (
    <div className={clsx("flex flex-wrap gap-2", className)}>
      <button type="button" className={btn} disabled={disabled} onClick={() => run(downloadCsv)}>Export CSV</button>
      <button type="button" className={btn} disabled={disabled} onClick={() => run(downloadExcel)}>Export Excel</button>
    </div>
  );
}

ExportButtons.propTypes = { name: PropTypes.string, getData: PropTypes.func.isRequired, disabled: PropTypes.bool, className: PropTypes.string };
