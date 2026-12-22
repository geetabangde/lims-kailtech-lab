// Bill by bill dues (22-Dec-2026). ?bucket= / ?type= from the card; ?customerid= shows one customer.
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import CustomerOnAccountCard from "../../accounts/CustomerOnAccountCard";
import { AGES, AGE_LABEL, DataTable, Kpis, Tabs, full, dmy } from "./ownerCommon";

const invoiceLink = (r) => (r.type === "Calibration" ? `/dashboards/accounts/calibration-invoice-list/view/${r.id}` : `/dashboards/accounts/testing-invoices/view/${r.id}`);

export default function DuesPage() {
  const [sp, setSp] = useSearchParams();
  const bucket = sp.get("bucket") || "";
  const type = sp.get("type") || "";
  const customerid = sp.get("customerid") || "";
  const [s, setS] = useState({ loading: true, data: [], totals: null, error: "" });
  useEffect(() => {
    let alive = true;
    setS({ loading: true, data: [], totals: null, error: "" });
    axios.get("/dashboard/hod/owner/dues-bills", { params: { bucket, type, customerid } })
      .then((r) => alive && setS({ loading: false, data: r.data?.data || [], totals: r.data?.totals, truncated: r.data?.truncated, error: "" }))
      .catch((e) => alive && setS({ loading: false, data: [], totals: null, error: e?.response?.data?.message || "Could not load the list" }));
    return () => {
      alive = false;
    };
  }, [bucket, type, customerid]);
  const set = (key, value) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    setSp(next);
  };
  const t = s.totals;
  const name = customerid ? s.data[0]?.customer || "Customer" : "";
  const columns = [
    { key: "invoiceno", label: "Invoice No", render: (r) => <Link to={invoiceLink(r)} className="font-medium text-primary-600 hover:underline">{r.invoiceno}</Link> },
    { key: "customer", label: "Customer", render: (r) => <button type="button" onClick={() => setSp({ customerid: String(r.customerid) })} className="text-left text-primary-600 hover:underline">{r.customer}</button> },
    { key: "type", label: "Vertical" },
    { key: "date", label: "Invoice date", render: (r) => dmy(r.date), csv: (r) => dmy(r.date) },
    { key: "days", label: "Days old" },
    { key: "bucket", label: "Age group", render: (r) => AGE_LABEL[r.bucket], csv: (r) => AGE_LABEL[r.bucket] },
    { key: "pending", label: "Pending", render: (r) => full(r.pending) },
    { key: "adjusted", label: "On a/c adjusted", render: (r) => full(r.adjusted) },
    { key: "actual", label: "Actual pending", render: (r) => <b>{full(r.actual)}</b> },
    { key: "bd", label: "BD" },
  ];
  return (
    <Page title="Dues - bill by bill">
      <div className="transition-content px-[var(--margin-x)] pb-8 pt-4">
        {customerid ? <button type="button" onClick={() => setSp({})} className="text-sm text-primary-600 hover:underline">&larr; All customers</button> : <Link to="/dashboards/home" className="text-sm text-primary-600 hover:underline">&larr; Back to dashboard</Link>}
        <h1 className="mb-3 text-xl font-bold text-gray-800 dark:text-dark-50">{customerid ? `${name} - dues` : `Debtors - bill by bill${type ? ` (${type})` : ""}`}</h1>
        {s.error && <p className="mb-3 text-sm text-red-600">{s.error}</p>}
        {t && <Kpis items={[["Bills", t.bills], ["Pending on bills", full(t.pending)], ["On account adjusted", full(t.adjusted), "text-emerald-600"], ["Actual pending", full(t.actual), "text-red-600"]]} />}
        {customerid && <CustomerOnAccountCard customerId={customerid} className="mb-4" />}
        <div className="mb-3"><Tabs items={[["", "All"], ...AGES]} value={bucket} onChange={(v) => set("bucket", v)} /></div>
        {s.truncated && <p className="mb-2 text-xs text-amber-600">Only the oldest 3000 bills are listed. Choose an age group to see the rest.</p>}
        <DataTable columns={columns} rows={s.data} loading={s.loading} searchKeys={["customer", "invoiceno", "bd"]} name="dues" />
      </div>
    </Page>
  );
}
