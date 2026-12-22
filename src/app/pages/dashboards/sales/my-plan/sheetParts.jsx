// 2026-12-01: My Monthly Plan in management's "Executive Monthly Plan" layout (Sushil sir, Dec 2026 sheet).
// Top cards (sales / payment / summary of sections), sections B-F as collapsible cards with search / filter / sort,
// about 10 rows then scroll, per-customer +/- breakdown (Plan / Last year or Last month / YTD by vertical), Daily Log.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import dayjs from "dayjs";
import axios from "utils/axios";
import { VERT, inr, inrBlank, vsum, zeroV, addV, plannedOf, pctOf, TONE, SHEET_SECTIONS, sheetTitles, paceTone } from "./sheetUtils";

const th = "px-2 py-1.5 text-left";
const td = "px-2 py-1";
const num = "whitespace-nowrap text-right tabular-nums";

function PlusBtn({ open, onClick, title, size = "h-5 w-5" }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={open ? "Close" : "Open"}
      onClick={onClick}
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded border text-sm font-bold leading-none",
        size,
        open ? "border-primary-600 bg-primary-600 text-white" : "border-primary-400 bg-white text-primary-700 hover:bg-primary-50 dark:bg-dark-800 dark:text-primary-300",
      )}
    >
      {open ? "−" : "+"}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- top cards
