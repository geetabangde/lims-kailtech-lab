// BIS Phase B (10-Dec-2026): before "Generate e-invoice" of a BIS parameter-wise bill, check that the lines add up.
// Returns an error text to stop, or null to continue. Normal / Fix Cost invoices are never affected (is_bis false -> null).
import axios from "utils/axios";

export async function bisEinvoiceGuard(id, payload, invoice) {
  let info = null;
  try {
    info = (await axios.get(`/accounts/bis/invoice/${id}`)).data;
  } catch {
    return null; // check not available -> behave exactly as before
  }
  if (!info?.is_bis) return null;
  const items = Array.isArray(payload?.ItemList) ? payload.ItemList : [];
  if (!items.length) return "BIS bill has no lines - e-invoice not sent.";
  for (const it of items) {
    if (!(Number(it.UnitPrice) > 0)) return `Line ${it.SlNo}: price is 0 - e-invoice not sent.`;
    if (Math.abs(Number(it.Qty) * Number(it.UnitPrice) - Number(it.TotAmt)) > 0.01) return `Line ${it.SlNo}: quantity x price does not match the amount - e-invoice not sent.`;
  }
  const sumAss = items.reduce((a, it) => a + Number(it.AssAmt || 0), 0);
  const v = payload.ValDtls || {};
  if (Math.abs(sumAss - Number(v.AssVal || 0)) > 0.01) return "Line totals do not match the taxable value - e-invoice not sent.";
  const fin = Math.round(parseFloat(invoice?.finaltotal) || 0);
  if (Math.abs(Number(v.TotInvVal || 0) - fin) > 1) return `E-invoice total ${v.TotInvVal} does not match the bill total ${fin} - e-invoice not sent.`;
  return null;
}
