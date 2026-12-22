// 05-Dec-2026 Testing TRF v2: Customer Master now holds Customer category, Concerned BD and Consultant
// (the new Add TRF screen no longer asks for BD / Engineer; it takes them from here).
import { useEffect, useState } from "react";
import axios from "utils/axios";

const CUSTOMER_CATEGORIES = ["Industrial", "Building Material", "Hospital", "Pharma", "Institute", "Project"];

const selectCls =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-dark-500 dark:bg-dark-800 dark:text-white";

export function CustomerMasterExtraFields({ values, onChange }) {
  const [bds, setBds] = useState([]);
  const [consultants, setConsultants] = useState([]);
  useEffect(() => {
    let live = true;
    Promise.all([axios.get("/people/get-customer-bd"), axios.get("/people/list-promoters")])
      .then(([b, p]) => {
        if (!live) return;
        setBds(Array.isArray(b.data?.data) ? b.data.data : []);
        setConsultants(Array.isArray(p.data?.data) ? p.data.data : []);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  const v = (k) => (values?.[k] === null || values?.[k] === undefined || values?.[k] === "null" ? "" : String(values[k]));
  return (
    <>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-white mb-1">Customer Category</label>
        <select className={selectCls} value={v("customercategory")} onChange={(e) => onChange("customercategory", e.target.value)}>
          <option value="">Choose...</option>
          {CUSTOMER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-white mb-1">Concerned BD</label>
        <select className={selectCls} value={v("bd")} onChange={(e) => onChange("bd", e.target.value)}>
          <option value="">Choose...</option>
          {bds.map((b) => <option key={b.id} value={String(b.id)}>{`${b.firstname ?? ""} ${b.lastname ?? ""}`.trim()}</option>)}
        </select>
        <p className="mt-1 text-xs text-gray-500">Used automatically on new TRFs.</p>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-white mb-1">Consultant (Engineer)</label>
        <select className={selectCls} value={v("consultant")} onChange={(e) => onChange("consultant", e.target.value)}>
          <option value="">Choose...</option>
          {consultants.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
        </select>
      </div>
    </>
  );
}
