import { createColumnHelper } from "@tanstack/react-table";

// Local Imports
import { RowActions } from "./RowActions";

// Simple cache to prevent redundant API calls for the same ID

// Similarly for Customer Type
const columnHelper = createColumnHelper();

export const columns = [


  // S. No.
  columnHelper.accessor((_row, index) => index + 1, {
    id: "s_no",
    header: "S. No.",
    cell: (info) => info.row.index + 1,
    enableColumnFilter: false,
  }),

  // Product
  columnHelper.accessor("product", {
    id: "product",
    header: "Product",
    cell: (info) => (
      <span className="block max-w-[200px] whitespace-normal text-xs leading-tight">
        {info.getValue() ?? "—"}
      </span>
    ),
    filterFn: "includesString",
  }),

  // Package
  columnHelper.accessor("package", {
    id: "package",
    header: "Package",
    cell: (info) => (
      <span className="block max-w-[240px] whitespace-normal text-xs leading-tight">
        {info.getValue() ?? "—"}
      </span>
    ),
    filterFn: "includesString",
  }),

  // LRN
  columnHelper.accessor("lrn", {
    id: "lrn",
    header: "LRN",
    cell: (info) => (
      <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
        {info.getValue() ?? "—"}
      </span>
    ),
    filterFn: "includesString",
  }),

  // Accept date (16-Dec-2026): when the department accepted the sample
  columnHelper.accessor("accept_date", {
    id: "accept_date",
    header: "Accept Date",
    cell: (info) => info.getValue() ?? "—",
    filterFn: "includesString",
  }),

  // Grade/Size
  columnHelper.accessor((row) => {
    const g = row.grade_name || row.grade || "NA";
    const s = row.size_name || row.size || "NA";
    return `${g} / ${s}`;
  }, {
    id: "grade_size",
    header: "Grade/Size",
    cell: (info) => (
      <span className="block max-w-[240px] whitespace-normal text-xs font-medium text-gray-700 dark:text-gray-300">
        {info.getValue() ?? "—"}
      </span>
    ),
    filterFn: "includesString",
  }),

  // Action
  columnHelper.display({
    id: "actions",
    header: "Action",
    cell: RowActions,
    enableColumnFilter: false,
  }),
];