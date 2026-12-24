// Department Dashboard - CARDS layout (lab design 11-Dec-2026, Dharmendra; built 15-Dec-2026).
// Used for testing departments (department.layout === "cards"); calibration / sales departments keep the table design.
// Every number opens the matching Action Item page already filtered to that card (?dept & labs & period / status / chemist).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import axios from "utils/axios";
import { InstrumentCards } from "../RoleDashboard";
import { CARD_3D, CONSUMABLE_CATS, INDENT_URL, INDENT_LIST_URL } from "./common";

const AI = "/dashboards/action-items";
export const qs = (o) => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""))).toString();
const iso = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const asRows = (r) => (Array.isArray(r?.data) ? r.data : Array.isArray(r?.data?.data) ? r.data.data : []);

// 19-Dec-2026 (Dharmendra): cards refresh by themselves - every 60 s while the page is open and when the browser tab is opened / focused again
export function useRefreshTick(seconds = 60) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let last = Date.now();
    const bump = () => { last = Date.now(); setTick((n) => n + 1); };
    const iv = setInterval(() => { if (document.visibilityState === "visible") bump(); }, seconds * 1000);
    const onVis = () => { if (document.visibilityState === "visible" && Date.now() - last > 15000) bump(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onVis); };
  }, [seconds]);
  return tick;
}

