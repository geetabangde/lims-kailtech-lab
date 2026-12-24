// Printable sample slip (24-Dec-2026): one per sample (?item=) or all samples of the TRF. Read-only.
import { useEffect, useState } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import axios from "utils/axios";

export default function SampleSlip() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const itemId = params.get("item");
  const showLRN = JSON.parse(localStorage.getItem("userPermissions") || "[]").includes(375);

  useEffect(() => {
    axios.get(`testing/get-trf-item-list/${id}`)
      .then((r) => setRows((r.data?.trf_products ?? []).filter((p) => Number(p.status) !== 99 && (!itemId || String(p.id) === itemId))))
      .catch(() => setRows([]));
  }, [id, itemId]);

  return (
    <div className="min-h-screen bg-white p-4 text-black">
      <style>{"@media print { body * { visibility: hidden; } #sample-slips, #sample-slips * { visibility: visible; } #sample-slips { position: absolute; left: 0; top: 0; width: 100%; } }"}</style>
      <div className="mb-4 flex gap-3 print:hidden">
        <button type="button" onClick={() => navigate(-1)} className="rounded border border-gray-300 px-4 py-2 text-sm">Back</button>
        <button type="button" onClick={() => window.print()} disabled={!rows?.length} className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Print</button>
      </div>
      <div id="sample-slips" className="space-y-4">
        {rows === null && <p>Loading…</p>}
        {rows?.length === 0 && <p>No sample to print.</p>}
        {rows?.map((p) => (
          <table key={p.id} className="w-full max-w-2xl break-inside-avoid border-collapse border border-black text-sm">
            <tbody>
              {[["Product", p.product_name], ["Package", p.package_name], ...(showLRN ? [["LRN", p.lrn]] : []), ["ULR", p.ulr], ["Brand/Source", p.brand]].map(([k, v]) => (
                <tr key={k}>
                  <th className="w-36 border border-black px-2 py-1 text-left">{k}</th>
                  <td className="whitespace-pre-wrap border border-black px-2 py-1">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </div>
  );
}
