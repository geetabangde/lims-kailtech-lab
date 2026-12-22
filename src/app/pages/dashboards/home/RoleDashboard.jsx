// Dashboard Management (2026-12-03): role-wise home dashboard.
// staff = chemist / engineer, hod = Individual + Department tasks. Director / management reuse the classic page (see index.jsx).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "utils/axios";
import { NotificationTable } from "./NotificationTable";

const TONES = {
  indigo: "text-indigo-600",
  cyan: "text-cyan-600",
  amber: "text-amber-600",
  emerald: "text-emerald-600",
  red: "text-red-600",
};

export function StatCard({ title, value, hint, tone = "indigo", onClick, href }) {
  const body = (
    <>
      <div className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 line-clamp-2">{title}</div>
      <div className={`mt-3 text-3xl font-bold leading-none ${TONES[tone] || TONES.indigo}`}>{value ?? 0}</div>
      {hint ? <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">{hint}</div> : null}
    </>
  );
  const cls =
    "col-span-12 sm:col-span-6 xl:col-span-4 flex h-full flex-col rounded-lg border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:border-gray-300 hover:shadow dark:border-dark-600 dark:bg-dark-800";
  if (href) return <Link to={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} cursor-pointer`}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

function Section({ title, children }) {
  return (
    <div className="mb-8">
      <h2 className="mb-4 text-lg font-semibold text-gray-800 dark:text-gray-100">{title}</h2>
      <div className="grid grid-cols-12 gap-4">{children}</div>
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-4xl overflow-hidden rounded-lg bg-white shadow-xl dark:bg-dark-800" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-dark-600">
          <h3 className="text-base font-semibold text-gray-800 dark:text-gray-100">{title}</h3>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-700">Close</button>
        </div>
        <div className="max-h-[70vh] overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
}

const fmt = (v) => {
  if (!v || String(v).startsWith("0000")) return "-";
  const d = new Date(String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? String(v).slice(0, 10) : d.toLocaleDateString("en-GB");
};

export function SimpleTable({ columns, rows }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-gray-500">Nothing to show.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-dark-600">
          {columns.map((c) => <th key={c.key} className="px-2 py-2 font-semibold">{c.label}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-gray-100 dark:border-dark-700">
            {columns.map((c) => <td key={c.key} className="px-2 py-2">{c.render ? c.render(r) : r[c.key] ?? "-"}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Click on a sample card -> list (with from / to date filter).
function SampleDetails({ spec, onClose }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    setRows(null);
    axios
      .get("/dashboard/card-details", { params: { type: spec.type, kind: spec.kind, scope: spec.scope, from: from || undefined, to: to || undefined } })
      .then((r) => { if (live) setRows(r.data?.data || []); })
      .catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, [spec, from, to]);

  // 05-Dec-2026 (Rahul Pagare): chemists see the product (Coal, Cement ...) instead of the BRN, plus who allotted it.
  const cols = spec.type === "testing"
    ? [
        { key: "lrn", label: "LRN" },
        { key: "product", label: "Product" },
        ...(spec.scope === "dept" ? [{ key: "brn", label: "BRN" }, { key: "person", label: "Chemist" }] : []),
        { key: "allotted_by", label: "Allotted by" },
        { key: "allotted", label: "Allotted", render: (r) => fmt(r.allotted) },
        { key: "duedate", label: "Due date", render: (r) => fmt(r.duedate) },
      ]
    : [
        { key: "lrn", label: "LRN" },
        { key: "name", label: "Instrument" },
        { key: "idno", label: "ID No" },
        ...(spec.scope === "dept" ? [{ key: "person", label: "Engineer" }] : []),
        { key: "allotted", label: "Allotted", render: (r) => fmt(r.allotted) },
        { key: "duedate", label: "Due date", render: (r) => fmt(r.duedate) },
      ];

  const shown = Array.isArray(rows) && spec.filter === "ontrack" ? rows.filter((r) => !isOverdueRow(r)) : rows;
  const personWise = spec.scope === "dept" && Array.isArray(shown) && shown.length > 0
    ? Object.values(shown.reduce((acc, r) => {
        const k = r.person || "-";
        acc[k] = acc[k] || { person: k, total: 0, ontrack: 0, overdue: 0 };
        acc[k].total += 1;
        if (isOverdueRow(r)) acc[k].overdue += 1; else acc[k].ontrack += 1;
        return acc;
      }, {})).sort((a, b) => b.total - a.total)
    : null;

  return (
    <Modal title={spec.title} onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded border border-gray-300 px-2 py-1 dark:border-dark-500 dark:bg-dark-700" /></label>
        <label className="flex items-center gap-1">To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded border border-gray-300 px-2 py-1 dark:border-dark-500 dark:bg-dark-700" /></label>
        <span className="text-xs text-gray-500">Allotment date, current financial year{rows && rows.length >= 500 ? " (first 500 shown)" : ""}</span>
      </div>
      {personWise && (
        <div className="mb-4">
          <div className="mb-1 text-xs font-semibold uppercase text-gray-500">Person-wise</div>
          <SimpleTable
            columns={[
              { key: "person", label: spec.type === "testing" ? "Chemist" : "Engineer" },
              { key: "total", label: "Total" },
              ...(["under", "overdue"].includes(spec.kind) ? [{ key: "ontrack", label: "On track" }, { key: "overdue", label: "Overdue" }] : []),
            ]}
            rows={personWise}
          />
        </div>
      )}
      {spec.type === "testing" && Array.isArray(rows) && rows.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          <span className="text-gray-500">Allotted by:</span>
          {Object.entries(rows.reduce((acc, r) => { const k = r.allotted_by || "-"; acc[k] = (acc[k] || 0) + 1; return acc; }, {}))
            .sort((a, b) => b[1] - a[1])
            .map(([name, n]) => (
              <span key={name} className="rounded bg-gray-100 px-2 py-0.5 dark:bg-dark-600">{name}: <b>{n}</b></span>
            ))}
        </div>
      )}
      {rows === null ? <p className="py-6 text-center text-sm text-gray-500">Loading...</p> : <SimpleTable columns={cols} rows={shown} />}
    </Modal>
  );
}

// 05-Dec-2026: compact cards - one card holds the main number plus its sub-counts (each row clickable).
const todayIso = () => new Date().toISOString().slice(0, 10);
const isOverdueRow = (r) => {
  const d = String(r.duedate || "").slice(0, 10);
  return d > "2000-01-01" && d < todayIso();
};

export function CompactCard({ title, value, tone = "indigo", hint, onMain, href, rows = [] }) {
  const main = (
    <>
      <div className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">{title}</div>
      <div className={`mt-2 text-3xl font-bold leading-none ${TONES[tone] || TONES.indigo}`}>{value ?? 0}</div>
      {hint ? <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</div> : null}
    </>
  );
  const rowCls = "flex w-full items-center justify-between rounded px-2 py-1 text-sm hover:bg-gray-50 dark:hover:bg-dark-700";
  return (
    <div className="col-span-12 sm:col-span-6 xl:col-span-4 flex h-full flex-col rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-dark-600 dark:bg-dark-800">
      {href ? <Link to={href} className="block">{main}</Link> : onMain ? <button type="button" onClick={onMain} className="block w-full text-left">{main}</button> : main}
      <div className="mt-3 space-y-1 border-t border-gray-100 pt-2 dark:border-dark-600">
        {rows.map((r) => {
          const inner = (
            <>
              <span className="text-gray-600 dark:text-gray-300">{r.label}</span>
              <span className={`font-semibold ${TONES[r.tone] || "text-gray-800 dark:text-gray-100"}`}>{r.value ?? 0}</span>
            </>
          );
          if (r.href) return <Link key={r.label} to={r.href} className={rowCls}>{inner}</Link>;
          if (r.onClick) return <button key={r.label} type="button" onClick={r.onClick} className={rowCls}>{inner}</button>;
          return <div key={r.label} className={rowCls}>{inner}</div>;
        })}
      </div>
    </div>
  );
}

function SampleCards({ type, cards, scope, open }) {
  if (!cards) return null;
  const isTest = type === "testing";
  const word = isTest ? "Testing" : "Calibration";
  const dept = scope === "dept" ? " (department)" : "";
  const go = (kind, title, extra = {}) => () => open({ type, kind, scope, title: `${word} - ${title}${dept}`, ...extra });
  const under = Number(cards.under || 0);
  const overdue = Number(cards.overdue || 0);
  return (
    <>
      <CompactCard
        title={isTest ? "Total assigned samples" : "Total assigned instruments"}
        value={cards.assigned}
        tone="indigo"
        hint={`${word} - this financial year`}
        onMain={go("assigned", isTest ? "Total assigned samples" : "Total assigned instruments")}
        rows={[
          { label: "This month", value: cards.month, tone: "cyan", onClick: go("month", "Assigned this month") },
          { label: "Today", value: cards.today, tone: "emerald", onClick: go("today", "Assigned today") },
        ]}
      />
      <CompactCard
        title={isTest ? "Under testing" : "Under calibration"}
        value={under}
        tone="amber"
        hint={scope === "dept" ? "Not yet completed - click for person-wise" : "Not yet completed"}
        onMain={go("under", isTest ? "Under testing" : "Under calibration")}
        rows={[
          { label: "Within TAT (on track)", value: Math.max(under - overdue, 0), tone: "emerald", onClick: go("under", "Within TAT (on track)", { filter: "ontrack" }) },
          { label: "Overdue", value: overdue, tone: "red", onClick: go("overdue", "Overdue") },
        ]}
      />
    </>
  );
}

function IndentCards({ indent, scope }) {
  if (!indent) return null;
  const href = "/dashboards/inventory/purchase-requisition";
  return (
    <CompactCard
      title={scope === "dept" ? "Department indents" : "Total indents raised by me"}
      value={indent.total}
      tone="cyan"
      hint="This financial year"
      href={href}
      rows={[
        { label: "Pending", value: indent.pending, tone: "amber", href },
        { label: "Completed", value: indent.completed, tone: "emerald", href },
      ]}
    />
  );
}

export function InstrumentCards({ due, returns, title, showDue = true }) {
  const [view, setView] = useState(null);
  const dueRows = Array.isArray(due) ? due : [];
  const retRows = Array.isArray(returns) ? returns : null;
  return (
    <>
      <Section title={title || "Instruments"}>
        {showDue ? (
          <StatCard title="Master instruments / equipment due in next 30 days" value={dueRows.length} tone="amber" hint="Includes overdue calibration" onClick={() => setView("due")} />
        ) : null}
        {retRows ? (
          <StatCard title="Pending instruments to return" value={retRows.length} tone="red" hint={`${retRows.filter((r) => r.is_overdue).length} past expected return date`} onClick={() => setView("return")} />
        ) : null}
      </Section>
      {view === "due" && (
        <Modal title="Master instruments / equipment due in next 30 days" onClose={() => setView(null)}>
          <SimpleTable
            columns={[{ key: "name", label: "Instrument" }, { key: "idno", label: "ID No" }, { key: "formatted_due_date", label: "Due date" }, { key: "is_overdue", label: "Status", render: (r) => (r.is_overdue ? "Overdue" : "Due soon") }]}
            rows={dueRows}
          />
        </Modal>
      )}
      {view === "return" && (
        <Modal title="Pending instruments to return" onClose={() => setView(null)}>
          <SimpleTable
            columns={[{ key: "name", label: "Instrument" }, { key: "idno", label: "ID No" }, { key: "issued_to", label: "Issued to" }, { key: "formatted_due_date", label: "Expected return" }, { key: "is_overdue", label: "Status", render: (r) => (r.is_overdue ? "Overdue" : "Pending") }]}
            rows={retRows || []}
          />
        </Modal>
      )}
    </>
  );
}

function ExistingCard({ title, value, href, tone, hint }) {
  return <StatCard title={title} value={value} href={href} tone={tone} hint={hint} />;
}

export function RoleDashboard({ data }) {
  const role = data?.role_dashboard || {};
  const [spec, setSpec] = useState(null);
  const ind = role.individual || {};
  const dep = role.department || null;
  const dt = data?.department_tasks || {};
  const isHod = role.layout === "hod";

  return (
    <div className="w-full mt-6 px-4 sm:px-4">
      <Section title={isHod ? "Individual Tasks" : "My Tasks"}>
        <SampleCards type="testing" cards={ind.testing} scope="me" open={setSpec} />
        <SampleCards type="calibration" cards={ind.calibration} scope="me" open={setSpec} />
        <IndentCards indent={ind.indent} scope="me" />
        <ExistingCard title="Pending e-signature (mine)" value={data?.individual_tasks?.esignature?.pending ?? 0} href="/dashboards/approvals/approve-signature" tone="indigo" hint="Signatures waiting for you" />
      </Section>
      <InstrumentCards title={isHod ? "My Instruments" : "Instruments"} due={data?.instruments_due} returns={role.returns_me} />

      {isHod && dep && (
        <>
          <Section title="Department Tasks">
            {dt.pending_acceptance && <ExistingCard title="Pending acceptance" value={dt.pending_acceptance.samples} href="/dashboards/action-items/accept-sample" tone="emerald" />}
            {dt.pending_assignment && <ExistingCard title="Pending assignment" value={dt.pending_assignment.samples} href="/dashboards/action-items/assign-chemist" tone="amber" />}
            <SampleCards type="testing" cards={dep.testing} scope="dept" open={setSpec} />
            <SampleCards type="calibration" cards={dep.calibration} scope="dept" open={setSpec} />
            {dt.hod_review && <ExistingCard title="Pending for HOD review" value={dt.hod_review.reports} href="/dashboards/action-items/review-by-hod" tone="indigo" />}
            {dt.qa_review_hod && <ExistingCard title="Pending for QA review" value={dt.qa_review_hod.reports} href="/dashboards/action-items/review-by-qa" tone="red" />}
            <ExistingCard title="Pending for upload report" value={dep.upload_report} href="/dashboards/action-items/pending-upload-reports" tone="red" />
            <IndentCards indent={dep.indent} scope="dept" />
          </Section>
          <InstrumentCards title="Department Instruments" due={data?.instruments_due} returns={role.returns_dept} />
        </>
      )}
      {spec && <SampleDetails spec={spec} onClose={() => setSpec(null)} />}
    </div>
  );
}

// Dharmendra sir: the old tables become cards; a click opens the details.
export function DirectorCards({ data }) {
  const [view, setView] = useState(null);
  const due = Array.isArray(data?.report_chemist_due) ? data.report_chemist_due : [];
  const notes = Array.isArray(data?.notifications) ? data.notifications : [];
  return (
    <>
      <Section title="Reports and Notifications">
        <StatCard title="Report Chemist Due In 5 Days" value={due.length} tone="amber" hint="Interim / long term reports due" onClick={() => setView("due")} />
        <StatCard title="Notifications" value={notes.length} tone="indigo" hint="Click to see all" onClick={() => setView("notes")} />
      </Section>
      {view === "due" && (
        <Modal title="Report Chemist Due In 5 Days" onClose={() => setView(null)}>
          <SimpleTable
            columns={[
              { key: "lrn", label: "LRN" },
              { key: "parameter_name", label: "Parameter" },
              { key: "interim_yes", label: "Interim (yes)" },
              { key: "interim_no", label: "Interim (no)" },
              { key: "longterm", label: "Long term" },
            ]}
            rows={due}
          />
        </Modal>
      )}
      {view === "notes" && (
        <Modal title={`Notifications (${notes.length})`} onClose={() => setView(null)}>
          <div className="grid grid-cols-1">
            <NotificationTable data={notes} />
          </div>
        </Modal>
      )}
    </>
  );
}
