// One place to add up the sales rows (customer x BD) returned by /dashboard/hod/owner/sales.
const Q = (m, i) => m[i * 3] + m[i * 3 + 1] + m[i * 3 + 2];
export const quarters = (m) => [0, 1, 2, 3].map((i) => Q(m, i));
export const SEGMENTS = ["Testing", "Calibration", "Environment"];

// group rows by a key (customer or BD); months and segments are added up
export function groupBy(rows, key) {
  const out = new Map();
  // largest rows first, so a customer shared by two BDs is shown under the main one
  [...rows].sort((a, b) => b.total - a.total).forEach((r) => {
    let g = out.get(r[key]);
    if (!g) {
      g = { ...r, m: Array(12).fill(0), seg: { Testing: 0, Calibration: 0, Environment: 0 }, total: 0, bills: 0, customers: new Set(), brandNew: new Set(), activeSet: new Set() };
      out.set(r[key], g);
    }
    r.m.forEach((v, i) => (g.m[i] += v));
    SEGMENTS.forEach((s) => (g.seg[s] += r.seg[s] || 0));
    g.total += r.total;
    g.bills += r.bills;
    g.customers.add(r.customerid);
    if (r.brand_new) g.brandNew.add(r.customerid);
    if (r.active) g.activeSet.add(r.customerid);
  });
  return [...out.values()].sort((a, b) => b.total - a.total);
}

export function customerCounts(rows) {
  const all = new Set();
  const byQ = [new Set(), new Set(), new Set(), new Set()];
  const byM = Array.from({ length: 12 }, () => new Set());
  const fresh = new Map(); // brand new customer -> first month it was billed
  const active = new Set();
  rows.forEach((r) => {
    all.add(r.customerid);
    if (r.active) active.add(r.customerid);
    r.m.forEach((v, i) => {
      if (!v) return;
      byM[i].add(r.customerid);
      byQ[Math.floor(i / 3)].add(r.customerid);
      if (r.brand_new && !(fresh.get(r.customerid) <= i)) fresh.set(r.customerid, i);
    });
  });
  const newQ = [0, 0, 0, 0];
  const newM = Array(12).fill(0);
  fresh.forEach((i) => {
    newM[i] += 1;
    newQ[Math.floor(i / 3)] += 1;
  });
  return { all: all.size, active: active.size, brandNew: fresh.size, q: byQ.map((s) => s.size), m: byM.map((s) => s.size), newQ, newM };
}
export const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
