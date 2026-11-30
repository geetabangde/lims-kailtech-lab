import { useState, useEffect } from "react";
import dayjs from "dayjs";
import clsx from "clsx";
import { toast } from "sonner";
import axios from "utils/axios";

// Sales Target Step 3 (2026-11-30): ready-made lists to start the plan from. "Add" opens the row form pre-filled;
// nothing is added to the plan until the salesperson saves it.
const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
const d = (v) => (v ? dayjs(v).format("DD/MM/YYYY") : "");

const TABS = [
  ["calibration_due", "Calibration due (next 2 months)"],
  ["testing_estimates", "Testing repeat (estimate)"],
  ["regulars", "Regular customers (last month)"],
  ["open_quotations", "Pending quotations"],
  ["open_invoices", "Open invoices"],
];

export default function Suggestions({ month, bdId, canEdit, onAdd, refreshKey }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("calibration_due");
  const [data, setData] = useState(null);
  const [regs, setRegs] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    setLoading(true);
    const params = { month, ...(bdId ? { bd_id: bdId } : {}) };
    Promise.all([axios.get("/sales-target/suggestions", { params }), axios.get("/sales-target/regulars", { params })])
      .then(([s, r]) => {
        if (!live) return;
        setData(s.data);
        setRegs(r.data);
      })
      .catch((e) => live && toast.error(e?.response?.data?.message || "Could not load suggestions"))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [open, month, bdId, refreshKey]);

  const count = (k) => (k === "regulars" ? regs?.data?.length || 0 : data?.[k]?.length || 0);
  const th = "px-3 py-2 text-left";
  const td = "px-3 py-1.5";
  const addBtn = (inPlan, fn) =>
    canEdit ? (
      <button onClick={fn} className={clsx("rounded px-2 py-0.5 text-xs font-semibold", inPlan ? "bg-gray-100 text-gray-500" : "bg-primary-600 text-white hover:bg-primary-700")}>
        {inPlan ? "In plan - add again" : "Add to plan"}
      </button>
    ) : inPlan ? (
      <span className="text-xs text-gray-400">in plan</span>
    ) : null;

  const tables = {
    calibration_due: {
      head: ["Customer", "Next due", "Equipment", "Last calibration", "Last amount", ""],
      rows: (data?.calibration_due || []).map((r) => [
        r.customer, d(r.next_due), r.equipment, d(r.last_calibration), inr(r.last_amount),
        addBtn(r.in_plan, () => onAdd("repeat", { customer_id: r.customer_id, customer_name: r.customer, amount: r.last_amount, last_calibration_date: r.last_calibration || "", next_due_date: r.next_due, contact_person: `${r.equipment} equipment due` })),
      ]),
      note: "From the due dates in Lead Management for jobs booked under this salesperson.",
    },
    testing_estimates: {
      head: ["Customer", "Orders (12 months)", "About every", "Last order", "Next expected", "Average order", ""],
      rows: (data?.testing_estimates || []).map((r) => [
        r.customer, r.orders, `${r.every_days} days`, d(r.last_order), <span key="n" className="italic">{d(r.next_expected)} (estimate)</span>, inr(r.avg_amount),
        addBtn(r.in_plan, () => onAdd("sales", { customer_id: r.customer_id, customer_name: r.customer, amount: Math.round(r.avg_amount), plan_date: r.next_expected, product_service: "Testing", remarks: `Repeat testing customer - about every ${r.every_days} days (estimate)` })),
      ]),
      note: "Testing has no due date: this is only an estimate from customers with 3 or more orders in the last 12 months.",
    },
    regulars: {
      head: ["Customer", "Calibration", "Testing", "Total", "Months active (of last 6)", ""],
      rows: (regs?.data || []).map((r) => [
        r.customer, inr(r.calibration), inr(r.testing), <b key="t">{inr(r.total)}</b>, r.months_active_of_6,
        addBtn(false, () => onAdd("sales", { customer_id: r.customer_id, customer_name: r.customer, amount: Math.round(r.total), product_service: r.calibration && r.testing ? "Calibration + Testing" : r.calibration ? "Calibration" : "Testing", remarks: "Regular customer (last month)" })),
      ]),
      note: regs ? `Invoiced in ${dayjs(`${regs.based_on}-01`).format("MMMM YYYY")} (before GST), credited to this salesperson.` : "",
    },
    open_quotations: {
      head: ["Type", "Quotation", "Date", "Customer", "Value (before GST)", ""],
      rows: (data?.open_quotations || []).map((r) => [
        r.type, r.quotationno, d(r.date), r.customer, inr(r.value),
        addBtn(r.in_plan, () => onAdd("sales", { customer_id: r.customer_id || null, customer_name: r.customer, amount: Math.round(r.value), product_service: `${r.type} - quotation ${r.quotationno}`, item_status: "Quote sent" })),
      ]),
      note: "Quotations still pending (not won or lost) from the last 120 days.",
    },
    open_invoices: {
      head: ["Invoice", "Date", "Type", "Customer", "Invoice total", "Balance", "Days", ""],
      rows: (data?.open_invoices || []).map((r) => [
        r.invoiceno, d(r.invoicedate), r.type, r.customer, inr(r.invoice_total), <b key="b">{inr(r.remaining)}</b>, r.days,
        addBtn(r.in_plan, () => onAdd("payment", { customer_id: r.customer_id, customer_name: r.customer, amount: Math.round(r.remaining), invoice_no: r.invoiceno })),
      ]),
      note: "Invoices of the last 6 months with a balance in the system (largest 50). Older balances are not shown because they are often already settled.",
    },
  };
  const cur = tables[tab];

  return (
    <div className="mb-5 rounded-xl border border-primary-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="text-sm font-semibold text-primary-700 dark:text-primary-300">Suggestions to start your plan - renewals due, repeat customers, pending quotations, open invoices</span>
        <span className="text-xs text-gray-500">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="border-t border-gray-200 dark:border-dark-500">
          <div className="flex flex-wrap gap-1 px-3 pt-3">
            {TABS.map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={clsx("rounded-lg px-3 py-1.5 text-xs font-semibold", tab === k ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-dark-600 dark:text-dark-100")}
              >
                {label} {data || regs ? `(${count(k)})` : ""}
              </button>
            ))}
          </div>
          <p className="px-4 pt-2 text-[11px] text-gray-500">{cur.note}</p>
          <div className="max-h-96 overflow-auto px-1 pb-3">
            {loading ? (
              <div className="py-6 text-center text-gray-500">Loading...</div>
            ) : cur.rows.length === 0 ? (
              <div className="py-6 text-center text-gray-400">Nothing to suggest here.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-200 text-xs font-semibold uppercase text-gray-800 dark:bg-dark-700 dark:text-dark-100">
                  <tr>
                    {cur.head.map((h, i) => (
                      <th key={i} className={th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cur.rows.map((r, i) => (
                    <tr key={i} className="border-t border-gray-100 dark:border-dark-600">
                      {r.map((c, j) => (
                        <td key={j} className={clsx(td, j === r.length - 1 && "whitespace-nowrap text-right")}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
