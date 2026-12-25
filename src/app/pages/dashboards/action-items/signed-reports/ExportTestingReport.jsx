import { hasGrade } from "utils/gradeDisplay";
import { renderToStaticMarkup } from "react-dom/server";
import { useState, useEffect } from "react";
import PropTypes from "prop-types";
import { toast } from "sonner";
import { IMAGE_HOST_API } from "configs/auth.config";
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


export const getPdfImageUrl = (url) => {
  if (!url) return undefined;
  let finalUrl = url;
  if (url.startsWith("//")) {
    finalUrl = `https:${url}`;
  } else if (url.startsWith("/")) {
    finalUrl = `${IMAGE_HOST_API}${url}`;
  }

  // React PDF fetches image bytes, so cross-origin report images need a
  // same-origin proxy unless this app is being served from lims.kailtech.in.
  const imageOrigin = new URL(IMAGE_HOST_API).origin;
  const currentOrigin = window.location.origin;
  const imageUrl = new URL(finalUrl, imageOrigin);
  if (import.meta.env.DEV && imageUrl.origin === imageOrigin && currentOrigin !== imageOrigin) {
    finalUrl = `${currentOrigin}/pdf-proxy${imageUrl.pathname}${imageUrl.search}`;
  }

  return finalUrl;
};

// ─────────────────────────────────────────────────────────────────────────────
// Normalise report data
// ─────────────────────────────────────────────────────────────────────────────
const toArray = (val) => Array.isArray(val) ? val : (val && typeof val === 'object' ? Object.values(val) : []);

