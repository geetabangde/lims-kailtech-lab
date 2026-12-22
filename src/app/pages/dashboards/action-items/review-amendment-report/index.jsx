// Review Amendment Report (17-Dec-2026) - permission 503. Amended testing reports prepared by the entry person wait here: the reviewer compares the edited fields with
// the original, then approves (signs and dates; new report number /<n> and issue date, new PDF) or sends it back with a reason.
import { useCallback, useEffect, useState } from "react";
import dayjs from "dayjs";
import { toast } from "sonner";
import axios from "utils/axios";
import { Page } from "components/shared/Page";

export default function ReviewAmendmentReport() {
  const [s, setS] = useState({ loading: true, rows: [], labels: {}, error: "" });
  const [busy, setBusy] = useState(0);
  const [ticked, setTicked] = useState({}); // amendment id -> approver confirmation ticked (18-Dec-2026)
  const [log, setLog] = useState([]); // confirmation log (modifier + approver)
  const load = useCallback(() => {
    setS((o) => ({ ...o, loading: true }));
    axios.get("/testing/reissue/pending").then((r) => setS({ loading: false, rows: r.data?.data || [], labels: r.data?.labels || {}, error: "" })).catch((e) => setS({ loading: false, rows: [], labels: {}, error: e?.response?.data?.message || "Could not load" }));
  }, []);
  const loadLog = useCallback(() => {
    axios.get("/testing/reissue/confirmations").then((r) => setLog(r.data?.data || [])).catch(() => setLog([]));
  }, []);
  useEffect(() => { load(); loadLog(); }, [load, loadLog]);
  const approve = async (id) => {
    setBusy(id);
    try {
      const r = await axios.post("/testing/reissue/approve", { id, confirm: true });
      toast.success(r.data?.message || "Approved");
      if (r.data?.pdf) window.open(r.data.pdf, "_blank");
      load();
      loadLog();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not approve");
    } finally {
      setBusy(0);
    }
  };
  const reject = async (id) => {
    const reason = window.prompt("Reason for sending it back:");
    if (!reason || !reason.trim()) return;
    setBusy(id);
    try {
      await axios.post("/testing/reissue/reject", { id, reason: reason.trim() });
      toast.success("Sent back for correction");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not save");
    } finally {
      setBusy(0);
    }
  };
  const status = { 0: ["Waiting for review", "bg-amber-100 text-amber-800"], 1: ["Issued", "bg-emerald-100 text-emerald-800"], 2: ["Sent back", "bg-red-100 text-red-800"] };
  return (
    <Page title="Review Amendment Report">
      <div className="transition-content w-full px-[var(--margin-x)] pb-8 pt-5">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-dark-50">Review Amendment Report</h2>
        <p className="mb-4 text-sm text-gray-500 dark:text-dark-300">Amended testing reports waiting for approval. Every field can be amended, at the responsibility of the person who prepared it and of the approver (confirmation ticks are logged below).</p>
        {s.error ? <div className="text-sm text-red-600">{s.error}</div> : s.loading ? <div className="text-sm text-gray-500">Loading...</div> : (
          <div className="space-y-3">
            {s.rows.length === 0 ? <div className="text-sm text-gray-500">No amended reports.</div> : s.rows.map((r) => (
              <div key={r.id} className="rounded-lg border border-gray-200 bg-white p-4 dark:border-dark-600 dark:bg-dark-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-gray-800 dark:text-dark-50">{r.report_no} <span className="font-normal text-gray-500">- {r.product}</span></div>
                    <div className="text-xs text-gray-500">Amendment in: <b>{r.changes}</b> · prepared by {r.submitted_by} on {dayjs(r.submitted_on).format("DD-MM-YYYY HH:mm")}</div>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${status[r.status]?.[1] || ""}`}>{status[r.status]?.[0]}</span>
                </div>
                <table className="mt-3 w-full text-sm">
                  <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700"><tr><th className="px-3 py-1.5">Field</th><th className="px-3 py-1.5">Original</th><th className="px-3 py-1.5">Amended</th></tr></thead>
                  <tbody>
                    {Object.keys(r.fields || {}).map((k) => (
                      <tr key={k} className="border-t border-gray-100 align-top dark:border-dark-600"><td className="px-3 py-1.5 font-medium">{s.labels[k] || k}</td><td className="px-3 py-1.5 text-gray-600 whitespace-pre-line">{(r.prev && r.prev[k]) || "-"}</td><td className="px-3 py-1.5 whitespace-pre-line">{r.fields[k]}</td></tr>
                    ))}
                  </tbody>
                </table>
                {Number(r.status) === 0 ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="flex max-w-xl items-start gap-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 dark:bg-dark-700 dark:text-amber-200">
                      <input type="checkbox" className="mt-0.5" checked={!!ticked[r.id]} onChange={(e) => setTicked((o) => ({ ...o, [r.id]: e.target.checked }))} />
                      <span>I have observed every change completely and approve it at my own judgement. I am fully responsible for this amended report in any future reference or audit.</span>
                    </label>
                    <button type="button" disabled={busy === r.id || !ticked[r.id]} onClick={() => approve(r.id)} className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60">Approve and sign</button>
                    <button type="button" disabled={busy === r.id} onClick={() => reject(r.id)} className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60">Send back</button>
                  </div>
                ) : <div className="mt-2 text-xs text-gray-500">{r.decided_by ? `${r.decided_by}, ` : ""}{r.decided_on ? dayjs(r.decided_on).format("DD-MM-YYYY HH:mm") : ""}{r.decision_remark ? ` - ${r.decision_remark}` : ""}</div>}
              </div>
            ))}
          </div>
        )}
        <h3 className="mb-2 mt-8 text-base font-semibold text-gray-800 dark:text-dark-50">Confirmation log</h3>
        {log.length === 0 ? <div className="text-sm text-gray-500">No confirmations yet.</div> : (
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white dark:border-dark-600 dark:bg-dark-800">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700"><tr><th className="px-3 py-1.5">When</th><th className="px-3 py-1.5">Who</th><th className="px-3 py-1.5">Confirmation</th><th className="px-3 py-1.5">Statement and amendment</th></tr></thead>
              <tbody>
                {log.map((l) => (
                  <tr key={l.id} className="border-t border-gray-100 align-top dark:border-dark-600"><td className="px-3 py-1.5 whitespace-nowrap">{dayjs(l.added_on).format("DD-MM-YYYY HH:mm")}</td><td className="px-3 py-1.5">{l.person}</td><td className="px-3 py-1.5">{l.activity}</td><td className="px-3 py-1.5 text-gray-600">{l.remark}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Page>
  );
}
