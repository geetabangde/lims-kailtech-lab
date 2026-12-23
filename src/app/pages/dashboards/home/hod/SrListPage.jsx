// Records behind a Samples & Reporting dashboard card (17-Dec-2026): the list has exactly the rows counted on the card (same conditions, same financial year / period).
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "utils/axios";
import dayjs from "dayjs";
import { Page } from "components/shared/Page";
import { DataTable, full } from "./ownerCommon";
import { ExportButtons } from "components/shared/ExportButtons";

const PARTS = { total: "Total", today: "Today", old: "Old (before today)", on_track: "On track", overdue: "Overdue", month: "This month", fy: "Financial year", range: "Date range" };
// 17-Dec-2026: the reference opens the actual document - invoice (testing / calibration view page) or payment receipt
const docLink = (srcParam, kind, r) => {
  if (srcParam !== "personal" || !r?.id) return null;
  if (kind === "debtors" || kind.startsWith("billing")) return r.item === "Calibration" ? `/dashboards/accounts/calibration-invoice-list/view/${r.id}` : `/dashboards/accounts/testing-invoices/view/${r.id}`;
  if (kind.startsWith("payments")) return `/dashboards/accounts/payment-list/print-receipt/${r.id}`;
  return null;
};
const inr = (v) => (v === null || v === undefined ? "-" : `₹ ${Math.round(Number(v)).toLocaleString("en-IN")}`);