export function extractData(report) {
  const {
    trf_product = {},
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
    meta = {},
  } = report;

  const { brn, ulr, condition_name, sealed_name, reportdate, lrn, brand } = trf_product;
  const nablStatus = (typeof nablObj === "object" ? nablObj?.status : Number(nablObj)) ?? 0;
  const reportStatus = typeof rsObj === "object" ? (rsObj?.code ?? 0) : (Number(rsObj) || 0);
  const isDraft = reportStatus < 9;

  const { start_date, end_date } = dates;

  const hodRemark = remarksObj?.hod_remark ?? remarksObj?.hodremark ?? report?.hod_remark ?? report?.hodremark ?? "";
  const witnessVal = remarksObj?.witness ?? report?.trf?.witness ?? "";
  const witnessDetail = remarksObj?.witness_detail ?? remarksObj?.wdetail ?? report?.trf?.wdetail ?? "";

  const testResultsArr = toArray(test_results);
  let bdlRemark = remarksObj?.bdl_remark ?? remarksObj?.bdlremark ?? report?.bdl_remark ?? "";
  let adlRemark = remarksObj?.adl_remark ?? remarksObj?.adlremark ?? report?.adl_remark ?? "";

  const hasBdl = testResultsArr.some((r) => r.result?.display_value?.includes("BDL") || String(r.result?.value ?? r.result ?? "").includes("BDL"));
  const hasAdl = testResultsArr.some((r) => r.result?.display_value?.includes("ADL") || String(r.result?.value ?? r.result ?? "").includes("ADL"));

  if (hasBdl && !bdlRemark) bdlRemark = "BDL : Below Detection Limit";
  if (hasAdl && !adlRemark) adlRemark = "ADL : Above Detection Limit";

  const remarkLines = [];
  if (hodRemark?.trim()) remarkLines.push(hodRemark.trim());
  if (witnessVal == "1" && witnessDetail) remarkLines.push(`The test was witnessed by ${witnessDetail}`);
  if (bdlRemark) remarkLines.push(bdlRemark);
  if (adlRemark) remarkLines.push(adlRemark);

  const qtyStr = toArray(received_items)
    .filter((q) => (q.received ?? 0) > 0)
    .map((q) => {
      const name = q.quantity_name ?? "";
      if (name.toUpperCase().trim() === "NA") return "NA";
      return `${q.received} ${q.unit_name ?? ""}`.trim();
    })
    .join(", ") || "—";

  const hasSpecs = Number(trf_product?.specification_flag) === 2 ? false : (Number(trf_product?.specification_flag) === 1 || Number(trf_product?.specification) === 1 || toArray(test_results).some((r) => r.specification && r.specification !== "—" && r.specification !== "-") || toArray(test_results).some((r) => r.grading_table));

  const customerName = customer?.name ?? "—";
  const customerAddress = [customer?.address, customer?.city, customer?.pincode].filter(Boolean).join(", ");
  const contactPerson = customer?.contact_person ?? "";
  const showContact = Number(trf?.specificpurpose ?? customer?.specific_purpose) === 2;
  const customerRef = customer?.letterrefno ?? "";
  const productName = product?.name ?? "—";
  const productDesc = product?.description ?? size ?? "—";
  const displayLRN = lrn ?? brn ?? "—";
  const ktrcRef = meta?.ktrc_ref ?? "";
  const batchnoClean = batchno.replace(/<br\s*\/?>/gi, " ").trim();
  const brandValue = (brand ?? "").replace(/<br\s*\/?>/gi, " ").trim();
  const receiptDate = fmtDate(trf?.date ?? dates?.receipt_date);

  // Use CUTOFF DATE logic for signatories as implemented in PHP
  const cutoffdate = new Date('2025-04-25T14:00:00');

  // Find max updated_on from signatures that are signed (status = 1)
  let maxUpdatedOn = null;
  const safeSignatories = toArray(signatories);
  safeSignatories.forEach(s => {
    if (s.is_signed && s.updated_on) {
      const d = new Date(s.updated_on);
      if (!maxUpdatedOn || d > maxUpdatedOn) {
        maxUpdatedOn = d;
      }
    }
  });

  const approvedate = maxUpdatedOn ? maxUpdatedOn : new Date('2025-04-25T14:00:00');
  let finalSignatories = [...safeSignatories];

  if (approvedate >= cutoffdate && finalSignatories.length > 0) {
    // array_unshift($signatories, array_pop($signatories))
    const lastElement = finalSignatories.pop();
    finalSignatories.unshift(lastElement);
  }

  // Add titles for Reviewed By / Authorized By
  finalSignatories = finalSignatories.map((s, i) => {
    let title = s.title;
    if (approvedate >= cutoffdate) {
      // If only 1 signature, it should be Reviewed & Authorized By
      if (finalSignatories.length === 1) {
        title = "Reviewed & Authorized By:";
      } else {
        title = i === 0 ? "Reviewed By:" : "Authorized By:";
      }
    }
    return { ...s, displayTitle: title };
  });

  let nablLogo = null;
  let isNabl = false;
  if (typeof nablObj === "object" && nablObj?.is_nabl) {
    nablLogo = nablObj?.logo || "/images/nabl2348.png";
    isNabl = true;
  } else if (typeof nablObj === "object" && nablObj?.is_qai) {
    nablLogo = "/images/qai.jpeg";
    isNabl = false;
  }

  const room_temperature = report?.room_temperature ?? "";

  return {
    ulr, ktrcRef, displayLRN, receiptDate,
    condition_name, sealed_name, qtyStr,
    start_date, end_date, reportdate, dates,
    customerName, customerAddress, contactPerson, showContact, customerRef,
    productDesc, productName, grade, batchnoClean, brandValue,
    hasSpecs, test_results: toArray(test_results), remarkLines, signatories: finalSignatories,
    nablStatus, nablLogo, isDraft, isNabl, room_temperature,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML PRINT STYLES
// ─────────────────────────────────────────────────────────────────────────────
const BC = '#999'; // border colour

const SS = {
  bold: { fontWeight: 'bold' },

  infoWrap: { border: `1px solid ${BC}`, marginBottom: '8px' },
  infoRow: { display: 'flex', borderBottom: `1px solid ${BC}` },
  infoLeft: { width: '42%', padding: '6px', borderRight: `1px solid ${BC}`, boxSizing: 'border-box' },
  infoRight: { flex: 1, display: 'flex', flexDirection: 'column' },
  infoLabel: { width: '52%', padding: '4px', fontWeight: 'bold', borderRight: `1px solid ${BC}`, fontSize: '11.5px', boxSizing: 'border-box' },
  infoVal: { flex: 1, padding: '4px', fontSize: '11.5px', boxSizing: 'border-box' },
  infoFull: { padding: '5px', borderTop: `1px solid ${BC}`, fontSize: '11.5px', boxSizing: 'border-box' },

  rTable: { width: 'calc(100% - 2px)', borderCollapse: 'collapse', marginBottom: '10px', tableLayout: 'fixed', marginLeft: '1px' },
  thead: { backgroundColor: '#ffffff' },
  th: { padding: '4px', fontWeight: 'bold', textAlign: 'center', fontSize: '11.5px', border: `1px solid ${BC}` },
  td: { padding: '4px', textAlign: 'center', fontSize: '11.5px', border: `1px solid ${BC}` },

  secTitle: { fontWeight: 'bold', fontSize: '12.5px', marginBottom: '4px', marginTop: '5px' },
  endOfReport: { textAlign: 'center', fontWeight: 'bold', margin: '12px 0', fontSize: '11.5px' },
  remarkBox: { marginBottom: '8px', fontSize: '11.5px' },

  sigRow: { display: 'flex', flexWrap: 'wrap', marginTop: '10px', marginBottom: '4px', justifyContent: 'space-between' },
  sigRowSingle: { display: 'flex', flexWrap: 'wrap', marginTop: '10px', marginBottom: '4px', justifyContent: 'flex-start' },
  sigBox: { minWidth: '150px', fontSize: '11px', flex: 1, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' },
  sigBoxSingle: { minWidth: '150px', fontSize: '11px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' },
  sigImg: { width: '150px', height: '58px', objectFit: 'contain', marginBottom: '2px' },
  sigDig: { width: '180px', height: '78px', objectFit: 'contain' },
  sigElec: { fontSize: '9.5px', color: '#444', marginTop: '1px', textAlign: 'center' },
  sigTit: { fontSize: '10.5px', color: '#111', fontWeight: 'bold', marginBottom: '5px' },
  sigName: { fontWeight: 'bold', fontSize: '11px' },
  sigAuth: { fontSize: '9.5px', color: '#666' },

  draft: {
    position: 'absolute',
    top: '32%', left: '8%',
    fontSize: '130px',
    fontWeight: 'bold',
    color: '#cccccc',
    opacity: 0.28,
    transform: 'rotate(-45deg)',
    zIndex: -1,
  },
};

export function HtmlCustomerLeft({ data }) {
  return (
    <div style={SS.infoLeft}>
      <div style={{ ...SS.bold, fontSize: '11.5px', marginBottom: '2px' }}>Name and Address of Customer</div>
      <div style={{ fontSize: '11.5px' }}>{data.customerName}</div>
      <div style={{ fontSize: '11.5px' }}>{data.customerAddress}</div>
      {data.showContact && data.contactPerson
        ? <div style={{ fontSize: '10.5px', marginTop: '2px' }}>Contact Person: {data.contactPerson}</div>
        : null}
    </div>
  );
}

export function HtmlInfoRows({ data }) {
  const rows = [
    ['Laboratory Reference Number (LRN)', data.displayLRN],
    ['Date of Receipt', data.receiptDate],
    ['Condition, When Received', data.condition_name ?? '—'],
    ['Packing, When Received', data.sealed_name ?? '—'],
    ['Quantity Received (Approx.)', data.qtyStr],
    ['Date of Start Of Test', fmtDate(data.start_date)],
    ['Date of Completion', fmtDate(data.end_date)],
    ['Date of Reporting', fmtDate(data.reportdate ?? data.dates?.report_date)],
  ];
  return (
    <div style={SS.infoRight}>
      {rows.map(([label, val], i) => (
        <div key={i} style={{ ...SS.infoRow, borderBottom: i === rows.length - 1 ? 'none' : SS.infoRow.borderBottom }}>
          <div style={SS.infoLabel}>{label}</div>
          <div style={SS.infoVal}>{val ?? '—'}</div>
        </div>
      ))}
    </div>
  );
}

export function HtmlSampleRows({ data }) {
  return (
    <>
      <div style={SS.infoFull}>
        <span style={SS.bold}>Sample Identification: </span>{data.productDesc}
      </div>
      {data.customerRef && data.customerRef !== '-' && (
        <div style={{ ...SS.infoFull }}>
          <span style={SS.bold}>Customer Reference :- </span>{data.customerRef}
        </div>
      )}
      <div style={{ ...SS.infoFull }}>
        <span style={SS.bold}>Sample Particulars : </span>
        {data.productName}{hasGrade(data.grade) ? `, Grade: ${data.grade}` : ''}
        {data.brandValue ? `, ${data.brandValue}` : ''}
      </div>
      {data.room_temperature ? (
        <div style={{ ...SS.infoFull, display: 'flex' }}>
          <div style={{ width: '50%', fontWeight: 'bold' }}>Environmental Condition:</div>
          <div style={{ width: '50%', fontWeight: 'bold' }}>Room Temperature: {data.room_temperature}&deg;C</div>
        </div>
      ) : null}
    </>
  );
}

export function HtmlResultsTable({ data }) {
  const { test_results, hasSpecs } = data;
  const hasSplitSpecs = hasSpecs && test_results.some(r => r.specification && String(r.specification).includes('|'));

  return (
    <>
    <table style={SS.rTable}>
      <thead style={SS.thead}>
        {hasSpecs && hasSplitSpecs ? (
          <>
            <tr>
              <th rowSpan={2} style={{ ...SS.th, width: '5%' }}>S.NO</th>
              <th rowSpan={2} style={{ ...SS.th, width: '24%', textAlign: 'left' }}>PARAMETER</th>
              <th rowSpan={2} style={{ ...SS.th, width: '8%' }}>UNIT</th>
              <th rowSpan={2} style={{ ...SS.th, width: '13%' }}>RESULTS</th>
              <th rowSpan={2} style={{ ...SS.th, width: '22%' }}>TEST METHOD</th>
              <th colSpan={2} style={{ ...SS.th, width: '28%' }}>REQUIREMENT</th>
            </tr>
            <tr>
              <th style={{ ...SS.th, width: '14%' }}>ACCEPTABLE LIMIT</th>
              <th style={{ ...SS.th, width: '14%' }}>PERMISSIBLE LIMIT</th>
            </tr>
          </>
        ) : (
          <tr>
            <th style={{ ...SS.th, width: '5%' }}>S.NO</th>
            <th style={{ ...SS.th, width: '30%', textAlign: 'left' }}>PARAMETER</th>
            <th style={{ ...SS.th, width: '8%' }}>UNIT</th>
            <th style={{ ...SS.th, width: '14%' }}>RESULTS</th>
            <th style={{ ...SS.th, width: '25%' }}>TEST METHOD</th>
            {hasSpecs && (
              <th style={{ ...SS.th, width: '18%' }}>SPECIFICATIONS</th>
            )}
          </tr>
        )}
      </thead>
      <tbody>
        {test_results.length === 0 ? (
          <tr>
            <td colSpan={hasSpecs ? (hasSplitSpecs ? 7 : 6) : 5} style={{ padding: '6px', fontSize: '11.5px', textAlign: 'center', border: `1px solid ${BC}` }}>No test results found.</td>
          </tr>
        ) : (
          test_results.map((row, idx) => {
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
            const unitDisplay = row.unit?.description ?? row.unit?.name ?? row.unit ?? '—';
            const methodName = row.method?.name ?? row.method ?? '—';
            const resultStyles = { ...SS.td };

            let reqVal = '—';
            let permVal = '—';
            if (row.specification) {
              const specStr = String(row.specification);
              if (specStr.includes('|')) {
                const parts = specStr.split('|');
                reqVal = parts[0]?.trim() || '—';
                permVal = parts[1]?.trim() || '—';
              } else {
                reqVal = specStr.trim() || '—';
              }
            }

            return (
              <tr key={row.id ?? idx} style={{ pageBreakInside: 'avoid' }}>
                <td style={{ ...SS.td, width: '5%' }}>{row.sno ?? idx + 1}</td>
                <td style={{ ...SS.td, width: hasSplitSpecs ? '26%' : '30%', textAlign: 'left' }}>{row.parameter_name ?? ''}</td>
                <td style={{ ...SS.td, width: '8%' }}>{unitDisplay}</td>
                <td style={resultStyles}>{row.grading_table ? <GradingTable table={row.grading_table} mode="result" /> : displayResult}</td>
                <td style={{ ...SS.td, width: hasSplitSpecs ? '23%' : '25%' }}>{methodName}</td>
                {hasSpecs && (
                  row.grading_table ? (
                    <td colSpan={hasSplitSpecs ? 2 : 1} style={{ ...SS.td, width: hasSplitSpecs ? '26%' : '18%' }}><GradingTable table={row.grading_table} mode="spec" /></td>
                  ) : hasSplitSpecs ? (
                    <>
                      <td style={{ ...SS.td, width: '13%' }}>{reqVal}</td>
                      <td style={{ ...SS.td, width: '13%' }}>{permVal}</td>
                    </>
                  ) : (
                    <td style={{ ...SS.td, width: '18%' }}>{row.specification ?? '—'}</td>
                  )
                )}
              </tr>
            );
          })
        )}
      </tbody>
    </table>
    {hasSplitSpecs && hasBdlResult(test_results) && (
      <div style={{ marginTop: '5px', fontSize: '11px', textAlign: 'left', fontWeight: 'bold' }}>
        Abbreviation : BDL – Below detection limit
      </div>
    )}
    </>
  );
}

export function HtmlRemarks({ remarkLines }) {
  if (!remarkLines || !remarkLines.length) return null;
  return (
    <div style={SS.remarkBox}>
      <span style={SS.bold}>Remark: </span>
      <span>
        {remarkLines.map((line, i) => (
          <span key={i}>
            {i > 0 && <br />}
            {line}
          </span>
        ))}
      </span>
    </div>
  );
}

export function HtmlSignatories({ signatories }) {
  if (!signatories.length) return null;
  const isSingle = signatories.length === 1;

  return (
    <div style={isSingle ? SS.sigRowSingle : SS.sigRow}>
      {signatories.map((s, i) => (
        <div key={i} style={isSingle ? SS.sigBoxSingle : SS.sigBox}>
          {s.displayTitle ? <div style={SS.sigTit}>{s.displayTitle}</div> : null}
          {s.is_signed ? (
            <>
              {s.sign_image_url ? <img src={getPdfImageUrl(s.sign_image_url)} alt="" style={SS.sigImg} /> : null}
              {s.digital_signature_url ? <img src={getPdfImageUrl(s.digital_signature_url)} alt="" style={SS.sigDig} /> : null}
            </>
          ) : (
            <>
              <div style={SS.sigName}>{s.display_name ?? s.name ?? ''}</div>
              <div style={SS.sigAuth}>{s.authorizefor ?? ''}</div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// HTML WITH LETTER HEAD
// ═════════════════════════════════════════════════════════════════════════════
const S1 = {
  page: {
    fontFamily: 'Arial, Helvetica, sans-serif',
    fontSize: '12px',
    color: '#111',
    lineHeight: '1.3',
    position: 'relative',
    paddingLeft: '0px',
    paddingRight: '0px',
  },
  lhHeader: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    border: 'none',
    paddingBottom: '8px',
    marginBottom: '2px',
  },
  logoLeft: { width: '180px', height: '70px', objectFit: 'contain' },
  logoCenter: { width: '115px', height: '90px', objectFit: 'contain' },
  logoRight: { width: '220px', height: '110px', objectFit: 'contain' },
  // NEW: dedicated LRN row, sits in normal document flow right below the
  // letterhead logos so it never overlaps the KAILTECH logo image.
  lrnRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: '6px',
    fontSize: '11.5px',
  },
  pageRow: { display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '12px' },
  title: { textAlign: 'center', fontSize: '18.5px', fontWeight: 'bold', textDecoration: 'underline', marginBottom: '7px' },
  ulrRow: { display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '11.5px' },
  isoSide: {
    position: 'absolute',
    right: '-30px', bottom: '110px',
    fontSize: '11px', color: '#555',
    transform: 'rotate(90deg)',
    width: '165px',
    transformOrigin: 'bottom right',
  },
  footer: {
    borderTop: '1px solid #003366',
    paddingTop: '5px', fontSize: '11px',
    textAlign: 'center', color: '#333',
  },
  termsBox: {
    borderTop: '1px solid #bbb',
    paddingTop: '4px', fontSize: '10px', color: '#555', lineHeight: '1.4',
    marginTop: '4px'
  },
};

export function HtmlDocWithLH({ report }) {
  const data = extractData(report);

  return (
    <div style={S1.page}>
      {data.isDraft && <div style={SS.draft}>DRAFT</div>}
      <div style={S1.isoSide}>An ISO 9001 : 2015 Certified Laboratory</div>

      {/* Wrapper Table to handle repeated Header and Footer across multiple pages */}
      <table style={{ width: '100%', borderCollapse: 'collapse', border: 'none' }}>
        <thead style={{ display: 'table-header-group' }}>
          <tr>
            <td style={{ border: 'none', padding: 0 }}>
              {/* ── LETTER HEAD ────────────────────────────────── */}
              <table style={{ width: '100%', borderCollapse: 'collapse', border: 'none', marginBottom: '10px' }}>
                <tbody>
                  <tr>
                    <td style={{ width: '33%', textAlign: 'left', verticalAlign: 'top', border: 'none', padding: 0 }}>
                      <img src={`${window.location.origin}/images/krtc.jpg`} alt="" style={S1.logoLeft} />
                    </td>
                    <td style={{ width: '33%', textAlign: 'center', verticalAlign: 'top', border: 'none', padding: 0 }}>
                      {data.nablLogo ? <img src={getPdfImageUrl(data.nablLogo)} alt="" style={S1.logoCenter} /> : <div style={S1.logoCenter} />}
                    </td>
                    <td style={{ width: '33%', textAlign: 'right', verticalAlign: 'top', border: 'none', padding: 0 }}>
                      <img src={`${window.location.origin}/images/logo.png`} alt="" style={S1.logoRight} />
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* ── LRN & QR — placed BELOW the letterhead, in normal flow,
                     so it never overlaps the KAILTECH or KRTC logo image ── */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '6px', fontSize: '12px', paddingTop: data.isNabl ? '0px' : '25px' }}>
                <div style={{ paddingBottom: '4px' }}>
                  {data.isNabl && (
                    <img src={`${window.location.origin}/images/nabl_qr.png`} alt="NABL QR" style={{ width: '60px', height: '60px', objectFit: 'contain' }} />
                  )}
                </div>
                <div style={{ display: 'flex', gap: '15px' }}>
                  <span style={SS.bold}>LRN: {data.displayLRN}</span>
                  <span className="page-number" style={SS.bold}></span>
                </div>
              </div>
            </td>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td style={{ border: 'none', padding: 0 }}>
              <div style={S1.pageRow}>
                <div> </div>
                <div></div>
              </div>

              {data.nablStatus === 3 && (
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '4px' }}>
                  <img src={`${window.location.origin}/images/qai.jpeg`} alt="" style={{ width: '80px', height: '32px', objectFit: 'contain' }} />
                </div>
              )}

              <div style={S1.title}>TEST REPORT</div>

              <div style={S1.ulrRow}>
                <div><span style={SS.bold}>ULR:</span>{data.nablStatus === 1 && data.ulr ? data.ulr : ''}</div>
                <div style={SS.bold}>{data.ktrcRef || 'KTRC/QF/0708/01'}</div>
              </div>

              <div style={SS.infoWrap}>
                <div style={{ display: 'flex' }}>
                  <HtmlCustomerLeft data={data} />
                  <HtmlInfoRows data={data} />
                </div>
                <HtmlSampleRows data={data} />
              </div>

              <div style={SS.secTitle}>TEST RESULTS</div>
              <HtmlResultsTable data={data} />

              <HtmlRemarks remarkLines={data.remarkLines} />
              <div style={SS.endOfReport}>**End of Report**</div>
              <div style={{ height: '24px' }}></div>
            </td>
          </tr>
        </tbody>

        <tfoot style={{ display: 'table-footer-group' }}>
          <tr>
            <td style={{ border: 'none', padding: 0 }}>
              <HtmlSignatories signatories={data.signatories} />
              <div style={{ height: '6px' }}></div>
              <div style={S1.footer}>
                <div>Plot No. 141 C, Electronic Complex, Pardeshipura, Indore – 452010 (INDIA)  Ph. +91 – 4787555 (30 Lines), 4046055, 4048055</div>
                <div>Email : contact@kailtech.net, electronics@kailtech.net    Web : www.kailtech.net</div>
                <div>CIN-U73100MP2006PTC019008</div>
              </div>

              <div style={S1.termsBox}>
                <div style={{ fontWeight: 'bold', marginBottom: '1px' }}>Terms of Service :</div>
                <div>
                  1.Sample(s) not drawn by us, unless specified. 2.The results listed in the Test Report are for the submitted samples and tested parameters only.
                  3.This Report is issued only after customer&apos;s acceptance of our terms and conditions. 4.Sample is likely to be consumed and/or destructed during testing.
                  5.Sample will be disposed after 7 days from the date of issue of Test Report, unless otherwise specified and accepted by us.
                  6.This report cannot be reproduced and/or cannot be used in part or full in any media, unless permitted by us in writing.
                  7.Liability of our Laboratory is limited to the Invoiced amount only. 8.Reports not given with ULR are not under NABL scope.
                  9.All disputes subject to jurisdiction of the courts of Indore(India) only.
                </div>
              </div>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
HtmlDocWithLH.propTypes = { report: PropTypes.object.isRequired };

export function printReport(report, title) {
  const data = extractData(report);
  const safeTitle = data.ulr || data.ktrcRef || title || 'Test_Report';
  const bodyHtml = renderToStaticMarkup(<HtmlDocWithLH report={report} />);

  const full = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    @page { size: A4; margin: 8mm 6mm; }
    body  { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #111; background: #fff; counter-reset: page; }
    .page-number::after { counter-increment: page; content: "Page " counter(page) " of 1"; }
    @media print { 
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      head { display: none; }
    }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`;

  const win = window.open(`/${safeTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`, '_blank');
  if (!win) { toast.error('Pop-up blocked — please allow pop-ups and try again.'); return; }

  // Write the HTML to the new window
  win.document.open();
  win.document.write(full);
  win.document.close();

  win.onload = () => {
    win.focus();
  };

}

export function PrintExportTestingReportButton({ report, className }) {
  const btnClass = className ?? 'rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-cyan-600 inline-block text-center cursor-pointer';
  const [blobUrl, setBlobUrl] = useState('#');

  useEffect(() => {
    if (!report) return;
    try {
      const data = extractData(report);
      const safeTitle = data.ulr || data.ktrcRef || 'Test_Report';
      const bodyHtml = renderToStaticMarkup(<HtmlDocWithLH report={report} />);
      const full = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    @page { size: A4; margin: 8mm 6mm; }
    body  { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #111; background: #fff; counter-reset: page; }
    .page-number::after { counter-increment: page; content: "Page " counter(page) " of 1"; }
    @media print { 
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      head { display: none; }
    }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
      const blob = new Blob([full], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      setBlobUrl(url);
      return () => URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Failed to generate report blob', e);
    }
  }, [report]);

  return (
    <a href={blobUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => {
      // If it's a left click and blob hasn't generated yet, fallback to original behavior
      if (blobUrl === '#' && e.button === 0) {
        e.preventDefault();
        printReport(report, 'Test Report');
      }
    }} className={btnClass}>
      Print Report With Letter Head
    </a>
  );
}
PrintExportTestingReportButton.propTypes = { report: PropTypes.object.isRequired, className: PropTypes.string };