import { Fragment, useState, useEffect, useCallback, useRef } from "react";
import dayjs from "dayjs";
import clsx from "clsx";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import Suggestions from "./Suggestions";

// Sales Target & Planning - Step 2 (2026-11-30): My Monthly Plan, same 6 sections as management's Excel "Monthly Plan".
// The salesperson edits his own plan; management (perm 500) can open any salesperson's plan read-only.
const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
const d = (v) => (v ? dayjs(v).format("DD/MM/YYYY") : "");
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
    title: "3. Sales plan - how I will reach the sales target",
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
    title: "4. Payment plan - how I will collect the payment target",
    amountLabel: "Amount to Collect (₹)",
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
    title: "5. Calibration repeat - customers calibrated ~12 months ago; contact them 1-3 months before the due date",
    amountLabel: "Expected Amount (₹)",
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
    title: "6. New customers & Annual Rate Contracts (ARC)",
    amountLabel: "Expected Annual Value (₹)",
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
    title: "7. Last month billing - customers billed last month; plan what to bill them this month",
    amountLabel: "Planned this month (₹)",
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
const MONEYISH = ["money", "actual", "billing", "planned"];
// table 7: last month split and planned split by type (2026-12-01, management request)
const SPLIT_KEYS = [
  ["calibration", "Calibration"],
  ["testing", "Testing"],
  ["environment", "Environment testing"],
];
const lastSplit = (r) => {
  const dt = r.details || {};
  return { calibration: Number(dt.calibration) || 0, testing: Number(dt.testing) || 0, environment: Number(dt.environment) || 0 };
};
const plannedSplit = (r) => {
  const p = r.details?.planned;
  return p && typeof p === "object" ? p : null;
};
const hasSplit = (r) => {
  const p = plannedSplit(r);
  return !!p && SPLIT_KEYS.some(([k]) => Number(p[k]) > 0);
};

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

