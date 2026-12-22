import { useState, useEffect, useCallback } from "react";
import dayjs from "dayjs";
import clsx from "clsx";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { MonthPicker } from "../shared/MonthPicker"; // 07-Dec-2026 future months

// Sales Target & Planning - Step 1 (2026-11-30): management (Ruby / Sushil) sets the monthly targets per salesperson.
// 22-Dec-2026: the sales target is no longer typed - it is Testing + Calibration + Environment (blank = 0).
const SPLIT = ["testing_target", "calibration_target", "environment_target"];
const FIELDS = [
  { key: "testing_target", label: "Testing target (₹)", money: true },
  { key: "calibration_target", label: "Calibration target (₹)", money: true },
  { key: "environment_target", label: "Environment target (₹)", money: true },
  { key: "sales_target", label: "Sales target (₹, auto)", money: true, auto: true },
  { key: "payment_target", label: "Collection target (₹)", money: true },
  { key: "old_contacted_target", label: "Old customers to contact" },
  { key: "new_approached_target", label: "New customers to approach" },
  { key: "new_added_target", label: "New customers to add" },
  { key: "arc_identified_target", label: "ARC possibilities" },
  { key: "arc_signed_target", label: "ARC to sign" },
];
const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;

function YearView({ month, onPick }) {
  const m = dayjs(`${month}-01`);
  const [fy, setFy] = useState(m.month() < 3 ? m.year() - 1 : m.year());
  const [s, setS] = useState({ loading: true, months: [], rows: [] });
  useEffect(() => {
    let alive = true;
    setS({ loading: true, months: [], rows: [] });
    axios.get("/sales-target/targets-year", { params: { fy } })
      .then((r) => alive && setS({ loading: false, months: r.data?.months || [], rows: r.data?.data || [] }))
      .catch((e) => {
        toast.error(e?.response?.data?.message || "Failed to load the year");
        if (alive) setS({ loading: false, months: [], rows: [] });
      });
    return () => {
      alive = false;
    };
  }, [fy]);
  const th = "px-2 py-2 text-right first:text-left";
  const td = "px-2 py-2 text-right first:text-left";
  const sum = (f) => s.rows.reduce((a, r) => a + f(r), 0);
  const pct = (a, t) => (t ? `${Math.round((a * 100) / t)}%` : "-");
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-dark-500 dark:bg-dark-800">
      <div className="mb-2 flex items-center gap-3 text-sm">
        <button type="button" onClick={() => setFy(fy - 1)} className="rounded border px-2">&lsaquo;</button>
        <b>FY {fy}-{String(fy + 1).slice(2)}</b>
        <button type="button" onClick={() => setFy(fy + 1)} className="rounded border px-2">&rsaquo;</button>
        <span className="text-xs text-gray-500">Monthly sales targets. Click a month to edit it. Achieved is against the year total.</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-200 text-xs font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100">
            <tr>
              <th className={th}>Salesperson</th>
              {s.months.map((k) => <th key={k} className={th}>{dayjs(`${k}-01`).format("MMM")}</th>)}
              <th className={th}>Year total</th>
              <th className={th}>Achieved</th>
              <th className={th}>%</th>
            </tr>
          </thead>
          <tbody>
            {s.loading ? (
              <tr><td className="px-3 py-6 text-center text-gray-500">Loading...</td></tr>
            ) : (
              s.rows.map((r) => (
                <tr key={r.bd_id} className="border-t border-gray-100 dark:border-dark-600">
                  <td className={clsx(td, "whitespace-nowrap font-medium")}>{r.name}</td>
                  {r.months.map((v, i) => (
                    <td key={s.months[i]} className={td}>
                      <button type="button" onClick={() => onPick(s.months[i])} title={inr(v)} className="text-primary-600 hover:underline">
                        {v ? `${+(v / 1e5).toFixed(2)} L` : "0"}
                      </button>
                    </td>
                  ))}
                  <td className={clsx(td, "font-bold")}>{inr(r.total)}</td>
                  <td className={td}>{inr(r.achieved)}</td>
                  <td className={td}>{pct(r.achieved, r.total)}</td>
                </tr>
              ))
            )}
            {!s.loading && s.rows.length > 0 && (
              <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold dark:border-dark-500 dark:bg-dark-700">
                <td className={td}>Team total</td>
                {s.months.map((k, i) => <td key={k} className={td}>{`${+(sum((r) => r.months[i]) / 1e5).toFixed(2)} L`}</td>)}
                <td className={td}>{inr(sum((r) => r.total))}</td>
                <td className={td}>{inr(sum((r) => r.achieved))}</td>
                <td className={td}>{pct(sum((r) => r.achieved), sum((r) => r.total))}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
export default function SalesTargets() {
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [view, setView] = useState("month");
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
    setRows((rs) =>
      rs.map((r, idx) => {
        if (idx !== i) return r;
        const next = { ...r, [key]: value };
        // older targets saved with only a total keep it until a split is typed
        if (SPLIT.includes(key)) next.sales_target = SPLIT.reduce((s, k) => s + (Number(next[k]) || 0), 0);
        return next;
      }),
    );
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
            <div className="flex overflow-hidden rounded-lg border border-gray-300 text-sm dark:border-dark-500">
              {[["month", "Monthly"], ["year", "Yearly (Apr - Mar)"]].map(([k, label]) => (
                <button key={k} type="button" onClick={() => setView(k)} className={clsx("h-9 px-3 font-medium", view === k ? "bg-primary-600 text-white" : "bg-white text-gray-700 dark:bg-dark-800 dark:text-dark-100")}>
                  {label}
                </button>
              ))}
            </div>
            {view === "month" && <MonthPicker value={month} onChange={setMonth} />}
            <button
              onClick={save}
              disabled={saving || loading || !dirty}
              className="h-9 rounded-lg bg-primary-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save targets"}
            </button>
          </div>
        </div>

        {view === "year" && (
          <YearView
            month={month}
            onPick={(m) => {
              if (dirty && m !== month) return toast.error("Please save the changes of the current month first");
              setMonth(m);
              setView("month");
            }}
          />
        )}
        <div className={clsx("overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800", view === "year" && "hidden")}>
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
                          readOnly={f.auto}
                          tabIndex={f.auto ? -1 : undefined}
                          type="number"
                          min="0"
                          step={f.money ? "1000" : "1"}
                          className={clsx(inputCls, f.auto && "!bg-gray-200 font-bold dark:!bg-dark-600")}
                          value={r[f.key] ?? (f.auto ? 0 : "")}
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
