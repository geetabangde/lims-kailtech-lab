// Personal dashboard (17-Dec-2026) for Ruby madam, Sushil sir and Anish sir (Accounts). Latest layout (plan PLAN_RUBY_SUSHIL_DASHBOARD_LAYOUT_2026-12-17.md):
// target card with the BD rows, one table each for billing, payments received and debtors, approvals pending (+ Leave / Invoice / Reports), samples under testing (Ruby / Sushil), Quality placeholder.
// Every number opens a list built from the same conditions as the number (SrListPage, src=personal) or the page where the work is done.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import axios from "utils/axios";
import { Card, Metric, useRefreshTick } from "./HodCards";

export const PERSONAL_IDS = [31, 41, 33]; // Ruby, Sushil, Anish (the server checks the same list)
const inr = (v) => `₹ ${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
const LIST = "/dashboards/home/hod/sr";
const qs = (o) => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""))).toString();
const lk = (kind, period, extra = {}) => `${LIST}?${qs({ src: "personal", kind, period, ...extra })}`;
const perms = (() => {
  try {
    return JSON.parse(localStorage.getItem("userPermissions") || "[]").map(Number);
  } catch {
    return String(localStorage.getItem("userPermissions") || "").split(",").map(Number);
  }
})();

const thCls = "bg-gray-200 px-2 py-2 text-center text-[11px] font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100";
const tdCls = "border-b border-gray-200 px-2 py-2 text-center dark:border-dark-500";
// two cards per row (each card keeps the table layout inside)
function Grid({ children }) {
  return <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">{children}</div>;
}
// one table cell: the number (opens the list) with the amount under it
function Num({ count, value, to, tone = "text-primary-600" }) {
  const n = Number(count || 0);
  return (
    <td className={tdCls}>
      {to && n ? <Link to={to} className={`text-base font-bold underline-offset-4 hover:underline ${tone}`}>{n}</Link> : <span className="text-base font-bold text-gray-400">{n}</span>}
      {value !== undefined ? <div className="text-xs font-semibold text-gray-700 dark:text-dark-100">{inr(value)}</div> : null}
    </td>
  );
}

export function PersonalSection() {
  const [s, setS] = useState({ loading: true, data: null, mode: "", failed: false });
  const [t, setT] = useState(null);
  const tick = useRefreshTick();
  useEffect(() => {
    let alive = true;
    axios.get("/dashboard/hod/personal").then((r) => alive && setS({ loading: false, data: r.data?.data, mode: r.data?.mode, failed: false })).catch(() => alive && setS({ loading: false, data: null, mode: "", failed: true }));
    axios.get("/sales-target/tracker", { params: { month: dayjs().format("YYYY-MM") } }).then((r) => alive && setT(r.data)).catch(() => alive && setT(null));
    return () => {
      alive = false;
    };
  }, [tick]);
  const d = s.data;
  if (s.failed) return <div className="mb-6 text-sm text-red-600">Could not load the personal dashboard.</div>;
  const rows = t?.data || [];
  const tot = t?.totals;
  const periods = [["today", "Today"], ["month", "This month"], ["fy", "Financial year"]];
  const tb = d?.debtors?.table;
  const src = d?.debtors?.source; // Accounts-entered figures active (18-Dec-2026)
  const ageRows = [["d30", "Up to 30 days", 0, 30], ["d60", "31 - 60 days", 31, 60], ["d90", "61 - 90 days", 61, 90], ["d180", "91 - 180 days", 91, 180], ["dmore", "Over 180 days", null, 181]];
  const ageRange = (k, from, to) => (k === "dmore" ? { from: "2000-01-01", to: dayjs().subtract(to, "day").format("YYYY-MM-DD") } : { from: dayjs().subtract(to, "day").format("YYYY-MM-DD"), to: dayjs().subtract(from, "day").format("YYYY-MM-DD") });

  const debtRow = (label, r, extra, bold) => (
    <tr key={label} className={bold ? "bg-gray-50 font-semibold dark:bg-dark-800" : ""}>
      <td className={`${tdCls} text-left`}>{label}</td>
      <td className={tdCls}><span className="text-base font-bold text-gray-800 dark:text-dark-50">{inr(r?.value)}</span></td>
      <Num count={r?.count} to={lk("debtors", "fy", extra)} tone="text-red-600" />
      <td className={tdCls}><span className="text-base font-bold text-amber-600">{Number(r?.customers || 0)}</span></td>
    </tr>
  );

  return (
    <div className="mb-8 w-full">
      <div className="mb-4 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-dark-600 dark:bg-dark-800">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-dark-50">Personal Dashboard</h2>
        <p className="text-xs text-gray-500 dark:text-dark-300">All labs. Click a number to open the records behind it.</p>
      </div>

      <Grid>
        {tot ? (
          <Card title={`Target and achievement - ${dayjs().format("MMMM YYYY")}`} hint="Click a name to open that person's full details" right={<Link to="/dashboards/sales/target-vs-actual" className="text-xs font-medium text-primary-600 hover:underline">Target vs Actual</Link>}>
            <div className="w-full overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr><th className={`${thCls} text-left`}>Name</th><th className={thCls}>Sales target</th><th className={thCls}>Sales achieved</th></tr>
                </thead>
                <tbody>
                  <tr className="bg-gray-50 font-semibold dark:bg-dark-800">
                    <td className={`${tdCls} text-left`}>Total - entire lab</td>
                    <td className={tdCls}>{inr(tot.sales_target)}</td>
                    <td className={`${tdCls} text-emerald-600`}>{inr(tot.sales_achieved)}</td>
                  </tr>
                  {rows.map((r) => (
                    <tr key={r.bd_id}>
                      <td className={`${tdCls} text-left`}><Link to={`/dashboards/sales/target-vs-actual?bd=${r.bd_id}`} className="font-medium text-primary-600 hover:underline">{r.name || r.bd_name || `User ${r.bd_id}`}</Link></td>
                      <td className={tdCls}>{inr(r.sales_target)}</td>
                      <td className={`${tdCls} text-emerald-600`}>{inr(r.sales_achieved)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        <Card title="Billing (taxable value)" hint="Invoices raised - number of invoices and taxable value">
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr><th className={`${thCls} text-left`}>Period</th><th className={thCls}>Total</th><th className={thCls}>Testing</th><th className={thCls}>Calibration</th></tr>
              </thead>
              <tbody>
                {periods.map(([p, label]) => {
                  const b = d?.billing?.[p];
                  return (
                    <tr key={p}>
                      <td className={`${tdCls} text-left font-medium`}>{label}</td>
                      <Num count={b?.total?.count} value={b?.total?.value} to={lk("billing_total", p)} />
                      <Num count={b?.testing?.count} value={b?.testing?.value} to={lk("billing_testing", p)} tone="text-amber-600" />
                      <Num count={b?.calibration?.count} value={b?.calibration?.value} to={lk("billing_calibration", p)} tone="text-emerald-600" />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Payments received" hint="Receipts - number and amount. Testing / Calibration follow the customer's invoices; customers with both go to Mixed.">
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr><th className={`${thCls} text-left`}>Period</th><th className={thCls}>Total</th><th className={thCls}>Testing</th><th className={thCls}>Calibration</th><th className={thCls}>Mixed</th></tr>
              </thead>
              <tbody>
                {periods.map(([p, label]) => {
                  const y = d?.payments?.[p];
                  return (
                    <tr key={p}>
                      <td className={`${tdCls} text-left font-medium`}>{label}</td>
                      <Num count={y?.count} value={y?.value} to={lk("payments", p)} tone="text-emerald-600" />
                      <Num count={y?.testing?.count} value={y?.testing?.value} to={lk("payments_testing", p)} tone="text-amber-600" />
                      <Num count={y?.calibration?.count} value={y?.calibration?.value} to={lk("payments_calibration", p)} tone="text-emerald-600" />
                      <Num count={y?.other?.count} value={y?.other?.value} to={lk("payments_other", p)} />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Debtors - outstanding" hint={src ? `Accounts-entered figures as on ${dayjs(src.as_on).format("DD/MM/YYYY")} for ${src.customers} customers; all other customers live` : "Invoices not yet fully paid - amount, number of invoices, customers"} right={src ? <Link to="/dashboards/accounts/debtor-balances" className="text-xs font-medium text-primary-600 hover:underline">Open Accounts entry</Link> : <Link to={lk("debtors", "fy")} className="text-xs font-medium text-primary-600 hover:underline">Open with filters</Link>}>
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr><th className={`${thCls} text-left`}> </th><th className={thCls}>Amount</th><th className={thCls}>Invoices</th><th className={thCls}>Customers</th></tr>
              </thead>
              <tbody>
                {tb ? (
                  <>
                    {debtRow("Total", tb.total, {}, true)}
                    {debtRow("Testing", tb.testing, { type: "Testing" })}
                    {debtRow("Calibration", tb.calibration, { type: "Calibration" })}
                    <tr><td colSpan={4} className="bg-gray-100 px-3 py-1.5 text-left text-xs font-semibold uppercase text-gray-700 dark:bg-dark-700 dark:text-dark-100">Age wise (by invoice date)</td></tr>
                    {ageRows.map(([k, label, from, to]) => debtRow(label, tb.age?.[k], ageRange(k, from, to)))}
                    {src && (
                      <>
                        <tr><td colSpan={4} className="bg-gray-100 px-3 py-1.5 text-left text-xs font-semibold uppercase text-gray-700 dark:bg-dark-700 dark:text-dark-100">Accounts-entered balances (corrected customers)</td></tr>
                        <tr><td className={`${tdCls} text-left`}>Opening balance</td><td className={tdCls} colSpan={3}><span className="text-base font-bold text-gray-800 dark:text-dark-50">{inr(src.opening)}</span></td></tr>
                        <tr><td className={`${tdCls} text-left`}>Closing balance</td><td className={tdCls} colSpan={3}><span className="text-base font-bold text-gray-800 dark:text-dark-50">{inr(src.closing)}</span></td></tr>
                      </>
                    )}
                    <tr>
                      <td className={`${tdCls} text-left`}>Invoice wise</td>
                      <td className={tdCls} colSpan={3}>{src ? <Link to="/dashboards/accounts/debtor-balances" className="text-sm font-medium text-primary-600 hover:underline">Open the Accounts-entered invoice list</Link> : <Link to={lk("debtors", "fy")} className="text-sm font-medium text-primary-600 hover:underline">Open the full list of unpaid invoices</Link>}</td>
                    </tr>
                  </>
                ) : (
                  <tr><td colSpan={4} className={`${tdCls} text-gray-400`}>Loading...</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </Grid>
      {s.mode === "accounts" ? (
        <div className="mb-6">
          <Card title="Vendor payments" hint="Amount to pay to vendors" disabled>
            <div className="text-xs text-gray-500">Coming soon - the vendor payable source is not available yet.</div>
          </Card>
        </div>
      ) : null}

      <Grid>
        <Card title="Pending for your approval" hint="This financial year">
          {perms.includes(392) ? (
            <>
              <Metric label="Payment" value={d ? d.approvals.payment : null} to="/dashboards/approvals/payment-approval-testing" tone="amber" />
              <Metric label="Priority" value={d ? d.approvals.priority : null} to="/dashboards/approvals/priority-approval" tone="amber" />
              <Metric label="Witness" value={d ? d.approvals.witness : null} to="/dashboards/approvals/witness-approval" tone="amber" />
            </>
          ) : null}
          {perms.includes(403) ? <Metric label="Payment (2nd level)" value={d ? d.approvals.payment_2 : null} to="/dashboards/approvals/payment-approval-2" tone="amber" /> : null}
          <Metric label="Indent" value={d ? d.approvals.indent : null} to="/dashboards/inventory/purchase-requisition?show=pending" tone="amber" />
          <Metric label="Leave" value={d ? d.approvals.leave : null} to="/dashboards/hrm/view-all-leaves" tone="amber" />
          <Metric label="Invoice" value={d ? d.approvals.invoice : null} to="/dashboards/accounts/testing-invoices" tone="amber" />
          <Metric label="Reports" value={d ? d.approvals.reports : null} to="/dashboards/action-items/final-reports-unsigned" tone="amber" />
        </Card>
        {s.mode === "full" ? (
          <Card title="Samples under testing - all labs" hint="Financial year, open tests of all labs - amount = booked value entered with the TRF / CRF">
            {[["Total", "testing_total", "blue"], ["On track", "testing_on_track", "green"], ["Overdue", "testing_overdue", "red"], ["Long term", "testing_long", "amber"], ["Long term overdue", "testing_long_overdue", "red"]].map(([l, kind, tone]) => (
              <Metric key={kind} label={l} value={d ? d.testing[kind] : null} amount={d && d.testing_amount ? d.testing_amount[kind] : undefined} to={lk(kind, "fy")} tone={tone} />
            ))}
          </Card>
        ) : null}
        {/* 19-Dec-2026 (Ruby / Sushil / Anish): bookings with and without a booking amount, and on-account balances */}
        <Card title="Samples booked - with and without amount" hint="Financial year, by TRF date - amount = booking amount entered with the TRF">
          <Metric label="With amount" value={d && d.booking_onaccount && d.booking_onaccount.booking_priced ? d.booking_onaccount.booking_priced.count : null} amount={d && d.booking_onaccount && d.booking_onaccount.booking_priced ? d.booking_onaccount.booking_priced.value : undefined} to={lk("booking_priced", "fy")} tone="green" />
          <Metric label="Without amount" value={d && d.booking_onaccount && d.booking_onaccount.booking_unpriced ? d.booking_onaccount.booking_unpriced.count : null} to={lk("booking_unpriced", "fy")} tone="red" />
        </Card>
        {/* 19-Dec-2026 (Sushil): booked samples whose report has not been sent - one number, the stages open on click */}
        <Card title="Samples booked - report not sent yet" hint="Financial year, by TRF date - report not sent = no dispatch, e-mail or offline-sent record; amount = booking amount entered with the TRF">
          <Metric label="Samples" value={d && d.notsent && d.notsent.notsent_all ? d.notsent.notsent_all.count : null} amount={d && d.notsent && d.notsent.notsent_all ? d.notsent.notsent_all.value : undefined} to={lk("notsent_all", "fy")} tone="blue" />
        </Card>
        <Card title="Quality" hint="To be worked later" disabled>
          <div className="text-xs text-gray-500">Coming soon.</div>
        </Card>
      </Grid>
    </div>
  );
}
