import { useEffect, useState } from "react";
import axios from "utils/axios";
import dayjs from "dayjs";
import { toast } from "sonner";

const inr = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Money the customer has paid on account (not adjusted against any bill) next to its open bills.
 * Screen only (print:hidden) - it is never part of the invoice print / PDF.
 */
export default function CustomerOnAccountCard({ customerId, invoiceId, refreshKey, className = "" }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setData(null);
    setFailed(false);
    setOpen(false);
    if (!customerId && !invoiceId) return;
    let alive = true;
    const params = customerId ? { customerid: customerId } : { invoiceid: invoiceId };
    axios
      .get("/accounts/customer-on-account", { params })
      .then((res) => {
        if (!alive) return;
        if (res.data?.status) setData(res.data);
        else setFailed(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [customerId, invoiceId, refreshKey]);

  if (!customerId && !invoiceId) return null;

  const box = `rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-gray-800 dark:border-amber-700 dark:bg-dark-700 dark:text-dark-100 print:hidden ${className}`;

  if (failed) return <div className={box}>On account details could not be loaded - please reload the page.</div>;
  if (!data) return <div className={box}>Checking on account payments...</div>;

  const extra = data.extra_on_account > 0;

  const copy = async () => {
    const lines = [
      data.customername,
      `Pending on bills (${data.pending_bills}): Rs. ${inr(data.pending_total)}`,
      `Received on account (not adjusted against bills): Rs. ${inr(data.onaccount_total)}`,
      extra
        ? `Nothing pending. Extra amount on account: Rs. ${inr(data.extra_on_account)}`
        : `Actual pending: Rs. ${inr(data.actual_pending)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success("Summary copied");
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className={box}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <span>Pending on bills ({data.pending_bills}): <b>Rs. {inr(data.pending_total)}</b></span>
        <span>Received on account: <b>Rs. {inr(data.onaccount_total)}</b></span>
        <span className={extra ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}>
          {extra ? "Nothing pending - extra on account: " : "Actual pending: "}
          <b>Rs. {inr(extra ? data.extra_on_account : data.actual_pending)}</b>
        </span>
        <span className="ml-auto flex gap-3">
          {data.payments.length > 0 && (
            <button type="button" onClick={() => setOpen((v) => !v)} className="text-blue-700 underline dark:text-blue-400">
              {open ? "Hide payments" : `Show payments (${data.payments.length})`}
            </button>
          )}
          <button type="button" onClick={copy} className="text-blue-700 underline dark:text-blue-400">Copy summary</button>
        </span>
      </div>
      {open && (
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="min-w-full text-left text-xs">
            <thead>
              <tr>
                {["Receipt No", "Payment Date", "Mode", "Ref / Cheque No", "Amount", "TDS", "Not adjusted"].map((h) => (
                  <th key={h} className="border-b border-amber-300 px-2 py-1">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-2 py-1">{p.receiptno || "-"}</td>
                  <td className="px-2 py-1">{p.paymentdate ? dayjs(p.paymentdate).format("DD/MM/YYYY") : "-"}</td>
                  <td className="px-2 py-1">{p.paymentmode}</td>
                  <td className="px-2 py-1">{p.paymentdetail || "-"}</td>
                  <td className="px-2 py-1">{inr(p.amount)}</td>
                  <td className="px-2 py-1">{inr(p.tds)}</td>
                  <td className="px-2 py-1 font-semibold">{inr(p.unadjusted)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
