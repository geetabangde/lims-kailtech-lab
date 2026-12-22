import { useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ReminderMailModal } from "./ReminderMailModal";

export function RowActions({ row }) {
  const [mail, setMail] = useState(false);
  return (
    <div className="flex items-center justify-center gap-2">
      <Link
        to={`/dashboards/calibration-process/details/${row.original.customerId}`}
        className="inline-flex items-center justify-center rounded-md bg-blue-50 px-4 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 min-w-[60px]"
      >
        <span>Details</span>
      </Link>
      {/* 15-Dec-2026 (Pooja): re-certification reminder mail with the due-equipment list, Company Profile and NABL scope */}
      <button
        type="button"
        onClick={() => setMail(true)}
        className="inline-flex items-center justify-center rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400"
        title="Send the re-certification reminder to this customer"
      >
        Send mail
      </button>
      {mail ? <ReminderMailModal customerId={row.original.customerId} customerName={row.original.customerName} onClose={() => setMail(false)} /> : null}
    </div>
  );
}

RowActions.propTypes = {
  row: PropTypes.object.isRequired,
};
