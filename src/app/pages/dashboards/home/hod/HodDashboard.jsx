// New HOD dashboard (lab design 09-Dec-2026, plan PLAN_HOD_DASHBOARD_FINAL_2026-12-10.md).
// Department dropdown -> Department summary, Chemist-wise, Consumables, Equipment; Budget / QA disabled for now.
// The classic dashboard stays below in "Extra Section (+)".
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Select from "react-select";
import PropTypes from "prop-types";
import axios from "utils/axios";
import { Card } from "components/ui";
import { HodTable } from "./HodTable";
import { HodCards } from "./HodCards";
import { ReorderCards } from "./ReorderCards";
import { SalesCards } from "./SalesCards";
import { SrCards } from "./SrCards";
import { PersonalSection } from "./PersonalSection";
import { consumableColumns, equipmentColumns, reorderColumns } from "./columns";
import { CHEMIST_COLS, CONSUMABLE_CATS, DEPT_KEY, EQUIP_STATUS, INDENT_URL, REORDER_CATS, SUMMARY_COLS, equipMatch, rememberedDept, selectStyles } from "./common";

// 17-Dec-2026: Ruby (31) and Sushil (41) open on their Personal Dashboard; the department dropdown still gives every department
const PERSONAL_KEY = "__personal";
const PERSONAL_FIRST_IDS = [31, 41];