export function TopCards({ data, month, onJump, expected }) {
  const s = data.sheet || {};
  const ms = data.money.sales;
  const mp = data.money.payment;
  const sv = s.sales_v || { target: zeroV(), planned: zeroV(), achieved: zeroV() };
  const hasT = data.has_target;
  const vt = (k) => Number(sv.target?.[k]) || 0;
  const rowsA1 = [
    ["Target", hasT ? inr(ms.target) : "no target", VERT.map(([k]) => (vt(k) ? inr(vt(k)) : ""))],
    ["Planned", inr(ms.planned), VERT.map(([k]) => inr(sv.planned?.[k])), ""],
    ["Achieved", inr(ms.achieved), VERT.map(([k]) => inr(sv.achieved?.[k])), ""],
    // 07-Dec-2026 (user): Achieved % = progress - achieved / target when a target is set, else achieved / planned
    // (was the share of total billing per type, which the label did not convey)
    ["Achieved %", pctOf(ms.achieved, hasT && Number(ms.target) ? ms.target : ms.planned), VERT.map(([k]) => pctOf(sv.achieved?.[k], vt(k) || sv.planned?.[k])), ""],
    ["Gap: target - planned", hasT ? inr(ms.target - ms.planned) : "", VERT.map(([k]) => (vt(k) ? inr(vt(k) - (Number(sv.planned?.[k]) || 0)) : "")), ""],
    ["Gap: target - achieved", hasT ? inr(ms.target - ms.achieved) : "", VERT.map(([k]) => (vt(k) ? inr(vt(k) - (Number(sv.achieved?.[k]) || 0)) : "")), ""],
    ["Unplanned billing", inr(s.unplanned), ["", "", ""], ""],
  ];
  // red = behind pace, green = on pace / ahead (rows Achieved, Achieved %, Gap: target - achieved; per type only when that type has a target)
  const paceRows = { Achieved: true, "Achieved %": true, "Gap: target - achieved": true };
  const salesTone = hasT ? paceTone(ms.percent, expected) : "";
  const payTone = Number(mp.target) ? paceTone(mp.percent, expected) : "";
  const vTone = (k) => (vt(k) ? paceTone(((Number(sv.achieved?.[k]) || 0) / vt(k)) * 100, expected) : "");
  const T = sheetTitles(month);
  const sec = s.sections || {};
  const sumRows = ["B", "C", "D", "UT", "UC", "E", ...(sec.O?.rows ? ["O"] : [])].map((x) => {
    const v = sec[x] || { planned: 0, achieved: 0, rows: 0 };
    return [x, x === "O" ? "Other planned sales" : T[x].replace(/ \(done.*\)$/, ""), v];
  });
  return (
    <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-5">
      <div className="space-y-4 xl:col-span-3">
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800">
        <table className="w-full text-sm">
          <thead>
            <tr className={TONE.head}>
              <th className={clsx(th, "text-sm")}>Sales - target vs planning</th>
              <th className={clsx(th, "text-right")}>Total</th>
              {VERT.map(([k, l]) => (
                <th key={k} className={clsx(th, "text-right")}>
                  {l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsA1.map(([label, total, vs]) => (
              <tr key={label} className="border-t border-gray-100 dark:border-dark-600">
                <td className={clsx(td, TONE.sub, "font-semibold")}>{label}</td>
                <td className={clsx(td, num, "font-semibold", paceRows[label] && salesTone)}>{total}</td>
                {vs.map((v, i) => (
                  <td key={i} className={clsx(td, num, paceRows[label] && label !== "Achieved %" && vTone(VERT[i][0]))}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800">
          <table className="w-full text-sm">
            <thead>
              <tr className={TONE.head}>
                <th className={th}>Summary of sections</th>
                <th className={clsx(th, "text-right")}>Planned Total</th>
                <th className={clsx(th, "text-right")}>Achieved</th>
                <th className={clsx(th, "text-right")}>Achieved %</th>
                <th className={clsx(th, "text-right")}>Gap</th>
              </tr>
            </thead>
            <tbody>
              {sumRows.map(([x, label, v]) => (
                <tr key={x} className="cursor-pointer border-t border-gray-100 hover:bg-primary-50 dark:border-dark-600 dark:hover:bg-dark-700" onClick={() => onJump(x)} title="Open this section">
                  <td className={clsx(td, TONE.sub, "font-semibold text-primary-700 dark:text-primary-300")}>{label}</td>
                  <td className={clsx(td, num)}>{inr(v.planned)}</td>
                  <td className={clsx(td, num)}>{inr(v.achieved)}</td>
                  <td className={clsx(td, num)}>{pctOf(v.achieved, v.planned)}</td>
                  <td className={clsx(td, num)}>{inr((Number(v.planned) || 0) - (Number(v.achieved) || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="space-y-4 xl:col-span-2">
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800">
          <table className="w-full text-sm">
            <thead>
              <tr className={TONE.head}>
                <th className={th}>Payment collection - target vs planning</th>
                <th className={clsx(th, "text-right")}>Total</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Target", hasT ? inr(mp.target) : "no target"],
                ["Planned", inr(mp.planned)],
                ["Achieved", inr(mp.achieved)],
                ["Achieved %", pctOf(mp.achieved, mp.target)],
                ["Gap: target - planned", hasT ? inr(mp.target - mp.planned) : ""],
              ].map(([l, v]) => (
                <tr key={l} className="border-t border-gray-100 dark:border-dark-600">
                  <td className={clsx(td, TONE.sub, "font-semibold")}>{l}</td>
                  <td className={clsx(td, num, "font-semibold", (l === "Achieved" || l === "Achieved %") && payTone)}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- section shell
export function SectionCard({ id, title, note, count, open, onToggle, totals, actions, children }) {
  return (
    <div id={id} className="mb-4 scroll-mt-20 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-dark-500 dark:bg-dark-800">
      <div className={clsx(TONE.head, "flex flex-wrap items-center gap-2 px-3 py-2")}>
        <PlusBtn open={open} onClick={onToggle} size="h-6 w-6" title={open ? "Close this section" : "Open this section (customer rows)"} />
        <button type="button" onClick={onToggle} className="text-left text-sm font-semibold">
          {title}
        </button>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
          {count} customer{count === 1 ? "" : "s"}
        </span>
        {note && <span className="text-[11px] text-white/70">{note}</span>}
        <span className="ml-auto flex flex-wrap gap-2">{actions}</span>
      </div>
      {totals}
      {open && children}
    </div>
  );
}

function Toolbar({ q, setQ, filter, setFilter, filters, sort, setSort, sorts, shown, total }) {
  const inp = "h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs dark:border-dark-500 dark:bg-dark-800";
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2 dark:border-dark-500 dark:bg-dark-700">
      <input className={clsx(inp, "w-56")} placeholder="Search customer..." value={q} onChange={(e) => setQ(e.target.value)} />
      <label className="text-xs text-gray-600 dark:text-dark-200">
        Filter{" "}
        <select className={inp} value={filter} onChange={(e) => setFilter(e.target.value)}>
          {filters.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-gray-600 dark:text-dark-200">
        Sort{" "}
        <select className={inp} value={sort} onChange={(e) => setSort(e.target.value)}>
          {sorts.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <span className="ml-auto text-[11px] text-gray-500">
        Showing {shown} of {total}
      </span>
    </div>
  );
}

function NumInput({ value, onCommit, disabled, className, force, "aria-label": ariaLabel }) {
  const [v, setV] = useState(Number(value) ? String(Number(value)) : "");
  useEffect(() => setV(Number(value) ? String(Number(value)) : ""), [value]);
  return (
    <input
      type="number"
      min="0"
      placeholder="0"
      aria-label={ariaLabel}
      disabled={disabled}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => (force || (Number(v) || 0) !== (Number(value) || 0)) && onCommit(Number(v) || 0)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={clsx("h-7 w-full min-w-0 rounded border border-amber-300 bg-white px-1.5 text-right text-xs dark:border-dark-500 dark:bg-dark-800", className)}
    />
  );
}

function TextCell({ value, onCommit, className }) {
  const [v, setV] = useState(value || "");
  useEffect(() => setV(value || ""), [value]);
  return <input value={v} maxLength={500} placeholder="Remarks" onChange={(e) => setV(e.target.value)} onBlur={() => v !== (value || "") && onCommit(v)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className={className} />;
}

// ---------------------------------------------------------------------------------------------- B / C / D / E (Additional planning) / U (Previous unbilled) / Other
// 2026-12-02 (lab round 4): no Status column and no Add row / Fill buttons in B, C, D and U; the + detail rows line up under the
// Testing / Calibration / Environment columns; E "Additional planning" has Category New / Existing (Existing = customer from the master).
const CATEGORIES = ["New", "Existing"];

function CustomerSearch({ value, onPick, onType }) {
  const [q, setQ] = useState(value || "");
  const [opts, setOpts] = useState([]);
  const [open, setOpen] = useState(false);
  const t = useRef(null);
  const search = (text) => {
    setQ(text);
    onType?.(text);
    clearTimeout(t.current);
    if (text.trim().length < 2) return setOpts([]);
    t.current = setTimeout(async () => {
      try {
        const res = await axios.get("/sales-target/customers", { params: { q: text } });
        setOpts(res.data?.data || []);
        setOpen(true);
      } catch {
        setOpts([]);
      }
    }, 300);
  };
  return (
    <div className="relative">
      <input
        className="h-7 w-full min-w-[170px] rounded border border-gray-300 bg-white px-1.5 text-xs dark:border-dark-500 dark:bg-dark-800"
        placeholder="Type 2+ letters, pick the customer from the master"
        value={q}
        onChange={(e) => search(e.target.value)}
        onFocus={() => opts.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
      />
      {open && opts.length > 0 && (
        <div className="absolute z-30 mt-1 max-h-52 w-72 overflow-auto rounded-lg border border-gray-200 bg-white text-xs shadow-lg dark:border-dark-500 dark:bg-dark-700">
          {opts.map((o) => (
            <div
              key={o.id}
              className="cursor-pointer px-2 py-1.5 hover:bg-primary-50 dark:hover:bg-dark-600"
              onMouseDown={() => {
                setQ(o.name);
                setOpen(false);
                onPick({ customer_id: o.id, customer_name: o.name });
              }}
            >
              {o.name}
              {o.city ? <span className="text-gray-400"> - {o.city}</span> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// + detail of one customer, drawn INSIDE the section table so the numbers sit under the Testing / Calibration / Environment / Total columns
function BreakdownRows({ r, letter, lead, ncols, showYtd }) {
  const cfg = SHEET_SECTIONS[letter];
  const blue = cfg.blueKey ? r.hist?.[cfg.blueKey] || zeroV() : null;
  const lines = [
    ...(blue ? [[cfg.blueLabel, blue, TONE.blue]] : []),
    ...(showYtd ? [["YTD (1 Apr to date)", r.hist?.ytd || zeroV(), TONE.green]] : []),
    ["Actual this month", r.hist?.actual || zeroV(), TONE.blue],
  ];
  const rest = Math.max(0, ncols - lead - VERT.length - 1);
  return lines.map(([label, v, tone]) => (
    <tr key={label} className="bg-primary-50/40 dark:bg-dark-700/60">
      <td colSpan={lead} className={clsx(td, "text-right text-[11px] font-semibold text-gray-600 dark:text-dark-200")}>
        {label}
      </td>
      {VERT.map(([k]) => (
        <td key={k} className={clsx(td, num, tone)}>
          {inr(v[k])}
        </td>
      ))}
      <td className={clsx(td, num, tone, "font-semibold")}>{inr(vsum(v))}</td>
      {rest > 0 && <td colSpan={rest} />}
    </tr>
  ));
}

export function CustSection({ letter, title, rows, edit, openRow, setOpenRow, open, onToggle, onSaveSplit, onSaveRow, onCreate }) {
  const cfg = SHEET_SECTIONS[letter];
  const blueKey = cfg.blueKey;
  const showYtd = letter !== "E";
  const isE = letter === "E";
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState(letter === "B" || letter === "C" ? "due" : blueKey ? "blue" : "name");
  const [adding, setAdding] = useState(false);
  const blankDraft = { name: "", customer_id: null, category: "New", testing: "", calibration: "", environment: "", remarks: "" };
  const [draft, setDraft] = useState(blankDraft);
  const draftTotal = VERT.reduce((t, [k]) => t + (Number(draft[k]) || 0), 0);
  const createRow = async () => {
    if (!draft.name.trim()) return;
    const ok = await onCreate({
      customer_id: draft.category === "Existing" ? draft.customer_id : null,
      customer_name: draft.name.trim(),
      item_status: draft.category,
      remarks: draft.remarks,
      planned_split: Object.fromEntries(VERT.map(([k]) => [k, Number(draft[k]) || 0])),
    });
    if (ok) {
      setAdding(false);
      setDraft(blankDraft);
    }
  };
  const blueOf = (r) => (blueKey ? vsum(r.hist?.[blueKey]) : 0);
  const ytdOf = (r) => vsum(r.hist?.ytd);
  const catOf = (r) => (r.item_status === "Existing" ? "Existing" : "New");
  const list = useMemo(() => {
    let l = rows;
    if (q.trim()) l = l.filter((r) => String(r.customer_name || "").toLowerCase().includes(q.trim().toLowerCase()));
    if (filter === "planned") l = l.filter((r) => Number(r.amount) > 0);
    if (filter === "notplanned") l = l.filter((r) => !(Number(r.amount) > 0));
    if (filter === "actual") l = l.filter((r) => Number(r.actual) > 0);
    if (filter.startsWith("cat:")) l = l.filter((r) => catOf(r) === filter.slice(4));
    const by = {
      name: (a, b) => String(a.customer_name).localeCompare(String(b.customer_name)),
      plan: (a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0),
      blue: (a, b) => blueOf(b) - blueOf(a),
      ytd: (a, b) => ytdOf(b) - ytdOf(a),
      actual: (a, b) => (Number(b.actual) || 0) - (Number(a.actual) || 0),
      due: (a, b) => String(a.next_due_date || "9").localeCompare(String(b.next_due_date || "9")),
    }[sort];
    return by ? [...l].sort(by) : l;
  }, [rows, q, filter, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  // section total (as the sheet: Last year / Planned / YTD by vertical, Actual this month)
  const tot = useMemo(() => {
    let blue = zeroV();
    let ytd = zeroV();
    let plan = zeroV();
    let planTotal = 0;
    let actual = 0;
    rows.forEach((r) => {
      if (blueKey) blue = addV(blue, r.hist?.[blueKey]);
      ytd = addV(ytd, r.hist?.ytd);
      const p = plannedOf(r);
      if (p) plan = addV(plan, p);
      planTotal += Number(r.amount) || 0;
      actual += Number(r.actual) || 0;
    });
    return { blue, ytd, plan, planTotal, actual };
  }, [rows, blueKey]);

  const totLines = [
    ...(blueKey ? [[cfg.blueLabel, tot.blue, vsum(tot.blue), TONE.blue]] : []),
    ["Planned", tot.plan, tot.planTotal, TONE.yellow],
    ...(showYtd ? [["YTD", tot.ytd, vsum(tot.ytd), TONE.green]] : []),
  ];
  const totals = (
    <div className="overflow-x-auto border-b border-gray-200 dark:border-dark-500">
      <table className="w-full text-xs">
        <thead className="bg-gray-100 text-[11px] uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
          <tr>
            <th className={th}>Section total</th>
            {VERT.map(([k, l]) => (
              <th key={k} className={clsx(th, "text-right")}>
                {l}
              </th>
            ))}
            <th className={clsx(th, "text-right")}>Total</th>
            <th className={clsx(th, "text-right")}>Actual this month (LIMS)</th>
          </tr>
        </thead>
        <tbody>
          {totLines.map(([l, v, t, tone], i) => (
            <tr key={l} className="border-t border-gray-100 dark:border-dark-600">
              <td className={clsx(td, "font-semibold")}>{l}</td>
              {VERT.map(([k]) => (
                <td key={k} className={clsx(td, num, tone)}>
                  {inr(v[k])}
                </td>
              ))}
              <td className={clsx(td, num, tone, "font-semibold")}>{inr(t)}</td>
              <td className={clsx(td, num, TONE.blue, "font-semibold")}>{l === "Planned" || (i === 0 && !blueKey) ? inr(tot.actual) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const filters = [
    ["all", "All"],
    ["planned", "Planned"],
    ["notplanned", "Not planned yet"],
    ["actual", "Billed this month"],
    ...(isE ? CATEGORIES.map((s) => [`cat:${s}`, `Category: ${s}`]) : []),
  ];
  const sorts = [
    ...(letter === "B" || letter === "C" ? [["due", "Due date"]] : []),
    ["name", "Customer A-Z"],
    ["plan", "Plan (high first)"],
    ...(blueKey ? [["blue", `${cfg.blueLabel} (high first)`]] : []),
    ...(showYtd ? [["ytd", "YTD (high first)"]] : []),
    ["actual", "Actual (high first)"],
  ];
  const dueCol = letter === "B" || letter === "C";
  // columns before the Testing column: + button, customer, [due date], [category]
  const lead = 2 + (dueCol ? 1 : 0) + (isE ? 1 : 0);
  const ncols = lead + VERT.length + 1 + (blueKey ? 1 : 0) + (showYtd ? 1 : 0) + 2;
  const inpTxt = "h-7 w-full min-w-0 rounded border border-gray-300 bg-white px-1.5 text-xs dark:border-dark-500 dark:bg-dark-800";
  const selCls = "h-7 rounded border border-gray-300 bg-white px-1 text-xs dark:border-dark-500 dark:bg-dark-800";

  return (
    <SectionCard
      id={`sheet-sec-${letter}`}
      title={title}
      count={rows.length}
      open={open}
      onToggle={onToggle}
      note={dueCol ? "from Lead Management due dates" : letter === "D" ? "customers billed last month" : ""}
      totals={totals}
      actions={
        edit &&
        isE && (
          <button onClick={() => setAdding(true)} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1F3864] hover:bg-gray-100">
            + Add row
          </button>
        )
      }
    >
      <Toolbar q={q} setQ={setQ} filter={filter} setFilter={setFilter} filters={filters} sort={sort} setSort={setSort} sorts={sorts} shown={list.length} total={rows.length} />
      <div className="max-h-[470px] overflow-auto">
        <table className="w-full table-fixed text-xs">
          <colgroup>
            <col style={{ width: 36 }} />
            <col />
            {dueCol && <col style={{ width: 92 }} />}
            {isE && <col style={{ width: 96 }} />}
            {VERT.map(([k]) => (
              <col key={k} style={{ width: 92 }} />
            ))}
            <col style={{ width: 100 }} />
            {blueKey && <col style={{ width: 100 }} />}
            {showYtd && <col style={{ width: 100 }} />}
            <col style={{ width: 100 }} />
            <col style={{ width: "22%" }} />
          </colgroup>
          <thead className="sticky top-0 z-10 bg-gray-200 text-[11px] uppercase text-gray-700 dark:bg-dark-700 dark:text-dark-100">
            <tr>
              <th className={clsx(th, "w-8")} />
              <th className={th}>Customer</th>
              {dueCol && <th className={th}>Due date</th>}
              {isE && <th className={th}>Category</th>}
              {VERT.map(([k, l]) => (
                <th key={k} className={clsx(th, "text-right")}>
                  {l}
                </th>
              ))}
              <th className={clsx(th, "text-right")}>Plan (total)</th>
              {blueKey && <th className={clsx(th, "text-right")}>{cfg.blueLabel}</th>}
              {showYtd && <th className={clsx(th, "text-right")}>YTD</th>}
              <th className={clsx(th, "text-right")}>Actual this month</th>
              <th className={th}>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {adding && isE && (
              <tr className="border-t border-gray-100 bg-amber-50/60 dark:border-dark-600">
                <td className={td} />
                <td className={td}>
                  {draft.category === "Existing" ? (
                    <CustomerSearch value={draft.name} onType={(v) => setDraft((d) => ({ ...d, name: v, customer_id: null }))} onPick={(c) => setDraft((d) => ({ ...d, name: c.customer_name, customer_id: c.customer_id }))} />
                  ) : (
                    <input autoFocus placeholder="New customer / prospect name" className={inpTxt} value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
                  )}
                  {draft.category === "Existing" && !draft.customer_id && draft.name.trim() && <div className="mt-0.5 text-[10px] text-amber-700">Pick the customer from the list</div>}
                </td>
                <td className={td}>
                  <select className={selCls} value={draft.category} onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value, name: "", customer_id: null }))}>
                    {CATEGORIES.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </td>
                {VERT.map(([k, l]) => (
                  <td key={k} className={clsx(td, num, TONE.yellow)}>
                    <input type="number" min="0" placeholder="0" aria-label={`Plan ${l}`} value={draft[k]} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} className="h-7 w-full min-w-0 rounded border border-amber-300 bg-white px-1.5 text-right text-xs dark:border-dark-500 dark:bg-dark-800" />
                  </td>
                ))}
                <td className={clsx(td, num, TONE.yellow, "font-semibold")}>{inr(draftTotal)}</td>
                <td className={td} />
                <td className={td}>
                  <input placeholder="Remarks" className={inpTxt} value={draft.remarks} onChange={(e) => setDraft((d) => ({ ...d, remarks: e.target.value }))} />
                  <div className="mt-1 flex gap-2">
                    <button onClick={createRow} disabled={!draft.name.trim() || (draft.category === "Existing" && !draft.customer_id)} className="rounded bg-primary-600 px-2 py-0.5 text-[11px] font-semibold text-white disabled:opacity-40">
                      Save
                    </button>
                    <button onClick={() => { setAdding(false); setDraft(blankDraft); }} className="rounded border border-gray-300 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                      Cancel
                    </button>
                  </div>
                </td>
              </tr>
            )}
            {list.length === 0 && !adding ? (
              <tr>
                <td colSpan={ncols} className="px-3 py-4 text-center text-gray-400">
                  {rows.length ? "No customer matches the search / filter." : "No rows yet."}
                </td>
              </tr>
            ) : (
              list.map((r) => {
                const isOpen = openRow === r.id;
                const p = plannedOf(r);
                const totalOnly = Number(r.amount) > 0 && !p; // old single total (saved before the split): shown, and any entry in the cells replaces it
                return (
                  <Fragment key={r.id}>
                    <tr className={clsx("border-t border-gray-100 dark:border-dark-600", isOpen && "bg-primary-50/60 dark:bg-dark-700")}>
                      <td className={td}>
                        <PlusBtn open={isOpen} onClick={() => setOpenRow(isOpen ? null : r.id)} title="History by Testing, Calibration, Environment" />
                      </td>
                      <td className={clsx(td, "font-medium")}>
                        {r.customer_name}
                        {r.source === "auto" && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] font-semibold text-sky-700">auto</span>}
                        {r.contact_person ? <div className="text-[10px] text-gray-400">{r.contact_person}</div> : null}
                      </td>
                      {dueCol && <td className={clsx(td, "whitespace-nowrap")}>{r.next_due_date ? dayjs(r.next_due_date).format("DD/MM/YYYY") : ""}</td>}
                      {isE && (
                        <td className={td}>
                          {edit ? (
                            <select className={selCls} value={catOf(r)} onChange={(e) => onSaveRow(r, { item_status: e.target.value })}>
                              {CATEGORIES.map((o) => (
                                <option key={o}>{o}</option>
                              ))}
                            </select>
                          ) : (
                            catOf(r)
                          )}
                        </td>
                      )}
                      {VERT.map(([k, l]) => (
                        <td key={k} className={clsx(td, num, TONE.yellow)}>
                          {edit ? (
                            <NumInput force={totalOnly} aria-label={`Plan ${l}`} value={p?.[k]} onCommit={(v) => onSaveSplit(r, { ...Object.fromEntries(VERT.map(([kk]) => [kk, Number(p?.[kk]) || 0])), [k]: v })} />
                          ) : (
                            inrBlank(p?.[k])
                          )}
                        </td>
                      ))}
                      <td className={clsx(td, num, TONE.yellow, "font-semibold")}>
                        {inrBlank(r.amount)}
                        {totalOnly && <span className="ml-1 rounded bg-white px-1 text-[9px] font-normal text-gray-500">total only</span>}
                      </td>
                      {blueKey && <td className={clsx(td, num, TONE.blue)}>{inrBlank(blueOf(r))}</td>}
                      {showYtd && <td className={clsx(td, num, TONE.green)}>{inrBlank(ytdOf(r))}</td>}
                      <td className={clsx(td, num, TONE.blue)}>
                        {inrBlank(r.actual)}
                        {Number(r.actual_manual) === 1 && <span className="ml-1 rounded bg-amber-100 px-1 text-[9px] font-semibold text-amber-700">manual</span>}
                      </td>
                      <td className={clsx(td, "text-gray-600")} title={r.remarks || ""}>
                        {edit ? <TextCell value={r.remarks} onCommit={(v) => onSaveRow(r, { remarks: v })} className={inpTxt} /> : r.remarks}
                      </td>
                    </tr>
                    {isOpen && <BreakdownRows r={r} letter={letter} lead={lead} ncols={ncols} showYtd={showYtd} />}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------------------------- F: payment
export function PaymentSection({ title, rows, edit, open, onToggle, onSaveAmount, onSaveRow }) {
  const inpTxt = "h-7 w-full min-w-0 rounded border border-gray-300 bg-white px-1.5 text-xs dark:border-dark-500 dark:bg-dark-800";
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("out");
  const out = (r) => Number(r.ref_amount) || 0;
  const list = useMemo(() => {
    let l = rows;
    if (q.trim()) l = l.filter((r) => String(r.customer_name || "").toLowerCase().includes(q.trim().toLowerCase()));
    const age = (r) => (r.age_days === null || r.age_days === undefined ? -1 : Number(r.age_days));
    const f = {
      a30: (r) => age(r) >= 0 && age(r) <= 30,
      a90: (r) => age(r) > 30 && age(r) <= 90,
      a180: (r) => age(r) > 90 && age(r) <= 180,
      aold: (r) => age(r) > 180,
      planned: (r) => Number(r.amount) > 0,
      notplanned: (r) => !(Number(r.amount) > 0),
      received: (r) => Number(r.actual) > 0,
    }[filter];
    if (f) l = l.filter(f);
    const by = {
      out: (a, b) => out(b) - out(a),
      age: (a, b) => (Number(b.age_days) || 0) - (Number(a.age_days) || 0),
      plan: (a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0),
      ach: (a, b) => (Number(b.actual) || 0) - (Number(a.actual) || 0),
      name: (a, b) => String(a.customer_name).localeCompare(String(b.customer_name)),
    }[sort];
    return [...l].sort(by);
  }, [rows, q, filter, sort]);
  const totOut = rows.reduce((t, r) => t + out(r), 0);
  const totPlan = rows.reduce((t, r) => t + (Number(r.amount) || 0), 0);
  const totAch = rows.reduce((t, r) => t + (Number(r.actual) || 0), 0);
  const totals = (
    <div className="overflow-x-auto border-b border-gray-200 dark:border-dark-500">
      <table className="w-full text-xs">
        <thead className="bg-gray-100 text-[11px] uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
          <tr>
            <th className={th}>Section total</th>
            <th className={clsx(th, "text-right")}>Total outstanding</th>
            <th className={clsx(th, "text-right")}>Plan to collect</th>
            <th className={clsx(th, "text-right")}>Achieved</th>
            <th className={clsx(th, "text-right")}>Over 90 days</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={clsx(td, "font-semibold")}>All customers</td>
            <td className={clsx(td, num, TONE.blue, "font-semibold")}>{inr(totOut)}</td>
            <td className={clsx(td, num, TONE.yellow, "font-semibold")}>{inr(totPlan)}</td>
            <td className={clsx(td, num, TONE.blue, "font-semibold")}>{inr(totAch)}</td>
            <td className={clsx(td, num, TONE.blue)}>{inr(rows.filter((r) => Number(r.age_days) > 90).reduce((t, r) => t + out(r), 0))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
  return (
    <SectionCard
      id="sheet-sec-F"
      title={title}
      count={rows.length}
      open={open}
      onToggle={onToggle}
      note="outstanding from Complete Ledger"
      totals={totals}
    >
      <Toolbar
        q={q}
        setQ={setQ}
        filter={filter}
        setFilter={setFilter}
        filters={[
          ["all", "All"],
          ["a30", "Age 0-30 days"],
          ["a90", "Age 31-90 days"],
          ["a180", "Age 91-180 days"],
          ["aold", "Age over 180 days"],
          ["planned", "Plan entered"],
          ["notplanned", "No plan yet"],
          ["received", "Received this month"],
        ]}
        sort={sort}
        setSort={setSort}
        sorts={[
          ["out", "Outstanding (high first)"],
          ["age", "Age (oldest first)"],
          ["plan", "Plan to collect (high first)"],
          ["ach", "Achieved (high first)"],
          ["name", "Customer A-Z"],
        ]}
        shown={list.length}
        total={rows.length}
      />
      <div className="max-h-[470px] overflow-auto">
        <table className="w-full table-fixed text-xs">
          <colgroup>
            <col />
            <col style={{ width: 110 }} />
            <col style={{ width: 104 }} />
            <col style={{ width: 64 }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 104 }} />
            <col style={{ width: 110 }} />
            <col style={{ width: 130 }} />
            <col style={{ width: "20%" }} />
          </colgroup>
          <thead className="sticky top-0 z-10 bg-gray-200 text-[11px] uppercase text-gray-700 dark:bg-dark-700 dark:text-dark-100">
            <tr>
              <th className={th}>Customer</th>
              <th className={clsx(th, "text-right")}>Total outstanding</th>
              <th className={th}>Pending since (invoice date)</th>
              <th className={clsx(th, "text-right")}>Age in days</th>
              <th className={clsx(th, "text-right")}>Plan to collect</th>
              <th className={clsx(th, "text-right")}>Achieved</th>
              <th className={clsx(th, "text-right")}>Balance after collection</th>
              <th className={th}>Invoice nos</th>
              <th className={th}>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-4 text-center text-gray-400">
                  {rows.length ? "No customer matches the search / filter." : "No rows yet."}
                </td>
              </tr>
            ) : (
              list.map((r) => (
                <tr key={r.id} className="border-t border-gray-100 dark:border-dark-600">
                  <td className={clsx(td, "font-medium")}>
                    {r.customer_name}
                    {r.source === "auto" && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] font-semibold text-sky-700">auto</span>}
                  </td>
                  <td className={clsx(td, num, TONE.blue, "font-semibold")}>{inr(out(r))}</td>
                  <td className={clsx(td, "whitespace-nowrap", TONE.blue)}>{r.pending_since ? dayjs(r.pending_since).format("DD/MM/YYYY") : ""}</td>
                  <td className={clsx(td, num, TONE.blue, Number(r.age_days) > 90 && "font-semibold text-red-600")}>{r.age_days ?? ""}</td>
                  <td className={clsx(td, num, TONE.yellow)}>
                    {edit ? (
                      <span className="inline-flex items-center gap-1">
                        <NumInput aria-label="Plan to collect" value={r.amount} onCommit={(v) => onSaveAmount(r, v)} />
                        {out(r) > 0 && Number(r.amount) !== out(r) && (
                          <button type="button" title="Plan to collect the full outstanding" onClick={() => onSaveAmount(r, out(r))} className="rounded bg-gray-100 px-1 py-0.5 text-[10px] font-semibold text-primary-700 hover:bg-primary-50 dark:bg-dark-600">
                            Full
                          </button>
                        )}
                      </span>
                    ) : (
                      inrBlank(r.amount)
                    )}
                  </td>
                  <td className={clsx(td, num, TONE.blue)}>
                    {inrBlank(r.actual)}
                    {Number(r.actual_manual) === 1 && <span className="ml-1 rounded bg-amber-100 px-1 text-[9px] font-semibold text-amber-700">manual</span>}
                  </td>
                  <td className={clsx(td, num, TONE.blue)}>{inr(Math.max(0, out(r) - (Number(r.actual) || 0)))}</td>
                  <td className={clsx(td, "max-w-[160px] truncate")} title={r.invoice_no || ""}>
                    {r.invoice_no}
                  </td>
                  <td className={clsx(td, "text-gray-600")} title={r.remarks || ""}>
                    {edit ? <TextCell value={r.remarks} onCommit={(v) => onSaveRow(r, { remarks: v })} className={inpTxt} /> : r.remarks}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------------------------- E: Previous unbilled customers (Testing / Calibration)
// 2026-12-02 (round 5): two sub-tables with their own + buttons, one Plan field per customer, no Environment. The unbilled value is the booked
// value: Testing = the item's Total Price entered at TRF sample entry, Calibration = the booked inward value shared over its unbilled items.
function UnbilledSub({ id, title, rows, open, onToggle, edit, onSaveAmount, onSaveRow }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("value");
  const list = useMemo(() => {
    let l = rows;
    if (q.trim()) l = l.filter((r) => String(r.customer_name || "").toLowerCase().includes(q.trim().toLowerCase()));
    if (filter === "planned") l = l.filter((r) => Number(r.amount) > 0);
    if (filter === "notplanned") l = l.filter((r) => !(Number(r.amount) > 0));
    if (filter === "actual") l = l.filter((r) => Number(r.actual) > 0);
    const by = {
      value: (a, b) => (Number(b.ref_amount) || 0) - (Number(a.ref_amount) || 0),
      name: (a, b) => String(a.customer_name).localeCompare(String(b.customer_name)),
      plan: (a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0),
      actual: (a, b) => (Number(b.actual) || 0) - (Number(a.actual) || 0),
    }[sort];
    return [...l].sort(by);
  }, [rows, q, filter, sort]);
  const sum = (k) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  const inpTxt = "h-7 w-full min-w-0 rounded border border-gray-300 bg-white px-1.5 text-xs dark:border-dark-500 dark:bg-dark-800";
  return (
    <div id={id} className="scroll-mt-20 border-t border-gray-200 dark:border-dark-500">
      <div className="flex flex-wrap items-center gap-2 bg-[#2F5597] px-3 py-2 text-white">
        <PlusBtn open={open} onClick={onToggle} title={open ? "Close" : "Open the customers"} />
        <button type="button" onClick={onToggle} className="text-left text-sm font-semibold">
          {title}
        </button>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
          {rows.length} customer{rows.length === 1 ? "" : "s"}
        </span>
        <span className="ml-auto text-[11px] text-white/85">
          Unbilled {inr(sum("ref_amount"))} · Planned {inr(sum("amount"))} · Actual {inr(sum("actual"))}
        </span>
      </div>
      {open && (
        <>
          <Toolbar
            q={q}
            setQ={setQ}
            filter={filter}
            setFilter={setFilter}
            filters={[
              ["all", "All"],
              ["planned", "Planned"],
              ["notplanned", "Not planned yet"],
              ["actual", "Billed this month"],
            ]}
            sort={sort}
            setSort={setSort}
            sorts={[
              ["value", "Unbilled value (high first)"],
              ["name", "Customer A-Z"],
              ["plan", "Plan (high first)"],
              ["actual", "Actual (high first)"],
            ]}
            shown={list.length}
            total={rows.length}
          />
          <div className="max-h-[470px] overflow-auto">
            <table className="w-full table-fixed text-xs">
              <colgroup>
                <col />
                <col style={{ width: 130 }} />
                <col style={{ width: 120 }} />
                <col style={{ width: 120 }} />
                <col style={{ width: "26%" }} />
              </colgroup>
              <thead className="sticky top-0 z-10 bg-gray-200 text-[11px] uppercase text-gray-700 dark:bg-dark-700 dark:text-dark-100">
                <tr>
                  <th className={th}>Customer</th>
                  <th className={clsx(th, "text-right")}>Plan (total)</th>
                  <th className={clsx(th, "text-right")}>Unbilled value</th>
                  <th className={clsx(th, "text-right")}>Actual this month</th>
                  <th className={th}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center text-gray-400">
                      {rows.length ? "No customer matches the search / filter." : "No unbilled customers."}
                    </td>
                  </tr>
                ) : (
                  list.map((r) => (
                    <tr key={r.id} className="border-t border-gray-100 dark:border-dark-600">
                      <td className={clsx(td, "font-medium")}>
                        {r.customer_name}
                        {r.source === "auto" && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] font-semibold text-sky-700">auto</span>}
                        {r.contact_person ? <div className="text-[10px] font-normal text-gray-400">{r.contact_person}</div> : null}
                      </td>
                      <td className={clsx(td, num, TONE.yellow)}>{edit ? <NumInput aria-label="Plan" value={r.amount} onCommit={(v) => onSaveAmount(r, v)} /> : inrBlank(r.amount)}</td>
                      <td className={clsx(td, num, TONE.blue, "font-semibold")}>{inr(r.ref_amount)}</td>
                      <td className={clsx(td, num, TONE.blue)}>{inrBlank(r.actual)}</td>
                      <td className={clsx(td, "text-gray-600")} title={r.remarks || ""}>
                        {edit ? <TextCell value={r.remarks} onCommit={(v) => onSaveRow(r, { remarks: v })} className={inpTxt} /> : r.remarks}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function UnbilledGroup({ title, T, open, onToggle, subOpen, onToggleSub, testing, calibration, edit, onSaveAmount, onSaveRow }) {
  const sum = (rows, k) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  const custCount = new Set([...testing, ...calibration].map((r) => r.customer_id || r.customer_name)).size;
  const lines = [
    ["Unbilled value", sum(testing, "ref_amount"), sum(calibration, "ref_amount"), TONE.blue],
    ["Planned", sum(testing, "amount"), sum(calibration, "amount"), TONE.yellow],
  ];
  const actual = sum(testing, "actual") + sum(calibration, "actual");
  const totals = (
    <div className="overflow-x-auto border-b border-gray-200 dark:border-dark-500">
      <table className="w-full text-xs">
        <thead className="bg-gray-100 text-[11px] uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
          <tr>
            <th className={th}>Section total</th>
            <th className={clsx(th, "text-right")}>Testing</th>
            <th className={clsx(th, "text-right")}>Calibration</th>
            <th className={clsx(th, "text-right")}>Total</th>
            <th className={clsx(th, "text-right")}>Actual this month (LIMS)</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(([l, t, c, tone]) => (
            <tr key={l} className="border-t border-gray-100 dark:border-dark-600">
              <td className={clsx(td, "font-semibold")}>{l}</td>
              <td className={clsx(td, num, tone)}>{inr(t)}</td>
              <td className={clsx(td, num, tone)}>{inr(c)}</td>
              <td className={clsx(td, num, tone, "font-semibold")}>{inr(t + c)}</td>
              <td className={clsx(td, num, TONE.blue, "font-semibold")}>{l === "Planned" ? inr(actual) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <SectionCard id="sheet-sec-U" title={title} count={custCount} open={open} onToggle={onToggle} note="samples booked earlier and not billed yet (from the Accounts unbilled items)" totals={totals}>
      <UnbilledSub id="sheet-sec-UT" title={T.UT} rows={testing} open={!!subOpen.UT} onToggle={() => onToggleSub("UT")} edit={edit} onSaveAmount={onSaveAmount} onSaveRow={onSaveRow} />
      <UnbilledSub id="sheet-sec-UC" title={T.UC} rows={calibration} open={!!subOpen.UC} onToggle={() => onToggleSub("UC")} edit={edit} onSaveAmount={onSaveAmount} onSaveRow={onSaveRow} />
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------------------------- Daily Log
export function DailyLog({ daily, open, onToggle }) {
  const rows = daily || [];
  const sum = (k) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  return (
    <SectionCard
      id="sheet-sec-LOG"
      title="Daily Log - achievement by date (from LIMS)"
      count={rows.filter((r) => r.total || r.collection).length}
      open={open}
      onToggle={onToggle}
      note="days with billing or collection"
      totals={
        <div className="flex flex-wrap gap-4 border-b border-gray-200 px-3 py-1.5 text-xs dark:border-dark-500">
          <span>
            Total billing <b>{inr(sum("total"))}</b>
          </span>
          <span>
            Collection <b>{inr(sum("collection"))}</b>
          </span>
        </div>
      }
    >
      <div className="max-h-[470px] overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 z-10 bg-gray-200 text-[11px] uppercase text-gray-700 dark:bg-dark-700 dark:text-dark-100">
            <tr>
              <th className={th}>Date</th>
              {VERT.map(([k, l]) => (
                <th key={k} className={clsx(th, "text-right")}>
                  {l}
                </th>
              ))}
              <th className={clsx(th, "text-right")}>Total billing</th>
              <th className={clsx(th, "text-right")}>Collection</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.date} className="border-t border-gray-100 dark:border-dark-600">
                <td className={clsx(td, "whitespace-nowrap")}>{dayjs(r.date).format("DD/MM/YYYY ddd")}</td>
                {VERT.map(([k]) => (
                  <td key={k} className={clsx(td, num, TONE.blue)}>
                    {inrBlank(r[k])}
                  </td>
                ))}
                <td className={clsx(td, num, TONE.blue, "font-semibold")}>{inrBlank(r.total)}</td>
                <td className={clsx(td, num, TONE.blue)}>{inrBlank(r.collection)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-gray-50 font-semibold dark:bg-dark-700">
            <tr>
              <td className={td}>Total</td>
              {VERT.map(([k]) => (
                <td key={k} className={clsx(td, num)}>
                  {inr(sum(k))}
                </td>
              ))}
              <td className={clsx(td, num)}>{inr(sum("total"))}</td>
              <td className={clsx(td, num)}>{inr(sum("collection"))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </SectionCard>
  );
}
