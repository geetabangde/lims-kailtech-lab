// Export buttons for a @tanstack table (23-Dec-2026): every filtered + sorted row (not only the page on screen), visible columns,
// with each cell written as it reads on screen.
import { isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { flexRender } from "@tanstack/react-table";
import clsx from "clsx";
import PropTypes from "prop-types";
import { ExportButtons } from "components/shared/ExportButtons";

const SKIP = /^(select|selection|actions?|expander|expand)$|action_?buttons?|^row_?actions$/i;
const SERIAL = /^(sr|s_?no|sno|sr_?no|serial_?no)$/i;

// plain text of rendered markup; a cell that cannot be rendered outside the page (links, menus) returns null
function textOf(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (!isValidElement(node) && !Array.isArray(node)) return String(node);
  try {
    const html = renderToStaticMarkup(<>{node}</>).replace(/<(br|\/div|\/p|\/li|\/tr)\b[^>]*>/gi, "$& ");
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("select").forEach((s) => s.replaceWith(s.querySelector("option[selected]")?.textContent || ""));
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  } catch {
    return null;
  }
}

const rawText = (v) => {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map(rawText).filter(Boolean).join(", ");
  if (typeof v === "object") return Object.values(v).map(rawText).filter(Boolean).join(" ");
  return String(v);
};

function headerText(table, column) {
  const header = table.getFlatHeaders().find((h) => h.column.id === column.id);
  const def = column.columnDef.header;
  const text = typeof def === "string" ? def : header ? textOf(flexRender(def, header.getContext())) : "";
  return text || column.id;
}

export function tableData(table) {
  const columns = table.getVisibleLeafColumns().filter((c) => !SKIP.test(c.id));
  const rows = table.getPrePaginationRowModel().rows.map((row, position) => {
    const cells = row.getAllCells();
    return columns.map((column) => {
      if (SERIAL.test(column.id)) return position + 1;
      const cell = cells.find((c) => c.column.id === column.id);
      let shown = null;
      try {
        shown = textOf(flexRender(column.columnDef.cell, cell.getContext()));
      } catch {
        shown = null;
      }
      return shown === null || shown === "" ? rawText(cell.getValue()) : shown;
    });
  });
  return { headers: columns.map((c) => headerText(table, c)), rows };
}

export function TableExport({ table, name, className }) {
  return <ExportButtons name={name} getData={() => tableData(table)} className={clsx("justify-end", className ?? "px-[var(--margin-x)] pt-3")} />;
}

TableExport.propTypes = { table: PropTypes.object.isRequired, name: PropTypes.string, className: PropTypes.string };
