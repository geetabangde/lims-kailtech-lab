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
    "col-span-12 sm:col-span-6 md:col-span-4 xl:col-span-3 block rounded-lg border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:border-gray-300 hover:shadow dark:border-dark-600 dark:bg-dark-800";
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

  const cols = spec.type === "testing"
    ? [
        { key: "lrn", label: "LRN" },
        { key: "brn", label: "BRN" },
        ...(spec.scope === "dept" ? [{ key: "person", label: "Chemist" }] : []),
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

  return (
    <Modal title={spec.title} onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded border border-gray-300 px-2 py-1 dark:border-dark-500 dark:bg-dark-700" /></label>
        <label className="flex items-center gap-1">To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded border border-gray-300 px-2 py-1 dark:border-dark-500 dark:bg-dark-700" /></label>
        <span className="text-xs text-gray-500">Allotment date, current financial year{rows && rows.length >= 500 ? " (first 500 shown)" : ""}</span>
      </div>
      {rows === null ? <p className="py-6 text-center text-sm text-gray-500">Loading...</p> : <SimpleTable columns={cols} rows={rows} />}
    </Modal>
  );
}

function SampleCards({ type, cards, scope, open }) {
  if (!cards) return null;
  const isTest = type === "testing";
  const noun = isTest ? "samples" : "instruments";
  const defs = [
    { kind: "assigned", title: isTest ? "Assigned samples" : "Assigned instruments", tone: "indigo", hint: "This financial year" },
    { kind: "month", title: "This month", tone: "cyan", hint: `${noun} allotted this month` },
    { kind: "today", title: "Today", tone: "emerald", hint: `${noun} allotted today` },
    { kind: "under", title: isTest ? "Under testing" : "Under calibration", tone: "amber", hint: "Not yet completed" },
    { kind: "overdue", title: "Overdue", tone: "red", hint: "Past due date (current FY)" },
  ];
  return defs.map((d) => (
    <StatCard
      key={`${type}-${scope}-${d.kind}`}
      title={`${isTest ? "Testing" : "Calibration"} - ${d.title}`}
      value={cards[d.kind]}
      tone={d.tone}
      hint={d.hint}
      onClick={() => open({ type, kind: d.kind, scope, title: `${isTest ? "Testing" : "Calibration"} - ${d.title}${scope === "dept" ? " (department)" : ""}` })}
    />
  ));
}

function IndentCards({ indent, scope }) {
  if (!indent) return null;
  const who = scope === "dept" ? "Department indent" : "Indent raised by me";
  const href = "/dashboards/inventory/purchase-requisition";
  return (
    <>
      <StatCard title={`${who} - total`} value={indent.total} tone="cyan" href={href} hint="This financial year" />
      <StatCard title={`${who} - pending`} value={indent.pending} tone="amber" href={href} />
      <StatCard title={`${who} - completed`} value={indent.completed} tone="emerald" href={href} />
    </>
  );
}

export function InstrumentCards({ due, returns, title }) {
  const [view, setView] = useState(null);
  const dueRows = Array.isArray(due) ? due : [];
  const retRows = Array.isArray(returns) ? returns : null;
  return (
    <>
      <Section title={title || "Instruments"}>
        <StatCard title="Master instruments / equipment due in next 30 days" value={dueRows.length} tone="amber" hint="Includes overdue calibration" onClick={() => setView("due")} />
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

// Department pending e-signatures: shows whose signature is waiting. The Approve Signature page lists only the signed-in user's own.
function SignatureDetails({ onClose }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    axios
      .get("/dashboard/card-details", { params: { type: "esignature", scope: "dept" } })
      .then((r) => { if (live) setRows(r.data?.data || []); })
      .catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, []);
  return (
    <Modal title="Department - pending e-signatures" onClose={onClose}>
      <p className="mb-3 text-xs text-gray-500">Each person approves their own signatures on the Approve Signature page (current financial year).</p>
      {rows === null ? (
        <p className="py-6 text-center text-sm text-gray-500">Loading...</p>
      ) : (
        <SimpleTable
          columns={[
            { key: "lrn", label: "LRN" },
            { key: "brn", label: "BRN" },
            { key: "customer", label: "Customer" },
            { key: "product", label: "Product" },
            { key: "person", label: "Waiting for" },
            { key: "allotted", label: "Since", render: (r) => fmt(r.allotted) },
          ]}
          rows={rows}
        />
      )}
    </Modal>
  );
}

function ExistingCard({ title, value, href, tone, hint }) {
  return <StatCard title={title} value={value} href={href} tone={tone} hint={hint} />;
}

export function RoleDashboard({ data }) {
  const role = data?.role_dashboard || {};
  const [spec, setSpec] = useState(null);
  const [showSig, setShowSig] = useState(false);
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
            <StatCard title="Pending e-signature" value={dep.esignature} tone="indigo" hint="Department - click to see whose" onClick={() => setShowSig(true)} />
            <IndentCards indent={dep.indent} scope="dept" />
          </Section>
          <InstrumentCards title="Department Instruments" due={data?.instruments_due} returns={role.returns_dept} />
        </>
      )}
      {spec && <SampleDetails spec={spec} onClose={() => setSpec(null)} />}
      {showSig && <SignatureDetails onClose={() => setShowSig(false)} />}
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
