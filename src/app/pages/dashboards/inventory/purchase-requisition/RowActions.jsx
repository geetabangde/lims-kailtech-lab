import { Link } from "react-router-dom";
import PropTypes from "prop-types";

// ----------------------------------------------------------------------

export function RowActions({ row, table }) {
  const status = row.original.status;
  const id = row.original.id;
  const permissions = table.options.meta.permissions || [];
  // 05-Dec-2026 (Hemant): the person who raised the indent can edit it until it is approved
  const isMine = Number(row.original.admin_id) === Number(localStorage.getItem("userId") || 0);
  
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {/* ✅ View Details */}
      {(status == 1 || status == 2 || status == 3 || status == 4 || status == 5) && (
        <Link
          to={`/dashboards/inventory/purchase-requisition/view-full-indent?hakuna=${id}`}
          className="inline-flex items-center justify-center rounded-md bg-purple-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-purple-700 min-w-[80px]"
        >
          View Details
        </Link>
      )}

      {/* ✅ Edit - Status 1 (Pending) and own indent only; hidden once approved */}
      {status == 1 && isMine && (
        <Link
          to={`/dashboards/inventory/purchase-requisition/edit-indent?hakuna=${id}`}
          className="inline-flex items-center justify-center rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-600 min-w-[60px]"
        >
          Edit
        </Link>
      )}

      {/* 17-Dec-2026: Delete removed for all records (Dharmendra) */}

      {/* ✅ Transfer From Store - Status 2 + Perm 400 */}
      {status == 2 && permissions.includes(400) && (
        <Link
          to={`/dashboards/inventory/purchase-requisition/add-transfer-item?hakuna=${id}`}
          className="inline-flex items-center justify-center rounded-md bg-blue-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600 min-w-[100px]"
        >
          Transfer From Store
        </Link>
      )}

      {/* ✅ Closed Button - Status 3 */}
      {status == 3 && (
        <button
          disabled
          className="inline-flex items-center justify-center rounded-md bg-gray-500 px-3 py-1.5 text-xs font-bold text-white transition min-w-[60px]"
        >
          Closed
        </button>
      )}

    </div>
  );
}

RowActions.propTypes = {
  row: PropTypes.object.isRequired,
  table: PropTypes.object.isRequired,
};
