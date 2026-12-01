import { useState, useEffect, useCallback, useRef } from "react";
import dayjs from "dayjs";
import clsx from "clsx";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import Suggestions from "./Suggestions";
import { TopCards, CustSection, PaymentSection, DailyLog, SectionCard } from "./sheetParts";
import { sheetTitles, vsum, VERT } from "./sheetUtils";
import { downloadSheetExcel } from "./sheetXlsx";

// Sales Target & Planning - Step 2 (2026-11-30): My Monthly Plan, same 6 sections as management's Excel "Monthly Plan".
// The salesperson edits his own plan; management (perm 500) can open any salesperson's plan read-only.
const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
const pct = (v) => (v === null || v === undefined ? "" : `${v}%`);
// history: "200000" and "200000.00" are the same value; null and "" are the same
const sameValue = (a, b) => {
  const x = a ?? "";
  const y = b ?? "";
  if (String(x) === String(y)) return true;
  return x !== "" && y !== "" && !isNaN(x) && !isNaN(y) && Number(x) === Number(y);
};

const SECTIONS = [
  {
    key: "sales",
    title: "Other planned sales - customer / prospect not in B to E",
    amountLabel: "Planned Amount (₹)",
    cols: [
      ["customer_name", "Customer / Prospect"],
      ["amount", "Planned Amount (₹)", "money"],
      ["plan_date", "Expected Date", "date"],
      ["product_service", "Product / Service"],
      ["item_status", "Status"],
      ["actual", "Actual Sales (₹)", "actual"],
      ["remarks", "Remarks"],
    ],
  },
  {
    key: "payment",
    title: "F. Payment collection - outstanding customers",
    amountLabel: "Plan to collect (₹)",
    cols: [
      ["customer_name", "Customer"],
      ["amount", "Amount to Collect (₹)", "money"],
      ["plan_date", "Promised Date", "date"],
      ["invoice_no", "Invoice No."],
      ["item_status", "Status"],
      ["actual", "Amount Received (₹)", "actual"],
      ["remarks", "Remarks"],
    ],
  },
  {
    key: "repeat",
    title: "B / C. Calibration due - customers calibrated ~12 months ago",
    amountLabel: "Plan total (₹) - or plan by type with + on the row",
    cols: [
      ["customer_name", "Customer"],
      ["amount", "Expected Amount (₹)", "money"],
      ["next_due_date", "Next Due Date", "date"],
      ["last_calibration_date", "Last Calibration Date", "date"],
      ["item_status", "Follow-up Status"],
      ["contacted_on", "Contacted On", "date"],
      ["contact_person", "Equipment / Contact Person"],
      ["months_to_due", "Months to Due"],
    ],
  },
  {
    key: "new",
    title: "E. New customers",
    amountLabel: "Plan this month (₹) - or plan by type with + on the row",
    cols: [
      ["customer_name", "Customer / Prospect"],
      ["amount", "Expected Annual Value (₹)", "money"],
      ["plan_date", "Date Approached", "date"],
      ["contact_person", "Contact Person / Phone"],
      ["item_status", "Stage"],
      ["arc_status", "ARC Status"],
      ["remarks", "Remarks"],
    ],
  },
  {
    key: "billing",
    title: "D. Last month's billing customers",
    amountLabel: "Planned this month (₹) - or plan by type with + on the row",
    cols: [
      ["customer_name", "Customer"],
      ["ref_amount", "Last month billing (₹)", "billing"],
      ["amount", "Planned this month (₹)", "planned"],
      ["item_status", "Status"],
      ["actual", "Billed this month (₹)", "actual"],
      ["remarks", "Remarks"],
    ],
  },
];
const EMPTY = {
  id: 0, customer_id: null, customer_name: "", amount: "", plan_date: "", product_service: "", invoice_no: "",
  item_status: "", actual_manual: 0, actual_amount: "", last_calibration_date: "", next_due_date: "",
  contacted_on: "", contact_person: "", arc_status: "", remarks: "",
};

