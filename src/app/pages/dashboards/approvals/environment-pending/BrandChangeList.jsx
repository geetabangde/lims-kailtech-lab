// Brand / Source change requests (24-Dec-2026). Approvers approve / reject; a requester sees own requests read-only.
import { useCallback, useEffect, useState } from "react";
import axios from "utils/axios";
import { toast } from "sonner";

const STATUS = { 0: ["Pending", "bg-amber-100 text-amber-800"], 1: ["Approved", "bg-green-100 text-green-800"], 99: ["Rejected", "bg-red-100 text-red-800"] };

export function useBrandChangeMe() {
  const [me, setMe] = useState(null);
  useEffect(() => {
    // Silent when the server part is not there: nothing extra is shown.
    axios.get("/testing/brand-change/me").then((r) => setMe(r.data?.data ?? null)).catch(() => setMe(null));
  }, []);
  return me;
}

export default function BrandChangeList({ canDecide }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState(canDecide ? "0" : "");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    axios
      .get("/testing/brand-change/list", { params: { status } })
      .then((r) => setRows(r.data?.data ?? []))
      .catch((e) => toast.error(e.response?.data?.message || "Could not load the list"))
      .finally(() => setLoading(false));
  }, [status]);

  useEffect(load, [load]);

  const decide = async (row, action) => {
    let remark = "";
    if (action === "reject") {
      remark = window.prompt("Reason for rejecting (required):")?.trim();
      if (!remark) return;
    } else {
      const warn = row.report_signed ? "\n\nThis report was already signed. It can be approved only after an amendment is approved." : "";
      if (!window.confirm(`Change Brand/Source to:\n${row.new_brand}${warn}`)) return;
    }
    setBusy(row.id);
    try {
      const r = await axios.post("/testing/brand-change/decide", { id: row.id, action, remark });
      toast.success(r.data?.message);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || "Could not save");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3 text-sm">
      <div className="flex gap-2">
        {[["0", "Pending"], ["1", "Approved"], ["99", "Rejected"], ["", "All"]].map(([v, label]) => (
          <button key={label} type="button" onClick={() => setStatus(v)}
            className={`rounded-lg border px-3 py-1.5 font-medium ${status === v ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-dark-500">
        <table className="w-full text-left">
          <thead className="bg-gray-100 dark:bg-dark-700">
            <tr>
              {["Sample", "Old Brand/Source", "New Brand/Source", "Reason", "Requested", "Status", canDecide ? "Action" : ""].filter(Boolean).map((h) => (
                <th key={h} className="px-3 py-2">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading || rows.length === 0 ? (
              <tr><td colSpan={7} className="py-6 text-center text-gray-400">{loading ? "Loading…" : "No requests"}</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="border-t border-gray-100 align-top dark:border-dark-600">
                <td className="px-3 py-2">
                  <div className="font-medium">{row.product_name}</div>
                  <div className="text-xs text-gray-500">TRF {row.trf} · LRN {row.lrn}</div>
                  {!!Number(row.report_signed) && <div className="text-xs font-semibold text-red-600">Report was signed</div>}
                </td>
                <td className="px-3 py-2">{row.old_brand}</td>
                <td className="px-3 py-2 font-medium">{row.new_brand}</td>
                <td className="px-3 py-2">{row.reason}</td>
                <td className="px-3 py-2">{row.requested_by_name}<div className="text-xs text-gray-500">{row.requested_at}</div></td>
                <td className="px-3 py-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS[row.status]?.[1] ?? ""}`}>{STATUS[row.status]?.[0]}</span>
                  {row.decided_at && <div className="mt-1 text-xs text-gray-500">{row.decided_by_name} {row.decided_at}<br />{row.decision_remark}</div>}
                </td>
                {canDecide && (
                  <td className="px-3 py-2">
                    {Number(row.status) === 0 && (
                      <div className="flex gap-2">
                        <button type="button" disabled={busy === row.id} onClick={() => decide(row, "approve")} className="rounded bg-green-600 px-3 py-1 font-semibold text-white disabled:opacity-50">Approve</button>
                        <button type="button" disabled={busy === row.id} onClick={() => decide(row, "reject")} className="rounded bg-red-600 px-3 py-1 font-semibold text-white disabled:opacity-50">Reject</button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