function useGet(url, params, deps) {
  const [s, setS] = useState({ loading: true, data: [], error: "" });
  useEffect(() => {
    if (!params) return undefined;
    let alive = true;
    setS((o) => ({ ...o, loading: true, error: "" }));
    axios
      .get(url, { params })
      .then((r) => alive && setS({ loading: false, data: Array.isArray(r.data?.data) ? r.data.data : [], error: "", extra: r.data }))
      .catch((e) => alive && setS({ loading: false, data: [], error: e?.response?.data?.message || "Could not load", status: e?.response?.status }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}

function Block({ title, subtitle, right, children, disabled }) {
  return (
    <Card className={`mb-6 p-4 sm:p-5 ${disabled ? "opacity-60" : ""}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-dark-50">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-gray-500 dark:text-dark-300">{subtitle}</p> : null}
        </div>
        {right}
      </div>
      {children}
    </Card>
  );
}

function CountLink({ to, value, tone, label }) {
  const n = Number(value || 0);
  const cls = n > 0 ? (tone === "red" ? "text-red-600 hover:text-red-700" : "text-primary-600 hover:text-primary-700 dark:text-primary-400") : "text-gray-400";
  return (
    <Link to={to} className={`text-lg font-bold underline-offset-4 hover:underline ${cls}`} title={`Open the list${label ? ` - ${label}` : ""}`} aria-label={`${label ? `${label}: ` : ""}${n}`}>
      {n}
    </Link>
  );
}

const th = "bg-gray-200 px-4 py-2.5 text-left text-xs font-semibold uppercase text-gray-800 dark:bg-dark-800 dark:text-dark-100";
const td = "border-b border-gray-200 px-4 py-2.5 text-sm dark:border-dark-500";

export function HodDashboard({ departments, dashboardData }) {
  const [eqStatus, setEqStatus] = useState("due");
  const personalFirst = PERSONAL_FIRST_IDS.includes(Number(localStorage.getItem("userId") || 0));
  const [dept, setDept] = useState(() => (personalFirst ? PERSONAL_KEY : rememberedDept(departments)));
  const isPersonal = dept === PERSONAL_KEY;
  const [cat, setCat] = useState("crm");
  const [rcat, setRcat] = useState("chemical");
  const current = departments.find((d) => d.key === dept) || departments[0];
  const isCal = current?.source === "calibration";
  const isSales = current?.source === "sales";
  // 10-Dec-2026: per department (backend decides) - Consumables / Re-order Alerts only where consumables are used (Chemical);
  // Equipment not for Sales (no labs)
  const showCons = !isPersonal && current?.consumables === true;
  const showEquip = current?.equipment !== false;
  // 15-Dec-2026: every department is shown as cards (the server picks the layout: cards = testing / calibration, sales = Sales); the old table design is only the fallback while the server does not send a layout
  const useCards = current?.layout === "cards";
  const isSalesLayout = current?.layout === "sales";
  const isSrLayout = current?.layout === "sr";
  const newLayout = useCards || isSalesLayout || isSrLayout;

  useEffect(() => {
    if (isPersonal) return;
    try {
      window.localStorage.setItem(DEPT_KEY, dept);
    } catch {
      /* ignore */
    }
  }, [dept, isPersonal]);

  const summary = useGet("/dashboard/hod/summary", dept && !isPersonal && !newLayout ? { dept } : null, [dept, newLayout, isPersonal]);
  const chemists = useGet("/dashboard/hod/chemists", dept && !isPersonal && !newLayout ? { dept } : null, [dept, newLayout, isPersonal]);
  const consumables = useGet("/dashboard/hod/consumables", dept && !isPersonal && showCons && !newLayout ? { dept, cat } : null, [dept, cat, showCons, newLayout, isPersonal]);
  const equipment = useGet("/dashboard/hod/equipment", dept && !isPersonal && showEquip && !newLayout ? { dept } : null, [dept, showEquip, newLayout, isPersonal]);
  const reorder = useGet("/dashboard/hod/reorder", dept && !isPersonal && showCons ? { dept, cat: rcat } : null, [dept, rcat, showCons, isPersonal]);
  // Until the Re-order API is deployed (404), the card stays "Coming soon" - a frontend build alone cannot break the dashboard.
  const reorderLive = reorder.status !== 404;

  const options = [...(personalFirst ? [{ value: PERSONAL_KEY, label: "Personal Dashboard" }] : []), ...departments.map((d) => ({ value: d.key, label: d.name }))];
  const listUrl = (q) => `/dashboards/home/hod/samples?${new URLSearchParams({ dept, ...q }).toString()}`;
  const consCols = useMemo(() => consumableColumns(cat), [cat]);
  const reorderCols = useMemo(() => reorderColumns(rcat), [rcat]);
  const rCounts = reorder.extra?.counts || {};
  const rOptions = REORDER_CATS.map((c) => ({ ...c, label: rCounts[c.value] !== undefined ? `${c.label} (${rCounts[c.value]})` : c.label }));
  const person = isSales ? "BD" : isCal ? "Engineer" : "Chemist";
  // 10-Dec-2026: Long TAT is a lab measure - not shown for Sales
  const chemCols = isSales ? CHEMIST_COLS.filter((c) => !c.value.startsWith("longtat")) : CHEMIST_COLS;

  const chemTotals = chemists.data.reduce((t, r) => {
    chemCols.forEach((c) => (t[c.value] = (t[c.value] || 0) + Number(r[c.value] || 0)));
    return t;
  }, {});

  return (
    <div className="w-full">
      {/* Department selector */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-dark-600 dark:bg-dark-800">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-dark-50">Department Dashboard</h2>
          <p className="text-xs text-gray-500 dark:text-dark-300">{isPersonal ? "Your personal dashboard (all labs). Pick a department to see its details." : "All cards below show the selected department."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-gray-600 dark:text-dark-200">Department</span>
          <Select
            styles={selectStyles}
            options={options}
            value={options.find((o) => o.value === dept) || null}
            onChange={(o) => o && setDept(o.value)}
            isSearchable={false}
            menuPortalTarget={document.body}
            menuPosition="fixed"
          />
        </div>
      </div>

      {isPersonal ? (
        <PersonalSection />
      ) : isSrLayout ? (
        <SrCards dept={dept} />
      ) : isSalesLayout ? (
        <SalesCards dept={dept} />
      ) : useCards ? (
        <HodCards dept={dept} department={current} dashboardData={dashboardData} />
      ) : (
        <>
      {/* Card 1 - Department summary */}
      <Block title={`${current?.name || ""} - Samples`} subtitle={isCal ? "Instruments of the lab. Click a number to open the list." : "Count of samples. Click a number to open the list (pending tests are listed for samples still under testing)."}>
        {summary.error ? (
          <div className="text-sm text-red-600">{summary.error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse">
              <thead>
                <tr>
                  <th className={`${th} rounded-tl-lg`}>Period</th>
                  {SUMMARY_COLS.map((c, i) => (
                    <th key={c.value} className={`${th} ${i === SUMMARY_COLS.length - 1 ? "rounded-tr-lg" : ""}`} title={c.hint}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.loading ? (
                  <tr><td className={td} colSpan={4}>Loading...</td></tr>
                ) : (
                  summary.data.map((r) => (
                    <tr key={r.period} className="hover:bg-gray-50 dark:hover:bg-dark-700">
                      <td className={`${td} font-medium text-gray-700 dark:text-dark-100`}>{r.label}</td>
                      {SUMMARY_COLS.map((c) => (
                        <td key={c.value} className={td}>
                          <CountLink to={listUrl({ col: c.value, period: r.period })} value={r[c.value]} tone={c.value === "overdue" ? "red" : ""} label={`${c.label} - ${r.label}`} />
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Block>

      {/* Card 2 - Chemist-wise */}
      <Block
        title={`${person}-wise`}
        subtitle={isSales ? "Today / This month = samples booked (TRF date). Overdue = tests pending past the due date (whole FY)." : `Today / This month = samples allotted. Overdue = pending past due date (whole FY). Long TAT = pending tests allowed more than ${chemists.extra?.long_tat_days || 28} days.`}
      >
        {chemists.error ? (
          <div className="text-sm text-red-600">{chemists.error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr>
                  <th className={`${th} rounded-tl-lg`}>{person}</th>
                  {chemCols.map((c, i) => (
                    <th key={c.value} className={`${th} ${i === chemCols.length - 1 ? "rounded-tr-lg" : ""}`}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chemists.loading ? (
                  <tr><td className={td} colSpan={chemCols.length + 1}>Loading...</td></tr>
                ) : chemists.data.length === 0 ? (
                  <tr><td className={`${td} text-gray-500`} colSpan={chemCols.length + 1}>No {person.toLowerCase()}s found for this department.</td></tr>
                ) : (
                  <>
                    {chemists.data.map((r) => (
                      <tr key={r.chemist_id} className="hover:bg-gray-50 dark:hover:bg-dark-700">
                        <td className={`${td} font-medium text-gray-700 dark:text-dark-100`}>{r.chemist}</td>
                        {chemCols.map((c) => (
                          <td key={c.value} className={td}>
                            <CountLink to={listUrl({ col: c.value, chemist: r.chemist_id, chemist_name: r.chemist })} value={r[c.value]} tone={c.value.includes("overdue") ? "red" : ""} label={`${r.chemist} - ${c.label}`} />
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="bg-gray-50 dark:bg-dark-700">
                      <td className={`${td} font-semibold`} title="A sample shared by two chemists is counted once for each chemist">
                        Total <span className="text-xs font-normal text-gray-500 dark:text-dark-300">(per chemist)</span>
                      </td>
                      {chemCols.map((c) => (
                        <td key={c.value} className={`${td} font-semibold`}>{chemTotals[c.value] || 0}</td>
                      ))}
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Block>

      {/* Card 3 - Consumables */}
      {showCons && (
      <Block
        title="Consumables"
        subtitle="Stock of the selected department's labs (opening stock on 01-04, inward and consumed this FY, balance now)."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              styles={selectStyles}
              options={CONSUMABLE_CATS}
              value={CONSUMABLE_CATS.find((c) => c.value === cat)}
              onChange={(o) => o && setCat(o.value)}
              isSearchable={false}
              menuPortalTarget={document.body}
              menuPosition="fixed"
            />
            <Link to={`/dashboards/home/hod/consumables?dept=${dept}&cat=${cat}`} className="rounded-md border border-primary-500 px-3 py-1.5 text-sm font-medium text-primary-600 hover:bg-primary-50 dark:hover:bg-dark-700">
              View all
            </Link>
          </div>
        }
      >
        <HodTable key={`c-${dept}-${cat}`} columns={consCols} data={consumables.data} loading={consumables.loading} error={consumables.error} pageSize={10} compact emptyText="No items of this category in the department's labs" />
      </Block>
      )}

      {/* Card 4 - Equipment */}
      {showEquip && (
      <Block
        title="Equipment List"
        subtitle="Equipment located in the department's labs with the calibration due date."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Select styles={selectStyles} options={EQUIP_STATUS} value={EQUIP_STATUS.find((o) => o.value === eqStatus)} onChange={(o) => o && setEqStatus(o.value)} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
            <Link to={`/dashboards/home/hod/equipment?dept=${dept}&status=${eqStatus}`} className="rounded-md border border-primary-500 px-3 py-1.5 text-sm font-medium text-primary-600 hover:bg-primary-50 dark:hover:bg-dark-700">
            View all
          </Link>
          </div>
        }
      >
        <HodTable key={`e-${dept}-${eqStatus}`} columns={equipmentColumns} data={equipment.data.filter((r) => equipMatch(r, eqStatus))} loading={equipment.loading} error={equipment.error} pageSize={10} compact initialSort={[]} emptyText="No equipment for this status" />
      </Block>
      )}

        </>
      )}

      {/* Card 5 - Re-order Alerts (lab, 10-Dec-2026): items used by the department below their minimum stock -> raise an indent */}
      {showCons && reorderLive ? (
        <Block
          title={
            <span className="flex items-center gap-2">
              Re-order Alerts
              {reorder.extra?.total !== undefined && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${reorder.extra.total > 0 ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" : "bg-emerald-100 text-emerald-700"}`}>
                  {reorder.extra.total}
                </span>
              )}
            </span>
          }
          subtitle="Items this department uses whose stock in its labs is below the minimum (Inventory minimum level) - raise an indent in time."
          right={
            <div className="flex flex-wrap items-center gap-2">
              {!useCards && <Select styles={selectStyles} options={rOptions} value={rOptions.find((c) => c.value === rcat)} onChange={(o) => o && setRcat(o.value)} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />}
              <Link to={`/dashboards/home/hod/reorder?dept=${dept}&cat=${rcat}`} className="rounded-md border border-primary-500 px-3 py-1.5 text-sm font-medium text-primary-600 hover:bg-primary-50 dark:hover:bg-dark-700">
                View all
              </Link>
              <Link to={INDENT_URL} className="rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700">
                Raise Indent
              </Link>
            </div>
          }
        >
          {useCards ? (
            <ReorderCards rows={reorder.data} loading={reorder.loading} error={reorder.error} counts={rCounts} cats={REORDER_CATS} cat={rcat} setCat={setRcat} />
          ) : (
            <HodTable key={`r-${dept}-${rcat}`} columns={reorderCols} data={reorder.data} loading={reorder.loading} error={reorder.error} pageSize={10} compact emptyText="No alerts - stock is above the minimum for everything this department uses" />
          )}
        </Block>
      ) : null}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {showCons && !reorderLive && (
          <Block title="Re-order Alerts" subtitle="CRM, Chemical, Glassware" disabled right={<span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-600 dark:bg-dark-600 dark:text-dark-200">Coming soon</span>}>
            <p className="text-sm text-gray-500 dark:text-dark-300">This section will be enabled after the discussion with the lab.</p>
          </Block>
        )}
{!isPersonal && current?.qa === true && (
        <Block title="QA Activities" subtitle="PT (calendar), ILC, IQC, IC, Critical reagent" disabled right={<span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-600 dark:bg-dark-600 dark:text-dark-200">Coming soon</span>}>
          <p className="text-sm text-gray-500 dark:text-dark-300">This section will be enabled after the discussion with the lab.</p>
        </Block>
        )}
      </div>
    </div>
  );
}

HodDashboard.propTypes = { departments: PropTypes.array.isRequired, features: PropTypes.object, dashboardData: PropTypes.object };

/** Classic dashboard kept unchanged behind a + button (backward compatibility until the lab finalizes the new design). */
export function ExtraSection({ children, disabled = false }) {
  const [open, setOpen] = useState(false);
  // 17-Dec-2026: disabled (greyed out, cannot be opened) for everyone who has the new dashboard - Dharmendra confirmed the new design; the section is kept, not removed, until it is deleted later.
  const isOpen = open && !disabled;
  return (
    <div className={`mt-8 border-t border-gray-200 pt-6 dark:border-dark-600 ${disabled ? "opacity-50" : ""}`}>
      <button
        type="button"
        disabled={disabled}
        title={disabled ? "Disabled - the new dashboard replaces this section" : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 text-left shadow-sm transition dark:border-dark-600 dark:bg-dark-800 ${disabled ? "cursor-not-allowed" : "hover:border-primary-400"}`}
        aria-expanded={isOpen}
        aria-disabled={disabled}
      >
        <span>
          <span className="text-base font-semibold text-gray-800 dark:text-dark-50">Extra Section</span>
          <span className="ml-2 text-xs text-gray-500 dark:text-dark-300">Previous dashboard cards</span>
        </span>
        <span className="flex size-8 items-center justify-center rounded-full bg-primary-600 text-xl font-bold leading-none text-white">{isOpen ? "−" : "+"}</span>
      </button>
      {isOpen ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}

ExtraSection.propTypes = { children: PropTypes.node };