export default function SrListPage() {
  const [sp, setSp] = useSearchParams();
  const dept = sp.get("dept") || "sr";
  const kind = sp.get("kind") || "";
  const part = sp.get("part") || "total";
  const srcParam = sp.get("src");
  const src = srcParam === "stage" ? "stage-list" : srcParam === "personal" ? "personal-list" : "sr-list"; // stage-list = calibration stage / engineer cards, personal-list = Ruby / Sushil / Anish cards
  const period = sp.get("period") || "fy";
  const pCustomer = sp.get("customer") || "";
  const pFrom = sp.get("from") || "";
  const pTo = sp.get("to") || "";
  const pType = sp.get("type") || "";
  const [filters, setFilters] = useState({ customer: pCustomer, from: pFrom, to: pTo, type: pType });
  const chemist = sp.get("chemist") || undefined;
  const [state, setState] = useState({ loading: true, rows: [], count: 0, error: "" });
  const [q, setQ] = useState("");

  useEffect(() => {
    let alive = true;
    setState((o) => ({ ...o, loading: true, error: "" }));
    axios
      .get(`/dashboard/hod/${src}`, { params: { dept, kind, part, chemist, period, customer: pCustomer || undefined, from: pFrom || undefined, to: pTo || undefined, type: pType || undefined } })
      .then((r) => alive && setState({ loading: false, rows: r.data?.data || [], count: r.data?.count || 0, error: "", meta: r.data }))
      .catch((e) => alive && setState({ loading: false, rows: [], count: 0, error: e?.response?.data?.message || "Could not load the list" }));
    return () => {
      alive = false;
    };
  }, [dept, kind, part, src, chemist, period, pCustomer, pFrom, pTo, pType]);

  const meta = state.meta || {};
  const qRows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? state.rows.filter((r) => [r.ref, r.brn, r.item, r.customer].join(" ").toLowerCase().includes(t)) : state.rows;
  }, [state.rows, q]);
  const [selCust, setSelCust] = useState("");
  useEffect(() => { setSelCust(""); }, [q, pCustomer, kind]);
  const rows = useMemo(() => (selCust ? qRows.filter((r) => r.customer === selCust) : qRows), [qRows, selCust]);

  // 19-Dec-2026 (Sushil): stage tabs (with count and amount) for the "booked, report not sent" lists
  const isNotSent = srcParam === "personal" && kind.startsWith("notsent_");
  const [nsCounts, setNsCounts] = useState(null);
  useEffect(() => {
    if (!isNotSent) return undefined;
    let alive = true;
    axios.get("/dashboard/hod/personal").then((r) => alive && setNsCounts(r.data?.data?.notsent || null)).catch(() => {});
    return () => { alive = false; };
  }, [isNotSent]);
  const NS_TABS = [["notsent_all", "All not sent"], ["notsent_booked", "Booked / not allotted"], ["notsent_testing", "Under testing"], ["notsent_review", "Review / approval"], ["notsent_signed", "Report signed, not sent"], ["notsent_unpriced", "Without amount"]];

  // 19-Dec-2026: customer summary (billing, payments, outstanding, on account) when a customer is filtered or the search text narrows the list to one customer
  const [custSummary, setCustSummary] = useState(null);
  // 22-Dec-2026: billing / payment lists can also be seen customer wise (count and amount per customer)
  const canGroup = srcParam === "personal" && (kind.startsWith("billing") || kind.startsWith("payments"));
  const [view, setView] = useState("records");
  const word = kind.startsWith("billing") ? "Invoices" : "Receipts";
  const custRows = useMemo(() => {
    const m = new Map();
    let all = 0;
    qRows.forEach((r) => {
      const name = r.customer || "(no customer)";
      const g = m.get(name) || { _key: name, customer: name, count: 0, value: 0, last: "" };
      g.count += 1;
      g.value += Number(r.value) || 0;
      all += Number(r.value) || 0;
      if (r.date && r.date > g.last) g.last = r.date;
      m.set(name, g);
    });
    return [...m.values()].map((g) => ({ ...g, share: all ? (g.value * 100) / all : 0 })).sort((a, b) => b.value - a.value);
  }, [qRows]);
  const custColumns = [
    { key: "customer", label: "Customer", render: (r) => <button type="button" onClick={() => { setSelCust(r.customer); setView("records"); }} className="text-left font-medium text-primary-600 hover:underline">{r.customer}</button> },
    { key: "count", label: word },
    { key: "value", label: "Amount", render: (r) => full(r.value), csv: (r) => Math.round(r.value) },
    { key: "share", label: "Share %", render: (r) => r.share.toFixed(1), csv: (r) => r.share.toFixed(1) },
    { key: "last", label: "Last date", render: (r) => (r.last ? dayjs(r.last).format("DD-MM-YYYY") : "-"), csv: (r) => (r.last ? dayjs(r.last).format("DD-MM-YYYY") : "") },
  ];
  // each customer once (with its number of records) - click one to see its details
  const custList = useMemo(() => {
    const m = new Map();
    qRows.forEach((r) => { if (r.customer) m.set(r.customer, (m.get(r.customer) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [qRows]);
  const sumCustomer = srcParam === "personal" ? (selCust || (custList.length === 1 && (q.trim() || pCustomer) ? custList[0][0] : "")) : "";
  useEffect(() => {
    if (!sumCustomer || sumCustomer.length < 3) { setCustSummary(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      axios.get("/dashboard/hod/personal-customer-summary", { params: { customer: sumCustomer } })
        .then((r) => alive && setCustSummary(r.data?.summary || null))
        .catch(() => alive && setCustSummary(null));
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [sumCustomer]);

  // same columns as the table below, for every row currently listed
  const exportData = () => {
    const day = (v) => (v ? dayjs(v).format("DD-MM-YYYY") : "");
    const cols = [
      ["S.No", (r, i) => i + 1], ["Date", (r) => day(r.date)], ["Reference", (r) => r.ref],
      ...(meta.extra?.includes("brn") ? [["BRN", (r) => r.brn]] : []),
      ["Item / product", (r) => r.item], ["Customer", (r) => r.customer],
      ...(meta.extra?.includes("reported") ? [["Reported date", (r) => day(r.reported)]] : []),
      ...(meta.extra?.includes("invdate") ? [["Invoice date", (r) => day(r.invdate)]] : []),
      ...(meta.extra?.includes("status") ? [["Status", (r) => r.status]] : []),
      ...(meta.money ? [["Value", (r) => (r.value === null || r.value === undefined ? "Not known" : Math.round(Number(r.value)))]] : []),
    ];
    return { headers: cols.map((c) => c[0]), rows: rows.map((r, i) => cols.map((c) => c[1](r, i) ?? "")) };
  };

  return (
    <Page title="Samples & Reporting - records">
      <div className="transition-content w-full px-[var(--margin-x)] pb-8 pt-5">
        <div className="mb-1 text-xs text-gray-500"><Link to="/dashboards/home" className="text-primary-600 hover:underline">Department Dashboard</Link> / Samples &amp; Reporting</div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-dark-50">{meta.title || "Records"}</h2>
        <p className="mb-4 text-sm text-gray-500 dark:text-dark-300">
          {srcParam === "personal" ? (PARTS[meta.part] || PARTS[period] || period) : `${PARTS[part] || part} · Financial year`}{meta.fy_from ? ` (${dayjs(meta.fy_from).format("DD-MM-YYYY")} to ${dayjs(meta.fy_to).format("DD-MM-YYYY")})` : ""} ·{" "}
          <b>{state.count}</b> record{state.count === 1 ? "" : "s"}{meta.money ? <> · value <b>{inr(meta.total_value)}</b></> : null}
          {meta.truncated ? " · showing the first 3000" : ""}
        </p>
        {isNotSent ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {NS_TABS.map(([k, label]) => (
              <Link key={k} to={`/dashboards/home/hod/sr?src=personal&kind=${k}&period=fy`}
                className={`rounded-lg border px-3 py-2 text-xs ${kind === k ? "border-primary-600 bg-primary-600 text-white" : "border-primary-500 bg-white text-primary-600 hover:bg-primary-50 dark:bg-dark-800"}`}>
                <div className="font-semibold">{label}</div>
                <div className="opacity-80">{nsCounts && nsCounts[k] ? `${nsCounts[k].count} - ${inr(nsCounts[k].value)}` : "-"}</div>
              </Link>
            ))}
          </div>
        ) : null}
        {srcParam === "personal" && (q.trim() || pCustomer) && custList.length > 0 ? (
          <div className="mb-3">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Customers ({custList.length}) - click a customer to see its details</div>
            <div className="flex flex-wrap gap-2">
              {custList.slice(0, 40).map(([name, n]) => (
                <button key={name} type="button" onClick={() => setSelCust(selCust === name ? "" : name)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${selCust === name || (custList.length === 1) ? "border-primary-600 bg-primary-600 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100"}`}>
                  {name} <span className="opacity-70">({n})</span>
                </button>
              ))}
              {custList.length > 40 ? <span className="px-2 py-1 text-xs text-gray-500">+ {custList.length - 40} more - type more of the name</span> : null}
            </div>
          </div>
        ) : null}
        {custSummary ? (
          <div className="mb-4 rounded-lg border border-primary-200 bg-primary-50/40 p-3 dark:border-dark-500 dark:bg-dark-700">
            <div className="mb-2 text-sm font-semibold text-gray-800 dark:text-dark-50">
              {sumCustomer}{custSummary.customers > 1 ? ` (${custSummary.customers} customers match this name)` : ""}
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              {[
                ["Invoices raised - financial year", custSummary.billing_fy?.value, `${custSummary.billing_fy?.count ?? 0} invoices`, null],
                ["Payments received - financial year", custSummary.payments_fy?.value, `${custSummary.payments_fy?.count ?? 0} receipts`, null],
                ["On account - all time (paid against the customer name, not a bill)", custSummary.payments_onaccount?.value, `${custSummary.payments_onaccount?.count ?? 0} receipts - click to see`, `/dashboards/home/hod/sr?src=personal&kind=payments_onaccount&period=fy&from=2000-01-01&to=${dayjs().format("YYYY-MM-DD")}&customer=${encodeURIComponent(sumCustomer)}`],
                ["Paid against bills - all time", custSummary.payments_billwise?.value, `${custSummary.payments_billwise?.count ?? 0} receipts`, null],
                ["Outstanding invoices", custSummary.outstanding_invoices?.value, `${custSummary.outstanding_invoices?.count ?? 0} unpaid invoices`, `/dashboards/home/hod/sr?src=personal&kind=debtors&period=fy&customer=${encodeURIComponent(sumCustomer)}`],
                ["Outstanding after on-account", custSummary.outstanding_after_on_account, "outstanding invoices - on account (all time)", null],
              ].map(([l, v, s2, to]) => (
                <div key={l} className="rounded-md bg-white px-3 py-2 shadow-sm dark:bg-dark-800">
                  <div className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{l}</div>
                  <div className="text-base font-bold text-gray-800 dark:text-dark-50">{inr(v)}</div>
                  {to ? <Link to={to} className="text-[11px] text-primary-600 hover:underline">{s2}</Link> : <div className="text-[11px] text-gray-500">{s2}</div>}
                </div>
              ))}
            </div>
            <div className="mt-1 text-[11px] text-gray-500">On account = money the customer paid against its name, not against a bill, from the beginning (invoices stay fully unpaid until a payment is linked to them, so all-time payments are taken off). Invoices raised and payments received above are for the current financial year. Figures will be refined when the Accounts opening balances are confirmed.</div>
          </div>
        ) : null}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reference / item / customer..." className="w-full max-w-sm rounded border border-gray-300 px-3 py-1.5 text-sm dark:border-dark-500 dark:bg-dark-700" />
          {meta.page ? <Link to={meta.page} className="rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700">Open the work page</Link> : null}
          <Link to="/dashboards/home" className="rounded-md border border-primary-500 px-3 py-1.5 text-sm font-medium text-primary-600 hover:bg-primary-50 dark:hover:bg-dark-700">Back to dashboard</Link>
          {canGroup && view === "customer" ? null : <ExportButtons name={meta.title || kind} className="ml-auto" disabled={state.loading || !rows.length} getData={exportData} />}
        </div>
        {srcParam === "personal" ? (
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <label className="text-xs text-gray-600">Customer<input className="block w-48 rounded border border-gray-300 px-2 py-1 text-sm dark:border-dark-500 dark:bg-dark-700" value={filters.customer} onChange={(e) => setFilters((o) => ({ ...o, customer: e.target.value }))} /></label>
            <label className="text-xs text-gray-600">From<input type="date" className="block rounded border border-gray-300 px-2 py-1 text-sm dark:border-dark-500 dark:bg-dark-700" value={filters.from} onChange={(e) => setFilters((o) => ({ ...o, from: e.target.value }))} /></label>
            <label className="text-xs text-gray-600">To<input type="date" className="block rounded border border-gray-300 px-2 py-1 text-sm dark:border-dark-500 dark:bg-dark-700" value={filters.to} onChange={(e) => setFilters((o) => ({ ...o, to: e.target.value }))} /></label>
            {kind === "debtors" || kind.startsWith("billing") ? (
              <label className="text-xs text-gray-600">Vertical<select className="block rounded border border-gray-300 px-2 py-1 text-sm dark:border-dark-500 dark:bg-dark-700" value={filters.type} onChange={(e) => setFilters((o) => ({ ...o, type: e.target.value }))}><option value="">All</option><option value="Calibration">Calibration</option><option value="Testing">Testing</option></select></label>
            ) : null}
            <button type="button" className="rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700" onClick={() => { const n = new URLSearchParams(sp); ["customer", "from", "to", "type"].forEach((k) => (filters[k] ? n.set(k, filters[k]) : n.delete(k))); setSp(n); }}>Apply</button>
            <button type="button" className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50" onClick={() => { setFilters({ customer: "", from: "", to: "", type: "" }); const n = new URLSearchParams(sp); ["customer", "from", "to", "type"].forEach((k) => n.delete(k)); setSp(n); }}>Reset</button>
          </div>
        ) : null}
        {canGroup && !state.loading && !state.error ? (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            {[["records", "Record wise"], ["customer", `Customer wise (${custRows.length})`]].map(([k, label]) => (
              <button key={k} type="button" onClick={() => { setView(k); if (k === "customer") setSelCust(""); }} className={`rounded-md border px-3 py-1.5 font-medium ${view === k ? "border-primary-600 bg-primary-600 text-white" : "border-gray-300 bg-white text-gray-700 dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100"}`}>{label}</button>
            ))}
            {view === "records" && selCust ? <button type="button" onClick={() => setSelCust("")} className="rounded-full border border-primary-600 px-3 py-1 font-medium text-primary-600">{selCust} &times;</button> : null}
          </div>
        ) : null}
        {canGroup && view === "customer" && !state.loading && !state.error ? <DataTable columns={custColumns} rows={custRows} name={`${kind}-customer-wise`} /> : null}
        {state.error ? <div className="text-sm text-red-600">{state.error}</div> : state.loading ? <div className="text-sm text-gray-500">Loading...</div> : canGroup && view === "customer" ? null : (
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white dark:border-dark-600 dark:bg-dark-800">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
                <tr>{["S.No", "Date", "Reference", ...(meta.extra?.includes("brn") ? ["BRN"] : []), "Item / product", "Customer", ...(meta.extra?.includes("reported") ? ["Reported date"] : []), ...(meta.extra?.includes("invdate") ? ["Invoice date"] : []), ...(meta.extra?.includes("status") ? ["Status"] : []), ...(meta.money ? ["Value"] : [])].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={9} className="px-3 py-4 text-gray-500">No records.</td></tr> : rows.map((r, i) => (
                  <tr key={r.id} className="border-t border-gray-100 dark:border-dark-600">
                    <td className="px-3 py-2">{i + 1}</td>
                    <td className="whitespace-nowrap px-3 py-2">{r.date ? dayjs(r.date).format("DD-MM-YYYY") : "-"}</td>
                    <td className="px-3 py-2 font-medium">{docLink(srcParam, kind, r) ? <Link to={docLink(srcParam, kind, r)} className="text-primary-600 hover:underline">{r.ref}</Link> : r.ref}</td>
                    {meta.extra?.includes("brn") ? <td className="px-3 py-2">{r.brn || "-"}</td> : null}
                    <td className="px-3 py-2">{r.item || "-"}</td>
                    <td className="px-3 py-2">{r.customer || "-"}</td>
                    {meta.extra?.includes("reported") ? <td className="whitespace-nowrap px-3 py-2">{r.reported ? dayjs(r.reported).format("DD-MM-YYYY") : "-"}</td> : null}
                    {meta.extra?.includes("invdate") ? <td className="whitespace-nowrap px-3 py-2">{r.invdate ? dayjs(r.invdate).format("DD-MM-YYYY") : "-"}</td> : null}
                    {meta.extra?.includes("status") ? <td className="px-3 py-2">{r.status || "-"}</td> : null}
                    {meta.money ? <td className="whitespace-nowrap px-3 py-2">{inr(r.value)}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Page>
  );
}
