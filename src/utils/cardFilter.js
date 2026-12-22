// 07-Dec-2026: a dashboard card opens its list page with ?pending=1 so the page shows the SAME records the card counts
// (DashboardController::getCount = status 0, added_on inside the selected financial year).

export const pendingFromUrl = () =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("pending") === "1";

// selected financial year ("2026-27" in localStorage) -> ["2026-04-01", "2027-03-31"]
export function finYearRange() {
  const m = /^(\d{4})-(\d{2})$/.exec(localStorage.getItem("finyear") || "");
  return m ? [`${m[1]}-04-01`, `20${m[2]}-03-31`] : null;
}

// rows with status 0; with finYear also only rows whose date (default added_on) is inside the financial year
export function filterPendingRows(rows, { finYear = false, dateKey = "added_on" } = {}) {
  const range = finYear ? finYearRange() : null;
  return (Array.isArray(rows) ? rows : []).filter((r) => {
    if (String(r?.status) !== "0") return false;
    if (!range) return true;
    const d = String(r?.[dateKey] || "").slice(0, 10);
    return d >= range[0] && d <= range[1];
  });
}
