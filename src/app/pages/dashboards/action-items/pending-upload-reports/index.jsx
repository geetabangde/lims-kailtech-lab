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
import { useState, useEffect, useCallback, useMemo, Fragment } from "react";
import { useDashboardFilter, DashboardFilterBanner } from "../dashboardFilter";
import axios from "utils/axios";
import Select from "react-select";

// Local Imports
import { Table, Card, THead, TBody, Th, Tr, Td, Input } from "components/ui";
import { TableSortIcon } from "components/shared/table/TableSortIcon";
import { Page } from "components/shared/Page";
import { useLockScrollbar, useDidUpdate, useLocalStorage } from "hooks";
import { fuzzyFilter } from "utils/react-table/fuzzyFilter";
import { useSkipper } from "utils/react-table/useSkipper";
import { TableExport } from "components/shared/table/TableExport";
import { Toolbar } from "./Toolbar";
import { columns } from "./columns.jsx";
import { PaginationSection } from "components/shared/table/PaginationSection";
import { SelectedRowsActions } from "./SelectedRowsActions";
import { useThemeContext } from "app/contexts/theme/context";
import { getUserAgentBrowser } from "utils/dom/getUserAgentBrowser";

// ----------------------------------------------------------------------

const isSafari = getUserAgentBrowser() === "Safari";

// PHP: if(!in_array(333, $permissions)) → redirect
function usePermissions() {
  const p = localStorage.getItem("userPermissions");
  try {
    return JSON.parse(p) || [];
  } catch {
    return p?.split(",").map(Number) || [];
  }
}

// PHP: if (!(in_array(391, $permissions) || in_array(346, $permissions))) { $search1 = " and department in ($employeedepartment) "; }
function useDepartmentFilter() {
  const permissions = usePermissions();
  const employee = JSON.parse(localStorage.getItem("user") || "{}");
  const employeeDepartment = employee?.department || "";
  
  // If user has permissions 391 or 346, they can see all departments
  // Otherwise, filter by their own department
  const canSeeAllDepartments = permissions.includes(391) || permissions.includes(346);
  
  return {
    canSeeAllDepartments,
    employeeDepartment,
    shouldFilterByDepartment: !canSeeAllDepartments && employeeDepartment
  };
}

