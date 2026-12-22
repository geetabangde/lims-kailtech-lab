// HOD dashboard card click-through (15-Dec-2026): the Action Item pages open already filtered when the URL carries
//   ?dept=<key>&labs=8,35,...&period=today|old&chemist=<id>&status=ontrack|overdue|longterm&title=<card name>
// Without those parameters the pages behave exactly as before (menu use).
import { useMemo } from "react";
import { useSearchParams } from "react-router";

const localToday = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function useDashboardFilter() {
  const [sp, setSp] = useSearchParams();
  const key = sp.toString();
  return useMemo(() => {
    const labs = (sp.get("labs") || "").split(",").map((v) => Number(v)).filter(Boolean);
    const dept = sp.get("dept") || "";
    const period = sp.get("period") || "";
    const today = localToday();
    const active = labs.length > 0 || !!dept;
    // Rows that do not carry the lab id / allot date (older API) are left alone rather than hidden.
    const apply = (rows) =>
      !active
        ? rows
        : rows.filter((r) => {
            if (labs.length && r.dep !== undefined && r.dep !== null && !labs.includes(Number(r.dep))) return false;
            const ad = r.allot_date ? String(r.allot_date).slice(0, 10) : "";
            if (period === "today" && ad && ad !== today) return false;
            if (period === "old" && ad && ad === today) return false;
            return true;
          });
    return {
      key,
      active,
      dept,
      labs,
      period,
      chemist: sp.get("chemist") || "",
      status: sp.get("status") || "",
      title: sp.get("title") || "",
      apply,
      clear: () => setSp({}, { replace: true }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

export function DashboardFilterBanner({ filter }) {
  if (!filter?.active) return null;
  const parts = [filter.title || "Department dashboard", filter.period === "today" ? "Today" : filter.period === "old" ? "Old" : "", filter.status === "ontrack" ? "On track" : filter.status === "overdue" ? "Overdue" : filter.status === "longterm" ? "Long term test" : ""].filter(Boolean);
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary-200 bg-primary-50 px-4 py-2 text-sm text-primary-800 dark:border-primary-700 dark:bg-dark-800 dark:text-primary-200">
      <span>
        Opened from the Department Dashboard: <strong>{parts.join(" · ")}</strong>
      </span>
      <button type="button" onClick={filter.clear} className="rounded-md border border-primary-500 px-3 py-1 text-xs font-medium hover:bg-primary-100 dark:hover:bg-dark-700">
        Show all
      </button>
    </div>
  );
}
