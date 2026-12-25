// Import Dependencies
import { hasGrade } from "utils/gradeDisplay";
import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "utils/axios";

// Local Imports
import { Page } from "components/shared/Page";
import { Card } from "components/ui";
import { AllVersionsButton } from "components/shared/AllVersionsButton";
import {
  //PrintWithLHButton, // Keeping for reference if needed
} from "./TestReportPdf";
import { PrintExportTestingReportButton } from "../signed-reports/ExportTestingReport";
import { PrintExportTestingReportWOLHButton } from "../signed-reports/ExportTestingReportWOLH";
import { PrintAacReportButton } from "../signed-reports/PrintAacReportButton";
import { PrintExportTestingReportWOLHTwoSignButton } from "../signed-reports/ExportTestingReportWOLHTwoSign";
import { GradingTable } from "components/shared/GradingTable";
import { hasBdlResult } from "utils/bdlResult";

// ----------------------------------------------------------------------
// Route: /dashboards/action-items/final-reports/view?tid=49506&hid=52927
// PHP:   testreport.php?hakuna=tid&what=hid
// API:   GET /actionitem/view-test-report?tid=:tid&hid=:hid
// ----------------------------------------------------------------------

export default function FinalReportDetail() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tid = searchParams.get("tid");
  const hid = searchParams.get("hid");

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ── Fetch report data ───────────────────────────────────────────────────
  // GET /actionitem/view-test-report?tid=:tid&hid=:hid
  useEffect(() => {
    if (!tid) { setError("Missing report ID."); setLoading(false); return; }
    const fetchReport = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams({ tid });
        if (hid) params.append("hid", hid);
        const res = await axios.get(`/actionitem/view-test-report?${params.toString()}`);
        const d = res.data?.data ?? res.data ?? null;

        // Fetch customer address if address_id exists
        const custId = d?.customer?.id;
        const addrId = d?.customer?.address_id;
        if (custId && addrId) {
          try {
            const addrRes = await axios.get(`/people/get-customers-address/${custId}`);
            const addrList = addrRes.data?.data ?? [];
            const found = addrList.find((a) => String(a.id) === String(addrId));
            if (found) {
              if (!d.customer) d.customer = {};
              d.customer.address = [found.address, found.city, found.pincode].filter(Boolean).join(", ");
            }
          } catch (e) {
            console.error("Failed to fetch customer address:", e);
          }
        }

        setReport(d);
      } catch (err) {
        setError(err?.response?.data?.message ?? "Failed to load report.");
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [tid, hid]);

  // ── Loading ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Page title="Final Report">
        <div className="flex h-[60vh] items-center justify-center gap-3 text-gray-500">
          <svg className="h-5 w-5 animate-spin text-blue-600" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 000 8v4a8 8 0 01-8-8z" />
          </svg>
          Loading report…
        </div>
      </Page>
    );
  }

  // ── Error ────────────────────────────────────────────────────────────────
  if (error || !report) {
    return (
      <Page title="Final Report">
        <div className="flex h-60 items-center justify-center rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            ⚠ {error ?? "Report not found."}
          </p>
        </div>
      </Page>
    );
  }

  // ── Destructure for display ──────────────────────────────────────────────
  const trfProduct = report.trf_product ?? {};
  const product = report.product ?? {};
  const customer = report.customer ?? {};
  const dates = report.dates ?? {};
  const toArray = (val) => Array.isArray(val) ? val : (val && typeof val === 'object' ? Object.values(val) : []);
  const testResults = toArray(report.test_results);
  const signatories = toArray(report.signatories);
  const remarks = report.remarks ?? {};
  const nablStatus = report.nabl?.status ?? 0;
  const hasSpecs = Number(trfProduct?.specification_flag) === 2 ? false : (Number(trfProduct?.specification_flag) === 1 || Number(trfProduct?.specification) === 1 || testResults.some((r) => r.specification && r.specification !== "—" && r.specification !== "-") || testResults.some((r) => r.grading_table));
  const hasSplitSpecs = hasSpecs && testResults.some((r) => r.specification && String(r.specification).includes("|"));
  const reportStatus = report.report_status?.code ?? 0;
  // "brand" key from trf_product — shown after Grade in Sample Particulars
  const brandValue = trfProduct.brand ?? "";

  return (
    <Page title={`Final Report — ${trfProduct.ulr ?? trfProduct.lrn ?? tid}`}>
      <div className="transition-content px-[var(--margin-x)] pb-5">
        <Card className="overflow-hidden">

          {/* ── Header ──────────────────────────────────────────────────── */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-dark-500">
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
              <h3 className="text-base font-semibold text-gray-800 dark:text-dark-100">
                Final Report
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* PHP: Print Report With Letter Head */}
              <PrintExportTestingReportButton report={report} />
              {/* PHP: Print Report Without Letter Head */}
              <PrintExportTestingReportWOLHButton report={report} />
              {/* PHP: Print Report Without Letter Head (2 Signs) */}
              <PrintExportTestingReportWOLHTwoSignButton report={report} />
              <PrintAacReportButton report={report} />
              {/* 18-Dec-2026: the latest report and the whole series (original, /1, /2 ...) so it is clear which copy is the final one */}
              {[267, 202, 411, 203, 204, 412, 503].some((p) => (localStorage.getItem("userPermissions") || "").replace(/"/g, "").split(",").map(Number).includes(p)) && <AllVersionsButton id={tid} label="Latest and all versions" />}
            </div>
          </div>

          <div className="px-5 py-5">

            {/* ── Top Logos Section ───────────────────────────────────── */}
            <div className="mb-4 flex items-start justify-between">
              {/* Left: NABL QR Code */}
              <div className="flex w-32 justify-start items-center">
                {report.nabl?.is_nabl && (
                  <img src="/images/nabl_qr.png" alt="NABL QR" className="h-20 w-auto object-contain" />
                )}
              </div>

              {/* Center: NABL / QAI logo */}
              <div className="flex flex-1 justify-center">
                {nablStatus === 1 && (
                  <img src={report.nabl?.logo || "/images/nabl2348.png"} alt="NABL" className="h-24 w-auto object-contain" />
                )}
                {nablStatus === 3 && (
                  <img src="/images/qai.jpeg" alt="QAI" className="h-24 w-auto object-contain" />
                )}
              </div>

              {/* Right: Spacer to keep center logo perfectly centered */}
              <div className="w-32"></div>
            </div>

            {/* ── TEST REPORT title + ULR + KTRC ref ──────────────────── */}
            <h2 className="mb-1 text-center text-xl font-bold underline">TEST REPORT</h2>
            <div className="flex items-end justify-between text-sm">
              {nablStatus === 1 && trfProduct.ulr
                ? <span><strong>ULR:</strong> {trfProduct.ulr}</span>
                : <span />
              }
              <span className="font-semibold">{report.meta?.ktrc_ref ?? "KTRC/QF/0708/01"}</span>
            </div>

            {/* ── Info Table ───────────────────────────────────────────── */}
            <div className="mb-5 overflow-x-auto rounded-b-lg border border-gray-300 dark:border-dark-500">
              <table className="w-full border-collapse text-sm">
                <tbody>
                  <tr>
                    {/* Left: Customer + Sample info (rowspan) */}
                    <td className="w-[40%] border-r border-gray-300 p-3 align-top dark:border-dark-500" rowSpan={8}>
                      <p className="mb-1 font-semibold">Name and Address of Customer</p>
                      <p>{customer.name ?? "—"}</p>
                      <p>{customer.address ?? ""}</p>
                      {Number(report.trf?.specificpurpose) === 2 && customer.contact_person && (
                        <p className="mt-1 text-sm">Contact Person: {customer.contact_person}</p>
                      )}
                    </td>
                    <InfoRow label="Laboratory Reference Number (LRN)" value={trfProduct.lrn ?? trfProduct.brn ?? "—"} />
                  </tr>
                  <InfoTr label="Date of Receipt" value={fmtDate(report.trf?.date ?? dates.receipt_date)} />
                  <InfoTr label="Condition, When Received" value={trfProduct.condition_name ?? "Satisfactory"} />
                  <InfoTr label="Packing, When Received" value={trfProduct.sealed_name ?? "—"} />
                  <InfoTr label="Quantity Received (Approx.)" value={buildQtyStr(report.received_items)} />
                  <InfoTr label="Date of Start Of Test" value={fmtDate(dates.start_date)} />
                  <InfoTr label="Date of Completion" value={fmtDate(dates.end_date)} />
                  <InfoTr label="Date of Reporting" value={fmtDate(trfProduct.reportdate ?? dates.report_date)} />

                  {/* Sample rows full width */}
                  <tr>
                    <td colSpan={3} className="border-t border-gray-300 p-2 text-sm dark:border-dark-500">
                      <strong>Sample Identification: </strong>{product.description ?? trfProduct.size ?? "—"}
                    </td>
                  </tr>
                  {customer.letterrefno && customer.letterrefno !== "-" && (
                    <tr>
                      <td colSpan={3} className="border-t border-gray-300 p-2 text-sm dark:border-dark-500">
                        <strong>Customer Reference :- </strong>{customer.letterrefno}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={3} className="border-t border-gray-300 p-2 text-sm dark:border-dark-500">
                      <strong>Sample Particulars: </strong>
                      {product.name ?? "—"}{hasGrade(report.grade) ? <> &nbsp; Grade: {report.grade}</> : null}
                      {brandValue ? <>, {brandValue}</> : null}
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
            <h4 className="mb-2 text-sm font-bold">TEST RESULTS</h4>
            <div className="mb-5 overflow-x-auto rounded-lg border border-gray-300 dark:border-dark-500">
              <table className="w-full border-collapse text-sm">
                <thead>
                  {hasSpecs && hasSplitSpecs ? (
                    <>
                      <tr className="bg-gray-100 dark:bg-dark-700">
                        <th rowSpan={2} className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">S.NO</th>
                        <th rowSpan={2} className="border-b border-r border-gray-300 px-3 py-2 text-left   text-sm dark:border-dark-500">PARAMETER</th>
                        <th rowSpan={2} className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">UNIT</th>
                        <th rowSpan={2} className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">RESULTS</th>
                        <th rowSpan={2} className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">TEST METHOD</th>
                        <th colSpan={2} className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">REQUIREMENT</th>
                        {reportStatus < 9 && (
                          <th rowSpan={2} className="border-b border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">ACTIONS</th>
                        )}
                      </tr>
                      <tr className="bg-gray-100 dark:bg-dark-700">
                        <th className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">ACCEPTABLE LIMIT</th>
                        <th className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">PERMISSIBLE LIMIT</th>
                      </tr>
                    </>
                  ) : (
                    <tr className="bg-gray-100 dark:bg-dark-700">
                      <th className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">S.NO</th>
                      <th className="border-b border-r border-gray-300 px-3 py-2 text-left   text-sm dark:border-dark-500">PARAMETER</th>
                      <th className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">UNIT</th>
                      <th className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">RESULTS</th>
                      <th className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">TEST METHOD</th>
                      {hasSpecs && (
                        <th className="border-b border-r border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">SPECIFICATIONS</th>
                      )}
                      {reportStatus < 9 && (
                        <th className="border-b border-gray-300 px-3 py-2 text-center text-sm dark:border-dark-500">ACTIONS</th>
                      )}
                    </tr>
                  )}
                </thead>
                <tbody>
                  {testResults.length === 0 ? (
                    <tr>
                      <td colSpan={hasSpecs ? (hasSplitSpecs ? 7 : 6) : 5} className="py-8 text-center text-sm text-gray-400">
                        No test results found.
                      </td>
                    </tr>
                  ) : (
                    testResults.map((row, idx) => {
                      let displayResult = String(row.result?.display_value ?? row.result?.value ?? row.result ?? "—").trim();
                      let prefix = "";
                      let numberPart = displayResult;

                      const match = displayResult.match(/^(.*?)([-+]?\d+(?:\.\d+)?)$/);
                      if (match && !/\d/.test(match[1])) {
                        prefix = match[1];
                        numberPart = match[2];
                      }

                      if (/^-?\d+(\.\d+)?$/.test(numberPart)) {
                        let decimalPlaces = row.result?.decimal !== undefined && row.result?.decimal !== "" && row.result?.decimal !== null
                          ? parseInt(row.result.decimal, 10) : null;

                        if (decimalPlaces !== null && !isNaN(decimalPlaces)) {
                          numberPart = parseFloat(numberPart).toFixed(decimalPlaces);
                        } else if (!numberPart.includes(".")) {
                          numberPart = numberPart + ".0";
                        }
                      }

                      displayResult = prefix + numberPart;

                      if (displayResult.startsWith("<") && !displayResult.toUpperCase().includes("BDL")) {
                        displayResult = "BDL " + displayResult;
                      }
                      const unitDisplay = row.unit?.description ?? row.unit?.name ?? row.unit ?? "—";
                      const methodName = row.method?.name ?? row.method ?? "—";
                      const { bg, color } = parseColorFlag(row.compliance_style);
                      return (
                        <tr key={row.id ?? idx} className="border-t border-gray-200 dark:border-dark-500">
                          <td className="border-r border-gray-200 px-3 py-2 text-center text-sm dark:border-dark-500">{row.sno ?? idx + 1}</td>
                          <td className="border-r border-gray-200 px-3 py-2 text-sm dark:border-dark-500">{row.parameter_name ?? "—"}</td>
                          <td className="border-r border-gray-200 px-3 py-2 text-center text-sm dark:border-dark-500">{unitDisplay}</td>
                          <td
                            className="border-r border-gray-200 px-3 py-2 text-center text-sm font-semibold dark:border-dark-500"
                            style={{ backgroundColor: bg ?? undefined, color: color ?? undefined }}
                          >{row.grading_table ? <GradingTable table={row.grading_table} mode="result" /> : displayResult}</td>
                          <td className="border-r border-gray-200 px-3 py-2 text-center text-sm dark:border-dark-500">{methodName}</td>
                          {hasSpecs && (
                            row.grading_table ? (
                              <td colSpan={hasSplitSpecs ? 2 : 1} className="px-3 py-2 text-gray-700 dark:text-gray-300">
                                <GradingTable table={row.grading_table} mode="spec" />
                              </td>
                            ) : hasSplitSpecs ? (
                              <>
                                <td className="border-r border-gray-200 px-3 py-2 text-center text-sm dark:border-dark-500">
                                  {row.specification && String(row.specification).includes("|")
                                    ? String(row.specification).split("|")[0].trim() || "—"
                                    : (row.specification ?? "—")}
                                </td>
                                <td className="border-r border-gray-200 px-3 py-2 text-center text-sm dark:border-dark-500">
                                  {row.specification && String(row.specification).includes("|")
                                    ? String(row.specification).split("|")[1].trim() || "—"
                                    : "—"}
                                </td>
                              </>
                            ) : (
                              <td className="border-r border-gray-200 px-3 py-2 text-center text-sm dark:border-dark-500">{row.specification ?? "—"}</td>
                            )
                          )}
                          {reportStatus < 9 && (
                            <td className="px-3 py-2 text-center text-sm">
                              <button
                                className="rounded bg-primary-600 px-2 py-1 text-sm font-semibold text-white transition hover:bg-primary-700"
                                onClick={() => {
                                  // TODO: request re-test API call
                                  console.log("Request re-test for testeventdata id:", row.id);
                                }}
                              >
                                Request Re-test
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {hasSplitSpecs && hasBdlResult(testResults) && (
              <div className="mb-4 text-xs font-bold text-gray-800 dark:text-gray-200">
                Abbreviation : BDL – Below detection limit
              </div>
            )}

            {/* ── Remarks ──────────────────────────────────────────────── */}
            <RemarkSection remarks={remarks} report={report} />

            {/* ── End of Report ────────────────────────────────────────── */}
            <p className="my-4 text-center text-sm font-bold">**End of Report**</p>

            {/* ── Signatories ──────────────────────────────────────────── */}
            {signatories.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-10">
                {signatories.map((s, i) => (
                  <div key={i} className="min-w-[200px]">
                    {s.title && (
                      <p className="mb-2 text-sm font-semibold text-gray-600 dark:text-dark-300">{s.title}</p>
                    )}
                    {s.is_signed ? (
                      <>
                        {s.sign_image_url && (
                          <img src={s.sign_image_url} alt="signature" className="mb-2 h-16 w-36 object-contain object-left" />
                        )}
                        {s.digital_signature_url && (
                          <img src={s.digital_signature_url} alt="digital-sig" className="mb-1 h-28 w-56 object-contain object-left" />
                        )}
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-sm">{s.display_name ?? s.name ?? "—"}</p>
                        <p className="text-sm text-gray-500">{s.authorizefor ?? ""}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

          </div>
        </Card>
      </div>
    </Page>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Small helper sub-components
// ─────────────────────────────────────────────────────────────────────────────

function InfoRow({ label, value }) {
  return (
    <>
      <td className="border-b border-gray-300 px-3 py-1.5 text-sm font-semibold dark:border-dark-500 w-[30%]">{label}</td>
      <td className="border-b border-gray-300 px-3 py-1.5 text-sm dark:border-dark-500">{value ?? "—"}</td>
    </>
  );
}

function InfoTr({ label, value }) {
  return (
    <tr>
      <InfoRow label={label} value={value} />
    </tr>
  );
}

function RemarkSection({ remarks, report }) {
  const hodRemark = remarks?.hod_remark ?? remarks?.hodremark ?? report?.hod_remark ?? report?.hodremark ?? "";
  const witnessVal = remarks?.witness ?? report?.trf?.witness ?? "";
  const witnessDetail = remarks?.witness_detail ?? remarks?.wdetail ?? report?.trf?.wdetail ?? "";

  let bdlRemark = remarks?.bdl_remark ?? remarks?.bdlremark ?? report?.bdl_remark ?? "";
  let adlRemark = remarks?.adl_remark ?? remarks?.adlremark ?? report?.adl_remark ?? "";

  const testResults = Array.isArray(report?.test_results) ? report.test_results : (report?.test_results && typeof report.test_results === 'object' ? Object.values(report.test_results) : []);

  const hasBdl = testResults.some(r => {
    const val = String(r.result?.display_value ?? r.result?.value ?? r.result ?? "").trim();
    return val.includes("BDL") || val.startsWith("<");
  });
  const hasAdl = testResults.some(r => r.result?.display_value?.includes("ADL") || String(r.result?.value ?? r.result ?? "").includes("ADL"));

  if (hasBdl && !bdlRemark) bdlRemark = "BDL : Below Detection Limit";
  if (hasAdl && !adlRemark) adlRemark = "ADL : Above Detection Limit";

  const lines = [];
  if (hodRemark?.trim()) lines.push(hodRemark.trim());
  if (witnessVal == "1" && witnessDetail) lines.push(`The test was witnessed by ${witnessDetail}`);
  if (bdlRemark) lines.push(bdlRemark);
  if (adlRemark) lines.push(adlRemark);

  if (!lines.length) return null;
  return (
    <div className="mb-4 rounded-lg bg-gray-50 px-4 py-3 text-sm dark:bg-dark-800">
      <strong>Remark: </strong>
      {lines.map((line, idx) => (
        <span key={idx}>
          {idx > 0 && <br />}
          {line}
        </span>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilities (same as TestReportPdf.jsx)
// ─────────────────────────────────────────────────────────────────────────────

function fmtDate(d) {
  if (!d) return "—";
  try {
    return new Date(d)
      .toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" })
      .replace(/\//g, ".");
  } catch { return d; }
}

function parseColorFlag(styleStr) {
  if (!styleStr) return { bg: null, color: null };
  const bg = styleStr.match(/background\s*:\s*([^;!]+)/i)?.[1]?.trim() ?? null;
  const color = styleStr.match(/(?:^|;)\s*color\s*:\s*([^;!]+)/i)?.[1]?.trim() ?? null;
  return { bg, color };
}

function buildQtyStr(receivedItems = []) {
  const str = receivedItems
    .filter((q) => (q.received ?? 0) > 0)
    .map((q) => {
      const name = q.quantity_name ?? "";
      if (name.toUpperCase().trim() === "NA") return "NA";
      return `${q.received} ${q.unit_name ?? ""}`.trim();
    })
    .join(", ");
  return str || "—";
}