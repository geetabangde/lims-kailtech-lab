// New HOD dashboard (2026-12-10): one table for every new list - same pattern as MM Instrument List
// (sort on every column, search under every column header, global search, paging).
import {
  flexRender,
  getCoreRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import clsx from "clsx";
import { useState } from "react";
import PropTypes from "prop-types";
import { TableSortIcon } from "components/shared/table/TableSortIcon";
import { ColumnFilter } from "components/shared/table/ColumnFilter";
import { TablePager } from "./TablePager";
import { Card, Table, THead, TBody, Th, Tr, Td } from "components/ui";
import { fuzzyFilter } from "utils/react-table/fuzzyFilter";
import { TableExport } from "components/shared/table/TableExport";

export function HodTable({ columns, data, loading, error, pageSize = 25, initialSort = [], emptyText = "No records", title, actions, compact = false, exportName }) {
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnFilters, setColumnFilters] = useState([]);
  const [sorting, setSorting] = useState(initialSort);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });

  const table = useReactTable({
    data: data || [],
    columns,
    state: { globalFilter, columnFilters, sorting, pagination },
    filterFns: { fuzzy: fuzzyFilter },
    globalFilterFn: fuzzyFilter,
    enableSorting: true,
    enableColumnFilters: true,
    getCoreRowModel: getCoreRowModel(),
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onPaginationChange: setPagination,
    autoResetPageIndex: true,
  });

  const filteredCount = table.getFilteredRowModel().rows.length;
  const [showAll, setShowAll] = useState(false);
  const chooseSize = (n) => {
    setShowAll(n === "All");
    table.setPageSize(n === "All" ? Math.max((data || []).length, 1) : n);
  };

  return (
    <Card className="relative flex flex-col p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          {title ? <h3 className="text-base font-semibold text-gray-800 dark:text-dark-50">{title}</h3> : null}
          <div className="text-xs text-gray-500 dark:text-dark-300">
            {loading ? "Loading..." : `${filteredCount} of ${(data || []).length} records`}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <TableExport table={table} name={exportName || (typeof title === "string" ? title : "") || document.title.split(" - ")[0]} className="" />
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Search all columns..."
            className="h-9 w-56 rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-primary-500 dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100"
          />
        </div>
      </div>
      <div className="table-wrapper mt-3 min-w-full grow overflow-x-auto">
        <Table hoverable dense={compact} className="w-full text-left rtl:text-right">
          <THead>
            {table.getHeaderGroups().map((hg) => (
              <Tr key={hg.id}>
                {hg.headers.map((header) => (
                  <Th
                    key={header.id}
                    className="bg-gray-200 font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100 first:ltr:rounded-tl-lg last:ltr:rounded-tr-lg"
                  >
                    {header.column.getCanSort() ? (
                      <div className="flex cursor-pointer select-none items-center space-x-3" onClick={header.column.getToggleSortingHandler()}>
                        <span className="flex-1">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                        <TableSortIcon sorted={header.column.getIsSorted()} />
                      </div>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                    {header.column.getCanFilter() ? <ColumnFilter column={header.column} /> : null}
                  </Th>
                ))}
              </Tr>
            ))}
          </THead>
          <TBody>
            {loading ? (
              <Tr>
                <Td colSpan={columns.length} className="py-10 text-center text-gray-500">Loading...</Td>
              </Tr>
            ) : error ? (
              <Tr>
                <Td colSpan={columns.length} className="py-10 text-center text-red-600">{error}</Td>
              </Tr>
            ) : filteredCount === 0 ? (
              <Tr>
                <Td colSpan={columns.length} className="py-10 text-center text-gray-500">{emptyText}</Td>
              </Tr>
            ) : (
              table.getRowModel().rows.map((row, pos) => (
                <Tr key={row.id} className="relative border-y border-transparent border-b-gray-200 dark:border-b-dark-500">
                  {row.getVisibleCells().map((cell) => (
                    <Td key={cell.id} className={clsx("relative whitespace-normal break-words align-top")}>
                      {cell.column.id === "sr"
                        ? pagination.pageIndex * pagination.pageSize + pos + 1
                        : flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </Td>
                  ))}
                </Tr>
              ))
            )}
          </TBody>
        </Table>
      </div>
      {!loading && filteredCount > 0 && (
        <div className="px-4">
          <TablePager total={filteredCount} page={pagination.pageIndex} size={showAll ? "All" : pagination.pageSize} onPage={(p) => table.setPageIndex(p)} onSize={chooseSize} />
        </div>
      )}
    </Card>
  );
}

HodTable.propTypes = {
  columns: PropTypes.array.isRequired,
  data: PropTypes.array,
  loading: PropTypes.bool,
  error: PropTypes.string,
  pageSize: PropTypes.number,
  initialSort: PropTypes.array,
  emptyText: PropTypes.string,
  title: PropTypes.node,
  actions: PropTypes.node,
  compact: PropTypes.bool,
  exportName: PropTypes.string,
};
