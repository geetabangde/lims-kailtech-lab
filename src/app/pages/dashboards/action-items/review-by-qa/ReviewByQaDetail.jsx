// ReviewByQaDetail.jsx
// Route: /dashboards/action-items/review-by-qa/:tid?hid=...
//
// PHP: testreport.php?hakuna={tid}&what={hid}  → status=8 (QA Review)
// API: GET  /actionitem/test-report?hakuna={tid}&what={hid}
// API: POST /actionitem/approve-submit-ulr  { hid }
// API: GET  /actionitem/request-reset/{id}

import { hasGrade } from "utils/gradeDisplay";
import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import PropTypes from "prop-types";
import axios from "utils/axios";
import { toast } from "sonner";
import clsx from "clsx";
import { Page } from "components/shared/Page";
import {
  PrintWithLHButton,
  PrintWithoutLHTwoSignButton,
} from "./TestReportPdf";
import { PrintExportTestingReportWOLHButton } from "../signed-reports/ExportTestingReportWOLH";
import { PrintAacReportButton } from "../signed-reports/PrintAacReportButton";
import { GradingTable } from "components/shared/GradingTable";
import { hasBdlResult } from "utils/bdlResult";

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function fmtDate(d) {
  if (!d) return "—";
  try {
    return new Date(d)
      .toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" })
      .replace(/\//g, ".");
  } catch { return d; }
}

function renderVal(v) {
  if (v && typeof v === "object") {
    // Handle the specific object structure from API: {value, display_value, ...}
    return v.display_value ?? v.value ?? "—";
  }
  return v ?? "—";
}

// PHP: $sflag → "background:#008d4c!important;color:#ffffff;text-align:center"
function parseComplianceStyle(styleStr) {
  if (!styleStr) return {};
  const result = {};
  styleStr.split(";").forEach((part) => {
    const idx = part.indexOf(":");
    if (idx === -1) return;
    const prop = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim().replace("!important", "").trim();
    if (!prop || !val) return;
    result[prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = val;
  });
  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function InfoRow({ label, value }) {
  return (
    <tr className="border-b border-gray-200 dark:border-gray-700">
      <td className="w-1/4 border-r border-gray-200 p-2 text-xs font-semibold whitespace-nowrap text-gray-600 dark:border-gray-700 dark:text-gray-400">
        {label}
      </td>
      <td className="p-2 text-xs text-gray-800 dark:text-gray-200">{renderVal(value)}</td>
    </tr>
  );
}
InfoRow.propTypes = { label: PropTypes.string, value: PropTypes.any };

// PHP: onclick="view(id,'catid','requestretest.php',...)"
// GET /actionitem/request-reset/{testEventId}
function ReTestButton({ testEventId, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const handle = useCallback(async () => {
    setLoading(true);
    try {
      await axios.get(`/actionitem/request-reset/${testEventId}`);
      toast.success("Re-test requested ✅");
      onSuccess?.();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed ❌");
    } finally { setLoading(false); }
  }, [testEventId, onSuccess]);

  return (
    <button
      onClick={handle}
      disabled={loading}
      className={clsx(
        "rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700",
        loading && "cursor-not-allowed opacity-60"
      )}
    >
      {loading ? "..." : "Request Re-test"}
    </button>
  );
}
ReTestButton.propTypes = { testEventId: PropTypes.any, onSuccess: PropTypes.func };

// PHP: finalpapproval.php / finalapproval.php
// POST /actionitem/approve-submit-ulr  { hid }
function QaApproveButton({ hid, remark = '', onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [confirmReviewed, setConfirmReviewed] = useState(true);
  const [confirmResponsibility, setConfirmResponsibility] = useState(true);

  const handle = useCallback(async () => {
    if (!confirmReviewed || !confirmResponsibility) {
      toast.error("Please confirm both mandatory verification checkboxes before approving.");
      return;
    }
    setLoading(true);
    try {
      await axios.post("/actionitem/approve-submit-ulr", {
        hid,
        remark,
        declaration_reviewed: 1,
        declaration_responsibility: 1
      });
      toast.success("Approved & Submitted for ULR ✅");
      onSuccess?.();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Submission failed ❌");
    } finally { setLoading(false); }
  }, [hid, remark, confirmReviewed, confirmResponsibility, onSuccess]);

  return (
    <div className="space-y-3">
      <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3 space-y-2 text-left">
        <div className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
          <span>🛡️</span> Mandatory QA Approver Declarations
        </div>
        <label className="flex items-start gap-2 text-xs text-gray-800 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmReviewed}
            onChange={(e) => setConfirmReviewed(e.target.checked)}
            className="mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span>
            <strong>1. Technical Verification:</strong> I confirm that I have thoroughly reviewed the complete test results, calculations, observation worksheets, uncertainties, and equipment traceability records, and I certify that they are accurate and compliant with quality standards.
          </span>
        </label>
        <label className="flex items-start gap-2 text-xs text-gray-800 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmResponsibility}
            onChange={(e) => setConfirmResponsibility(e.target.checked)}
            className="mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span>
            <strong>2. Technical Responsibility:</strong> I acknowledge and confirm that as the authorized approving authority, I assume full technical responsibility for this authorization and any future inquiries or audits.
          </span>
        </label>
      </div>

      <button
        onClick={handle}
        disabled={loading || !confirmReviewed || !confirmResponsibility}
        className={clsx(
          "w-full rounded-lg py-3 text-sm font-semibold text-white shadow transition",
          loading || !confirmReviewed || !confirmResponsibility
            ? "bg-gray-400 cursor-not-allowed opacity-60"
            : "bg-green-600 hover:bg-green-700"
        )}
      >
        {loading ? "Submitting..." : "Approve & Submit For ULR"}
      </button>
    </div>
  );
}
QaApproveButton.propTypes = { hid: PropTypes.any, onSuccess: PropTypes.func };

function usePermissions() {
  return localStorage.getItem("userPermissions")?.split(",").map(Number) ?? [];
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────────────────────
export default function ReviewByQaDetail() {
  const { tid } = useParams();           // PHP: $_GET['hakuna']
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const permissions = usePermissions();

  // PHP: $_GET['what']
  const hid = searchParams.get("hid") ?? searchParams.get("what") ?? "";

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editableRemark, setEditableRemark] = useState("");

  useEffect(() => {
    if (report) {
      const hr = report?.hod_remark ?? report?.remarks?.hod_remark ?? "";
      setEditableRemark(hr);
    }
  }, [report]);

  // ── Fetch report ─────────────────────────────────────────────────────────
  // GET /actionitem/view-test-report?tid={tid}&hid={hid}
  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.set("tid", tid);
      if (hid) params.set("hid", hid);

      const res = await axios.get(`/actionitem/view-test-report?${params.toString()}`);
      const data = res.data?.data ?? res.data ?? null;
      if (!data) throw new Error("No report data returned");

      // Fetch customer address if address_id exists
      const custId = data?.customer?.id;
      const addrId = data?.customer?.address_id;
      if (custId && addrId) {
        try {
          const addrRes = await axios.get(`/people/get-customers-address/${custId}`);
          const addrList = addrRes.data?.data ?? [];
          const found = addrList.find((a) => String(a.id) === String(addrId));
          if (found) {
            if (!data.customer) data.customer = {};
            data.customer.address = [found.address, found.city, found.pincode].filter(Boolean).join(", ");
          }
        } catch (e) {
          console.error("Failed to fetch customer address:", e);
        }
      }

      setReport(data);
    } catch (err) {
      console.error("fetchReport error:", err);
      setError(err?.response?.data?.message ?? "Failed to load report.");
    } finally {
      setLoading(false);
    }
  }, [tid, hid]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loading) return (
    <Page title="Test Report">
      <div className="flex h-[60vh] items-center justify-center gap-3 text-gray-500">
        <svg className="h-5 w-5 animate-spin text-blue-600" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 000 8v4a8 8 0 01-8-8z" />
        </svg>
        <span className="text-sm">Loading Report…</span>
      </div>
    </Page>
  );

  // ── Error ────────────────────────────────────────────────────────────────
  if (error) return (
    <Page title="Test Report">
      <div className="flex h-60 flex-col items-center justify-center gap-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20">
        <p className="text-sm text-red-500">{error}</p>
        <button
          onClick={() => navigate(-1)}
          className="rounded bg-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200"
        >
          ← Go Back
        </button>
      </div>
    </Page>
  );

  if (!report) return null;

  // ── Destructure ───────────────────────────────────────────────────────────
  const {
    trf_product: trfProduct = {},
    nabl: nablObj = {},
    size,
    grade,
    batchno = "",
    report_status: rsObj = {},
    dates = {},
    customer = {},
    product = {},
    trf = {},
    received_items = [],
    test_results = [],
    remarks: remarksObj = {},
    signatories = [],
    allotted_items = [],
    counts = {},
    permissions: permsObj = {},
    meta = {},
  } = report;

  const { brn, ulr, condition_name, sealed_name, reportdate, disposable } = trfProduct;

  const nablStatus = nablObj?.status ?? 0;
  const reportStatus = typeof rsObj === "object" ? (rsObj?.code ?? 0) : (Number(rsObj) || 0);
  const { start_date, end_date } = dates;

  // Use hid from URL param OR from meta (API returns meta.hid)
  const effectiveHid = hid || meta?.hid || "";

  // PHP: remarks
  const hodRemark = remarksObj?.hod_remark ?? "";
  const witnessVal = remarksObj?.witness ?? "";
  const witnessDetail = remarksObj?.witness_detail ?? "";
  const bdlRemark = remarksObj?.bdl_remark ?? "";
  const adlRemark = remarksObj?.adl_remark ?? "";

  const remarkLines = [];
  if (hodRemark?.trim()) remarkLines.push(hodRemark.trim());
  if (witnessVal === "1" && witnessDetail) remarkLines.push(`The test was witnessed by ${witnessDetail}`);
  if (bdlRemark) remarkLines.push(bdlRemark);
  if (adlRemark) remarkLines.push(adlRemark);

  // PHP: in_array(181,$permissions), in_array(180,$permissions)
  const canQa = permsObj?.has_qa_permission === true || permissions.includes(181);
  const canHod = permsObj?.has_hod_permission === true || permissions.includes(180);

  // PHP: if(perm 180||181) && $reportstatus<9 → Actions column
  const showActionsColumn = (canHod || canQa) && reportStatus < 9;

  // PHP: every row gets the button when permissions + reportstatus < 9 are satisfied
  const showRetest = () => showActionsColumn;

  // PHP: $reportstatus==8 && in_array(181) && isset($hid) && !empty($hid)
  const showQaApprove = reportStatus === 8 && canQa && !!effectiveHid;

  // PHP: if ($specs==1)
  const hasSpecs = Number(trfProduct?.specification_flag) === 2 ? false : (Number(trfProduct?.specification_flag) === 1 || Number(trfProduct?.specification) === 1 || test_results.some((r) => r.specification && r.specification !== "-" && r.specification !== "—") || test_results.some((r) => r.grading_table));
  const hasSplitSpecs = hasSpecs && test_results.some((r) => r.specification && String(r.specification).includes("|"));

  let nablLogo = null;
  if (nablObj?.is_nabl || nablStatus === 1) {
    nablLogo = nablObj?.logo || "/images/nabl2348.png";
  } else if (nablObj?.is_qai || nablStatus === 3) {
    nablLogo = "/images/qai.jpeg";
  }

  const qtyStr =
    received_items
      .filter((q) => (q.received ?? 0) > 0)
      .map((q) => {
        const name = q.quantity_name ?? "";
        if (name.toUpperCase().trim() === "NA") return "NA";
        return `${q.received} ${q.unit_name ?? ""}`.trim();
      })
      .join(", ") || "—";

  const customerName = customer?.name ?? "—";
  const customerAddress = customer?.address ?? "";
  const contactPerson = customer?.contact_person ?? "";
  const showContact = Number(trf?.specificpurpose ?? customer?.specific_purpose) === 2;
  const customerRef = customer?.letterrefno ?? "";
  const productName = product?.name ?? "—";
  const productDesc = product?.description ?? size ?? "—";
  const displayLRN = trfProduct?.lrn ?? trfProduct?.brn ?? brn ?? "—";
  const ktrcRef = meta?.ktrc_ref ?? "KTRC/QF/0708/01";
  const batchnoClean = batchno.replace(/<br\s*\/?>/gi, " ").trim();

  // Use pre-formatted dates from API when available
  const receiptDateStr = dates?.formatted_receipt_date ?? fmtDate(trf?.date ?? dates?.receipt_date);
  const startDateStr = dates?.formatted_start_date ?? fmtDate(start_date);
  const endDateStr = dates?.formatted_end_date ?? fmtDate(end_date);
  const reportDateStr = dates?.formatted_report_date ?? fmtDate(reportdate ?? dates?.report_date);

  const leftCount = counts?.left_count ?? counts?.pending_tests ?? 0;
  const doneCount = counts?.done_count ?? 0;
  const paramCount = counts?.param_count ?? 0;

  return (
    <Page title={`REPORT-${ulr ?? ""}`}>
      <div className="transition-content px-[var(--margin-x)] pb-8">

        {/* ── Header ───────────────────────────────────────────────────── */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex items-center justify-center rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-dark-400 dark:hover:text-gray-200"
              title="Go Back"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </button>
            <h1 className="text-base font-semibold text-gray-800 dark:text-gray-100">Final Report</h1>
          </div>

          {/* PHP: Print buttons */}
          <div className="no-print flex flex-wrap items-center gap-2">
            <PrintWithLHButton report={report} />
            <PrintExportTestingReportWOLHButton report={report} />
            <PrintWithoutLHTwoSignButton report={report} />
            <PrintAacReportButton report={report} />
          </div>
        </div>

        {/* ── Report Card ───────────────────────────────────────────────── */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-dark-800">
          <div className="px-6 py-6">

            {/* NABL / QAI logo */}
            {nablLogo && (
              <div className="mb-3 flex justify-center">
                <img src={nablLogo} alt="Accreditation Logo" className="h-16 w-auto" />
              </div>
            )}

            {/* TEST REPORT */}
            <h1 className="mb-4 text-center text-xl font-bold tracking-wide underline text-gray-900 dark:text-gray-100">
              TEST REPORT
            </h1>

            {/* ULR | KTRC ref */}
            <div className="mb-4 flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300">
              <span>{nablStatus === 1 && ulr ? `ULR: ${ulr}` : "ULR:"}</span>
              <span>{ktrcRef}</span>
            </div>

            {/* ── Customer Info Table ──────────────────────────────────── */}
            <div className="mb-4 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs">
                <tbody>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <td className="w-2/5 border-r border-gray-200 p-3 align-top dark:border-gray-700" rowSpan={8}>
                      <p className="mb-1 font-semibold text-gray-700 dark:text-gray-300">Name and Address of Customer</p>
                      <p className="text-gray-800 dark:text-gray-200">{customerName}</p>
                      <p className="text-gray-800 dark:text-gray-200">{customerAddress}</p>
                      {showContact && contactPerson && (
                        <p className="mt-1 text-gray-700 dark:text-gray-300">Contact Person: {contactPerson}</p>
                      )}
                    </td>
                    <td className="w-1/4 border-r border-gray-200 p-2 font-semibold text-gray-600 dark:border-gray-700 dark:text-gray-400">
                      Laboratory Reference Number (LRN)
                    </td>
                    <td className="p-2 text-gray-800 dark:text-gray-200">{displayLRN}</td>
                  </tr>
                  <InfoRow label="Date of Receipt" value={receiptDateStr} />
                  <InfoRow label="Condition, When Received" value={condition_name ?? "—"} />
                  <InfoRow label="Packing, When Received" value={sealed_name ?? "—"} />
                  <InfoRow label="Quantity Received (Approx.)" value={qtyStr} />
                  <InfoRow label="Date of Start Of Test" value={startDateStr} />
                  <InfoRow label="Date of Completion" value={endDateStr} />
                  <InfoRow label="Date of Reporting" value={reportDateStr} />
                </tbody>
                <tbody>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <td colSpan={3} className="p-2 text-gray-700 dark:text-gray-300">
                      <strong>Sample Identification:</strong> {productDesc}
                    </td>
                  </tr>
                  {customerRef && customerRef !== "-" && (
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <td colSpan={3} className="p-2 text-gray-700 dark:text-gray-300">
                        <strong>Customer Reference:-</strong> {customerRef}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={3} className="p-2 text-gray-700 dark:text-gray-300">
                      <strong>Sample Particulars:</strong> {productName}{hasGrade(grade) ? ` Grade: ${grade}` : ""} {batchnoClean}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* OES samples: Environmental Condition / Room Temperature row (Shaheen, PAT-ENV-01) - shown only when the backend sends a value */}
            {report?.room_temperature ? (
              <table className="mb-3 w-full border border-gray-300 text-xs dark:border-gray-600">
                <tbody>
                  <tr>
                    <td className="w-1/2 border border-gray-300 px-3 py-2 font-bold dark:border-gray-600">Environmental Condition:</td>
                    <td className="w-1/2 border border-gray-300 px-3 py-2 font-bold dark:border-gray-600">Room Temperature: {report.room_temperature}&deg;C</td>
                  </tr>
                </tbody>
              </table>
            ) : null}

            {/* ── TEST RESULTS ─────────────────────────────────────────── */}
            <div className="mb-4">
              <h3 className="mb-2 text-sm font-bold text-gray-800 dark:text-gray-100">TEST RESULTS</h3>
              <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                <table className="w-full text-xs">
                  <thead className="bg-gray-100 dark:bg-dark-700">
                    {hasSpecs && hasSplitSpecs ? (
                      <>
                        <tr>
                          {["S.NO", "PARAMETER", "UNIT", "RESULTS", "TEST METHOD"].map((h) => (
                            <th key={h} rowSpan={2} className="border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                              {h}
                            </th>
                          ))}
                          <th colSpan={2} className="border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                            REQUIREMENT
                          </th>
                          {showActionsColumn && (
                            <th rowSpan={2} className="no-print border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                              ACTIONS
                            </th>
                          )}
                        </tr>
                        <tr>
                          <th className="border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                            ACCEPTABLE LIMIT
                          </th>
                          <th className="border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                            PERMISSIBLE LIMIT
                          </th>
                        </tr>
                      </>
                    ) : (
                      <tr>
                        {["S.NO", "PARAMETER", "UNIT", "RESULTS", "TEST METHOD"].map((h) => (
                          <th key={h} className="border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                            {h}
                          </th>
                        ))}
                        {hasSpecs && (
                          <th className="border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                            SPECIFICATIONS
                          </th>
                        )}
                        {showActionsColumn && (
                          <th className="no-print border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">
                            Actions
                          </th>
                        )}
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {test_results.length === 0 ? (
                      <tr>
                        <td colSpan={hasSpecs ? (hasSplitSpecs ? 8 : 7) : 6} className="py-8 text-center text-xs text-gray-400">No test results found.</td>
                      </tr>
                    ) : (
                      test_results.map((row, idx) => {
                        const cellStyle = parseComplianceStyle(row.compliance_style);
                        // PHP: BDL/ADL display_value
                        let displayResult = renderVal(row.result);
                        // 2026-11-17 (Shaheen, Review by HOD, Mn stored as 0): when the server already decided the result is below / above the detection limit
                        // (display_value "BDL< 0.01" / "ADL> x") show "< 0.01" / "> x"; the decimal formatting below rebuilt the text from the raw value and printed 0.00.
                        const dlMatch = String(row.result?.display_value ?? "").match(/^\s*(BDL|ADL)\s*([<>])\s*([-+]?\d*\.?\d+)/i);
                        if (dlMatch) {
                          displayResult = `${dlMatch[2]} ${dlMatch[3]}`;
                        } else if (row.result && row.result.decimal !== undefined && row.result.decimal !== null) {
                          const rawVal = String(row.result.value ?? "").trim();
                          if (rawVal !== "") {
                            const match = rawVal.match(/^([^\d.-]*)([-+]?\d*\.?\d+)(.*)$/);
                            if (match) {
                              const prefix = match[1];
                              const numVal = Number(match[2]);
                              const suffix = match[3];
                              if (!isNaN(numVal)) {
                                displayResult = prefix + numVal.toFixed(Number(row.result.decimal)) + suffix;
                              }
                            }
                          }
                        }
                        const unitDisplay = row.unit?.description ?? row.unit?.name ?? renderVal(row.unit);
                        const methodName = row.method?.name ?? renderVal(row.method);
                        return (
                          <tr key={row.id ?? idx} className="border-b border-gray-100 last:border-0 dark:border-gray-700">
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{row.sno ?? idx + 1}</td>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{row.parameter_name}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{unitDisplay}</td>
                            <td className="px-3 py-2 text-center" style={cellStyle}>{row.grading_table ? <GradingTable table={row.grading_table} mode="result" /> : displayResult}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{methodName}</td>
                            {hasSpecs && (
                              row.grading_table ? (
                                <td colSpan={hasSplitSpecs ? 2 : 1} className="px-3 py-2 text-gray-700 dark:text-gray-300">
                                  <GradingTable table={row.grading_table} mode="spec" />
                                </td>
                              ) : hasSplitSpecs ? (
                                <>
                                  <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">
                                    {row.specification && String(row.specification).includes("|")
                                      ? String(row.specification).split("|")[0].trim() || "—"
                                      : renderVal(row.specification)}
                                  </td>
                                  <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">
                                    {row.specification && String(row.specification).includes("|")
                                      ? String(row.specification).split("|")[1].trim() || "—"
                                      : "—"}
                                  </td>
                                </>
                              ) : (
                                <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{renderVal(row.specification)}</td>
                              )
                            )}
                            {showActionsColumn && (
                              <td className="no-print px-3 py-2 text-center">
                                {showRetest(row) && <ReTestButton testEventId={row.id} onSuccess={fetchReport} />}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {hasSplitSpecs && hasBdlResult(test_results) && (
                <div className="mt-2 text-xs font-bold text-gray-800 dark:text-gray-200">
                  Abbreviation : BDL – Below detection limit
                </div>
              )}
            </div>

            {/* ── Remarks (Editable by QA) ────────────────────────────── */}
            <div className="mb-4 rounded-lg bg-gray-50 p-4 text-xs text-gray-700 dark:bg-dark-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600">
              <div className="flex items-center justify-between mb-2">
                <strong className="text-gray-800 dark:text-gray-200 flex items-center gap-1.5 font-bold">
                  <span>✏️</span> Report Remark:
                </strong>
                {showQaApprove && (
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                    Editable by QA before approval
                  </span>
                )}
              </div>
              {showQaApprove ? (
                <textarea
                  rows={3}
                  value={editableRemark}
                  onChange={(e) => setEditableRemark(e.target.value)}
                  placeholder="Enter or modify report remark..."
                  className="w-full rounded-md border border-gray-300 p-2.5 text-xs text-gray-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-dark-800 dark:text-gray-100"
                />
              ) : (
                <div>
                  {editableRemark ? editableRemark : (
                    remarkLines.map((line, i) => (
                      <span key={i}>{i > 0 && <br />}{line}</span>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* PHP: if ($tid != "1356") */}
            {String(tid) !== "1356" && (
              <div className="mb-6 text-center text-xs font-semibold text-gray-700 dark:text-gray-300">
                **End of Report**
              </div>
            )}

            {/* ── Signatories ───────────────────────────────────────────── */}
            {signatories.length > 0 && (
              <div className="mb-6 flex flex-wrap gap-8">
                {signatories.map((signer, i) => (
                  <div key={signer.signer_id ?? i} className="min-w-[180px]">
                    {signer.is_signed ? (
                      <div>
                        {signer.title && <p className="mb-1 text-xs font-medium text-gray-500 dark:text-gray-400">{signer.title}</p>}
                        {signer.sign_image_url && <img src={signer.sign_image_url} alt="" className="mb-1 h-6 w-auto object-contain" />}
                        {signer.digital_signature_url && <img src={signer.digital_signature_url} alt={`Signed by ${signer.display_name ?? ""}`} className="h-14 object-contain" />}
                        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          {!signer.digital_signature_url && (
                            <>
                              Electronically signed by<br />{signer.display_name ?? signer.name ?? ""}
                            </>
                          )}
                        </p>
                      </div>
                    ) : (
                      <div className="text-xs text-gray-700 dark:text-gray-300">
                        {signer.title && <p className="mb-1 font-medium text-gray-500 dark:text-gray-400">{signer.title}</p>}
                        <p className="font-semibold">{signer.display_name ?? signer.name}</p>
                        <p className="text-gray-500">{signer.authorizefor}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* ── Pending tests ─────────────────────────────────────────── */}
            {(leftCount > 0 || paramCount > doneCount) && (
              <div className="no-print mb-4 text-center text-xs text-gray-500 dark:text-gray-400">
                <p>{leftCount} Tests Pending completion</p>
                <p>{paramCount - (doneCount + leftCount)} Tests Pending Assignment</p>
              </div>
            )}

            {/* ── QA Approve ────────────────────────────────────────────── */}
            {/* PHP: $reportstatus==8 && in_array(181) && isset($hid) && !empty($hid) */}
            {showQaApprove && (
              <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-700 dark:bg-dark-700">

                {/* PHP: disposable==2 → red, else green */}
                <div className={clsx(
                  "mb-5 rounded-lg px-4 py-2 text-sm font-semibold",
                  disposable === 2
                    ? "bg-red-50 text-red-600 dark:bg-red-900/20"
                    : "bg-green-50 text-green-700 dark:bg-green-900/20"
                )}>
                  {disposable === 2
                    ? "⚠️ This Item Is To Be Return — Not To Be Disposed"
                    : "✅ This Item Is To Be Disposed"}
                </div>

                {/* PHP: alloteditems where qleft > 0 — read-only on QA page */}
                {allotted_items.filter((q) => (q.qleft ?? 0) > 0).length > 0 && (
                  <div className="mb-5 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-100 dark:bg-dark-700">
                        <tr>
                          {["ID", "Quantity", "Allotted", "Left", "Department", "Remnant", "Remark"].map((h) => (
                            <th key={h} className="border-b border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {allotted_items.filter((q) => (q.qleft ?? 0) > 0).map((item, i) => (
                          <tr key={item.id ?? i} className="border-b border-gray-100 last:border-0 dark:border-gray-700">
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{renderVal(item.id)}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{renderVal(item.quantity_name)}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{renderVal(item.alloted)}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{renderVal(item.qleft)}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{renderVal(item.department_name)}</td>
                            <td className="px-3 py-2 text-center text-gray-500 dark:text-gray-400">{renderVal(item.remnant)}</td>
                            <td className="px-3 py-2 text-center text-gray-500 dark:text-gray-400">{renderVal(item.remark)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50 dark:bg-dark-800">
                        <tr>
                          {["ID", "Quantity", "Allotted", "Left", "Department", "Remnant", "Remark"].map((h) => (
                            <th key={h} className="border-t border-gray-200 px-3 py-2 text-center font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-300">{h}</th>
                          ))}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                <QaApproveButton hid={effectiveHid} remark={editableRemark} onSuccess={() => navigate(-1)} />
              </div>
            )}

          </div>
        </div>
      </div>
    </Page>
  );
}
