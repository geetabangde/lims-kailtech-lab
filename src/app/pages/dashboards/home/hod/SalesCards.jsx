// Department Dashboard - SALES layout (cards, 15-Dec-2026). Sales is a funnel of enquiries, quotations, orders and money, so it has its own
// cards (not the testing measures). Meanings (same as Enquiry Lifecycle / Win-Loss): quotation Follow-up = still open, Order received =
// converted, Lost = closed / lost; enquiry Pending = quotation not prepared yet.
// Dharmendra, Ruby and Sushil also get one card per BD; every other BD sees only their own figures. Default period = this month.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import dayjs from "dayjs";
import axios from "utils/axios";
import { Card, Group, Metric, qs, useRefreshTick } from "./HodCards";

const money = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return `₹ ${Math.round(n).toLocaleString("en-IN")}`;
};
const PERIODS = [["today", "Today"], ["month", "This month"], ["fy", "Financial year"]];
const S = "/dashboards/sales";
const LIST = "/dashboards/home/hod/sales";

function useGet(url, params, deps) {
  const [s, setS] = useState({ loading: true, data: null, failed: false });
  const tick = useRefreshTick();
  useEffect(() => {
    if (!params) return undefined;
    let alive = true;
    if (tick === 0) setS((o) => ({ ...o, loading: true }));
    axios.get(url, { params }).then((r) => alive && setS({ loading: false, data: r.data, failed: false })).catch(() => alive && setS({ loading: false, data: null, failed: true }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return s;
}

function MoneyLine({ label, value, tone }) {
  return (
    <div className="px-2 py-1">
      <div className={`text-base font-bold ${tone === "red" ? "text-red-600" : tone === "green" ? "text-emerald-600" : tone === "amber" ? "text-amber-600" : "text-gray-700 dark:text-dark-100"}`}>{money(value) ?? "-"}</div>
      <div className="text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-dark-300">{label}</div>
    </div>
  );
}
MoneyLine.propTypes = { label: PropTypes.string, value: PropTypes.any, tone: PropTypes.string };

function Bar({ percent, pace }) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  const col = pace === "green" ? "bg-emerald-500" : pace === "amber" ? "bg-amber-500" : pace === "red" ? "bg-red-500" : "bg-primary-500";
  return (
    <div className="mt-2 w-full">
      <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-dark-600"><div className={`h-2 rounded-full ${col}`} style={{ width: `${p}%` }} /></div>
      <div className="mt-1 text-[11px] text-gray-500 dark:text-dark-300">{percent === null || percent === undefined ? "No target set" : `${percent}% of target`}</div>
    </div>
  );
}
Bar.propTypes = { percent: PropTypes.any, pace: PropTypes.string };

function QuotationCard({ title, q, link }) {
  const v = (k) => (q ? q[k] : null);
  return (
    <Card title={title} hint="Quotations prepared in the period" right={q?.win_rate !== null && q?.win_rate !== undefined ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">{q.win_rate}% won</span> : null}>
      <div className="w-full grid grid-cols-2 gap-2">
        <div><Metric label="Prepared" value={v("prepared")} to={link("q_prepared")} /><MoneyLine label="value" value={v("prepared_value")} /></div>
        <div><Metric label="Order received" value={v("won")} to={link("q_won")} tone="green" /><MoneyLine label="value" value={v("won_value")} tone="green" /></div>
        <div><Metric label="Follow-up (open)" value={v("followup")} to={link("q_followup")} tone="amber" /><MoneyLine label="value" value={v("followup_value")} tone="amber" /></div>
        <div><Metric label="Lost" value={v("lost")} to={link("q_lost")} tone="red" /><MoneyLine label="value" value={v("lost_value")} tone="red" /></div>
      </div>
      {q && q.old_followup > 0 ? <Link to={link("q_old")} className="mt-2 block w-full rounded bg-amber-50 px-2 py-1 text-xs text-amber-800 hover:underline dark:bg-dark-700 dark:text-amber-300">{q.old_followup} open quotation{q.old_followup === 1 ? "" : "s"} older than 30 days ({money(q.old_followup_value)}) need a follow-up</Link> : null}
    </Card>
  );
}
QuotationCard.propTypes = { title: PropTypes.string, q: PropTypes.object, link: PropTypes.func };

export function SalesCards({ dept }) {
  const [period, setPeriod] = useState("month");
  const month = dayjs().format("YYYY-MM");
  const cards = useGet("/dashboard/hod/sales-cards", dept ? { dept, period } : null, [dept, period]);
  const tracker = useGet("/sales-target/tracker", { month }, [month]);
  const hasLeadPerm = (() => {
    try {
      return JSON.parse(localStorage.getItem("userPermissions") || "[]").includes(481);
    } catch {
      return false;
    }
  })();
  const leads = useGet("/calibrationprocess/get-leadManagement", hasLeadPerm ? {} : null, [hasLeadPerm]);

  const d = cards.data;
  const lk = (kind, extra = {}) => `${LIST}?${qs({ dept, kind, period, ...extra })}`;
  const enq = d?.enquiries;
  const scopeAll = d?.scope === "all";
  const t = tracker.data;
  const rows = useMemo(() => t?.data || [], [t]);
  const me = !scopeAll && rows.length ? rows[0] : null;
  const tot = scopeAll ? t?.totals : me;
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
  const salesT = scopeAll ? tot?.sales_target : me?.sales_target;
  const salesA = scopeAll ? tot?.sales_achieved : me?.sales_achieved;
  const payT = scopeAll ? tot?.payment_target : me?.payment_target;
  const payA = scopeAll ? tot?.payment_achieved : me?.payment_achieved;
  const salesP = pct(salesA, salesT);
  const payP = pct(payA, payT);
  const byId = useMemo(() => Object.fromEntries(rows.map((r) => [r.bd_id, r])), [rows]);
  const leadCount = leads.data && Array.isArray(leads.data.data) ? leads.data.data.length : null;

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-gray-600 dark:text-dark-200">Period</span>
        <div className="inline-flex overflow-hidden rounded-md border border-gray-300 text-xs dark:border-dark-500">
          {PERIODS.map(([v, l]) => (
            <button key={v} type="button" onClick={() => setPeriod(v)} className={`px-3 py-1.5 font-medium ${period === v ? "bg-primary-600 text-white" : "bg-white text-gray-700 dark:bg-dark-800 dark:text-dark-100"}`}>{l}</button>
          ))}
        </div>
        <span className="text-xs text-gray-500 dark:text-dark-300">{scopeAll ? "All BDs" : "Your figures"} · targets and billing are for {dayjs().format("MMMM YYYY")}</span>
      </div>
      {cards.failed ? <div className="mb-4 text-sm text-red-600">Could not load the sales figures.</div> : null}

      <Group title="Enquiries and quotations">
        <Card title="Enquiries" hint="Assigned to the BD, received in the period">
          <Metric label="Received" value={enq ? enq.received : null} to={lk("enq_received")} />
          <Metric label="Pending (no quotation)" value={enq ? enq.pending : null} to={lk("enq_pending")} tone="amber" />
          <Metric label="Quotation sent" value={enq ? enq.quoted : null} to={lk("enq_quoted")} tone="green" />
          <Metric label="Regretted" value={enq ? enq.regretted : null} to={lk("enq_regretted")} tone="red" />
        </Card>
        <QuotationCard title="Calibration quotations" q={d?.quotations?.calibration} link={(k) => lk(k, { type: "calibration" })} />
        <QuotationCard title="Testing quotations" q={d?.quotations?.testing} link={(k) => lk(k, { type: "testing" })} />
      </Group>

      {!tracker.failed && t ? (
        <Group title={`Target and billing - ${dayjs().format("MMMM YYYY")}`}>
          <Card title="Sales target" hint="Invoiced value against the monthly target" right={<Link to={`${S}/target-vs-actual`} className="text-xs font-medium text-primary-600 hover:underline">Target vs Actual</Link>}>
            <MoneyLine label="Target" value={salesT} />
            <MoneyLine label="Invoiced" value={salesA} tone="green" />
            <MoneyLine label="Shortfall" value={salesT ? Math.max(0, salesT - salesA) : null} tone="red" />
            <div className="w-full"><Bar percent={salesP} pace={scopeAll ? undefined : me?.sales_pace} /></div>
          </Card>
          <Card title="Payments received" hint="Collections against the monthly payment target">
            <MoneyLine label="Target" value={payT} />
            <MoneyLine label="Received" value={payA} tone="green" />
            <MoneyLine label="Shortfall" value={payT ? Math.max(0, payT - payA) : null} tone="red" />
            <div className="w-full"><Bar percent={payP} pace={scopeAll ? undefined : me?.payment_pace} /></div>
          </Card>
          <Card title="Plan and leads">
            {!scopeAll ? <Metric label={me?.plan_submitted_on ? "Monthly plan submitted" : "Monthly plan not submitted"} value={me?.plan_submitted_on ? 1 : 0} to={`${S}/my-plan`} tone={me?.plan_submitted_on ? "green" : "amber"} /> : <Metric label="My Monthly Plan" value={null} to={`${S}/my-plan`} />}
            {hasLeadPerm ? <Metric label="Re-certification leads (next 4 months)" value={leadCount} to="/dashboards/calibration-process/lead-managements" tone="amber" /> : null}
          </Card>
        </Group>
      ) : null}

      {scopeAll ? (
        <Group title="BD-wise">
          {(d?.bd_rows || []).map((r) => {
            const tr = byId[r.bd_id];
            const prep = r.quotations.calibration.prepared_value + r.quotations.testing.prepared_value;
            const won = r.quotations.calibration.won + r.quotations.testing.won;
            const wonV = r.quotations.calibration.won_value + r.quotations.testing.won_value;
            const p = tr && tr.sales_target ? Math.round((tr.sales_achieved / tr.sales_target) * 1000) / 10 : null;
            return (
              <Card key={r.bd_id} title={r.name}>
                <Metric label="Enquiries" value={r.enquiries.received} to={lk("enq_received", { bd: r.bd_id, bd_name: r.name })} />
                <div><Metric label="Quotations" value={r.quotations.calibration.prepared + r.quotations.testing.prepared} to={lk("q_prepared", { bd: r.bd_id, bd_name: r.name })} /><MoneyLine label="value" value={prep} /></div>
                <div><Metric label="Orders" value={won} to={lk("q_won", { bd: r.bd_id, bd_name: r.name })} tone="green" /><MoneyLine label="value" value={wonV} tone="green" /></div>
                <div className="w-full"><MoneyLine label="Invoiced this month" value={tr?.sales_achieved} tone="green" /><Bar percent={p} pace={tr?.sales_pace} /></div>
              </Card>
            );
          })}
        </Group>
      ) : null}
    </div>
  );
}

SalesCards.propTypes = { dept: PropTypes.string };
