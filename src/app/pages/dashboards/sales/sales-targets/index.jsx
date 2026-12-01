import { useState, useEffect, useCallback } from "react";
import dayjs from "dayjs";
import clsx from "clsx";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";

// Sales Target & Planning - Step 1 (2026-11-30): management (Ruby / Sushil) sets the monthly targets per salesperson.
const FIELDS = [
  { key: "sales_target", label: "Sales target (₹, before GST)", money: true },
  // 2026-12-01 Executive Monthly Plan: optional targets per vertical (blank = total only)
  { key: "testing_target", label: "of which Testing (₹, optional)", money: true },
  { key: "calibration_target", label: "of which Calibration (₹, optional)", money: true },
  { key: "environment_target", label: "of which Environment (₹, optional)", money: true },
  { key: "payment_target", label: "Collection target (₹)", money: true },
  { key: "old_contacted_target", label: "Old customers to contact" },
  { key: "new_approached_target", label: "New customers to approach" },
  { key: "new_added_target", label: "New customers to add" },
  { key: "arc_identified_target", label: "ARC possibilities" },
  { key: "arc_signed_target", label: "ARC to sign" },
];
const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;

export default function SalesTargets() {
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get("/sales-target/targets", { params: { month } });
      setRows((res.data?.data || []).map((r) => ({ ...r })));
      setDirty(false);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load targets");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const setCell = (i, key, value) => {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));
    setDirty(true);
  };

  const save = async () => {
    try {
      setSaving(true);
      const res = await axios.post("/sales-target/targets", { month, rows });
      if (res.data?.status) {
        toast.success(res.data.message || "Targets saved");
        load();
      } else {
        toast.error(res.data?.message || "Could not save targets");
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not save targets");
    } finally {
      setSaving(false);
    }
  };

  const total = (key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);
  const inputCls =
    "h-9 w-full min-w-[90px] rounded-lg border border-gray-300 bg-white px-2 text-right text-sm text-gray-700 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100";

  return (
    <Page title="Sales Targets">
      <div className="transition-content px-[var(--margin-x)] pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <h1 className="text-xl font-bold text-gray-800 dark:text-dark-50">Sales Targets</h1>
            <p className="text-xs text-gray-500">
              Set each salesperson&apos;s targets for the month. Achieved figures fill in automatically on{" "}
              <Link to="/dashboards/sales/target-vs-actual" className="text-primary-600 hover:underline">
                Target vs Actual
              </Link>
              . Every change is recorded.
            </p>
          </div>
          <div className="flex items-end gap-3">
            <label className="text-xs font-semibold text-gray-500">
              Month
              <input
                type="month"
                className="mt-1 block h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100"
                value={month}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
              />
            </label>
            <button
              onClick={save}
              disabled={saving || loading || !dirty}
              className="h-9 rounded-lg bg-primary-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save targets"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-200 text-xs font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100">
              <tr>
                <th className="px-3 py-2.5 text-left">Salesperson</th>
                {FIELDS.map((f) => (
                  <th key={f.key} className="px-3 py-2.5 text-right">
                    {f.label}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-left">Remark</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={FIELDS.length + 2} className="px-3 py-6 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={FIELDS.length + 2} className="px-3 py-6 text-center text-gray-500">
                    No salespersons found.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={r.bd_id} className="border-t border-gray-100 dark:border-dark-600">
                    <td className="whitespace-nowrap px-3 py-2 font-medium text-gray-800 dark:text-dark-100">
                      {r.name}
                      {r.updated_on && (
                        <div className="text-[11px] font-normal text-gray-400">updated {dayjs(r.updated_on).format("DD/MM/YYYY HH:mm")}</div>
                      )}
                    </td>
                    {FIELDS.map((f) => (
                      <td key={f.key} className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          step={f.money ? "1000" : "1"}
                          className={inputCls}
                          value={r[f.key] ?? ""}
                          placeholder="0"
                          onChange={(e) => setCell(i, f.key, e.target.value)}
                        />
                      </td>
                    ))}
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        maxLength={500}
                        className={clsx(inputCls, "min-w-[160px] text-left")}
                        value={r.remark ?? ""}
                        onChange={(e) => setCell(i, "remark", e.target.value)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {!loading && rows.length > 0 && (
              <tfoot className="border-t-2 border-gray-300 bg-gray-50 text-sm font-semibold dark:border-dark-500 dark:bg-dark-700">
                <tr>
                  <td className="px-3 py-2">Team total</td>
                  {FIELDS.map((f) => (
                    <td key={f.key} className="px-3 py-2 text-right">
                      {f.money ? inr(total(f.key)) : total(f.key)}
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {dirty && <p className="mt-2 text-xs text-amber-600">You have unsaved changes.</p>}
      </div>
    </Page>
  );
}
