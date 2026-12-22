// columns.jsx
// PHP equivalent: hodreportsdata.php columns
// Columns: ID, Product, Package, LRN, BRN, ULR, Price, Department,
//          Customer Type (perm 389), Specific Purpose (perm 390), Action

import { createColumnHelper } from "@tanstack/react-table";
import { RowActions } from "./RowActions";
import { SelectCell, SelectHeader } from "components/shared/table/SelectCheckbox";

const columnHelper = createColumnHelper();

export const columns = [
  columnHelper.display({
    id: "select",
    header: SelectHeader,
    cell: SelectCell,
    enableColumnFilter: false,
  }),

  // PHP: $n[] = $i  (serial number)
  columnHelper.accessor((_row, index) => index + 1, {
    id: "s_no",
    header: "ID",
    cell: (info) => (
      <span className="font-mono text-xs font-semibold text-gray-700 dark:text-gray-300">
        {info.row.index + 1}
      </span>
    ),
    enableColumnFilter: false,
  }),

  // PHP: $n[] = $row['pname']
  columnHelper.accessor("pname", {
    id: "product",
    header: "Product",
    cell: (info) => (
      <span className="block max-w-[150px] whitespace-normal text-xs leading-tight text-gray-800 dark:text-gray-200">
        {info.getValue() ?? "—"}
      </span>
    ),
    filterFn: "includesString",
  }),

  // PHP: $n[] = $row['packagename']
  columnHelper.accessor("packagename", {
    id: "package",
    header: "Package",
    cell: (info) => (
      <span className="block max-w-[150px] whitespace-normal text-xs leading-tight text-gray-700 dark:text-gray-300">
        {info.getValue() ?? "—"}
      </span>
    ),
    filterFn: "includesString",
  }),

  // PHP: $n[] = $row['lrn']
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

  // PHP: $n[] = $obj->selectfieldwhere("labs", "name", "id='" . $row['department'] . "'")
  columnHelper.accessor("department_name", {
    id: "department",
    header: "Department",
    cell: (info) => (
      <span className="text-xs text-gray-700 dark:text-gray-300">
        {info.getValue() ?? "—"}
      </span>
    ),
    filterFn: "includesString",
  }),

  // PHP: Action buttons based on hodstatus (3-9)
  columnHelper.display({
    id: "actions",
    header: "Action",
    cell: RowActions,
    enableColumnFilter: false,
  }),
];