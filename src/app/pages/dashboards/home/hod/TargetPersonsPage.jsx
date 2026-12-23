// Person-wise monthly target cards (17-Dec-2026, Ruby): the home Personal Dashboard shows only the total target card; clicking it opens this page
// with one card per BD (same figures as before, from the Sales Targets tracker). Each card opens Target vs Actual for the details.
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { Card, Metric } from "./HodCards";
import { ExportButtons } from "components/shared/ExportButtons";

const inr = (v) => `₹ ${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
function Money({ value, tone = "text-gray-700 dark:text-dark-100" }) {
  return <div className="-mt-1 px-2 pb-1"><span className={`text-xs font-semibold ${tone}`}>{inr(value)}</span></div>;
}

export default function TargetPersonsPage() {
  const [sp] = useSearchParams();
  const bd = sp.get("bd") || "";
  const [t, setT] = useState(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const month = dayjs().format("YYYY-MM");
  useEffect(() => {
    let alive = true;
    axios.get("/sales-target/tracker", { params: { month } }).then((r) => alive && setT(r.data)).catch(() => alive && setFailed(true)).finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [month]);
  // ?bd=<id>: details of that person only (opened from the name on the dashboard card)
  const rows = (t?.data || []).filter((r) => !bd || String(r.bd_id) === bd);
  const tot = bd ? null : t?.totals;
  return (
    <Page title="Monthly target - person wise">
      <div className="px-4 py-4 sm:px-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <Link to="/dashboards/home" className="text-xs font-medium text-primary-600 hover:underline">← Back to dashboard</Link>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-dark-50">{bd && rows[0] ? `${rows[0].name || rows[0].bd_name} - ` : ""}Monthly target · {dayjs().format("MMMM YYYY")}</h2>
            <p className="text-xs text-gray-500 dark:text-dark-300">Target and achievement of each person. Click Details for the full figures.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons name={`Monthly target ${month}`} disabled={loading || !rows.length} getData={() => ({
              headers: ["Person", "Sales target", "Sales achieved", "Payment target", "Payment achieved"],
              rows: [
                ...rows.map((r) => [r.name || r.bd_name || `User ${r.bd_id}`, r.sales_target ?? 0, r.sales_achieved ?? 0, r.payment_target ?? 0, r.payment_achieved ?? 0]),
                ...(tot ? [["Total", tot.sales_target ?? 0, tot.sales_achieved ?? 0, tot.payment_target ?? 0, tot.payment_achieved ?? 0]] : []),
              ],
            })} />
            <Link to="/dashboards/sales/target-vs-actual" className="rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700">Target vs Actual</Link>
          </div>
        </div>
        {loading ? <div className="text-sm text-gray-500">Loading...</div> : null}
        {failed ? <div className="text-sm text-red-600">Could not load the targets.</div> : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tot ? (
            <Card title="Total" right={<Link to="/dashboards/sales/target-vs-actual" className="text-xs font-medium text-primary-600 hover:underline">Details</Link>}>
              <div><Metric label="Sales target" value={null} /><Money value={tot.sales_target} /></div>
              <div><Metric label="Sales achieved" value={null} /><Money value={tot.sales_achieved} tone="text-emerald-600" /></div>
              <div><Metric label="Payment target" value={null} /><Money value={tot.payment_target} /></div>
              <div><Metric label="Payment achieved" value={null} /><Money value={tot.payment_achieved} tone="text-emerald-600" /></div>
            </Card>
          ) : null}
          {rows.map((r) => (
            <Card key={r.bd_id} title={r.name || r.bd_name || `User ${r.bd_id}`} right={<Link to="/dashboards/sales/target-vs-actual" className="text-xs font-medium text-primary-600 hover:underline">Details</Link>}>
              <div><Metric label="Target" value={null} /><Money value={r.sales_target} /></div>
              <div><Metric label="Achieved" value={null} /><Money value={r.sales_achieved} tone="text-emerald-600" /></div>
              <div><Metric label="Payment target" value={null} /><Money value={r.payment_target} /></div>
              <div><Metric label="Payment achieved" value={null} /><Money value={r.payment_achieved} tone="text-emerald-600" /></div>
            </Card>
          ))}
        </div>
      </div>
    </Page>
  );
}
