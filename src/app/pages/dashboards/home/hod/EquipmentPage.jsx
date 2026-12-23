// New HOD dashboard (2026-12-10): full Equipment list of a department with calibration due date / status.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Select from "react-select";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { HodTable } from "./HodTable";
import { equipmentColumns } from "./columns";
import { EQUIP_STATUS as STATUS, equipMatch, inDateRange, selectStyles, useHodDepartments } from "./common";
import { HodBreadcrumb } from "./SamplesPage";


export default function HodEquipmentPage() {
  const [sp, setSp] = useSearchParams();
  const deps = useHodDepartments();
  const dept = sp.get("dept") || deps.list[0]?.key || "";
  const status = sp.get("status") || "due"; // default: Overdue + Due in 30 days (10-Dec-2026)
  const from = sp.get("from") || "";
  const to = sp.get("to") || "";
  const current = deps.list.find((d) => d.key === dept);

  const [state, setState] = useState({ loading: true, data: [], error: "" });
  useEffect(() => {
    if (!dept) return;
    let alive = true;
    setState({ loading: true, data: [], error: "" });
    axios
      .get("/dashboard/hod/equipment", { params: { dept } })
      .then((r) => alive && setState({ loading: false, data: Array.isArray(r.data?.data) ? r.data.data : [], error: "" }))
      .catch((e) => alive && setState({ loading: false, data: [], error: e?.response?.data?.message || "Could not load" }));
    return () => {
      alive = false;
    };
  }, [dept]);

  const rows = useMemo(() => state.data.filter((r) => equipMatch(r, status) && inDateRange(r.cal_due, from, to)), [state.data, status, from, to]);
  const set = (k, v) => {
    const o = Object.fromEntries(sp.entries());
    if (v) o[k] = v;
    else delete o[k];
    if (!o.dept) o.dept = dept;
    setSp(o);
  };
  const deptOpts = deps.list.map((d) => ({ value: d.key, label: d.name }));

  if (!deps.loading && !deps.enabled) {
    return <Page title="Equipment"><div className="p-6 text-sm text-gray-600">Not enabled for your login. <Link className="text-primary-600 underline" to="/dashboards/home">Back to dashboard</Link></div></Page>;
  }

  return (
    <Page title="Equipment">
      <div className="transition-content w-full px-4 pb-8 pt-5 sm:px-5 lg:pt-6">
        <HodBreadcrumb items={[{ label: "Dashboard", to: "/dashboards/home" }, { label: current?.name || dept }, { label: "Equipment List" }]} />
        <h2 className="mb-4 text-xl font-medium tracking-wide text-gray-800 dark:text-dark-50">Equipment List</h2>
        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 dark:border-dark-600 dark:bg-dark-800">
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Department
            <Select styles={selectStyles} options={deptOpts} value={deptOpts.find((o) => o.value === dept) || null} onChange={(o) => o && set("dept", o.value)} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Calibration status
            <Select styles={selectStyles} options={STATUS} value={STATUS.find((o) => o.value === status) || STATUS[0]} onChange={(o) => set("status", o?.value || "due")} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Calibration due from
            <input type="date" className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100" value={from} onChange={(e) => set("from", e.target.value)} />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Calibration due to
            <input type="date" className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-dark-450 dark:bg-dark-800 dark:text-dark-100" value={to} onChange={(e) => set("to", e.target.value)} />
          </label>
        </div>
        <HodTable exportName="Equipment list" key={`${dept}-${status}-${from}-${to}`} columns={equipmentColumns} data={rows} loading={state.loading} error={state.error} pageSize={25} emptyText="No equipment for these filters" />
      </div>
    </Page>
  );
}
