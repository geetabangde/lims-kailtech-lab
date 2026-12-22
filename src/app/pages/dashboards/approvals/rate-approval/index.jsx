// TRF item - approval to proceed WITHOUT a booked price (17-Dec-2026). Permission 502. Open requests first; Approve / Reject (reject needs a reason).
import { useCallback, useEffect, useState } from "react";
import dayjs from "dayjs";
import { toast } from "sonner";
import axios from "utils/axios";
import { Page } from "components/shared/Page";

const STATE = { 0: ["Pending", "bg-amber-100 text-amber-800"], 1: ["Approved", "bg-emerald-100 text-emerald-800"], 2: ["Rejected", "bg-red-100 text-red-800"], 3: ["Used (item saved)", "bg-gray-200 text-gray-700"] };

export default function RateApproval() {
  const [s, setS] = useState({ loading: true, rows: [], error: "" });
  const [busy, setBusy] = useState(0);
  const load = useCallback(() => {
    setS((o) => ({ ...o, loading: true }));
    axios.get("/testing/rate-approval/list").then((r) => setS({ loading: false, rows: r.data?.data || [], error: "" })).catch((e) => setS({ loading: false, rows: [], error: e?.response?.data?.message || "Could not load" }));
  }, []);
  useEffect(() => { load(); }, [load]);
  const decide = async (id, decision) => {
    let remark = "";
    if (decision === "reject") {
      remark = window.prompt("Reason for rejecting:") || "";
      if (!remark.trim()) return;
    } else {
      remark = window.prompt("Remark (optional):") || "";
    }
    setBusy(id);
    try {
      await axios.post("/testing/rate-approval/decide", { id, decision, remark });
      toast.success(decision === "approve" ? "Approved" : "Rejected");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not save");
    } finally {
      setBusy(0);
    }
  };
  return (
    <Page title="Rate Approval">
      <div className="transition-content w-full px-[var(--margin-x)] pb-8 pt-5">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-dark-50">Rate Approval - proceed without booked price</h2>
        <p className="mb-4 text-sm text-gray-500 dark:text-dark-300">TRF items whose rate is not clear. Approve only if the item may be booked without a price; an approved request lets the entry person save the item once.</p>
        {s.error ? <div className="text-sm text-red-600">{s.error}</div> : s.loading ? <div className="text-sm text-gray-500">Loading...</div> : (
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white dark:border-dark-600 dark:bg-dark-800">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
                <tr>{["Sr", "TRF", "Customer", "Product / package", "Reason (why the rate is not clear)", "Requested by", "Requested on", "Status", "Action"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {s.rows.length === 0 ? <tr><td colSpan={9} className="px-3 py-4 text-gray-500">No requests.</td></tr> : s.rows.map((r, i) => (
                  <tr key={r.id} className="border-t border-gray-100 align-top dark:border-dark-600">
                    <td className="px-3 py-2">{i + 1}</td>
                    <td className="px-3 py-2 font-medium">{r.trf}</td>
                    <td className="px-3 py-2">{r.customer || "-"}</td>
                    <td className="px-3 py-2">{r.product || "-"}<span className="block text-[11px] text-gray-500">{r.package || ""}</span></td>
                    <td className="max-w-xs px-3 py-2 whitespace-pre-line">{r.reason}</td>
                    <td className="px-3 py-2">{r.requested_by}</td>
                    <td className="whitespace-nowrap px-3 py-2">{r.requested_on ? dayjs(r.requested_on).format("DD-MM-YYYY HH:mm") : "-"}</td>
                    <td className="px-3 py-2"><span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATE[r.status]?.[1] || ""}`}>{STATE[r.status]?.[0] || r.status}</span>{r.decided_by ? <span className="block text-[11px] text-gray-500">{r.decided_by}{r.decision_remark ? ` - ${r.decision_remark}` : ""}</span> : null}</td>
                    <td className="px-3 py-2">
                      {Number(r.status) === 0 ? (
                        <div className="flex gap-1.5">
                          <button type="button" disabled={busy === r.id} onClick={() => decide(r.id, "approve")} className="rounded-md bg-green-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-60">Approve</button>
                          <button type="button" disabled={busy === r.id} onClick={() => decide(r.id, "reject")} className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60">Reject</button>
                        </div>
                      ) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Page>
  );
}
