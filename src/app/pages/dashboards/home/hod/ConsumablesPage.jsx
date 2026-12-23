// New HOD dashboard (2026-12-10): full Consumables list (CRM / Secondary Ref / Chemical / Glassware) of a department.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Select from "react-select";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { HodTable } from "./HodTable";
import { consumableColumns } from "./columns";
import { CONSUMABLE_CATS, inDateRange, selectStyles, useHodDepartments } from "./common";
import { HodBreadcrumb } from "./SamplesPage";

const EXPIRY = [
  { value: "", label: "All" },
  { value: "Expired", label: "Expired" },
  { value: "Expiring in 30 days", label: "Expiring in 30 days" },
  { value: "Valid", label: "Valid" },
  { value: "-", label: "No expiry date" },
];

export default function HodConsumablesPage() {
  const [sp, setSp] = useSearchParams();
  const deps = useHodDepartments();
  const dept = sp.get("dept") || deps.list[0]?.key || "";
  const cat = sp.get("cat") || "crm";
  const expiry = sp.get("expiry") || "";
  const from = sp.get("from") || "";
  const to = sp.get("to") || "";
  const current = deps.list.find((d) => d.key === dept);

  const [state, setState] = useState({ loading: true, data: [], error: "" });
  useEffect(() => {
    if (!dept) return;
    let alive = true;
    setState({ loading: true, data: [], error: "" });
    axios
      .get("/dashboard/hod/consumables", { params: { dept, cat } })
      .then((r) => alive && setState({ loading: false, data: Array.isArray(r.data?.data) ? r.data.data : [], error: "" }))
      .catch((e) => alive && setState({ loading: false, data: [], error: e?.response?.data?.message || "Could not load" }));
    return () => {
      alive = false;
    };
  }, [dept, cat]);

  const rows = useMemo(() => state.data.filter((r) => (!expiry || r.expiry_status === expiry) && inDateRange(r.expiry, from, to)), [state.data, expiry, from, to]);
  const columns = useMemo(() => consumableColumns(cat), [cat]);
  const set = (k, v) => {
    const o = Object.fromEntries(sp.entries());
    if (v) o[k] = v;
    else delete o[k];
    if (!o.dept) o.dept = dept;
    setSp(o);
  };
  const deptOpts = deps.list.map((d) => ({ value: d.key, label: d.name }));
  const catLabel = CONSUMABLE_CATS.find((c) => c.value === cat)?.label || cat;

  if (!deps.loading && !deps.enabled) {
    return <Page title="Consumables"><div className="p-6 text-sm text-gray-600">Not enabled for your login. <Link className="text-primary-600 underline" to="/dashboards/home">Back to dashboard</Link></div></Page>;
  }

  return (
    <Page title="Consumables">
      <div className="transition-content w-full px-4 pb-8 pt-5 sm:px-5 lg:pt-6">
        <HodBreadcrumb items={[{ label: "Dashboard", to: "/dashboards/home" }, { label: current?.name || dept }, { label: `Consumables - ${catLabel}` }]} />
        <h2 className="mb-4 text-xl font-medium tracking-wide text-gray-800 dark:text-dark-50">Consumables - {catLabel}</h2>
        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-3 lg:grid-cols-5 dark:border-dark-600 dark:bg-dark-800">
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Department
            <Select styles={selectStyles} options={deptOpts} value={deptOpts.find((o) => o.value === dept) || null} onChange={(o) => o && set("dept", o.value)} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Category
            <Select styles={selectStyles} options={CONSUMABLE_CATS} value={CONSUMABLE_CATS.find((o) => o.value === cat)} onChange={(o) => o && set("cat", o.value)} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Expiry status
            <Select styles={selectStyles} options={EXPIRY} value={EXPIRY.find((o) => o.value === expiry) || EXPIRY[0]} onChange={(o) => set("expiry", o?.value || "")} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Expiry from
            <input type="date" className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100" value={from} onChange={(e) => set("from", e.target.value)} />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Expiry to
            <input type="date" className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100" value={to} onChange={(e) => set("to", e.target.value)} />
          </label>
        </div>
        <HodTable exportName={`Consumables ${catLabel}`} key={`${dept}-${cat}-${expiry}-${from}-${to}`} columns={columns} data={rows} loading={state.loading} error={state.error} pageSize={25} emptyText="No items for these filters" />
      </div>
    </Page>
  );
}