function CustomerPicker({ value, customerId, onChange }) {
  const [q, setQ] = useState(value || "");
  const [opts, setOpts] = useState([]);
  const [open, setOpen] = useState(false);
  const t = useRef(null);
  useEffect(() => setQ(value || ""), [value]);
  const search = (text) => {
    setQ(text);
    onChange({ customer_id: null, customer_name: text });
    clearTimeout(t.current);
    if (text.trim().length < 2) return setOpts([]);
    t.current = setTimeout(async () => {
      try {
        const res = await axios.get("/sales-target/customers", { params: { q: text } });
        setOpts(res.data?.data || []);
        setOpen(true);
      } catch {
        setOpts([]);
      }
    }, 300);
  };
  return (
    <div className="relative">
      <input
        className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-dark-500 dark:bg-dark-800"
        value={q}
        placeholder="Type 2+ letters to search, or a new prospect name"
        onChange={(e) => search(e.target.value)}
        onFocus={() => opts.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
      />
      <div className="mt-0.5 text-[11px] text-gray-500">{customerId ? "Existing customer (figures fill in automatically)" : q ? "New prospect (not in the customer list)" : ""}</div>
      {open && opts.length > 0 && (
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg dark:border-dark-500 dark:bg-dark-700">
          {opts.map((o) => (
            <div
              key={o.id}
              className="cursor-pointer px-3 py-1.5 text-sm hover:bg-primary-50 dark:hover:bg-dark-600"
              onMouseDown={() => {
                setQ(o.name);
                setOpen(false);
                onChange({ customer_id: o.id, customer_name: o.name });
              }}
            >
              {o.name}
              {o.city ? <span className="text-xs text-gray-400"> - {o.city}</span> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MyPlan() {
  const [params] = useSearchParams();
  const [month, setMonth] = useState(params.get("month") || dayjs().format("YYYY-MM"));
  const [bdId, setBdId] = useState(params.get("bd_id") || "");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // {section, ...row}
  const [saving, setSaving] = useState(false);
  const [log, setLog] = useState(null);
  const [openRow, setOpenRow] = useState(null); // only one customer breakdown open at a time
  // sections B-F, Other, Activity, Daily Log: closed by default; open state remembered in this browser
  const [openSec, setOpenSec] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("myplan_open_sections") || "{}") || {};
    } catch {
      return {};
    }
  });
  const toggleSec = (x, force) =>
    setOpenSec((o) => {
      const n = { ...o, [x]: force === undefined ? !o[x] : force };
      try {
        localStorage.setItem("myplan_open_sections", JSON.stringify(n));
      } catch {
        /* ignore */
      }
      return n;
    });
  const jumpTo = (x) => {
    toggleSec(x, true);
    setTimeout(() => document.getElementById(`sheet-sec-${x}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get("/sales-target/my-plan", { params: { month, ...(bdId ? { bd_id: bdId } : {}) } });
      setData(res.data);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load the plan");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [month, bdId]);

  useEffect(() => {
    load();
    setLog(null);
  }, [load]);

  const edit = !!data?.can_edit;
  const lists = data?.lists?.status || {};

  const openForm = (section, row, prefill) => {
    const r = row ? { ...EMPTY, ...row } : { ...EMPTY, item_status: lists[section]?.[0] || "", arc_status: section === "new" ? "No ARC" : "", ...(prefill || {}) };
    ["amount", "actual_amount"].forEach((k) => (r[k] = r[k] === null || r[k] === undefined ? "" : String(Number(r[k]) || "")));
    setForm({ section, ...r });
  };
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.customer_name.trim()) return toast.error("Please enter the customer / prospect name");
    if (Number(form.actual_manual) === 1 && !form.remarks.trim()) return toast.error("A remark is required when you enter the actual amount by hand");
    try {
      setSaving(true);
      const res = await axios.post("/sales-target/my-plan/item", { ...form, month });
      if (res.data?.status) {
        toast.success("Saved");
        setForm(null);
        load();
      } else toast.error(res.data?.message || "Could not save");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Remove "${row.customer_name}" from your plan?`)) return;
    try {
      const res = await axios.post("/sales-target/my-plan/item-delete", { id: row.id });
      if (res.data?.status) {
        toast.success("Row removed");
        load();
      } else toast.error(res.data?.message || "Could not remove");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not remove");
    }
  };

  const submit = async () => {
    try {
      const res = await axios.post("/sales-target/my-plan/submit", { month });
      if (res.data?.status) {
        toast.success("Plan submitted to management");
        load();
      } else toast.error(res.data?.message || "Could not submit");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not submit");
    }
  };

  const showLog = async () => {
    try {
      const res = await axios.get("/sales-target/my-plan/log", { params: { month, ...(bdId ? { bd_id: bdId } : {}) } });
      setLog(res.data?.data || []);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not load the history");
    }
  };

  // save one row with a change (keeps every other field of the row as it is)
  const saveRow = async (r, changes, quiet) => {
    const res = await axios.post("/sales-target/my-plan/item", { ...r, ...changes, id: r.id, month });
    if (!res.data?.status) throw new Error(res.data?.message || "Could not save");
    if (!quiet) toast.success("Saved");
  };
  const [busy, setBusy] = useState(false);
  const runMany = async (rows, changesOf, msg) => {
    setBusy(true);
    let ok = 0;
    for (const r of rows) {
      try {
        await saveRow(r, changesOf(r), true);
        ok++;
      } catch {
        /* keep going */
      }
    }
    setBusy(false);
    toast.success(`${msg} for ${ok} row(s)`);
    load();
  };
  // B / C: last year, D: last month -> plan by type for rows that have no plan yet
  const fillFrom = (letter, rows) => {
    const key = letter === "D" || letter === "O" ? "last_month" : "last_year";
    const todo = rows.filter((r) => !(Number(r.amount) > 0) && vsum(r.hist?.[key]) > 0);
    if (!todo.length) return toast.info("Every row already has a plan (or no history to copy)");
    if (!window.confirm(`Copy ${key === "last_year" ? "last year's" : "last month's"} billing into the Plan (by type) for ${todo.length} customer(s) with no plan yet?`)) return;
    runMany(todo, (r) => ({ planned_split: Object.fromEntries(VERT.map(([k]) => [k, Number(r.hist?.[key]?.[k]) || 0])) }), "Plan filled");
  };
  const fillPay = () => {
    const todo = (data?.items?.payment || []).filter((r) => !(Number(r.amount) > 0) && Number(r.ref_amount) > 0);
    if (!todo.length) return toast.info("Every customer already has a Plan to collect");
    if (!window.confirm(`Set "Plan to collect" = full outstanding for ${todo.length} customer(s) with no plan yet?`)) return;
    runMany(todo, (r) => ({ amount: r.ref_amount }), "Plan to collect filled");
  };
  const saveSplit = async (r, split) => {
    try {
      await saveRow(r, { planned_split: split });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const saveAmount = async (r, amount) => {
    try {
      await saveRow(r, { amount });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const refreshFetched = async () => {
    try {
      setBusy(true);
      const res = await axios.post("/sales-target/my-plan/prefill", { month });
      if (res.data?.status) {
        toast.success(res.data.message);
        load();
      } else toast.error(res.data?.message || "Could not fetch rows");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not fetch rows");
    } finally {
      setBusy(false);
    }
  };

  const exportExcel = async () => {
    if (!data) return;
    try {
      await downloadSheetExcel(data, month);
    } catch (e) {
      toast.error(`Could not build the Excel file: ${e.message}`);
    }
  };

  const th = "px-3 py-2 text-left";
  const td = "px-3 py-1.5";
  const inputCls = "h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-dark-500 dark:bg-dark-800";
  const head = "bg-gray-200 text-xs font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100";

  return (
    <Page title="My Monthly Plan">
      <div className="transition-content px-[var(--margin-x)] pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <h1 className="text-xl font-bold text-gray-800 dark:text-dark-50">My Monthly Plan{data?.name ? ` - ${data.name}` : ""}</h1>
            <p className="text-xs text-gray-500">
              {data?.submitted_on ? (
                <span className="font-semibold text-emerald-600">Submitted {dayjs(data.submitted_on).format("DD/MM/YYYY HH:mm")}</span>
              ) : (
                <span className="font-semibold text-amber-600">Not submitted yet</span>
              )}
              {" - "}Targets are set by management. Actual figures for existing customers fill in automatically from invoices and payments.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            {data?.can_manage && (
              <label className="text-xs font-semibold text-gray-500">
                Salesperson
                <select className={clsx(inputCls, "mt-1 block w-52")} value={bdId || data?.bd_id || ""} onChange={(e) => setBdId(e.target.value)}>
                  {(data?.bds || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-xs font-semibold text-gray-500">
              Month
              <input type="month" className={clsx(inputCls, "mt-1 block")} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
            </label>
            {edit && (
              <button onClick={refreshFetched} disabled={busy} title="Add newly due calibrations, ledger outstanding and last month's billing customers (rows you removed are not brought back)" className="h-9 rounded-lg border border-sky-400 bg-sky-50 px-4 text-sm font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50">
                Refresh fetched rows
              </button>
            )}
            {edit && (
              <button onClick={submit} className="h-9 rounded-lg bg-primary-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-700">
                {data?.submitted_on ? "Submit again" : "Submit plan"}
              </button>
            )}
            <button onClick={exportExcel} disabled={!data} className="h-9 rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">
              Download Excel
            </button>
            <button onClick={showLog} disabled={!data} className="h-9 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-dark-500 dark:text-dark-100">
              Change history
            </button>
          </div>
        </div>

        {loading || !data ? (
          <div className="py-10 text-center text-gray-500">{loading ? "Loading..." : "No data."}</div>
        ) : (
          <>
            {(() => {
              // Step 4: behind-pace banner (same colours as Target vs Actual)
              const now = dayjs();
              const start = dayjs(`${month}-01`);
              const expected = now.isAfter(start.endOf("month")) ? 100 : now.isBefore(start) ? 0 : Math.round((now.date() / start.daysInMonth()) * 1000) / 10;
              const behind = [
                ["Sales", data.money.sales.percent],
                ["Collection", data.money.payment.percent],
              ].filter(([, p]) => p !== null && p !== undefined && p < expected);
              const notSubmitted = edit && !data.submitted_on && data.has_target;
              if (!behind.length && !notSubmitted) return null;
              const red = behind.some(([, p]) => expected - p > 10);
              return (
                <div className={clsx("mb-4 rounded-xl border px-4 py-3 text-sm", red ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-800")}>
                  {notSubmitted && <div className="font-semibold">Your plan for this month is not submitted yet - add your rows and press &quot;Submit plan&quot;.</div>}
                  {behind.length > 0 && (
                    <div>
                      Behind pace: {behind.map(([k, p]) => `${k} ${p}%`).join(", ")} against {expected}% expected by today.
                    </div>
                  )}
                </div>
              );
            })()}
            <Suggestions month={month} bdId={bdId} canEdit={edit} refreshKey={data.items ? Object.values(data.items).flat().length : 0} onAdd={(section, prefill) => openForm(section, null, prefill)} />
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-semibold text-gray-600 dark:text-dark-200">Legend</span>
              <span className="rounded bg-[#DDEBF7] px-2 py-0.5 text-gray-800">Blue = from LIMS</span>
              <span className="rounded bg-[#E2EFDA] px-2 py-0.5 text-gray-800">Green = YTD from LIMS (1 Apr to date)</span>
              <span className="rounded bg-[#FFF2CC] px-2 py-0.5 text-gray-800">Yellow = type here</span>
              <span className="text-gray-500">As on {data.sheet?.as_on ? dayjs(data.sheet.as_on).format("DD/MM/YYYY") : dayjs().format("DD/MM/YYYY")} - press + to open a section or a customer</span>
            </div>
            <TopCards data={data} month={month} onJump={jumpTo} />
            {(() => {
              const T = sheetTitles(month);
              const rep5 = data.items.repeat || [];
              const common = { edit, openRow, setOpenRow, busy, lists, onSaveSplit: saveSplit, onEditRow: (r) => openForm(r.section, r), onRemove: remove };
              const groups = [
                ["B", rep5.filter((r) => r.sheet === "B"), "repeat"],
                ["C", rep5.filter((r) => r.sheet !== "B"), "repeat"],
                ["D", data.items.billing || [], "billing"],
                ["E", data.items.new || [], "new"],
              ];
              return (
                <>
                  {groups.map(([x, rows, section]) => (
                    <CustSection
                      key={x}
                      letter={x}
                      title={T[x]}
                      rows={rows}
                      open={!!openSec[x]}
                      onToggle={() => toggleSec(x)}
                      onAdd={() => openForm(section, null, x === "C" ? { next_due_date: dayjs(`${month}-01`).add(1, "month").format("YYYY-MM-DD") } : x === "B" ? { next_due_date: `${month}-01` } : undefined)}
                      onFill={x === "E" ? null : () => fillFrom(x, rows)}
                      {...common}
                    />
                  ))}
                  <PaymentSection
                    title={T.F}
                    rows={data.items.payment || []}
                    edit={edit}
                    busy={busy}
                    open={!!openSec.F}
                    onToggle={() => toggleSec("F")}
                    onSaveAmount={saveAmount}
                    onEditRow={(r) => openForm("payment", r)}
                    onRemove={remove}
                    onAdd={() => openForm("payment")}
                    onFill={fillPay}
                  />
                  {((data.items.sales || []).length > 0 || edit) && (
                    <CustSection letter="O" title={T.O} rows={data.items.sales || []} open={!!openSec.O} onToggle={() => toggleSec("O")} onAdd={() => openForm("sales")} onFill={null} {...common} />
                  )}
                  <SectionCard
                    id="sheet-sec-ACT"
                    title="Activity targets (Nos) - kept from the earlier plan"
                    count={data.activities.length}
                    open={!!openSec.ACT}
                    onToggle={() => toggleSec("ACT")}
                    note="contacted = Contacted On in B / C; approached / added / ARC = rows in E"
                  >
                    <table className="w-full text-sm">
                      <thead className={head}>
                        <tr>
                          <th className={th}>Activity</th>
                          <th className={clsx(th, "text-right")}>Target</th>
                          <th className={clsx(th, "text-right")}>Achieved</th>
                          <th className={clsx(th, "text-right")}>Achieved %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.activities.map((ac) => (
                          <tr key={ac.key} className="border-t border-gray-100 dark:border-dark-600">
                            <td className={td}>{ac.label}</td>
                            <td className={clsx(td, "text-right")}>{data.has_target ? ac.target : "-"}</td>
                            <td className={clsx(td, "text-right font-semibold")}>{ac.achieved}</td>
                            <td className={clsx(td, "text-right")}>{pct(ac.percent) || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </SectionCard>
                  <DailyLog daily={data.sheet?.daily} open={!!openSec.LOG} onToggle={() => toggleSec("LOG")} />
                </>
              );
            })()}
          </>
        )}

        {form && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !saving && setForm(null)}>
            <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-xl bg-white shadow-xl dark:bg-dark-800" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between bg-primary-600 px-4 py-3 text-white">
                <div className="font-semibold">
                  {form.id ? "Edit row" : "Add row"} - {SECTIONS.find((s) => s.key === form.section)?.title.split(" - ")[0]}
                </div>
                <button onClick={() => setForm(null)} className="rounded px-2 text-lg leading-none hover:bg-primary-700">
                  ×
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-gray-600 sm:col-span-2">
                  {form.section === "sales" || form.section === "new" ? "Customer / Prospect" : "Customer"}
                  <CustomerPicker value={form.customer_name} customerId={form.customer_id} onChange={(v) => setForm((f) => ({ ...f, ...v }))} />
                </label>
                <label className="text-xs font-semibold text-gray-600">
                  {SECTIONS.find((s) => s.key === form.section)?.amountLabel}
                  <input type="number" min="0" className={inputCls} value={form.amount} onChange={(e) => setF("amount", e.target.value)} />
                </label>
                {form.section !== "repeat" && form.section !== "billing" && (
                  <label className="text-xs font-semibold text-gray-600">
                    {form.section === "sales" ? "Expected Date" : form.section === "payment" ? "Promised Date" : "Date Approached"}
                    <input type="date" className={inputCls} value={form.plan_date || ""} onChange={(e) => setF("plan_date", e.target.value)} />
                  </label>
                )}
                {form.section === "sales" && (
                  <label className="text-xs font-semibold text-gray-600">
                    Product / Service
                    <input className={inputCls} value={form.product_service || ""} onChange={(e) => setF("product_service", e.target.value)} />
                  </label>
                )}
                {form.section === "payment" && (
                  <label className="text-xs font-semibold text-gray-600">
                    Invoice No.
                    <input className={inputCls} value={form.invoice_no || ""} onChange={(e) => setF("invoice_no", e.target.value)} />
                  </label>
                )}
                {form.section === "repeat" && (
                  <>
                    <label className="text-xs font-semibold text-gray-600">
                      Last Calibration Date
                      <input
                        type="date"
                        className={inputCls}
                        value={form.last_calibration_date || ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          setForm((f) => ({ ...f, last_calibration_date: v, next_due_date: v ? dayjs(v).add(12, "month").format("YYYY-MM-DD") : f.next_due_date }));
                        }}
                      />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">
                      Next Due Date (last calibration + 12 months; change if different)
                      <input type="date" className={inputCls} value={form.next_due_date || ""} onChange={(e) => setF("next_due_date", e.target.value)} />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">
                      Contacted On
                      <input type="date" className={inputCls} value={form.contacted_on || ""} onChange={(e) => setF("contacted_on", e.target.value)} />
                    </label>
                  </>
                )}
                {(form.section === "repeat" || form.section === "new") && (
                  <label className="text-xs font-semibold text-gray-600">
                    {form.section === "repeat" ? "Equipment / Contact Person" : "Contact Person / Phone"}
                    <input className={inputCls} value={form.contact_person || ""} onChange={(e) => setF("contact_person", e.target.value)} />
                  </label>
                )}
                <label className="text-xs font-semibold text-gray-600">
                  {form.section === "repeat" ? "Follow-up Status" : form.section === "new" ? "Stage" : "Status"}
                  <select className={inputCls} value={form.item_status} onChange={(e) => setF("item_status", e.target.value)}>
                    {(lists[form.section] || []).map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
                {form.section === "new" && (
                  <label className="text-xs font-semibold text-gray-600">
                    ARC Status
                    <select className={inputCls} value={form.arc_status || "No ARC"} onChange={(e) => setF("arc_status", e.target.value)}>
                      {(data?.lists?.arc_status || []).map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </label>
                )}
                {(form.section === "sales" || form.section === "payment" || form.section === "billing") && (
                  <div className="rounded-lg border border-gray-200 p-3 text-xs text-gray-600 sm:col-span-2 dark:border-dark-500">
                    <label className="flex items-center gap-2 font-semibold">
                      <input type="checkbox" checked={Number(form.actual_manual) === 1} onChange={(e) => setF("actual_manual", e.target.checked ? 1 : 0)} />
                      Enter the actual {form.section === "payment" ? "amount received" : "sales"} by hand (remark required; shown to management as &quot;manual&quot;)
                    </label>
                    {Number(form.actual_manual) === 1 ? (
                      <input type="number" min="0" className={clsx(inputCls, "mt-2")} value={form.actual_amount} onChange={(e) => setF("actual_amount", e.target.value)} />
                    ) : (
                      <div className="mt-1 text-gray-400">Otherwise it fills in automatically for an existing customer from this month&apos;s invoices / payments.</div>
                    )}
                  </div>
                )}
                <label className="text-xs font-semibold text-gray-600 sm:col-span-2">
                  Remarks
                  <input className={inputCls} maxLength={500} value={form.remarks || ""} onChange={(e) => setF("remarks", e.target.value)} />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-gray-200 px-4 py-3 dark:border-dark-500">
                <button onClick={() => setForm(null)} className="h-9 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 dark:border-dark-500 dark:text-dark-100">
                  Cancel
                </button>
                <button onClick={save} disabled={saving} className="h-9 rounded-lg bg-primary-600 px-5 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        )}

        {log && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setLog(null)}>
            <div className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-xl dark:bg-dark-800" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between bg-primary-600 px-4 py-3 text-white">
                <div className="font-semibold">Change history - {dayjs(`${month}-01`).format("MMM YYYY")}</div>
                <button onClick={() => setLog(null)} className="rounded px-2 text-lg leading-none hover:bg-primary-700">
                  ×
                </button>
              </div>
              <div className="max-h-[70vh] overflow-auto">
                <table className="w-full text-xs">
                  <thead className={head}>
                    <tr>
                      <th className={th}>When</th>
                      <th className={th}>Who</th>
                      <th className={th}>Action</th>
                      <th className={th}>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {log.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-gray-400">
                          No changes yet.
                        </td>
                      </tr>
                    ) : (
                      log.map((l) => {
                        let n = {};
                        let o = {};
                        try {
                          n = JSON.parse(l.new_values || "{}") || {};
                          o = JSON.parse(l.old_values || "{}") || {};
                        } catch {
                          /* ignore */
                        }
                        const name = n.customer_name || o.customer_name || "";
                        const changed =
                          l.action === "update"
                            ? Object.keys(n)
                                .filter((k) => !sameValue(n[k], o[k]))
                                .map((k) => `${k.replace(/_/g, " ")}: ${o[k] ?? ""} → ${n[k] ?? ""}`)
                                .join("; ")
                            : "";
                        return (
                          <tr key={l.id} className="border-t border-gray-100 align-top dark:border-dark-600">
                            <td className="whitespace-nowrap px-3 py-1.5">{dayjs(l.changed_on).format("DD/MM/YYYY HH:mm")}</td>
                            <td className="px-3 py-1.5">{l.changed_by}</td>
                            <td className="px-3 py-1.5 capitalize">{l.action}</td>
                            <td className="px-3 py-1.5">
                              {name}
                              {l.action === "add" && n.amount ? ` - ${inr(n.amount)}` : ""}
                              {changed ? ` - ${changed}` : ""}
                              {l.action === "submit" ? `Plan submitted (${n.rows} rows)` : ""}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