const customSelectStylesDepartment = {
  control: (base, state) => ({
    ...base,
    minHeight: "32px",
    minWidth: "200px",
    borderColor: state.isFocused ? "#3b82f6" : "#d1d5db",
    boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.5)" : "none",
    "&:hover": {
      borderColor: "#3b82f6",
    },
  }),
  menu: (base) => ({
    ...base,
    zIndex: 9999,
    minWidth: "400px",
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
};

export default function PendingUploadReports() {
  const { cardSkin } = useThemeContext();
  const permissions  = usePermissions();
  const { shouldFilterByDepartment, employeeDepartment } = useDepartmentFilter();

  const [products,    setProducts]    = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [departments, setDepartments] = useState([]);

  // Filters
  const [department, setDepartment] = useState(shouldFilterByDepartment ? employeeDepartment : "");

  // ── Fetch dropdown data ───────────────────────────────────────────────────
  useEffect(() => {
    const fetchDropdowns = async () => {
      // Departments — PHP: labs where status=1 (filtered by employeedepartment if no perm 391/346)
      try {
        const res = await axios.get("/master/list-lab");
        const d   = res.data?.data ?? res.data?.Data ?? res.data ?? [];
        setDepartments(Array.isArray(d) ? d : []);
      } catch {
        setDepartments([]);
      }
    };
    fetchDropdowns();
  }, []);

  // ── Fetch table data ──────────────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (department) params.append("department", department);

      const response = await axios.get(
        `/actionitem/pending-upload-report?${params.toString()}`
      );

      if (response.data && Array.isArray(response.data)) {
        setProducts(response.data);
      } else if (response.data?.data && Array.isArray(response.data.data)) {
        setProducts(response.data.data);
      } else {
        setProducts([]);
      }
    } catch (err) {
      console.error("Error fetching pending upload reports:", err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [department]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  // ── Table setup ───────────────────────────────────────────────────────────
  const [tableSettings, setTableSettings] = useState({
    enableFullScreen: false,
    enableRowDense:   false,
  });

  const [globalFilter,      setGlobalFilter]      = useState("");
  const [sorting,           setSorting]           = useState([{ id: "id", desc: true }]);
  const [columnFilters,     setColumnFilters]     = useState([]);
  const [columnVisibility,  setColumnVisibility]  = useLocalStorage(
    "column-visibility-pending-upload-1", {}
  );
  const [columnPinning, setColumnPinning] = useLocalStorage(
    "column-pinning-pending-upload-1", {}
  );

  const [autoResetPageIndex, skipAutoResetPageIndex] = useSkipper();

  // ── Hide Main Customer column if permission 358 is absent ────────────────
  useEffect(() => {
    if (!permissions.includes(358)) {
      setColumnVisibility((prev) => ({ ...prev, main_customer: false }));
    }
  }, [setColumnVisibility, permissions]);

  const dashFilter = useDashboardFilter();
  const shownProducts = useMemo(() => dashFilter.apply(products), [products, dashFilter]);
  const table = useReactTable({
    data: shownProducts,
    columns,
    state: {
      globalFilter,
      sorting,
      columnFilters,
      columnVisibility,
      columnPinning,
      tableSettings,
    },
    meta: {
      updateData: (rowIndex, columnId, value) => {
        skipAutoResetPageIndex();
        setProducts((old) =>
          old.map((row, index) =>
            index === rowIndex ? { ...old[rowIndex], [columnId]: value } : row
          )
        );
      },
      deleteRow: (row) => {
        skipAutoResetPageIndex();
        setProducts((old) => old.filter((r) => r.id !== row.original.id));
      },
      deleteRows: (rows) => {
        skipAutoResetPageIndex();
        const ids = rows.map((r) => r.original.id);
        setProducts((old) => old.filter((r) => !ids.includes(r.id)));
      },
      setTableSettings,
      refreshData: fetchProducts,
    },
    filterFns:                { fuzzy: fuzzyFilter },
    enableSorting:            tableSettings.enableSorting,
    enableColumnFilters:      true,
    onColumnFiltersChange:    setColumnFilters,
    getCoreRowModel:          getCoreRowModel(),
    onGlobalFilterChange:     setGlobalFilter,
    getFilteredRowModel:      getFilteredRowModel(),
    getFacetedUniqueValues:   getFacetedUniqueValues(),
    getFacetedMinMaxValues:   getFacetedMinMaxValues(),
    globalFilterFn:           fuzzyFilter,
    onSortingChange:          setSorting,
    getSortedRowModel:        getSortedRowModel(),
    getPaginationRowModel:    getPaginationRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onColumnPinningChange:    setColumnPinning,
    autoResetPageIndex,
  });

  useDidUpdate(() => table.resetRowSelection(), [products]);
  useLockScrollbar(tableSettings.enableFullScreen);

  // ── Access check — PHP: if(!in_array(333, $permissions)) ─────────────────
  if (!permissions.includes(333)) {
    return (
      <Page title="Pending Reports To Upload">
        <div className="flex h-60 items-center justify-center rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            ⛔ Access Denied — Permission 333 required
          </p>
        </div>
      </Page>
    );
  }

  if (loading) {
    return (
      <Page title="Pending Reports To Upload">
        <div className="flex h-[60vh] items-center justify-center gap-3 text-gray-500">
          <svg
            className="h-5 w-5 animate-spin text-blue-600"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 000 8v4a8 8 0 01-8-8z"
            />
          </svg>
          Loading...
        </div>
      </Page>
    );
  }

  return (
    <Page title="Pending Reports To Upload">
      <div className="transition-content w-full pb-5">
        <div
          className={clsx(
            "flex h-full w-full flex-col",
            tableSettings.enableFullScreen &&
              "fixed inset-0 z-61 bg-white pt-3 dark:bg-dark-900",
          )}
        >
          <Toolbar table={table} />
          <TableExport table={table} name="Pending upload reports" />
          <DashboardFilterBanner filter={dashFilter} />

          <div
            className={clsx(
              "transition-content flex grow flex-col pt-3",
              tableSettings.enableFullScreen
                ? "overflow-hidden"
                : "",
            )}
          >
            {/* ── Filter Bar ───────────────────────────────────────────── */}
            <div className="mb-4 flex flex-wrap items-end gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-gray-700 dark:bg-gray-900">

              {/* Department — PHP: labs where status=1, filtered by employeedepartment if no perm 391/346 */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Department:
                </label>
                <Select
                  value={departments.find(dep => dep.id === department) ? { value: department, label: departments.find(dep => dep.id === department).name } : null}
                  onChange={(selectedOption) => setDepartment(selectedOption ? selectedOption.value : "")}
                  options={departments.map(dep => ({ value: dep.id, label: dep.name }))}
                  placeholder="Select"
                  isClearable
                  styles={customSelectStylesDepartment}
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                />
              </div>

              <button
                onClick={() => setDepartment("")}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs text-gray-600 transition hover:bg-gray-50 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                Clear Filters
              </button>
            </div>

            {/* ── Table Card ───────────────────────────────────────────── */}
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
                  className="w-full table-auto text-left rtl:text-right text-[11px] [&_td]:whitespace-normal [&_td]:break-words [&_th]:px-1 [&_td]:px-1"
                >
                  <THead>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <Fragment key={headerGroup.id}>
                        <Tr>
                          {headerGroup.headers.map((header) => (
                            <Th
                              key={header.id}
                              className={clsx(
                                "bg-gray-200 font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100",
                                "first:ltr:rounded-tl-lg last:ltr:rounded-tr-lg first:rtl:rounded-tr-lg last:rtl:rounded-tl-lg",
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
                                  className="flex cursor-pointer select-none items-center space-x-3"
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
                                  <TableSortIcon sorted={header.column.getIsSorted()} />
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
                        <Tr className="dark:bg-dark-800/50 bg-gray-50">
                          {headerGroup.headers.map((header) => (
                            <Th
                              key={header.id + "-filter"}
                              className={clsx(
                                "dark:border-dark-600 border-t border-gray-300 px-2 py-1.5",
                                header.column.getCanPin() && [
                                  header.column.getIsPinned() === "left" &&
                                  "sticky z-2 ltr:left-0 rtl:right-0",
                                  header.column.getIsPinned() === "right" &&
                                  "sticky z-2 ltr:right-0 rtl:left-0",
                                ],
                              )}
                            >
                              {header.column.getCanFilter() ? (
                                <div onClick={(e) => e.stopPropagation()}>
                                  <Input
                                    size="sm"
                                    placeholder={`Search...`}
                                    value={header.column.getFilterValue() ?? ""}
                                    onChange={(e) =>
                                      header.column.setFilterValue(e.target.value)
                                    }
                                    classNames={{
                                      input:
                                        "ring-primary-500/30 dark:bg-dark-900 dark:border-dark-700 h-7 border-gray-300 px-2 py-1 text-[10px] focus:ring-1",
                                    }}
                                  />
                                </div>
                              ) : null}
                            </Th>
                          ))}
                        </Tr>
                      </Fragment>
                    ))}
                  </THead>

                  <TBody>
                    {table.getRowModel().rows.length === 0 ? (
                      <Tr>
                        <Td
                          colSpan={99}
                          className="py-12 text-center text-sm text-gray-400"
                        >
                          No items found.
                        </Td>
                      </Tr>
                    ) : (
                      table.getRowModel().rows.map((row) => (
                        <Tr
                          key={row.id}
                          className={clsx(
                            "relative border-y border-transparent border-b-gray-200 dark:border-b-dark-500",
                            row.getIsSelected() &&
                              !isSafari &&
                              "row-selected after:pointer-events-none after:absolute after:inset-0 after:z-2 after:h-full after:w-full after:border-3 after:border-transparent after:bg-primary-500/10 ltr:after:border-l-primary-500 rtl:after:border-r-primary-500",
                          )}
                        >
                          {row.getVisibleCells().map((cell) => (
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
                                />
                              )}
                              {flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext(),
                              )}
                            </Td>
                          ))}
                        </Tr>
                      ))
                    )}
                  </TBody>
                </Table>
              </div>

              <SelectedRowsActions table={table} />

              {table.getCoreRowModel().rows.length > 0 && (
                <div
                  className={clsx(
                    "px-4 pb-4 sm:px-5 sm:pt-4",
                    tableSettings.enableFullScreen && "bg-gray-50 dark:bg-dark-800",
                    !(table.getIsSomeRowsSelected() || table.getIsAllRowsSelected()) &&
                      "pt-4",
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