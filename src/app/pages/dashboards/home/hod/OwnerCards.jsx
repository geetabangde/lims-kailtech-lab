// Management cards (22-Dec-2026): dues by age (on-account money adjusted), collection by age of bill, total sales.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "utils/axios";
import { Card } from "./HodCards";
import { AGES, SLOTS, Money, Tabs, thCls, tdCls, short } from "./ownerCommon";
import { customerCounts, quarters, groupBy, SEGMENTS, MONTHS } from "./salesData";

const DUES = "/dashboards/home/hod/dues";
const COLL = "/dashboards/home/hod/collection";
const SALES = "/dashboards/home/hod/total-sales";
const sm = `${tdCls} !px-1.5 !py-1.5 text-[13px]`;

function useData(url, params, tick) {
  const [s, setS] = useState({ loading: true, data: null });
  const key = JSON.stringify(params || {});
  useEffect(() => {
    let alive = true;
    setS((p) => ({ loading: true, data: p.data }));
    axios.get(url, { params: JSON.parse(key) })
      .then((r) => alive && setS({ loading: false, data: r.data?.success ? r.data : null }))
      .catch(() => alive && setS({ loading: false, data: null }));
    return () => {
      alive = false;
    };
  }, [url, key, tick]);
  return s;
}

const Waiting = ({ loading, cols }) => <tr><td colSpan={cols} className={`${tdCls} !text-center text-gray-400`}>{loading ? "Loading..." : "Could not load - please refresh."}</td></tr>;