function useLoad(url, params, deps) {
  const [s, setS] = useState({ loading: true, rows: [], extra: null, failed: false });
  const tick = useRefreshTick();
  useEffect(() => {
    if (!params) return undefined;
    let alive = true;
    if (tick === 0) setS((o) => ({ ...o, loading: true })); // later refreshes are silent (no flicker)
    axios
      .get(url, { params })
      .then((r) => alive && setS({ loading: false, rows: asRows(r), extra: r.data, failed: false }))
      .catch(() => alive && setS({ loading: false, rows: [], extra: null, failed: true }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return s;
}

const TONE = { red: "text-red-600", green: "text-emerald-600", amber: "text-amber-600", blue: "text-primary-600 dark:text-primary-400", gray: "text-gray-400" };

export function Metric({ label, value, to, tone = "blue", amount }) {
  const n = value === null || value === undefined ? null : Number(value);
  const cls = n === null || n === 0 ? TONE.gray : TONE[tone] || TONE.blue;
  const num = <span className={`text-2xl font-bold leading-none ${cls}`}>{n === null ? "-" : n}</span>;
  const body = (
    <div className="flex flex-col">
      {num}
      <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-dark-300">{label}</span>
      {/* 19-Dec-2026: optional amount line (Samples under testing card); no amount prop = unchanged */}
      {amount !== undefined && amount !== null ? <span className="mt-0.5 text-xs font-semibold text-gray-700 dark:text-dark-100">{`₹ ${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`}</span> : null}
    </div>
  );
  return to && n ? (
    <Link to={to} className="rounded-md px-2 py-1 transition hover:bg-gray-50 dark:hover:bg-dark-700" title={`Open the list - ${label}`}>
      {body}
    </Link>
  ) : (
    <div className="px-2 py-1">{body}</div>
  );
}
Metric.propTypes = { label: PropTypes.string, value: PropTypes.any, to: PropTypes.string, tone: PropTypes.string, amount: PropTypes.any };

export function Card({ title, hint, children, disabled, right }) {
  return (
    <div className={`${CARD_3D} p-4 ${disabled ? "opacity-60" : ""}`}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-gray-800 dark:text-dark-50">{title}</h4>
          {hint ? <p className="mt-0.5 text-xs text-gray-500 dark:text-dark-300">{hint}</p> : null}
        </div>
        {right}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2">{children}</div>
    </div>
  );
}
Card.propTypes = { title: PropTypes.node, hint: PropTypes.string, children: PropTypes.node, disabled: PropTypes.bool, right: PropTypes.node };

export function Group({ title, children }) {
  return (
    <div className="mb-6">
      <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-dark-50">{title}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </div>
  );
}
Group.propTypes = { title: PropTypes.string, children: PropTypes.node };

export function HodCards({ dept, department, dashboardData }) {
  const labs = department?.labs || [];
  const labsCsv = labs.join(",");
  const today = iso(new Date());
  const in2m = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 2);
    return iso(d);
  })();

  const isCal = department?.source === "calibration"; // calibration department: instruments / engineers (cards, 15-Dec-2026)
  // 15-Dec-2026: department-based lists (same call the opened page uses) - not the signed-in user's own labs
  // 16-Dec-2026: variant = calibration | electronics | reporting | testing (server). personal = engineer / chemist (own figures only).
  const variant = department?.variant || (isCal ? "calibration" : "testing");
  const personal = department?.personal === true;
  const hodElectronics = variant === "electronics" && !personal; // Dharmendra: the usual testing cards + QA / ULR / Upload Report as additional cards
  const stageOnly = isCal || variant === "reporting";
  const accept = useLoad("/dashboard/hod/accept-sample", dept && !stageOnly && !personal ? { dept } : null, [dept, stageOnly, personal]);
  const assign = useLoad("/dashboard/hod/assign-chemist", dept && !stageOnly && !personal ? { dept } : null, [dept, stageOnly, personal]);
  const review = useLoad("/dashboard/hod/review-list", dept && !stageOnly && !personal ? { dept } : null, [dept, stageOnly, personal]);
  const testing = useLoad("/dashboard/hod/cards", dept && !stageOnly ? { dept } : null, [dept, stageOnly]);
  const stages = useLoad("/dashboard/hod/stages", dept ? { dept } : null, [dept]); // stage cards + the user's own Indent / Instruments-to-return
  const chemists = useLoad("/dashboard/hod/chemists", dept && variant !== "reporting" ? { dept } : null, [dept, variant]);
  const equipment = useLoad("/dashboard/hod/equipment", dept && department?.equipment !== false ? { dept } : null, [dept]);
  const showCons = department?.consumables === true;
  const crm = useLoad("/dashboard/hod/consumables", dept && showCons ? { dept, cat: "crm" } : null, [dept, showCons]);
  const secref = useLoad("/dashboard/hod/consumables", dept && showCons ? { dept, cat: "secref" } : null, [dept, showCons]);
  const chem = useLoad("/dashboard/hod/consumables", dept && showCons ? { dept, cat: "chemical" } : null, [dept, showCons]);
  const glass = useLoad("/dashboard/hod/consumables", dept && showCons ? { dept, cat: "glassware" } : null, [dept, showCons]);
  const consBy = { crm, secref, chemical: chem, glassware: glass };

  const cnt = (src) => (src.loading || src.failed || !src.extra?.counts ? { total: null, today: null, old: null } : { total: src.extra.counts.total ?? null, today: src.extra.counts.today ?? null, old: src.extra.counts.old ?? null });
  const acc = cnt(accept);
  const asg = cnt(assign);
  const rev = cnt(review);

  const ut = testing.extra?.under_testing;
  const eq = useMemo(() => {
    if (equipment.loading || equipment.failed) return null;
    const rows = equipment.rows;
    const counted = rows.filter((r) => r.status !== "Calibration not required");
    return {
      total: rows.length,
      due2m: counted.filter((r) => r.cal_due && r.cal_due >= today && r.cal_due <= in2m).length,
      overdue: rows.filter((r) => r.status === "Overdue").length,
    };
  }, [equipment, today, in2m]);

  const link = (page, q) => `${AI}/${page}?${qs({ dept, labs: labsCsv, ...q })}`;
  const role = dashboardData?.role_dashboard || {};
  const me = stages.extra?.me; // own indent counts + pending instruments to return (server, any layout)
  const indent = me?.indent ?? null;
  const esign = dashboardData?.individual_tasks?.esignature?.pending;

  const samplesLink = (q) => `/dashboards/home/hod/samples?${qs({ dept, ...q })}`;

  // 16-Dec-2026: stage cards from the server (calibration stages, electronics / reporting report stages) + the Indent card
  // 17-Dec-2026: every calibration stage number opens its list (same conditions as the number)
  const CAL_STAGES = ["add_item", "allotment", "assign", "under", "review", "approval"];
  const stageLink = (kind, part, extra = {}) => `/dashboards/home/hod/sr?${qs({ src: "stage", dept, kind, part, ...extra })}`;
  const stageCards = stages.loading ? <div className="text-sm text-gray-500">Loading...</div> : (stages.extra?.cards || []).map((c) => (
    <Card key={c.key} title={c.title} hint={c.hint}>
      {c.metrics.map((x) => (
        <Metric key={x.key} label={x.label} value={x.value} tone={x.tone} to={department?.source === "calibration" && CAL_STAGES.includes(c.key) ? stageLink(c.key, x.key) : undefined} />
      ))}
    </Card>
  ));
  // Electronics & Electrical: Pending for QA / ULR / Upload Report are additional to the usual cards (HOD Review already has its own card)
  const STAGE_PAGE = { qa: "review-by-qa", ulr: "generate-ulr", upload: "pending-upload-reports" }; // click-through pages (opened filtered to the department)
  const extraStages = (stages.extra?.cards || []).filter((c) => c.key !== "hod_review").map((c) => (
    <Card key={c.key} title={c.title} hint={c.hint}>
      {c.metrics.map((x) => (
        <Metric key={x.key} label={x.label} value={x.value} tone={x.tone} to={STAGE_PAGE[c.key] ? link(STAGE_PAGE[c.key], { title: c.title }) : undefined} />
      ))}
    </Card>
  ));
  const indentCard = indent ? (
    <Card title="Indent" hint="This financial year" right={<Link to={INDENT_URL} className="rounded-md bg-primary-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-primary-700">Raise Indent</Link>}>
      <Metric label="Total" value={indent.total} to={INDENT_LIST_URL("all")} tone="blue" />
      <Metric label="Pending" value={indent.pending} to={INDENT_LIST_URL("pending")} tone="amber" />
      <Metric label="Completed" value={indent.completed} to={INDENT_LIST_URL("completed")} tone="green" />
    </Card>
  ) : null;
  const returnsMe = Array.isArray(me?.returns) ? me.returns : Array.isArray(role.returns_me) ? role.returns_me : null;
  const instrumentCards = returnsMe ? <InstrumentCards title="Instruments" due={[]} returns={returnsMe} showDue={false} /> : null;

  if (variant === "reporting") {
    return (
      <div className="w-full">
        <Group title="Reports">
          {stageCards}
          {indentCard}
        </Group>
        {instrumentCards}
      </div>
    );
  }

  if (isCal) {
    return (
      <div className="w-full">
        <Group title="Department tasks">
          {stageCards}
          {indentCard}
        </Group>

        {instrumentCards}

        <Group title="Engineer-wise">
          {chemists.loading ? (
            <div className="text-sm text-gray-500">Loading...</div>
          ) : chemists.rows.length === 0 ? (
            <div className="text-sm text-gray-500">No engineers found for this department.</div>
          ) : (
            chemists.rows.map((c) => {
              const base = { chemist: c.chemist_id, chemist_name: c.chemist };
              return (
                <Card key={c.chemist_id} title={c.chemist}>
                  <Metric label="Total" value={c.pending ?? null} to={stageLink("eng", "total", { chemist: c.chemist_id })} />
                  <Metric label="On track" value={c.pending !== undefined ? Math.max(0, c.pending - c.overdue) : null} to={stageLink("eng", "on_track", { chemist: c.chemist_id })} tone="green" />
                  <Metric label="Overdue" value={c.overdue} to={samplesLink({ col: "overdue", ...base })} tone="red" />
                </Card>
              );
            })
          )}
        </Group>

        {department?.equipment !== false ? (
          <Group title="Equipment">
            <Card title="Equipment of the department" hint="Calibration due date based">
              <Metric label="Total" value={eq?.total ?? null} to={`/dashboards/home/hod/equipment?${qs({ dept, status: "all" })}`} />
              <Metric label="Due in next 2 months" value={eq?.due2m ?? null} to={`/dashboards/home/hod/equipment?${qs({ dept, status: "due2m" })}`} tone="amber" />
              <Metric label="Overdue" value={eq?.overdue ?? null} to={`/dashboards/home/hod/equipment?${qs({ dept, status: "Overdue" })}`} tone="red" />
            </Card>
          </Group>
        ) : null}
      </div>
    );
  }

  return (
    <div className="w-full">
      <Group title="Department tasks">
        {!personal ? (<>
        <Card title="Pending Acceptance" hint="Allotted to the department, not yet accepted">
          <Metric label="Total" value={acc.total} to={link("accept-sample", { title: "Pending Acceptance" })} />
          <Metric label="Today" value={acc.today} to={link("accept-sample", { period: "today", title: "Pending Acceptance" })} />
          <Metric label="Old" value={acc.old} to={link("accept-sample", { period: "old", title: "Pending Acceptance" })} tone="amber" />
        </Card>
        <Card title="Pending Assigned Samples" hint="Accepted, chemist not yet assigned">
          <Metric label="Total" value={asg.total} to={link("assign-chemist", { title: "Pending Assigned Samples" })} />
          <Metric label="Today" value={asg.today} to={link("assign-chemist", { period: "today", title: "Pending Assigned Samples" })} />
          <Metric label="Old" value={asg.old} to={link("assign-chemist", { period: "old", title: "Pending Assigned Samples" })} tone="amber" />
        </Card>
        </>) : null}
        {(
        <Card title={personal ? "Under Testing - your samples" : "Under Testing Samples"} hint="Samples with a pending test">
          <Metric label="Total" value={ut?.total ?? null} to={link("perform-testing", { title: "Under Testing" })} />
          <Metric label="On track" value={ut?.on_track ?? null} to={link("perform-testing", { status: "ontrack", title: "Under Testing" })} tone="green" />
          <Metric label="Overdue" value={ut?.overdue ?? null} to={link("perform-testing", { status: "overdue", title: "Under Testing" })} tone="red" />
        </Card>
        )}
        {!personal ? (<>
        <Card title="Pending for HOD Review">
          <Metric label="Total" value={rev.total} to={link("review-by-hod", { title: "Pending for HOD Review" })} />
        </Card>
        <Card title="Pending for Authorization" hint="Pending e-signature records">
          <Metric label="Total" value={esign ?? null} to="/dashboards/approvals/approve-signature" />
        </Card>
        {hodElectronics ? extraStages : null}
        </>) : null}
        {indentCard}
      </Group>

      {instrumentCards}

      {dept === "environment" ? (
        <Group title="Dispatch">
          <Card title="Dispatch details" hint="Customer, LRN, BRN, reporting and billing address" right={<Link to="/dashboards/home/hod/dispatch" className="rounded-md bg-primary-600 px-3 py-1 text-xs font-medium text-white">Open</Link>}>
            <Link to="/dashboards/home/hod/dispatch" className="col-span-full text-sm font-medium text-primary-600 hover:underline">Search, download and print</Link>
          </Card>
        </Group>
      ) : null}

      <Group title="Chemist-wise pending samples">
        {chemists.loading ? (
          <div className="text-sm text-gray-500">Loading...</div>
        ) : chemists.rows.length === 0 ? (
          <div className="text-sm text-gray-500">No chemists found for this department.</div>
        ) : (
          chemists.rows.map((c) => {
            const hasPending = c.pending !== undefined;
            const t = hasPending ? c.pending : null;
            const onTrack = hasPending ? Math.max(0, c.pending - c.overdue) : null;
            const base = { chemist: c.chemist_id, title: `Chemist: ${c.chemist}` };
            return (
              <Card key={c.chemist_id} title={c.chemist}>
                <Metric label="Total" value={t} to={link("perform-testing", base)} />
                <Metric label="On track" value={onTrack} to={link("perform-testing", { ...base, status: "ontrack" })} tone="green" />
                <Metric label="Overdue" value={c.overdue} to={link("perform-testing", { ...base, status: "overdue" })} tone="red" />
                <Metric label="Long term test" value={c.longtat} to={link("perform-testing", { ...base, status: "longterm" })} tone="amber" />
              </Card>
            );
          })
        )}
      </Group>

      {showCons ? (
        <Group title="Consumables">
          {CONSUMABLE_CATS.map((c) => (
            <Card key={c.value} title={c.label} hint="Items in the department's labs">
              <Metric label="Items" value={consBy[c.value].loading || consBy[c.value].failed ? null : consBy[c.value].rows.length} to={`/dashboards/home/hod/consumables?${qs({ dept, cat: c.value })}`} />
            </Card>
          ))}
        </Group>
      ) : null}

      {department?.equipment !== false ? (
        <Group title="Equipment">
          <Card title="Equipment of the department" hint="Calibration due date based">
            <Metric label="Total" value={eq?.total ?? null} to={`/dashboards/home/hod/equipment?${qs({ dept, status: "all" })}`} />
            <Metric label="Due in next 2 months" value={eq?.due2m ?? null} to={`/dashboards/home/hod/equipment?${qs({ dept, status: "due2m" })}`} tone="amber" />
            <Metric label="Overdue" value={eq?.overdue ?? null} to={`/dashboards/home/hod/equipment?${qs({ dept, status: "Overdue" })}`} tone="red" />
          </Card>
        </Group>
      ) : null}
    </div>
  );
}

HodCards.propTypes = { dept: PropTypes.string, department: PropTypes.object, dashboardData: PropTypes.object };
