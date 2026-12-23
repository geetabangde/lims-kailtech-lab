// Import Dependencies
import {
  flexRender,
  getCoreRowModel,
  getFacetedMinMaxValues,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import clsx from "clsx";
import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "utils/axios";

// Local Imports
import { Table, Card, THead, TBody, Th, Tr, Td } from "components/ui";
import { TableSortIcon } from "components/shared/table/TableSortIcon";
import { Page } from "components/shared/Page";
import { useLockScrollbar, useDidUpdate, useLocalStorage } from "hooks";
import { fuzzyFilter } from "utils/react-table/fuzzyFilter";
import { useSkipper } from "utils/react-table/useSkipper";
import { TableExport } from "components/shared/table/TableExport";
import { Toolbar } from "./Toolbar";
import { columns } from "./columns";
// import { ordersList } from "./data";
import { PaginationSection } from "components/shared/table/PaginationSection";
import { TableLoadingRow } from "components/shared/table/TableLoadingRow";
import { SelectedRowsActions } from "./SelectedRowsActions";
import { useThemeContext } from "app/contexts/theme/context";
import { getUserAgentBrowser } from "utils/dom/getUserAgentBrowser";

// ----------------------------------------------------------------------

const isSafari = getUserAgentBrowser() === "Safari";

// PHP: if(!in_array(134, $permissions)) header("location:index.php");
function usePermissions() {
  const p = localStorage.getItem("userPermissions");
  try {
    return JSON.parse(p) || [];
  } catch {
    return p?.split(",").map(Number) || [];
  }
}

export default function OrdersDatatableV1() {
  const { cardSkin } = useThemeContext();
  const permissions = usePermissions();

  // ── State Management (All hooks must be called before any conditional returns) ──
  const [orders, setOrders] = useState([]);
  // 17-Dec-2026: opened from the dashboard Indent card: ?mine=1&show=all|pending|completed = the person's own indents of this financial year, same rule as the card
  const [sp] = useSearchParams();
  const showFilter = sp.get("show");
  const mineOnly = sp.get("mine") === "1";
  const [loading, setLoading] = useState(true);
  const [tableSettings, setTableSettings] = useState({
    enableFullScreen: false,
    enableRowDense: false,
  });
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState([{ id: "id", desc: true }]);
  const [columnVisibility, setColumnVisibility] = useLocalStorage(
    "column-visibility-purchase-requisition",
    {},
  );
  const [columnPinning, setColumnPinning] = useLocalStorage(
    "column-pinning-purchase-requisition",
    {},
  );
  const [autoResetPageIndex, skipAutoResetPageIndex] = useSkipper();

  // ── Effects and Callbacks ────────────────────────────────────────────────────
  // ✅ Fetch from API
  useEffect(() => {
    fetchIndents();
  }, []);

  const fetchIndents = async () => {
    try {
      setLoading(true); // start loader
      const response = await axios.get("inventory/indent-list");
      
      // console.log("API response:", response.data); // debug

      if (response.data.status && Array.isArray(response.data.data)) {
        setOrders(response.data.data); // ✅ correct assignment
      } else {
        console.warn("Unexpected response structure:", response.data);
        setOrders([]); // fallback
      }

    } catch (err) {
      console.error("Error fetching indent list:", err);
    } finally {
      setLoading(false); // stop loader
    }
  };

  const shownOrders = useMemo(() => {
    if (!mineOnly && !showFilter) return orders;
    const me = Number(localStorage.getItem("userId") || 0);
    const d = new Date();
    const fyFrom = `${d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1}-04-01`;
    return orders.filter((o) => {
      if (mineOnly && Number(o.admin_id) !== me) return false;
      if (mineOnly && String(o.added_on || "").slice(0, 10) < fyFrom) return false;
      const st = Number(o.status);
      if (showFilter === "pending") return st === 1 || st === 2 || st === 4 || st === 5;
      if (showFilter === "completed") return st === 3;
      return st !== 91 && st !== 99;
    });
  }, [orders, mineOnly, showFilter]);

  // ── Table Configuration (All hooks must be called before any conditional returns) --------------------------------
  const table = useReactTable({
    data: shownOrders,
    columns: columns,
    state: {
      globalFilter,
      sorting,
      columnVisibility: { ...columnVisibility, id: false },
      columnPinning,
      tableSettings,
    },
      meta: {
  updateData: (rowIndex, columnId, value) => {
    skipAutoResetPageIndex();
    setOrders((old) =>
      old.map((row, index) => {
        if (index === rowIndex) {
          return {
            ...old[rowIndex],
            [columnId]: value,
          };
        }
        return row;
      })
    );
  },
  deleteRow: (row) => {
    skipAutoResetPageIndex();
    setOrders((old) =>
      old.filter((oldRow) => oldRow.id !== row.original.id)
    );
  },
  deleteRows: (rows) => {
    skipAutoResetPageIndex();
    const rowIds = rows.map((row) => row.original.id);
    setOrders((old) => old.filter((row) => !rowIds.includes(row.id)));
  },
  setTableSettings,
  permissions,
},

    filterFns: {
      fuzzy: fuzzyFilter,
    },
    enableSorting: tableSettings.enableSorting,
    enableColumnFilters: tableSettings.enableColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    onGlobalFilterChange: setGlobalFilter,
    getFilteredRowModel: getFilteredRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFacetedMinMaxValues: getFacetedMinMaxValues(),
    globalFilterFn: fuzzyFilter,
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),

    getPaginationRowModel: getPaginationRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onColumnPinningChange: setColumnPinning,

    autoResetPageIndex,
  });

  useDidUpdate(() => table.resetRowSelection(), [orders]);

  useLockScrollbar(tableSettings.enableFullScreen);

  // Permission Check (Now after all hooks are called) --------------------------------
  // PHP: if(!in_array(134, $permissions)) header("location:index.php");
  if (!permissions.includes(134)) {
    return (
      <Page title="Manage indent">
        <div className="flex h-60 items-center justify-center rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            Access Denied - Permission 134 required
          </p>
        </div>
      </Page>
    );
  }

  // ✅ Loading UI
  

  return (
    <Page title="Manage indent">
      <div className="transition-content w-full pb-5">
        <div
          className={clsx(
            "flex h-full w-full flex-col",
            tableSettings.enableFullScreen &&
              "fixed inset-0 z-61 bg-white pt-3 dark:bg-dark-900",
          )}
        >
          <Toolbar table={table} />
          <TableExport table={table} name="Indents" />
          <div
            className={clsx(
              "transition-content flex grow flex-col pt-3",
              tableSettings.enableFullScreen
                ? "overflow-hidden"
                : "px-[var(--margin-x)]",
            )}
          >
            <Card
              className={clsx(
                "relative flex grow flex-col",
                tableSettings.enableFullScreen && "overflow-hidden",
              )}
            >
              <div className="table-wrapper min-w-full grow overflow-x-auto">
                <Table
                  hoverable
                  dense={tableSettings.enableRowDense}
                  sticky={tableSettings.enableFullScreen}
                  className="w-full text-left rtl:text-right"
                >
                  <THead>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <Tr key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <Th
                            key={header.id}
                            className={clsx(
                              "bg-gray-200 font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100 first:ltr:rounded-tl-lg last:ltr:rounded-tr-lg first:rtl:rounded-tr-lg last:rtl:rounded-tl-lg",
                              header.column.getCanPin() && [
                                header.column.getIsPinned() === "left" &&
                                  "sticky z-2 ltr:left-0 rtl:right-0",
                                header.column.getIsPinned() === "right" &&
                                  "sticky z-2 ltr:right-0 rtl:left-0",
                              ],
                            )}
                          >
                            {header.column.getCanSort() ? (
                              <div
                                className="flex cursor-pointer select-none items-center space-x-3 "
                                onClick={header.column.getToggleSortingHandler()}
                              >
                                <span className="flex-1">
                                  {header.isPlaceholder
                                    ? null
                                    : flexRender(
                                        header.column.columnDef.header,
                                        header.getContext(),
                                      )}
                                </span>
                                <TableSortIcon
                                  sorted={header.column.getIsSorted()}
                                />
                              </div>
                            ) : header.isPlaceholder ? null : (
                              flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )
                            )}
                          </Th>
                        ))}
                      </Tr>
                    ))}
                  </THead>
                  <TBody>
                    {loading ? (
                      <TableLoadingRow colSpan={table.getAllColumns().length} />
                    ) : table.getRowModel().rows.length === 0 ? (
                      <Tr>
                        <Td colSpan={table.getAllColumns().length} className="h-24 text-center text-gray-500">
                          No records found
                        </Td>
                      </Tr>
                    ) : table.getRowModel().rows.map((row) => {
                      return (
                        <Tr
                          key={row.id}
                          className={clsx(
                            "relative border-y border-transparent border-b-gray-200 dark:border-b-dark-500",
                            row.getIsSelected() && !isSafari &&
                              "row-selected after:pointer-events-none after:absolute after:inset-0 after:z-2 after:h-full after:w-full after:border-3 after:border-transparent after:bg-primary-500/10 ltr:after:border-l-primary-500 rtl:after:border-r-primary-500",
                          )}
                        >
                          {/* first row is a normal row */}
                          {row.getVisibleCells().map((cell) => {
                            return (
                              <Td
                                key={cell.id}
                                className={clsx(
                                  "relative bg-white",
                                  cardSkin === "shadow"
                                    ? "dark:bg-dark-700"
                                    : "dark:bg-dark-900",
                                  cell.column.getCanPin() && [
                                    cell.column.getIsPinned() === "left" &&
                                      "sticky z-2 ltr:left-0 rtl:right-0",
                                    cell.column.getIsPinned() === "right" &&
                                      "sticky z-2 ltr:right-0 rtl:left-0",
                                  ],
                                )}
                              >
                                {cell.column.getIsPinned() && (
                                  <div
                                    className={clsx(
                                      "pointer-events-none absolute inset-0 border-gray-200 dark:border-dark-500",
                                      cell.column.getIsPinned() === "left"
                                        ? "ltr:border-r rtl:border-l"
                                        : "ltr:border-l rtl:border-r",
                                    )}
                                  ></div>
                                )}
                                {flexRender(
                                  cell.column.columnDef.cell,
                                  cell.getContext(),
                                )}
                              </Td>
                            );
                          })}
                        </Tr>
                      );
                    })}
                  </TBody>
                </Table>
              </div>
              <SelectedRowsActions table={table} />
              {table.getCoreRowModel().rows.length && (
                <div
                  className={clsx(
                    "px-4 pb-4 sm:px-5 sm:pt-4",
                    tableSettings.enableFullScreen &&
                      "bg-gray-50 dark:bg-dark-800",
                    !(
                      table.getIsSomeRowsSelected() ||
                      table.getIsAllRowsSelected()
                    ) && "pt-4",
                  )}
                >
                  <PaginationSection table={table} />
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </Page>
  );
}
