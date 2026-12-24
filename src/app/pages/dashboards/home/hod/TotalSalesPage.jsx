// Total sales from 1 April: BD wise, customer wise, month wise (22-Dec-2026).
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { DataTable, Kpis, Tabs, full, short, dmy } from "./ownerCommon";
import { groupBy, customerCounts, quarters, SEGMENTS, MONTHS } from "./salesData";

export default function TotalSalesPage() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get("tab") || "bd";
  const filter = sp.get("filter") || "all";
  const bd = sp.get("bd");
  const [s, setS] = useState({ loading: true, res: null, error: "" });
  useEffect(() => {
    let alive = true;
    axios.get("/dashboard/hod/owner/sales")
      .then((r) => alive && setS({ loading: false, res: r.data, error: "" }))
      .catch((e) => alive && setS({ loading: false, res: null, error: e?.response?.data?.message || "Could not load the sales" }));
    return () => {
      alive = false;
    };
  }, []);
  const all = useMemo(() => s.res?.data || [], [s.res]);
  const rows = useMemo(() => (bd === null ? all : all.filter((r) => String(r.bd_id) === bd)), [all, bd]);
  const counts = useMemo(() => customerCounts(rows), [rows]);
  const total = rows.reduce((a, r) => a + r.total, 0);
  const now = (new Date().getMonth() + 9) % 12;
  const qCount = Math.floor(now / 3) + 1;
  const show = (nextTab, nextFilter) => setSp({ tab: nextTab, ...(nextFilter ? { filter: nextFilter } : {}), ...(bd !== null ? { bd } : {}) });
  const bdName = bd === null ? "" : rows[0]?.bd || "BD";
  const bdRows = useMemo(() => groupBy(all, "bd_id"), [all]);
  const custRows = useMemo(() => {
    const list = groupBy(rows, "customerid");
    if (filter === "new") return list.filter((r) => r.brand_new);
    if (filter === "active") return list.filter((r) => r.active);
    if (filter === "inactive") return list.filter((r) => !r.active);
    return list;
  }, [rows, filter]);

  const qCols = [0, 1, 2, 3].slice(0, qCount).map((i) => ({ key: `q${i}`, label: `Q${i + 1}`, render: (r) => short(quarters(r.m)[i]), csv: (r) => Math.round(quarters(r.m)[i]) }));
  const money = (key, label, get) => ({ key, label, render: (r) => full(get(r)), csv: (r) => Math.round(get(r)) });
  const bdColumns = [
    { key: "bd", label: "BD", render: (r) => <button type="button" onClick={() => setSp({ tab: "customer", bd: String(r.bd_id) })} className="font-medium text-primary-600 hover:underline">{r.bd}</button> },
    ...qCols,
    ...SEGMENTS.map((g) => money(g, g, (r) => r.seg[g])),
    money("total", "Total", (r) => r.total),
    { key: "customers", label: "Customers", render: (r) => r.customers.size, csv: (r) => r.customers.size },
    { key: "brandNew", label: "Brand new", render: (r) => r.brandNew.size, csv: (r) => r.brandNew.size },
  ];
  const status = (r) => (!r.active ? "Not billed in 90 days" : r.brand_new ? "New" : "Active");
  const custColumns = [
    { key: "customer", label: "Customer", render: (r) => <Link to={`/dashboards/home/hod/dues?customerid=${r.customerid}`} className="text-primary-600 hover:underline">{r.customer}</Link> },
    ...(bd === null ? [{ key: "bd", label: "Main BD" }] : []),
    ...qCols,
    money("total", "Total", (r) => r.total),
    { key: "bills", label: "Bills" },
    { key: "last", label: "Last bill", render: (r) => dmy(r.last), csv: (r) => dmy(r.last) },
    money("pending", "Actual pending (all dues)", (r) => r.pending),
    { key: "status", label: "Status", render: (r) => <span className={r.active ? "text-emerald-600" : "text-red-600"}>{status(r)}</span>, csv: status },
  ];
  const monthRows = MONTHS.slice(0, now + 1).map((label, i) => ({
    month: label,
    sales: rows.reduce((a, r) => a + r.m[i], 0),
    customers: counts.m[i],
    brandNew: counts.newM[i],
  }));
  const monthColumns = [{ key: "month", label: "Month", sort: (r) => MONTHS.indexOf(r.month) }, money("sales", "Sales before GST", (r) => r.sales), { key: "customers", label: "Customers billed" }, { key: "brandNew", label: "Brand new" }];

  return (
    <Page title="Total sales">
      <div className="transition-content px-[var(--margin-x)] pb-8 pt-4">
        <Link to="/dashboards/home" className="text-sm text-primary-600 hover:underline">&larr; Back to dashboard</Link>
        <h1 className="mb-1 text-xl font-bold text-gray-800 dark:text-dark-50">{bd === null ? "Total sales" : `${bdName} - customer wise sales`}</h1>
        <p className="mb-3 text-xs text-gray-500">{s.res ? `${dmy(s.res.from)} to ${dmy(s.res.to)}. ` : ""}Invoices raised, value before GST. BD credit is the same as on Target vs Actual.</p>
        {s.error && <p className="mb-3 text-sm text-red-600">{s.error}</p>}
        {s.res && <Kpis items={[["Sales before GST", short(total), undefined, () => show("month"), tab === "month"], ["Customers billed", counts.all, undefined, () => show("customer", "all"), tab === "customer" && filter === "all"], ["Brand new", counts.brandNew, "text-emerald-600", () => show("customer", "new"), tab === "customer" && filter === "new"], ["Active (billed in last 90 days)", counts.active, undefined, () => show("customer", "active"), tab === "customer" && filter === "active"]]} />}
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <Tabs items={[["bd", "BD wise"], ["customer", "Customer wise"], ["month", "Month wise"]]} value={tab} onChange={(v) => setSp(bd !== null && v !== "bd" ? { tab: v, bd } : { tab: v })} />
          {tab === "customer" && <Tabs items={[["all", "All"], ["active", "Active"], ["new", "Brand new"], ["inactive", "Not billed in 90 days"]]} value={filter} onChange={(v) => setSp(bd !== null ? { tab, filter: v, bd } : { tab, filter: v })} />}
          {bd !== null && <button type="button" onClick={() => setSp({ tab: "bd" })} className="text-sm text-primary-600 hover:underline">Show all BDs</button>}
        </div>
        {tab === "bd" && <DataTable columns={bdColumns} rows={bdRows} loading={s.loading} searchKeys={["bd"]} name="sales-bd-wise" />}
        {tab === "customer" && <DataTable columns={custColumns} rows={custRows} loading={s.loading} searchKeys={["customer", "bd"]} name="sales-customer-wise" />}
        {tab === "month" && <DataTable columns={monthColumns} rows={monthRows} loading={s.loading} name="sales-month-wise" />}
      </div>
    </Page>
  );
}
