// Import Dependencies
import { createColumnHelper } from "@tanstack/react-table";
import dayjs from "dayjs";

// Local Imports
import { RowActions } from "./RowActions";
import { StatusActions } from "./StatusActions";
import {
  SelectCell,
  SelectHeader,
} from "components/shared/table/SelectCheckbox";

const columnHelper = createColumnHelper();

export const columns = [
  columnHelper.display({
    id: "select",
    header: SelectHeader,
    cell: SelectCell,
  }),

  // 17-Dec-2026: Sr No (position in the list, follows search / sort / page) instead of the database Id
  columnHelper.display({
    id: "sr_no",
    header: "Sr No",
    cell: (info) => info.table.getPrePaginationRowModel().rows.findIndex((r) => r.id === info.row.id) + 1,
  }),

  // hidden sort key (newest first); not shown and not in the column menu
  columnHelper.accessor("id", {
    id: "id",
    header: "Id",
    enableHiding: false,
    cell: (info) => info.getValue(),
  }),

  // PHP: Indent No.
  columnHelper.accessor("indent_number", {
    id: "indent_no",
    header: "Indent No.",
    cell: (info) => info.getValue(),
  }),

  // PHP: Raised By
  columnHelper.accessor("firstname", {
    id: "raised_by",
    header: "Raised By",
    cell: (info) => info.getValue(),
  }),

  // PHP: Priority
  columnHelper.accessor("priority_name", {
    id: "priority",
    header: "Priority",
    cell: (info) => info.getValue(),
  }),

  // PHP: Item Name
  columnHelper.accessor("itemname", {
    id: "item_name",
    header: "Item Name",
    cell: (info) => {
      const val = info.getValue() || "";
      return (
        <div className="whitespace-pre-line">
          {val.split(",").join("\n")}
        </div>
      );
    },
  }),

  // PHP: Added On
  columnHelper.accessor("added_on", {
    id: "added_on",
    header: "Added On",
    cell: (info) => {
      const val = info.getValue();
      return val ? dayjs(val).format("DD/MM/YYYY") : "N/A";
    },
  }),

  // Approved/Rejected Date
  columnHelper.accessor("updated_on", {
    id: "updated_on",
    header: "Approved/Rejected Date",
    cell: (info) => {
      const val = info.getValue();
      const status = info.row.original.status;
      // Agar status 1 (Pending) hai, toh date na dikhaye, kyuki wo approve/reject nahi hua hai
      if (status == 1 || !val) {
        return "-";
      }
      return dayjs(val).format("DD/MM/YYYY");
    },
  }),

  // PHP: Status
  columnHelper.accessor("status", {
    id: "status",
    header: "Status",
    cell: StatusActions,
  }),

  // PHP: Action
  columnHelper.display({
    id: "actions",
    header: () => (
      <div className="flex items-center justify-center">Action</div>
    ),
    cell: RowActions,
  }),
];