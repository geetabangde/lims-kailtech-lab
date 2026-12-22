// BIS Phase A (10-Dec-2026): optional rate per parameter of a test package + "Upload parameter-wise price" (Excel: Sr No, Parameter Name, Price).
// Saved in packageparameter_rates; the package rate and invoices are not changed by this panel.
import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import axios from "utils/axios";

const money = (v) => (v === null || v === undefined || v === "" ? "-" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }));

export function ParameterRates({ packageId }) {
  const [info, setInfo] = useState({ package_rate: 0 });
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  // Option B (10-Dec-2026): bill items = clause-wise prices used only on BIS bills (not tests)
  const [items, setItems] = useState([]);
  const [removedItems, setRemovedItems] = useState([]);
  const [savingItems, setSavingItems] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`sales/package-parameter-rates/${packageId}`);
      if (res.data?.status) {
        setInfo({ package_rate: res.data.package_rate });
        const bi = Array.isArray(res.data.bill_items) ? res.data.bill_items : [];
        setItems(bi.map((b) => ({ id: b.id, srno: b.srno ?? "", name: b.name, price: String(b.price) })));
        setRemovedItems([]);
      }
    } catch {
      /* panel stays empty if the API is not available */
    }
  }, [packageId]);

  useEffect(() => {
    if (packageId) load();
  }, [packageId, load]);

  const itemsSum = items.reduce((a, b) => a + (Number(b.price) || 0), 0);

  const saveItems = async () => {
    const live = items.filter((b) => b.name.trim() !== "");
    if (live.some((b) => !(Number(b.price) > 0))) return toast.error("Every bill item needs a price more than 0");
    setSavingItems(true);
    try {
      const res = await axios.post("sales/package-bill-items", { package: Number(packageId), items: live, remove: removedItems });
      if (res.data?.status) {
        toast.success(res.data.message || "Bill items saved");
        load();
      } else toast.error(res.data?.message || "Could not save the bill items");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not save the bill items");
    } finally {
      setSavingItems(false);
    }
  };

  const setItem = (i, key, v) => setItems((o) => o.map((b, j) => (j === i ? { ...b, [key]: v } : b)));
  const removeItem = (i) => {
    const b = items[i];
    if (b.id) setRemovedItems((o) => [...o, b.id]);
    setItems((o) => o.filter((_, j) => j !== i));
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([["Sr No", "Parameter Name", "Price"], ...items.map((b, i) => [b.srno || i + 1, b.name, b.price])]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Bill items");
    XLSX.writeFile(wb, `bill_items_package_${packageId}.xlsx`);
  };

  const readFile = async (file) => {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    if (!aoa.length) return [];
    const head = aoa[0].map((h) => String(h).toLowerCase());
    let iSr = head.findIndex((h) => h.includes("sr") || h.includes("s.no") || h.includes("no"));
    let iName = head.findIndex((h) => h.includes("param") || h.includes("name"));
    let iPrice = head.findIndex((h) => h.includes("price") || h.includes("rate"));
    const hasHeader = iName >= 0 && iPrice >= 0;
    if (!hasHeader) {
      iSr = 0; iName = 1; iPrice = 2;
    }
    return aoa
      .slice(hasHeader ? 1 : 0)
      .filter((r) => String(r[iName] ?? "").trim() !== "" || String(r[iPrice] ?? "").trim() !== "")
      .map((r) => ({ srno: iSr >= 0 ? r[iSr] : "", name: String(r[iName] ?? "").trim(), price: String(r[iPrice] ?? "").trim() }));
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const parsed = await readFile(file);
      if (!parsed.length) return toast.error("The file has no rows");
      const res = await axios.post("sales/package-parameter-rates/upload", { package: Number(packageId), rows: parsed, save: 0 });
      setPreview({ rows: parsed, result: res.data });
    } catch {
      toast.error("Could not read the file. Use .xlsx / .xls / .csv with Sr No, Parameter Name, Price");
    } finally {
      setUploading(false);
    }
  };

  const confirmUpload = async () => {
    const existingCount = preview.result?.existing_count ?? items.length;
    if (
      existingCount > 0 &&
      !window.confirm(
        `This package already has ${existingCount} existing bill item(s). Confirming will overwrite the previous values with the new Excel. Continue?`,
      )
    ) {
      return;
    }
    setUploading(true);
    try {
      const res = await axios.post("sales/package-parameter-rates/upload", {
        package: Number(packageId),
        rows: preview.rows,
        save: 1,
        overwrite: existingCount > 0 ? 1 : 0,
      });
      if (res.data?.status) {
        toast.success(res.data.message || "Uploaded");
        setPreview(null);
        load();
      } else toast.error(res.data?.message || "Upload failed");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  if (!packageId) return null;
  return (
    <div className="dark:border-dark-500 mt-6 rounded-lg border border-gray-200 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="dark:text-dark-200 text-sm font-semibold text-gray-700">Bill items (BIS)</h4>
          <p className="dark:text-dark-400 text-xs text-gray-500">
            Package rate: Rs {money(info.package_rate)} · {items.length} item(s) · Total Rs {money(itemsSum)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={downloadTemplate} className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-dark-450 dark:text-dark-100">
            Download template
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
            {uploading ? "Reading…" : "Upload Excel"}
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={onFile} />
          <button type="button" onClick={() => setItems((o) => [...o, { id: null, srno: "", name: "", price: "" }])} className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-dark-450 dark:text-dark-100">
            + Add item
          </button>
          <button type="button" onClick={saveItems} disabled={savingItems || (!items.length && !removedItems.length)} className="rounded bg-blue-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-600 disabled:opacity-50">
            {savingItems ? "Saving…" : "Save bill items"}
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="dark:text-dark-500 text-xs text-gray-400">No bill items. Upload an Excel (Sr No, Name, Price) or click + Add item.</p>
      ) : (
        <div className="max-h-96 space-y-1 overflow-auto">
          {items.map((b, i) => (
            <div key={b.id ?? `n${i}`} className="dark:bg-dark-700 flex items-center gap-2 rounded-md bg-gray-50 px-3 py-1.5 text-sm">
              <input value={b.srno} onChange={(e) => setItem(i, "srno", e.target.value)} placeholder="Sr" className="dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100 h-8 w-14 rounded border border-gray-300 bg-white px-2 text-xs" />
              <input value={b.name} onChange={(e) => setItem(i, "name", e.target.value)} placeholder="Item name (e.g. Clause 7.1 Carbon)" className="dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100 h-8 flex-1 rounded border border-gray-300 bg-white px-2 text-sm" />
              <span className="dark:text-dark-300 text-xs text-gray-500">Rs</span>
              <input type="number" min="0" step="0.01" value={b.price} onChange={(e) => setItem(i, "price", e.target.value)} placeholder="Price" className="dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100 h-8 w-28 rounded border border-gray-300 bg-white px-2 text-right text-sm" />
              <button type="button" onClick={() => removeItem(i)} title="Remove" className="px-1 text-base text-red-500 hover:text-red-700">×</button>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="dark:bg-dark-800 max-h-[85vh] w-full max-w-3xl overflow-auto rounded-lg bg-white p-5 shadow-xl">
            <h3 className="dark:text-dark-50 mb-1 text-base font-semibold text-gray-800">Upload price list - preview</h3>
            <p className="dark:text-dark-300 mb-2 text-xs text-gray-500">
              {preview.result?.total ?? 0} rows: {preview.result?.bill_items ?? 0} bill item(s) ready. Skipped rows are not saved.
            </p>
            {(preview.result?.existing_count ?? items.length) > 0 && (
              <div className="mb-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
                Alert: This package already has {preview.result?.existing_count ?? items.length} existing bill item(s). Saving this Excel will overwrite the previous values.
              </div>
            )}
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="dark:bg-dark-700 bg-gray-100">
                  <th className="px-2 py-1">Sr No</th>
                  <th className="px-2 py-1">Name</th>
                  <th className="px-2 py-1 text-right">Price</th>
                  <th className="px-2 py-1">Result</th>
                </tr>
              </thead>
              <tbody>
                {(preview.result?.data || []).map((r, i) => (
                  <tr key={i} className="dark:border-dark-600 border-b border-gray-100">
                    <td className="px-2 py-1">{r.srno}</td>
                    <td className="px-2 py-1">{r.name}</td>
                    <td className="px-2 py-1 text-right">{r.price}</td>
                    <td className={`px-2 py-1 text-xs ${r.kind === "bill_item" ? "text-blue-600" : "text-red-600"}`}>{r.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setPreview(null)} className="rounded border border-gray-300 px-4 py-1.5 text-sm dark:border-dark-450 dark:text-dark-100">Cancel</button>
              <button type="button" onClick={confirmUpload} disabled={uploading || !(preview.result?.bill_items ?? 0)} className="rounded bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50">
                {uploading ? "Saving…" : (preview.result?.existing_count ?? items.length) > 0 ? `Confirm & Overwrite (${preview.result?.bill_items ?? 0} items)` : `Save ${preview.result?.bill_items ?? 0} item(s)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

ParameterRates.propTypes = { packageId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };
