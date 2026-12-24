// Dispatch details of Environment testing samples (24-Dec-2026): search by customer, LRN, BRN or address; download and print.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { DataTable, dmy } from "./ownerCommon";

const date = (key, label) => ({ key, label, render: (r) => dmy(r[key]), csv: (r) => dmy(r[key]) });
const long = (key, label) => ({ key, label, render: (r) => <span className="block min-w-[220px] max-w-xs text-left">{r[key] || "-"}</span> });
const COLUMNS = [
  { key: "lrn", label: "LRN" },
  { key: "brn", label: "BRN" },
  long("customer", "Customer"),
  { key: "product", label: "Product" },
  { key: "trf", label: "TRF" },
  date("trf_date", "TRF date"),
  long("reporting", "Reporting address"),
  long("billing", "Billing address"),
  { key: "invoiceno", label: "Invoice no" },
  long("invoiced_to", "Invoiced to"),
  date("report_date", "Report date"),
  date("dispatch_date", "Dispatch date"),
  { key: "mode", label: "Mode of dispatch" },
  { key: "docket", label: "Challan / docket" },
];

export default function DispatchDetailsPage() {
  const [s, setS] = useState({ loading: true, rows: [], error: "" });
  const [range, setRange] = useState({ from: "", to: "" });
  useEffect(() => {
    let alive = true;
    setS({ loading: true, rows: [], error: "" });
    axios.get("/dashboard/hod/dispatch-details", { params: { dept: "environment", ...range } })
      .then((r) => alive && setS({ loading: false, rows: r.data?.data || [], error: "" }))
      .catch((e) => alive && setS({ loading: false, rows: [], error: e?.response?.data?.message || "Could not load the dispatch details" }));
    return () => {
      alive = false;
    };
  }, [range]);
  const input = (key, label) => (
    <label className="text-xs text-gray-600 dark:text-dark-200">{label}
      <input type="date" value={range[key]} onChange={(e) => setRange((v) => ({ ...v, [key]: e.target.value }))} className="ml-1 h-8 rounded-md border border-gray-300 bg-white px-2 text-sm dark:border-dark-500 dark:bg-dark-800" />
    </label>
  );
  return (
    <Page title="Dispatch details">
      <div className="transition-content px-[var(--margin-x)] pb-8 pt-4">
        <Link to="/dashboards/home" className="text-sm text-primary-600 hover:underline">&larr; Back to dashboard</Link>
        <h1 className="mb-1 text-xl font-bold text-gray-800 dark:text-dark-50">Dispatch details - Environment</h1>
        <p className="mb-3 text-xs text-gray-500">Testing samples by TRF date (this financial year unless you choose dates). Search under any heading: customer, LRN, BRN or address.</p>
        <div className="mb-3 flex flex-wrap items-center gap-3">{input("from", "From")}{input("to", "To")}</div>
        {s.error && <p className="mb-3 text-sm text-red-600">{s.error}</p>}
        <DataTable columns={COLUMNS} rows={s.rows} loading={s.loading} searchKeys={["lrn", "brn", "customer", "reporting", "billing", "invoiced_to", "invoiceno"]} name="dispatch-details" printTitle="Dispatch details - Environment" />
      </div>
    </Page>
  );
}
