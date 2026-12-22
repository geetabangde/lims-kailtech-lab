// Accounts > Debtors Balances (opening / pending / closing) - 18-Dec-2026. Visible and usable only for Ruby (31), Anish (33) and Sushil (41).
// Customer by customer (search the customer, enter the details) or by Excel upload (existing customers are updated, unknown customers are denied).
// Stored only for now - not yet used on the dashboard.
// API: accounts/debtor-manual/... (DebtorManualController)

import { useCallback, useEffect, useMemo, useState } from "react";
import Select from "react-select";
import axios from "utils/axios";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import dayjs from "dayjs";

import { Page } from "components/shared/Page";
import { Card, Button } from "components/ui";

// ----------------------------------------------------------------------

const ALLOWED_IDS = [31, 33, 41];

const COLS = [
  ["type", "Type", "text-left"],
  ["invoice_no", "Invoice No", "text-left"],
  ["invoice_date", "Invoice Date", "text-left"],
  ["invoice_amount", "Invoice Amount", "text-right"],
  ["pending_amount", "Pending Amount", "text-right"],
  ["due_days", "Due Days", "text-right"],
];

const HEADER_MAP = {
  customer: "customer", customername: "customer", party: "customer", partyname: "customer", name: "customer",
  type: "type", vertical: "type",
  invoiceno: "invoice_no", invoicenumber: "invoice_no", invno: "invoice_no", invoice: "invoice_no",
  invoicedate: "invoice_date", invdate: "invoice_date", date: "invoice_date",
  invoiceamount: "invoice_amount", invamount: "invoice_amount", invoiceamt: "invoice_amount", amount: "invoice_amount",
  pendingamount: "pending_amount", pending: "pending_amount", outstanding: "pending_amount", balance: "pending_amount", pendingamt: "pending_amount",
  duedays: "due_days", due: "due_days", days: "due_days", overduedays: "due_days",
  openingbalance: "opening_balance", opening: "opening_balance",
  closingbalance: "closing_balance", closing: "closing_balance",
};

const inr = (v) => Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const emptyRow = () => ({ type: "", invoice_no: "", invoice_date: "", invoice_amount: "", pending_amount: "", due_days: "", opening_balance: "", closing_balance: "" });
const toInputDate = (d) => (d ? dayjs(d).format("DD/MM/YYYY") : "");

const inputCls = "w-full rounded border border-gray-300 px-2 py-1 text-xs focus:border-primary-500 focus:outline-none dark:border-dark-500 dark:bg-dark-800 dark:text-dark-100";
const thCls = "px-2 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-dark-300 whitespace-nowrap";
const tdCls = "px-2 py-1.5 text-xs text-gray-700 dark:text-dark-200 whitespace-nowrap";

const parseSheet = (buf) => {
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils
    .sheet_to_json(ws, { defval: "", raw: true })
    .map((r) => {
      const o = { customer: "", ...emptyRow() };
      Object.keys(r).forEach((k) => {
        const f = HEADER_MAP[String(k).toLowerCase().replace(/[^a-z0-9]/g, "")];
        if (f) o[f] = r[k] === null || r[k] === undefined ? "" : r[k];
      });
      return o;
    })
    .filter((o) => String(o.customer).trim() !== "");
};

