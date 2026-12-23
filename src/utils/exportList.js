// CSV / Excel download of a list (23-Dec-2026): headers = [..], rows = [[..], ..]
import * as XLSX from "xlsx";
import dayjs from "dayjs";

const fileName = (name, ext) => `${String(name || "list").replace(/[^a-z0-9-]+/gi, "_").replace(/^_+|_+$/g, "").toLowerCase() || "list"}_${dayjs().format("DD-MM-YYYY")}.${ext}`;

export function downloadCsv(name, headers, rows) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`; // never let a text cell run as a formula
    return `"${s.replace(/"/g, '""')}"`;
  };
  const text = [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName(name, "csv");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadExcel(name, headers, rows) {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows.map((r) => r.map((v) => (v === null || v === undefined ? "" : typeof v === "string" ? v.slice(0, 32000) : v)))]);
  ws["!cols"] = headers.map((h, i) => ({ wch: Math.min(60, Math.max(String(h).length, ...rows.slice(0, 500).map((r) => String(r[i] ?? "").length)) + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "List");
  XLSX.writeFile(wb, fileName(name, "xlsx"));
}