export function DuesCard({ tick }) {
  const { loading, data: d } = useData("/dashboard/hod/owner/dues", {}, tick);
  const row = (label, r, query, bold) => (
    <tr key={label} className={bold ? "bg-gray-50 font-semibold dark:bg-dark-800" : ""}>
      <td className={sm}>{label}</td>
      <td className={sm} title={`${r?.customers || 0} customers`}>{r?.bills || 0}</td>
      <td className={sm}><Money value={r?.pending} tone="text-gray-800 dark:text-dark-50" /></td>
      <td className={sm}><Money value={r?.adjusted} tone="text-emerald-600" /></td>
      <td className={sm}><Money value={r?.actual} to={`${DUES}${query}`} tone="text-red-600" /></td>
    </tr>
  );
  return (
    <Card title="Debtors - Company-wise" hint="By age of bill. On account money is set against the oldest bills first.">
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse">
          <thead><tr><th className={thCls}> </th><th className={thCls}>Bills</th><th className={thCls}>Pending</th><th className={thCls}>On a/c</th><th className={thCls}>Actual</th></tr></thead>
          <tbody>
            {d ? (
              <>
                {row("Total", d.total, "", true)}
                {row("Testing", d.vertical?.Testing, "?type=Testing")}
                {row("Calibration", d.vertical?.Calibration, "?type=Calibration")}
                <tr><td colSpan={5} className="bg-gray-100 px-2 py-1 text-left text-[11px] font-semibold uppercase text-gray-700 dark:bg-dark-700 dark:text-dark-100">Age wise (by invoice date)</td></tr>
                {AGES.map(([k, label]) => row(label, d.age?.[k], `?bucket=${k}`))}
              </>
            ) : (
              <Waiting loading={loading} cols={5} />
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs font-medium">
        <Link to={`${DUES}?view=company&multi=1`} className="text-primary-600 hover:underline">{d?.multi_account_companies != null ? `${d.multi_account_companies} companies with multiple accounts` : ""}</Link>
        <Link to={`${DUES}?view=company`} className="rounded-md bg-primary-600 px-3 py-1.5 text-white">Open company view</Link>
      </div>
    </Card>
  );
}

export function CollectionCard({ tick }) {
  const [period, setPeriod] = useState("month");
  const { loading, data } = useData("/dashboard/hod/owner/collection", { period }, tick);
  const d = data && data.period === period ? data : null;
  const slots = SLOTS.filter(([k]) => d?.slots?.[k]);
  const sum = (f, keys) => keys.reduce((s, [k]) => s + (d.slots[k][f] || 0), 0);
  const dated = slots.filter(([k]) => k !== "new" && k !== "extra");
  const pct = (c, p) => (p ? `${Math.round((c * 100) / p)}%` : "-");
  return (
    <Card title="Collection by age of bill" hint="Which old dues did the money clear? Bill age as on the first day of the period; amounts include TDS.">
      <div className="mb-2"><Tabs items={[["month", "This month"], ["last", "Last month"], ["fy", "This year"]]} value={period} onChange={setPeriod} /></div>
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse">
          <thead><tr><th className={thCls}>Bill age</th><th className={thCls}>Was pending</th><th className={thCls}>Collected</th><th className={thCls}>%</th></tr></thead>
          <tbody>
            {d ? (
              <>
                {slots.map(([k, label]) => (
                  <tr key={k}>
                    <td className={sm}>{label}</td>
                    <td className={sm}>{k === "new" || k === "extra" ? "-" : <Money value={d.slots[k].pending} tone="text-gray-800 dark:text-dark-50" />}</td>
                    <td className={sm}><Money value={d.slots[k].collected} to={`${COLL}?period=${period}&slot=${k}`} tone="text-emerald-600" /></td>
                    <td className={sm}>{k === "new" || k === "extra" ? "-" : pct(d.slots[k].collected, d.slots[k].pending)}</td>
                  </tr>
                ))}
                <tr className="bg-gray-50 font-semibold dark:bg-dark-800">
                  <td className={sm}>Total</td>
                  <td className={sm}><Money value={sum("pending", dated)} tone="text-gray-800 dark:text-dark-50" /></td>
                  <td className={sm}><Money value={sum("collected", slots)} to={`${COLL}?period=${period}&slot=all`} tone="text-emerald-600" /></td>
                  <td className={sm}>{pct(sum("collected", dated), sum("pending", dated))}</td>
                </tr>
                {d.unidentified > 0 && <tr><td className={sm}>Customer not identified</td><td className={sm}>-</td><td className={sm}><Money value={d.unidentified} tone="text-amber-600" /></td><td className={sm}>-</td></tr>}
              </>
            ) : (
              <Waiting loading={loading} cols={4} />
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function TotalSalesCard({ tick }) {
  const [view, setView] = useState("quarter");
  const { loading, data: d } = useData("/dashboard/hod/owner/sales", {}, tick);
  const rows = d?.data || [];
  const counts = customerCounts(rows);
  const now = (new Date().getMonth() + 9) % 12; // April = 0
  const cols = view === "quarter" ? ["Q1", "Q2", "Q3", "Q4"].slice(0, Math.floor(now / 3) + 1) : view === "month" ? MONTHS.slice(0, now + 1).slice(-3) : [];
  const pick = (m) => (view === "quarter" ? quarters(m).slice(0, cols.length) : view === "month" ? m.slice(0, now + 1).slice(-3) : []);
  const all = rows.reduce((a, r) => a.map((v, i) => v + r.m[i]), Array(12).fill(0));
  const segs = groupBy(rows.map((r) => ({ ...r, one: 1 })), "one")[0];
  const segMonths = (s) => rows.reduce((a, r) => a.map((v, i) => v + (r.total ? (r.m[i] * (r.seg[s] || 0)) / r.total : 0)), Array(12).fill(0));
  const custPick = (q, m) => (view === "quarter" ? q.slice(0, cols.length) : view === "month" ? m.slice(0, now + 1).slice(-3) : []);
  return (
    <Card title="Total sales" hint="Invoices raised from 1 April, value before GST." right={<Link to={SALES} className="text-xs font-medium text-primary-600 hover:underline">BD / customer wise</Link>}>
      <div className="mb-2"><Tabs items={[["quarter", "Quarter"], ["month", "Month"], ["year", "Full year"]]} value={view} onChange={setView} /></div>
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse">
          <thead><tr><th className={thCls}>Segment</th>{cols.map((c) => <th key={c} className={thCls}>{c}</th>)}<th className={thCls}>Total</th></tr></thead>
          <tbody>
            {d && segs ? (
              <>
                {SEGMENTS.filter((s) => segs.seg[s]).map((s) => (
                  <tr key={s}>
                    <td className={sm}>{s}</td>
                    {pick(segMonths(s)).map((v, i) => <td key={i} className={sm}>{short(v)}</td>)}
                    <td className={sm}><Money value={segs.seg[s]} to={SALES} /></td>
                  </tr>
                ))}
                <tr className="bg-gray-50 font-semibold dark:bg-dark-800">
                  <td className={sm}>Total</td>
                  {pick(all).map((v, i) => <td key={i} className={sm}>{short(v)}</td>)}
                  <td className={sm}><Money value={segs.total} to={SALES} /></td>
                </tr>
                {[["Customers billed", counts.q, counts.m, counts.all], ["Brand new", counts.newQ, counts.newM, counts.brandNew]].map(([label, q, m, total]) => (
                  <tr key={label}>
                    <td className={sm}>{label}</td>
                    {custPick(q, m).map((v, i) => <td key={i} className={sm}>{v}</td>)}
                    <td className={sm}><Link to={`${SALES}?tab=customer${label === "Brand new" ? "&filter=new" : ""}`} className="font-bold text-primary-600 hover:underline">{total}</Link></td>
                  </tr>
                ))}
              </>
            ) : (
              <Waiting loading={loading} cols={cols.length + 2} />
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