// table 7 open row: last month's billing by type and this month's plan by type (total = planned this month)
function SplitRow({ r, cols, edit, td, onSave }) {
  const last = lastSplit(r);
  const p = plannedSplit(r) || {};
  const init = () => Object.fromEntries(SPLIT_KEYS.map(([k]) => [k, Number(p[k]) > 0 ? String(Number(p[k])) : ""]));
  const [draft, setDraft] = useState(init);
  const pKey = JSON.stringify(p);
  useEffect(() => setDraft(init()), [pKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = SPLIT_KEYS.reduce((t, [k]) => t + (Number(draft[k]) || 0), 0);
  const toNums = (o) => Object.fromEntries(SPLIT_KEYS.map(([k]) => [k, Number(o[k]) || 0]));
  const commit = () => {
    const now = toNums(draft);
    const before = toNums(p);
    if (SPLIT_KEYS.every(([k]) => now[k] === before[k])) return;
    onSave(now);
  };
  const month = r.details?.month ? dayjs(`${r.details.month}-01`).format("MMMM YYYY") : "Last month";
  return (
    <tr className="bg-primary-50/60 text-xs dark:bg-dark-700">
      {cols.map(([k]) => (
        <td key={k} className={clsx(td, "align-top", (k === "ref_amount" || k === "amount") && "text-right")}>
          {k === "customer_name" && (
            <div className="space-y-1.5 pl-4 text-gray-600 dark:text-dark-200">
              <div className="font-semibold text-gray-700 dark:text-dark-100">{month} billing (before GST) and this month&apos;s plan by type</div>
              {SPLIT_KEYS.map(([sk, label]) => (
                <div key={sk} className="flex h-7 items-center">{label}</div>
              ))}
              <div className="flex h-7 items-center font-semibold">Total</div>
            </div>
          )}
          {k === "ref_amount" && (
            <div className="space-y-1.5">
              <div className="font-semibold text-gray-500">Last month</div>
              {SPLIT_KEYS.map(([sk]) => (
                <div key={sk} className="flex h-7 items-center justify-end">{inr(last[sk])}</div>
              ))}
              <div className="flex h-7 items-center justify-end font-semibold">{inr(r.ref_amount)}</div>
            </div>
          )}
          {k === "amount" && (
            <div className="space-y-1.5">
              <div className="font-semibold text-gray-500">Planned this month</div>
              {SPLIT_KEYS.map(([sk, label]) => (
                <div key={sk} className="flex h-7 items-center justify-end gap-1">
                  {edit ? (
                    <>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        aria-label={`Planned ${label}`}
                        value={draft[sk]}
                        onChange={(e) => setDraft((d0) => ({ ...d0, [sk]: e.target.value }))}
                        onBlur={commit}
                        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                        className="h-7 w-28 rounded border border-gray-300 bg-white px-2 text-right text-xs dark:border-dark-500 dark:bg-dark-800"
                      />
                      {last[sk] > 0 && Number(draft[sk]) !== last[sk] && (
                        <button
                          type="button"
                          title={`Use last month's ${label} billing`}
                          className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-primary-700 hover:bg-primary-50 dark:bg-dark-600"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            const nd = { ...draft, [sk]: String(last[sk]) };
                            setDraft(nd);
                            onSave(toNums(nd));
                          }}
                        >
                          Same
                        </button>
                      )}
                    </>
                  ) : (
                    inr(p[sk])
                  )}
                </div>
              ))}
              <div className="flex h-7 items-center justify-end font-semibold">{inr(edit ? total : r.amount)}</div>
              {edit && !hasSplit(r) && Number(r.amount) > 0 && (
                <div className="text-[10px] font-normal text-amber-700">Entering the split replaces the single total {inr(r.amount)}</div>
              )}
            </div>
          )}
        </td>
      ))}
      {edit && <td className={td} />}
    </tr>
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
  const [openRow, setOpenRow] = useState(null); // table 7: only one row's split open at a time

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
  const fillAll = async () => {
    const rows = (data?.items?.billing || []).filter((r) => !(Number(r.amount) > 0) && Number(r.ref_amount) > 0);
    if (!rows.length) return toast.info("Every row already has a planned value");
    if (!window.confirm(`Copy last month's billing into "Planned this month" for ${rows.length} row(s)?`)) return;
    setBusy(true);
    let ok = 0;
    for (const r of rows) {
      try {
        await saveRow(r, { amount: r.ref_amount, planned_split: lastSplit(r) }, true);
        ok++;
      } catch {
        /* keep going */
      }
    }
    setBusy(false);
    toast.success(`Planned value filled for ${ok} row(s)`);
    load();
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

  const cell = (r, [k, , type]) => {
    if (type === "billing") {
      const open = openRow === r.id;
      return (
        <span className="inline-flex items-center justify-end gap-1.5">
          {inr(r[k])}
          <button
            type="button"
            title={open ? "Hide Calibration / Testing / Environment testing" : "Show Calibration / Testing / Environment testing"}
            aria-label={open ? "Hide split" : "Show split"}
            onClick={() => setOpenRow(open ? null : r.id)}
            className={clsx(
              "inline-flex h-5 w-5 items-center justify-center rounded border text-sm font-bold leading-none",
              open ? "border-primary-600 bg-primary-600 text-white" : "border-primary-400 text-primary-700 hover:bg-primary-50 dark:text-primary-300",
            )}
          >
            {open ? "\u2212" : "+"}
          </button>
        </span>
      );
    }
    if (type === "planned") {
      if (!edit) return inr(r[k]);
      if (r.section === "billing" && hasSplit(r)) {
        return (
          <span className="inline-flex items-center gap-1" title="Total of the Calibration / Testing / Environment testing plan - open the row (+) to change it">
            <span className="inline-block h-8 w-28 rounded border border-gray-200 bg-gray-50 px-2 text-right text-sm font-semibold leading-8 dark:border-dark-500 dark:bg-dark-700">{inr(r[k])}</span>
            <span className="rounded bg-violet-100 px-1 text-[10px] font-semibold text-violet-700">split</span>
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1">
          <input
            type="number"
            min="0"
            defaultValue={Number(r[k]) || ""}
            placeholder="0"
            key={`${r.id}-${r[k]}`}
            className="h-8 w-28 rounded border border-gray-300 bg-white px-2 text-right text-sm dark:border-dark-500 dark:bg-dark-800"
            onBlur={async (e) => {
              const v = Number(e.target.value) || 0;
              if (v === (Number(r[k]) || 0)) return;
              try {
                await saveRow(r, { amount: v });
                load();
              } catch (err) {
                toast.error(err.message);
              }
            }}
          />
          {Number(r.ref_amount) > 0 && Number(r[k]) !== Number(r.ref_amount) && (
            <button
              title="Use last month's billing as this month's plan"
              className="rounded bg-gray-100 px-1.5 py-1 text-[11px] font-semibold text-primary-700 hover:bg-primary-50 dark:bg-dark-600"
              onClick={async () => {
                try {
                  await saveRow(r, { amount: r.ref_amount, ...(r.section === "billing" ? { planned_split: lastSplit(r) } : {}) });
                  load();
                } catch (err) {
                  toast.error(err.message);
                }
              }}
            >
              Use same
            </button>
          )}
        </span>
      );
    }
    if (k === "customer_name") {
      return (
        <span>
          {r[k]}
          {r.source === "auto" && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] font-semibold text-sky-700" title="Fetched automatically - edit or remove as needed">auto</span>}
        </span>
      );
    }
    if (type === "money") return inr(r[k]);
    if (type === "date") return d(r[k]);
    if (type === "actual") {
      if (r.actual === undefined || r.actual === null) return "";
      return (
        <span title={Number(r.actual_manual) === 1 ? "Entered by hand" : r.auto_note || (r.customer_id ? "From invoices / payments" : "Prospect - enter by hand if needed")}>
          {inr(r.actual)}
          {Number(r.actual_manual) === 1 && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-700">manual</span>}
        </span>
      );
    }
    return r[k] ?? "";
  };

  const exportExcel = () => {
    if (!data) return;
    const m = data.money;
    const aoa = [
      ["Monthly Sales Target & Plan"],
      [],
      ["Salesperson", data.name],
      ["Month", dayjs(`${month}-01`).format("MMMM YYYY")],
      ["Plan submitted", data.submitted_on ? dayjs(data.submitted_on).format("DD/MM/YYYY HH:mm") : "Not submitted"],
      [],
      ["1. Money targets (₹)"],
      ["Item", "Target (₹)", "Planned (₹)", "Gap to target (₹)", "Achieved (₹)", "Achieved %", "Remarks"],
      ["Sales (billing)", m.sales.target, m.sales.planned, m.sales.gap ?? "", m.sales.achieved, m.sales.percent === null ? "" : m.sales.percent / 100, data.target_remark || ""],
      ["Payment collection", m.payment.target, m.payment.planned, m.payment.gap ?? "", m.payment.achieved, m.payment.percent === null ? "" : m.payment.percent / 100, ""],
      [],
      [],
      ["2. Activity targets (Nos)"],
      ["Activity", "Target (Nos)", "Achieved (Nos)", "Achieved %", "Remarks"],
      ...data.activities.map((a) => [a.label, a.target, a.achieved, a.percent === null ? "" : a.percent / 100, ""]),
      [],
    ];
    SECTIONS.forEach((s) => {
      const rows = data.items[s.key] || [];
      aoa.push([s.title]);
      aoa.push(s.cols.map((c) => c[1]));
      rows.forEach((r) =>
        aoa.push(
          s.cols.map(([k, , type]) => {
            if (type === "money" || type === "planned" || type === "billing") return Number(r[k]) || 0;
            if (type === "actual") return r.actual === undefined || r.actual === null ? "" : Number(r.actual);
            if (type === "date") return d(r[k]);
            return r[k] ?? "";
          }),
        ),
      );
      const total = ["Total", rows.reduce((t, r) => t + (Number(r.amount) || 0), 0)];
      if (s.key === "sales" || s.key === "payment") total.push("", "", "", rows.reduce((t, r) => t + (Number(r.actual) || 0), 0));
      if (s.key === "billing") {
        total[1] = rows.reduce((t, r) => t + (Number(r.ref_amount) || 0), 0);
        total.push(rows.reduce((t, r) => t + (Number(r.amount) || 0), 0), "", rows.reduce((t, r) => t + (Number(r.actual) || 0), 0));
      }
      aoa.push(total);
      aoa.push([]);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [42.8, 25, 18.5, 24.3, 20, 22.8, 32.8, 15.7].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Monthly Plan");
    XLSX.writeFile(wb, `Monthly_Plan_${(data.name || "").replace(/[^A-Za-z0-9]+/g, "_")}_${month}.xlsx`);
  };

  const th = "px-3 py-2 text-left";
  const td = "px-3 py-1.5";
  const inputCls = "h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-dark-500 dark:bg-dark-800";
  const box = "mb-5 overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800";
  const head = "bg-gray-200 text-xs font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100";
  const secTitle = "border-b border-gray-200 bg-primary-50 px-3 py-2 text-sm font-semibold text-primary-700 dark:border-dark-500 dark:bg-dark-700 dark:text-primary-300";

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
            <div className={box}>
              <div className={secTitle}>1. Money targets (₹)</div>
              <table className="w-full text-sm">
                <thead className={head}>
                  <tr>
                    <th className={th}>Item</th>
                    <th className={clsx(th, "text-right")}>Target</th>
                    <th className={clsx(th, "text-right")}>Planned</th>
                    <th className={clsx(th, "text-right")}>Gap to target</th>
                    <th className={clsx(th, "text-right")}>Achieved</th>
                    <th className={clsx(th, "text-right")}>Achieved %</th>
                    <th className={clsx(th, "text-right")}>of which from planned rows</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Sales (billing, before GST)", data.money.sales],
                    ["Payment collection", data.money.payment],
                  ].map(([label, v]) => (
                    <tr key={label} className="border-t border-gray-100 dark:border-dark-600">
                      <td className={clsx(td, "font-medium")}>{label}</td>
                      <td className={clsx(td, "text-right")}>{data.has_target ? inr(v.target) : "no target"}</td>
                      <td className={clsx(td, "text-right")}>{inr(v.planned)}</td>
                      <td className={clsx(td, "text-right", v.gap > 0 && "text-amber-600")}>{v.gap === null ? "-" : inr(v.gap)}</td>
                      <td className={clsx(td, "text-right font-semibold")}>{inr(v.achieved)}</td>
                      <td className={clsx(td, "text-right")}>{pct(v.percent) || "-"}</td>
                      <td className={clsx(td, "text-right text-gray-500")}>{inr(v.achieved_from_plan)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={box}>
              <div className={secTitle}>2. Activity targets (Nos)</div>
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
                  {data.activities.map((a) => (
                    <tr key={a.key} className="border-t border-gray-100 dark:border-dark-600">
                      <td className={td}>{a.label}</td>
                      <td className={clsx(td, "text-right")}>{data.has_target ? a.target : "-"}</td>
                      <td className={clsx(td, "text-right font-semibold")}>{a.achieved}</td>
                      <td className={clsx(td, "text-right")}>{pct(a.percent) || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-3 py-1.5 text-[11px] text-gray-400">
                Counted from your plan: contacted = rows in table 5 with &quot;Contacted On&quot; in this month; approached / added / ARC = rows in table 6 by Stage and ARC Status.
              </p>
            </div>

            {SECTIONS.map((s) => {
              const rows = data.items[s.key] || [];
              const totalAmt = rows.reduce((t, r) => t + (Number(r.amount) || 0), 0);
              const totalAct = rows.reduce((t, r) => t + (Number(r.actual) || 0), 0);
              const totalRef = rows.reduce((t, r) => t + (Number(r.ref_amount) || 0), 0);
              const totalFor = (type) => (type === "money" || type === "planned" ? inr(totalAmt) : type === "actual" ? inr(totalAct) : type === "billing" ? inr(totalRef) : "");
              return (
                <div key={s.key} className={box}>
                  <div className={clsx(secTitle, "flex items-center justify-between")}>
                    <span>
                      {s.title}
                      {rows.length > 0 && <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-gray-600 dark:bg-dark-600 dark:text-dark-100">{rows.length} row{rows.length === 1 ? "" : "s"}{rows.length > 10 ? " - scroll" : ""}</span>}
                      {s.key === "payment" && <span className="ml-2 text-[11px] font-normal text-gray-500">(outstanding fetched from Complete Ledger)</span>}
                      {s.key === "repeat" && <span className="ml-2 text-[11px] font-normal text-gray-500">(fetched from Lead Management due dates)</span>}
                    </span>
                    {edit && (
                      <span className="flex gap-2">
                        {s.key === "billing" && rows.length > 0 && (
                          <button onClick={fillAll} disabled={busy} className="rounded-lg border border-primary-600 px-3 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50 disabled:opacity-50">
                            Fill all with last month values
                          </button>
                        )}
                        <button onClick={() => openForm(s.key)} className="rounded-lg bg-primary-600 px-3 py-1 text-xs font-semibold text-white hover:bg-primary-700">
                          + Add row
                        </button>
                      </span>
                    )}
                  </div>
                  <div className="max-h-[560px] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className={clsx(head, "sticky top-0 z-10")}>
                      <tr>
                        {s.cols.map((c) => (
                          <th key={c[0]} className={clsx(th, MONEYISH.includes(c[2]) && "text-right")}>
                            {c[1]}
                          </th>
                        ))}
                        {edit && <th className={th} />}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={s.cols.length + 1} className="px-3 py-4 text-center text-gray-400">
                            No rows yet.
                          </td>
                        </tr>
                      ) : (
                        rows.map((r) => (
                          <Fragment key={r.id}>
                          <tr className={clsx("border-t border-gray-100 dark:border-dark-600", s.key === "billing" && openRow === r.id && "bg-primary-50/60 dark:bg-dark-700")}>
                            {s.cols.map((c) => (
                              <td key={c[0]} className={clsx(td, MONEYISH.includes(c[2]) && "whitespace-nowrap text-right")}>
                                {cell(r, c)}
                              </td>
                            ))}
                            {edit && (
                              <td className={clsx(td, "whitespace-nowrap text-right")}>
                                <button onClick={() => openForm(s.key, r)} className="mr-2 text-xs font-semibold text-primary-600 hover:underline">
                                  Edit
                                </button>
                                <button onClick={() => remove(r)} className="text-xs font-semibold text-red-600 hover:underline">
                                  Remove
                                </button>
                              </td>
                            )}
                          </tr>
                          {s.key === "billing" && openRow === r.id && (
                            <SplitRow
                              r={r}
                              cols={s.cols}
                              edit={edit}
                              td={td}
                              onSave={async (split) => {
                                try {
                                  await saveRow(r, { planned_split: split });
                                  load();
                                } catch (err) {
                                  toast.error(err.message);
                                }
                              }}
                            />
                          )}
                          </Fragment>
                        ))
                      )}
                    </tbody>
                    <tfoot className="sticky bottom-0 z-10 border-t-2 border-gray-300 bg-gray-50 font-semibold dark:border-dark-500 dark:bg-dark-700">
                      <tr>
                        {s.cols.map((c, i) => (
                          <td key={c[0]} className={clsx(td, MONEYISH.includes(c[2]) && "text-right")}>
                            {i === 0 ? "Total" : totalFor(c[2])}
                          </td>
                        ))}
                        {edit && <td />}
                      </tr>
                    </tfoot>
                  </table>
                  </div>
                </div>
              );
            })}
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
