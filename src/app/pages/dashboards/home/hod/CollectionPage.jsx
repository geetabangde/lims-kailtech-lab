// Receipts of a period and the bills they cleared (22-Dec-2026).
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { SLOTS, DataTable, Kpis, Tabs, full, dmy } from "./ownerCommon";

export default function CollectionPage() {
  const [sp, setSp] = useSearchParams();
  const period = sp.get("period") || "month";
  const slot = sp.get("slot") || "all";
  const [s, setS] = useState({ loading: true, res: null, error: "" });
  useEffect(() => {
    let alive = true;
    setS({ loading: true, res: null, error: "" });
    axios.get("/dashboard/hod/owner/collection", { params: { period, slot } })
      .then((r) => alive && setS({ loading: false, res: r.data, error: "" }))
      .catch((e) => alive && setS({ loading: false, res: null, error: e?.response?.data?.message || "Could not load the list" }));
    return () => {
      alive = false;
    };
  }, [period, slot]);
  const rows = s.res?.data || [];
  const slots = s.res?.slots || {};
  const keys = slot === "all" ? Object.keys(slots) : [slot];
  const sum = (f) => keys.reduce((a, k) => a + (slots[k]?.[f] || 0), 0);
  const columns = [
    { key: "customer", label: "Customer", render: (r) => <Link to={`/dashboards/home/hod/dues?customerid=${r.customerid}`} className="text-primary-600 hover:underline">{r.customer}</Link> },
    { key: "receiptno", label: "Receipt No" },
    { key: "received", label: "Received on", render: (r) => dmy(r.received), csv: (r) => dmy(r.received) },
    { key: "invoiceno", label: "Invoice No", render: (r) => r.invoiceno || "No bill (extra)" },
    { key: "billdate", label: "Bill date", render: (r) => dmy(r.billdate), csv: (r) => dmy(r.billdate) },
    { key: "age", label: "Bill age when paid", render: (r) => (r.age === null ? "-" : `${r.age} days`) },
    { key: "amount", label: "Adjusted amount", render: (r) => full(r.amount) },
  ];
  return (
    <Page title="Collection by age">
      <div className="transition-content px-[var(--margin-x)] pb-8 pt-4">
        <Link to="/dashboards/home" className="text-sm text-primary-600 hover:underline">&larr; Back to dashboard</Link>
        <h1 className="mb-1 text-xl font-bold text-gray-800 dark:text-dark-50">Collection by age of bill</h1>
        <p className="mb-3 text-xs text-gray-500">{s.res ? `${dmy(s.res.from)} to ${dmy(s.res.to)}. ` : ""}Money not linked to a bill is applied to the customer&apos;s oldest open bill first.</p>
        {s.error && <p className="mb-3 text-sm text-red-600">{s.error}</p>}
        {s.res && <Kpis items={[["Collected", full(sum("collected")), "text-emerald-600"], ["Receipt lines", rows.length], ["Pending at start", full(sum("pending"))], ["Still pending from it", full(sum("still")), "text-red-600"]]} />}
        <div className="mb-2"><Tabs items={[["month", "This month"], ["last", "Last month"], ["fy", "This year"]]} value={period} onChange={(v) => setSp({ period: v, slot })} /></div>
        <div className="mb-3"><Tabs items={[["all", "All ages"], ...SLOTS]} value={slot} onChange={(v) => setSp({ period, slot: v })} /></div>
        {s.res?.truncated && <p className="mb-2 text-xs text-amber-600">Only the 3000 largest lines are listed.</p>}
        <DataTable columns={columns} rows={rows} loading={s.loading} searchKeys={["customer", "receiptno", "invoiceno"]} name="collection" />
      </div>
    </Page>
  );
}