export default function DebtorBalances() {
  const userId = Number(localStorage.getItem("userId") || 0);
  const allowed = ALLOWED_IDS.includes(userId);

  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState([]);
  const [search, setSearch] = useState("");
  const [sel, setSel] = useState(null); // { value, label }
  const [live, setLive] = useState(null);
  const [rows, setRows] = useState([emptyRow()]);
  const [bal, setBal] = useState({ opening_balance: "", closing_balance: "" }); // 19-Dec-2026: once per customer
  const [hasData, setHasData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [up, setUp] = useState(null); // { rows, report }
  const [busy, setBusy] = useState(false);

  const loadSummary = useCallback(async (s = "") => {
    try {
      const r = await axios.get("/accounts/debtor-manual/summary", { params: { search: s } });
      setSummary(r.data?.data || []);
    } catch {
      toast.error("Could not load the list");
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    axios.get("/people/get-all-customers").then((r) => setCustomers(Array.isArray(r.data?.data) ? r.data.data : [])).catch(() => toast.error("Could not load the customer list"));
    loadSummary();
  }, [allowed, loadSummary]);

  const options = useMemo(() => customers.map((c) => ({ value: c.id, label: c.name })), [customers]);

  const openCustomer = async (id, label) => {
    try {
      const r = await axios.get(`/accounts/debtor-manual/customer/${id}`);
      setSel({ value: id, label: label || r.data?.customer?.name });
      setLive(r.data?.live || null);
      const list = (r.data?.rows || []).map((x) => ({
        type: x.vertical || "", invoice_no: x.invoice_no || "", invoice_date: toInputDate(x.invoice_date), invoice_amount: x.invoice_amount ?? "", pending_amount: x.pending_amount ?? "",
        due_days: x.due_days ?? "", opening_balance: x.opening_balance ?? "", closing_balance: x.closing_balance ?? "",
      }));
      const firstVal = (k) => { const x = list.find((y) => String(y[k]).trim() !== ""); return x ? x[k] : ""; };
      setBal({ opening_balance: firstVal("opening_balance"), closing_balance: firstVal("closing_balance") });
      const cleaned = list.map((x) => ({ ...x, opening_balance: "", closing_balance: "" }));
      // a customer saved with only its balances has one empty line - show just the balances
      const onlyBal = cleaned.length === 1 && !cleaned[0].invoice_no && !cleaned[0].invoice_date && !cleaned[0].invoice_amount;
      setHasData(list.length > 0);
      setRows(cleaned.length && !onlyBal ? cleaned : [emptyRow()]);
    } catch {
      toast.error("Could not open this customer");
    }
  };

  const setCell = (i, k, v) => setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const tot = useMemo(() => rows.reduce((a, r) => a + (parseFloat(String(r.pending_amount).replace(/,/g, "")) || 0), 0), [rows]);

  const saveCustomer = async () => {
    if (!sel) return toast.error("Select a customer first");
    let clean = rows.filter((r) => Object.values(r).some((v) => String(v).trim() !== ""));
    const hasBal = String(bal.opening_balance).trim() !== "" || String(bal.closing_balance).trim() !== "";
    if (!clean.length && !hasBal) return toast.error("Enter the opening / closing balance or add at least one row");
    // opening and closing balance are stored once for the customer (on the first row)
    clean = clean.length ? clean : [emptyRow()];
    clean = clean.map((r, i) => ({ ...r, opening_balance: i === 0 ? bal.opening_balance : "", closing_balance: i === 0 ? bal.closing_balance : "" }));
    setSaving(true);
    try {
      await axios.post(`/accounts/debtor-manual/customer/${sel.value}`, { rows: clean });
      toast.success("Saved");
      setHasData(true);
      loadSummary(search);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const removeCustomer = async (id, name) => {
    if (!window.confirm(`Remove the entered figures of ${name}?`)) return;
    try {
      await axios.delete(`/accounts/debtor-manual/customer/${id}`);
      toast.success("Removed");
      if (sel && sel.value === id) {
        setRows([emptyRow()]);
        setBal({ opening_balance: "", closing_balance: "" });
        setHasData(false);
      }
      loadSummary(search);
    } catch {
      toast.error("Could not remove");
    }
  };

  const downloadTemplate = () => {
    // 19-Dec-2026: opening / closing balance once per customer (first row of the customer); the other invoice rows of that customer leave those two cells empty
    const ws = XLSX.utils.aoa_to_sheet([
      ["Customer", "Opening Balance", "Closing Balance", ...COLS.map((c) => c[1])],
      ["ABC CONSTRUCTION PVT LTD", 0, 118000, "Testing", "KTRC/T/26/1234", "15/10/2026", 118000, 118000, 64],
      ["ABC CONSTRUCTION PVT LTD", "", "", "Calibration", "KTRC/C/26/2210", "02/11/2026", 25000, 25000, 47],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Debtors");
    XLSX.writeFile(wb, "Debtors_balances_template.xlsx");
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const list = parseSheet(await f.arrayBuffer());
      if (!list.length) return toast.error("No rows found - check the column headings (use the template)");
      setUp({ rows: list, report: null, name: f.name });
      await sendUpload(list, true);
    } catch {
      toast.error("Could not read this file - use the Excel template");
    }
  };

  // whole customers per request (all rows of a customer together), at most ~1500 rows per request
  const sendUpload = async (list, dry) => {
    setBusy(true);
    try {
      const byCust = new Map();
      list.forEach((r) => {
        const k = String(r.customer).trim().toLowerCase().replace(/\s+/g, " ");
        if (!byCust.has(k)) byCust.set(k, []);
        byCust.get(k).push(r);
      });
      const chunks = [];
      let cur = [];
      byCust.forEach((g) => {
        if (cur.length + g.length > 1500 && cur.length) {
          chunks.push(cur);
          cur = [];
        }
        cur = cur.concat(g);
      });
      if (cur.length) chunks.push(cur);
      const rep = { customers_updated: 0, rows: 0, denied: {}, errors: [] };
      for (const ch of chunks) {
        const r = await axios.post("/accounts/debtor-manual/upload", { rows: ch, dry });
        rep.customers_updated += r.data?.customers_updated || 0;
        rep.rows += r.data?.rows || 0;
        Object.assign(rep.denied, r.data?.denied || {});
        (r.data?.errors || []).forEach((x) => rep.errors.push(x));
      }
      setUp((p) => ({ ...(p || { rows: list }), rows: list, report: { ...rep, dry } }));
      if (!dry) {
        toast.success(`${rep.customers_updated} customers updated (${rep.rows} rows)`);
        loadSummary(search);
        setUp(null);
        if (Object.keys(rep.denied).length) setUp({ rows: [], report: { ...rep, dry: false }, done: true });
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  if (!allowed)
    return (
      <Page title="Debtors Balances">
        <div className="m-6 rounded-xl border border-red-200 bg-red-50 p-6 text-sm font-medium text-red-600">This page is available only to Ruby, Anish and Sushil.</div>
      </Page>
    );

  const deniedList = up?.report ? Object.entries(up.report.denied) : [];

  return (
    <Page title="Debtors Balances">
      <div className="transition-content space-y-6 px-[var(--margin-x)] pb-10">
        <div>
          <h2 className="text-xl font-semibold text-gray-800 dark:text-dark-50">Debtors Balances - Accounts entry</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-dark-300">
            Enter the correct opening balance, invoice-wise pending amount and closing balance for any customer, one by one or by Excel. For now the figures are only stored and shown here so you can check them - they are not used on the dashboard yet (that will be switched on after your confirmation). Live data is never changed. Only existing customers can be entered.
          </p>
        </div>

        {/* ── One customer ── */}
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-700 dark:text-dark-100">Enter / correct a customer</h3>
          <div className="mb-3 max-w-xl">
            <Select value={sel} onChange={(o) => (o ? openCustomer(o.value, o.label) : (setSel(null), setLive(null), setRows([emptyRow()]), setBal({ opening_balance: "", closing_balance: "" }), setHasData(false)))} options={options} placeholder="Search and select the customer..." isClearable />
          </div>
          {sel && (
            <>
              <p className="mb-2 text-xs text-gray-500">
                {sel.label}
                {live && <> | Live system today: {live.invoices} unpaid invoices, outstanding {inr(live.outstanding)}</>}
                {hasData && <span className="ml-2 font-semibold text-green-700">Figures saved for this customer</span>}
              </p>
              <div className="mb-3 flex flex-wrap items-end gap-4">
                <label className="text-xs text-gray-600">Opening balance (once for this customer)
                  <input className={`${inputCls} mt-1 w-48 text-right`} value={bal.opening_balance} onChange={(e) => setBal((p) => ({ ...p, opening_balance: e.target.value }))} />
                </label>
                <label className="text-xs text-gray-600">Closing balance (once for this customer)
                  <input className={`${inputCls} mt-1 w-48 text-right`} value={bal.closing_balance} onChange={(e) => setBal((p) => ({ ...p, closing_balance: e.target.value }))} />
                </label>
              </div>
              <div className="max-h-[360px] overflow-auto rounded border border-gray-200 dark:border-dark-600">
                <table className="w-full border-collapse">
                  <thead className="sticky top-0 bg-gray-50 dark:bg-dark-800">
                    <tr>{COLS.map((c) => <th key={c[0]} className={`${thCls} ${c[2]}`}>{c[1]}</th>)}<th className={thCls} /></tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className="border-t border-gray-100 dark:border-dark-700">
                        {COLS.map((c) => (
                          <td key={c[0]} className="px-1 py-1">
                            {c[0] === "type" ? (
                              <select className={inputCls} value={r.type} onChange={(e) => setCell(i, "type", e.target.value)}>
                                <option value="">-</option><option>Testing</option><option>Calibration</option>
                              </select>
                            ) : (
                              <input className={`${inputCls} ${c[2]}`} style={{ minWidth: 96 }} placeholder={c[0] === "invoice_date" ? "dd/mm/yyyy" : ""} value={r[c[0]]} onChange={(e) => setCell(i, c[0], e.target.value)} />
                            )}
                          </td>
                        ))}
                        <td className="px-1"><button className="text-red-500" onClick={() => setRows((p) => (p.length > 1 ? p.filter((_, j) => j !== i) : [emptyRow()]))}>x</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setRows((p) => [...p, emptyRow()])}>+ Add row</Button>
                  {hasData && <Button variant="outline" onClick={() => removeCustomer(sel.value, sel.label)}>Remove entered figures</Button>}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-gray-600">Pending total: <b>{inr(tot)}</b></span>
                  <Button onClick={saveCustomer} disabled={saving} className="bg-emerald-600 px-6 text-white hover:bg-emerald-700">{saving ? "Saving..." : "Save customer"}</Button>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-gray-400">
                Saving replaces the earlier entry of this customer. The opening and closing balance are entered once for the customer; add as many invoice rows as needed below. If no invoice rows are given, the closing balance is taken as the customer&apos;s pending balance. Due days are counted from the invoice date (used for the age buckets when the invoice date is empty).
              </p>
            </>
          )}
        </Card>

        {/* ── Excel upload ── */}
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-700 dark:text-dark-100">Upload Excel (many customers)</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={downloadTemplate}>Download Excel template</Button>
            <label className="cursor-pointer rounded border border-primary-500 px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-primary-50">
              Choose Excel file
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={onFile} />
            </label>
            <span className="text-xs text-gray-500">Opening / Closing Balance: fill them once on the first row of each customer (leave them empty on the customer&apos;s other rows). Existing customers are updated (their earlier entry is replaced). A customer not in the customer list is denied.</span>
          </div>
          {up?.report && (
            <div className="mt-3 rounded border border-gray-200 bg-gray-50 p-3 text-xs dark:border-dark-600 dark:bg-dark-800">
              {up.done ? (
                <div className="font-semibold">Upload finished.</div>
              ) : (
                <div className="font-semibold">
                  {up.name}: {up.rows.length} rows read - {up.report.customers_updated} customers can be updated ({up.report.rows} rows), {deniedList.length} denied.
                </div>
              )}
              {deniedList.length > 0 && (
                <div className="mt-1 text-red-600">
                  Denied ({deniedList.length}): {deniedList.slice(0, 15).map(([n, why]) => `${n} (${why})`).join("; ")}{deniedList.length > 15 ? " ..." : ""}
                </div>
              )}
              {up.report.errors.length > 0 && <div className="mt-1 text-amber-700">Skipped rows: {up.report.errors.slice(0, 10).join("; ")}{up.report.errors.length > 10 ? " ..." : ""}</div>}
              {!up.done && up.report.dry && up.report.customers_updated > 0 && (
                <div className="mt-2 flex gap-2">
                  <Button disabled={busy} onClick={() => sendUpload(up.rows, false)} className="bg-emerald-600 text-white hover:bg-emerald-700">{busy ? "Applying..." : `Apply to ${up.report.customers_updated} customers`}</Button>
                  <Button variant="outline" onClick={() => setUp(null)}>Cancel</Button>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* ── Customers with entered figures ── */}
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-dark-100">Customers with Accounts-entered figures ({summary.length})</h3>
            <input className={`${inputCls} w-60`} placeholder="Search customer (Enter)" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && loadSummary(search)} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-gray-50 dark:bg-dark-800">{["Customer", "Rows", "Pending", "Opening", "Closing", "Last updated", ""].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {summary.length === 0 && <tr><td colSpan={7} className={`${tdCls} text-gray-400`}>Nothing entered yet.</td></tr>}
                {summary.map((s) => (
                  <tr key={s.customer_id} className="border-t border-gray-100 dark:border-dark-700">
                    <td className={tdCls}><button className="text-primary-600 hover:underline" onClick={() => openCustomer(s.customer_id, s.name)}>{s.name}</button></td>
                    <td className={tdCls}>{s.rows_count}</td>
                    <td className={`${tdCls} text-right`}>{inr(s.pending)}</td>
                    <td className={`${tdCls} text-right`}>{inr(s.opening)}</td>
                    <td className={`${tdCls} text-right`}>{inr(s.closing)}</td>
                    <td className={tdCls}>{s.updated_on ? dayjs(s.updated_on).format("DD/MM/YYYY HH:mm") : ""} {s.updated_by_name}</td>
                    <td className={tdCls}><button className="text-red-600 hover:underline" onClick={() => removeCustomer(s.customer_id, s.name)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </Page>
  );
}
