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
  const company = sp.get("company") || "";
  const view = !customerid && !company && sp.get("view") === "company" ? "company" : "";
  const multi = sp.get("multi") === "1";
  const [s, setS] = useState({ loading: true, data: [], totals: null, error: "" });
  useEffect(() => {
    let alive = true;
    setS({ loading: true, data: [], totals: null, error: "" });
    axios.get("/dashboard/hod/owner/dues-bills", { params: { bucket, type, customerid, company, view } })
      .then((r) => alive && setS({ loading: false, data: r.data?.data || [], totals: r.data?.totals, companies: r.data?.companies || [], company: r.data?.company, truncated: r.data?.truncated, error: "" }))
      .catch((e) => alive && setS({ loading: false, data: [], totals: null, error: e?.response?.data?.message || "Could not load the list" }));
    return () => {
      alive = false;
    };
  }, [bucket, type, customerid, company, view]);
  const set = (key, value) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    setSp(next);
  };
  const t = s.totals;
  // card click: show only the records behind that figure (24-Dec-2026)
  const card = sp.get("card") || "";
  const onlyCard = (list) => (card ? list.filter((r) => Number(r[card]) !== 0) : list);
  const pick = (key) => () => set("card", card === key ? "" : key);
  const name = customerid ? s.data[0]?.customer || "Customer" : "";
  const c = company ? s.company : null;
  const companies = multi ? (s.companies || []).filter((r) => r.records > 1) : s.companies || [];
  const open = (key) => setSp({ company: key });
  const amounts = [
    { key: "bills", label: "Bills" },
    { key: "pending", label: "Pending on bills", render: (r) => full(r.pending) },
    { key: "adjusted", label: "On a/c adjusted", render: (r) => full(r.adjusted) },
    { key: "actual", label: "Actual pending", render: (r) => <b className="text-red-600">{full(r.actual)}</b> },
    { key: "unused", label: "Unadjusted advance", render: (r) => <span className="text-amber-700">{full(r.unused)}</span> },
  ];
  const companyColumns = [
    { key: "name", label: "Company", render: (r) => <button type="button" onClick={() => open(r.key)} className="text-left font-medium text-primary-600 hover:underline">{r.name}</button> },
    { key: "pan", label: "PAN" },
    { key: "records", label: "Accounts" },
    ...amounts,
  ];
  const accountColumns = [
    { key: "name", label: "Account", render: (r) => <div className="text-left"><button type="button" onClick={() => setSp({ customerid: String(r.customerid) })} className="text-left text-primary-600 hover:underline">{r.name}</button>{r.also && <div className="text-xs text-gray-500">also billed as: {r.also}</div>}</div>, csv: (r) => r.name },
    { key: "city", label: "City" },
    { key: "gstin", label: "GSTIN" },
    ...amounts,
  ];
  const columns = [
    { key: "invoiceno", label: "Invoice No", render: (r) => <Link to={invoiceLink(r)} className="font-medium text-primary-600 hover:underline">{r.invoiceno}</Link> },
    { key: "customer", label: "Customer", render: (r) => <button type="button" onClick={() => setSp({ customerid: String(r.customerid) })} className="text-left text-primary-600 hover:underline">{r.customer}</button> },
    ...(company ? [{ key: "site", label: "Site", render: (r) => <span className="block max-w-xs truncate text-left" title={r.site}>{r.site}</span> }] : []),
    { key: "type", label: "Vertical" },
    { key: "date", label: "Invoice date", render: (r) => dmy(r.date), csv: (r) => dmy(r.date) },
    { key: "days", label: "Days old" },
    { key: "bucket", label: "Age group", render: (r) => AGE_LABEL[r.bucket], csv: (r) => AGE_LABEL[r.bucket] },
    { key: "pending", label: "Pending", render: (r) => full(r.pending) },
    { key: "adjusted", label: "On a/c adjusted", render: (r) => full(r.adjusted) },
    { key: "actual", label: "Actual pending", render: (r) => <b>{full(r.actual)}</b> },
    { key: "bd", label: "BD" },
    { key: "pan", label: "PAN" },
    { key: "gstin", label: "GSTIN" },
  ];
  const exportColumns = company ? columns : [...columns, { key: "site", label: "Site", render: (r) => <span className="block max-w-xs truncate text-left" title={r.site}>{r.site}</span> }];
  return (
    <Page title="Debtors">
      <div className="transition-content px-[var(--margin-x)] pb-8 pt-4">
        {customerid || company ? <button type="button" onClick={() => setSp(company ? { view: "company" } : {})} className="text-sm text-primary-600 hover:underline">&larr; {company ? "All companies" : "All customers"}</button> : <Link to="/dashboards/home" className="text-sm text-primary-600 hover:underline">&larr; Back to dashboard</Link>}
        <h1 className="mb-3 text-xl font-bold text-gray-800 dark:text-dark-50">{customerid ? `${name} - dues` : company ? `${c?.name || "Company"}${c?.pan ? ` - PAN ${c.pan}` : ""}` : `Debtors - ${view ? "company-wise" : "bill by bill"}${type ? ` (${type})` : ""}`}</h1>
        {s.error && <p className="mb-3 text-sm text-red-600">{s.error}</p>}
        {!customerid && !company && <div className="mb-3"><Tabs items={[["company", "Company view"], ["", "Bill view"]]} value={view} onChange={(v) => set("view", v)} /></div>}
        {t && <Kpis items={[["Bills", t.bills, undefined, () => set("card", ""), !card], ["Pending on bills", full(t.pending), undefined, pick("pending"), card === "pending"], ["On account adjusted", full(t.adjusted), "text-emerald-600", pick("adjusted"), card === "adjusted"], ["Actual pending", full(t.actual), "text-red-600", pick("actual"), card === "actual"]]} />}
        {c && <p className="mb-2 text-sm text-amber-700">Unadjusted advance (shown only, not deducted): <b>{full(c.unused)}</b></p>}
        {c && <div className="mb-4"><DataTable columns={accountColumns} rows={onlyCard(c.accounts)} loading={s.loading} name="company-accounts" /></div>}
        {customerid && <CustomerOnAccountCard customerId={customerid} className="mb-4" />}
        <div className="mb-3"><Tabs items={[["", "All"], ...AGES]} value={bucket} onChange={(v) => set("bucket", v)} /></div>
        {s.truncated && <p className="mb-2 text-xs text-amber-600">Only the oldest 3000 bills are listed. Choose an age group to see the rest.</p>}
        {view ? (
          <>
            <div className="mb-3"><Tabs items={[["", "All"], ["1", "Companies with multiple accounts"]]} value={multi ? "1" : ""} onChange={(v) => set("multi", v)} /></div>
            <DataTable columns={companyColumns} rows={onlyCard(companies)} loading={s.loading} searchKeys={["name", "pan"]} name="dues-company" />
          </>
        ) : (
          <DataTable columns={exportColumns} rows={onlyCard(s.data)} loading={s.loading} searchKeys={["customer", "invoiceno", "bd", "pan", "site"]} name="dues" />
        )}
      </div>
    </Page>
  );
}
