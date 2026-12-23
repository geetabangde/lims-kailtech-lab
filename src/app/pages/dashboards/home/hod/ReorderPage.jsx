// New HOD dashboard (2026-12-10): Section V "Re-order Alerts" full page - items the department uses below their minimum stock,
// and equipment whose calibration is due. Raise Indent opens Inventory > Purchase Requisition > Add Indent.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Select from "react-select";
import axios from "utils/axios";
import { Page } from "components/shared/Page";
import { HodTable } from "./HodTable";
import { reorderColumns } from "./columns";
import { INDENT_URL, REORDER_CATS, selectStyles, useHodDepartments } from "./common";
import { HodBreadcrumb } from "./SamplesPage";

export default function HodReorderPage() {
  const [sp, setSp] = useSearchParams();
  const deps = useHodDepartments();
  const dept = sp.get("dept") || deps.list[0]?.key || "";
  const cat = sp.get("cat") || "chemical";
  const current = deps.list.find((d) => d.key === dept);

  const [state, setState] = useState({ loading: true, data: [], error: "", counts: {} });
  useEffect(() => {
    if (!dept) return;
    let alive = true;
    setState((o) => ({ ...o, loading: true, data: [], error: "" }));
    axios
      .get("/dashboard/hod/reorder", { params: { dept, cat } })
      .then((r) => alive && setState({ loading: false, data: Array.isArray(r.data?.data) ? r.data.data : [], error: "", counts: r.data?.counts || {} }))
      .catch((e) => alive && setState({ loading: false, data: [], error: e?.response?.data?.message || "Could not load", counts: {} }));
    return () => {
      alive = false;
    };
  }, [dept, cat]);

  const columns = useMemo(() => reorderColumns(cat), [cat]);
  const set = (k, v) => {
    const o = Object.fromEntries(sp.entries());
    o[k] = v;
    if (!o.dept) o.dept = dept;
    setSp(o);
  };
  const deptOpts = deps.list.map((d) => ({ value: d.key, label: d.name }));
  const catOpts = REORDER_CATS.map((c) => ({ ...c, label: state.counts[c.value] !== undefined ? `${c.label} (${state.counts[c.value]})` : c.label }));
  const catLabel = REORDER_CATS.find((c) => c.value === cat)?.label || cat;

  if (!deps.loading && !deps.enabled) {
    return <Page title="Re-order Alerts"><div className="p-6 text-sm text-gray-600">Not enabled for your login. <Link className="text-primary-600 underline" to="/dashboards/home">Back to dashboard</Link></div></Page>;
  }

  return (
    <Page title="Re-order Alerts">
      <div className="transition-content w-full px-4 pb-8 pt-5 sm:px-5 lg:pt-6">
        <HodBreadcrumb items={[{ label: "Dashboard", to: "/dashboards/home" }, { label: current?.name || dept }, { label: `Re-order Alerts - ${catLabel}` }]} />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-medium tracking-wide text-gray-800 dark:text-dark-50">Re-order Alerts - {catLabel}</h2>
          <Link to={INDENT_URL} className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700">Raise Indent</Link>
        </div>
        <p className="mb-4 text-sm text-gray-500 dark:text-dark-300">
          {cat === "calibration"
            ? "Equipment of the department whose calibration validity ends within 30 days or has ended - order the calibration."
            : "Items this department uses (stock placed in its labs or consumed this year) whose stock in the department's labs is below the minimum level set in Inventory. Ask store = the store holds enough; otherwise raise an indent."}
        </p>
        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-2 dark:border-dark-600 dark:bg-dark-800">
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Department
            <Select styles={selectStyles} options={deptOpts} value={deptOpts.find((o) => o.value === dept) || null} onChange={(o) => o && set("dept", o.value)} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-dark-200">Category
            <Select styles={selectStyles} options={catOpts} value={catOpts.find((o) => o.value === cat)} onChange={(o) => o && set("cat", o.value)} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
          </label>
        </div>
        <HodTable exportName={`Reorder alerts ${catLabel}`} key={`${dept}-${cat}`} columns={columns} data={state.data} loading={state.loading} error={state.error} pageSize={25} emptyText="No alerts for this category" />
      </div>
    </Page>
  );
}
