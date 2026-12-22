// Department Dashboard - SAMPLES & REPORTING (sample inward desk, Alok's department) - Layout 3 of PLAN_HOD_DASHBOARD_LATEST_DESIGN_2026-12-11 (17-Dec-2026).
// 12 cards, most with Total / Today / Old (Old = Total - Today), current financial year. Each number opens a list built from the same conditions (count = rows).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import axios from "utils/axios";
import { Card, Group, Metric, useRefreshTick } from "./HodCards";
import { INDENT_URL, INDENT_LIST_URL } from "./common";

const inr = (v) => `₹ ${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;

function Amount({ value, to }) {
  const body = <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">{inr(value)}</span>;
  return <div className="px-2 -mt-1 pb-1">{to && Number(value) ? <Link to={to} className="hover:underline">{body}</Link> : body}</div>;
}
Amount.propTypes = { value: PropTypes.any, to: PropTypes.string };

export function SrCards({ dept }) {
  const [s, setS] = useState({ loading: true, data: null, failed: false });
  const tick = useRefreshTick();
  useEffect(() => {
    if (!dept) return undefined;
    let alive = true;
    if (tick === 0) setS((o) => ({ ...o, loading: true }));
    axios.get("/dashboard/hod/sr-cards", { params: { dept } })
      .then((r) => alive && setS({ loading: false, data: r.data, failed: false }))
      .catch(() => alive && setS({ loading: false, data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [dept, tick]);
  const c = s.data?.cards || {};
  const lk = (kind, part = "total") => `/dashboards/home/hod/sr?dept=${dept}&kind=${kind}&part=${part}`;
  // Total / Today / Old for one card key; money = also show the amount under each number
  const tto = (key, tone = "amber", money = false) => {
    const x = c[key];
    return ["total", "today", "old"].map((p) => (
      <div key={p}>
        <Metric label={p === "total" ? "Total" : p === "today" ? "Today" : "Old"} value={x ? x[p] : null} to={lk(key, p)} tone={p === "today" ? "green" : tone} />
        {money ? <Amount value={x?.amount?.[p]} to={lk(key, p)} /> : null}
      </div>
    ));
  };
  const ind = s.data?.indent;
  return (
    <div className="w-full">
      {s.failed ? <div className="mb-4 text-sm text-red-600">Could not load the figures.</div> : null}
      <div className="mb-3 text-xs text-gray-500 dark:text-dark-300">Financial year figures. Today = arrived today, Old = Total - Today. Click a number to open the records.</div>

      <Group title="Booking and acceptance">
        <Card title="Gate entries" hint="Entries not yet done">{tto("gate")}</Card>
        <Card title="TRF pending for approval" hint="Payment, priority or witness approval">
          <Metric label="Total" value={c.trf_approval ? c.trf_approval.total : null} to={lk("trf_approval")} tone="red" />
          <Metric label="Payment" value={c.trf_approval_payment ? c.trf_approval_payment.total : null} to={lk("trf_approval_payment")} tone="amber" />
          <Metric label="Priority" value={c.trf_approval_priority ? c.trf_approval_priority.total : null} to={lk("trf_approval_priority")} tone="amber" />
          <Metric label="Witness" value={c.trf_approval_witness ? c.trf_approval_witness.total : null} to={lk("trf_approval_witness")} tone="amber" />
        </Card>
        <Card title="TRF pending for review">{tto("trf_review")}</Card>
        <Card title="Technical acceptance" hint="Waiting for technical acceptance">{tto("tech_acceptance")}</Card>
        <Card title="Pending for allotment" hint="Accepted samples to allot to a department">{tto("allotment")}</Card>
      </Group>

      <Group title="Reports">
        <Card title="Pending for ULR">{tto("ulr")}</Card>
        <Card title="Pending for upload report">{tto("upload")}</Card>
        <Card title="Pending for dispatch" hint="Report approved and bill signed, not yet sent">{tto("dispatch")}</Card>
        <Card title="Pending for sample return" hint="Returnable samples, report done, no return date recorded">{tto("sample_return")}</Card>
      </Group>

      <Group title="Billing">
        <Card title="Report done but not billed" hint="Final report issued, no invoice, with amount">{tto("done_not_billed", "amber", true)}</Card>
        <Card title="Testing unbilled items" hint="Samples (LRN) without an invoice, with amount">{tto("testing_unbilled", "amber", true)}</Card>
        <Card title="Calibration unbilled items" hint="Instruments without an invoice; amount = inward value shared equally per instrument">{tto("calibration_unbilled", "amber", true)}</Card>
      </Group>

      <Group title="Indent">
        <Card title="Indent" hint="Your indents, this financial year" right={<Link to={INDENT_URL} className="rounded-md bg-primary-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-primary-700">Raise Indent</Link>}>
          <Metric label="Total" value={ind ? ind.total : null} to={INDENT_LIST_URL("all")} tone="blue" />
          <Metric label="Pending" value={ind ? ind.pending : null} to={INDENT_LIST_URL("pending")} tone="amber" />
          <Metric label="Completed" value={ind ? ind.completed : null} to={INDENT_LIST_URL("completed")} tone="green" />
        </Card>
      </Group>
    </div>
  );
}

SrCards.propTypes = { dept: PropTypes.string };
