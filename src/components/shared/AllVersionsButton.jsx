import { useState } from "react";
import { createPortal } from "react-dom";
import PropTypes from "prop-types";
import axios from "utils/axios";

// 18-Dec-2026: every copy of a modified report from the original to the latest (GET /testing/reissue/versions/:id, additive)
export function AllVersionsButton({ id, label = "All Versions" }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const show = () => {
    setOpen(true);
    setErr("");
    axios.get(`/testing/reissue/versions/${id}`).then((r) => setList(r.data?.data || [])).catch((e) => setErr(e?.response?.data?.message || "Could not load the versions"));
  };
  return (
    <>
      <button type="button" onClick={show} className="rounded-md bg-indigo-500 px-2 py-1 text-center text-[10.5px] whitespace-nowrap font-semibold text-white shadow-sm transition hover:bg-indigo-600">{label}</button>
      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-3xl overflow-auto rounded-lg bg-white p-4 text-sm shadow-xl dark:bg-dark-800" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-base font-semibold text-gray-800 dark:text-dark-100">All report versions (ID {id})</h4>
              <button type="button" onClick={() => setOpen(false)} className="rounded bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-700">Close</button>
            </div>
            {err ? <div className="text-red-600">{err}</div> : !list ? <div className="text-gray-500">Loading...</div> : (
              <table className="w-full">
                <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700"><tr><th className="px-2 py-1.5">Version</th><th className="px-2 py-1.5">Report no</th><th className="px-2 py-1.5">Issued</th><th className="px-2 py-1.5">Report</th><th className="px-2 py-1.5">With letterhead</th></tr></thead>
                <tbody>
                  {list.map((v, idx) => (
                    <tr key={v.rev} className="border-t border-gray-100 align-top dark:border-dark-600">
                      <td className="px-2 py-1.5 font-medium">{v.label}{idx === list.length - 1 ? <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">LATEST (final)</span> : null}</td>
                      <td className="px-2 py-1.5">
                        {v.report_no}
                        {v.amendment ? <span className="block text-[11px] text-gray-500">Amendment in {v.amendment}</span> : null}
                        {v.prepared_by || v.approved_by ? <span className="block text-[11px] text-gray-500">{v.prepared_by ? `Prepared by ${v.prepared_by}` : ""}{v.approved_by ? ` · Approved by ${v.approved_by}` : ""}</span> : null}
                        {(v.detail || []).length > 0 && (
                          <details className="mt-1 text-[11px]">
                            <summary className="cursor-pointer font-semibold text-indigo-600">What was changed</summary>
                            <table className="mt-1 w-full border border-gray-200">
                              <thead className="bg-gray-50 text-left"><tr><th className="px-1.5 py-0.5">Field</th><th className="px-1.5 py-0.5">Was</th><th className="px-1.5 py-0.5">Changed to</th></tr></thead>
                              <tbody>
                                {v.detail.map((d, i) => (
                                  <tr key={i} className="border-t border-gray-100 align-top"><td className="px-1.5 py-0.5 font-medium">{d.field}</td><td className="whitespace-pre-line px-1.5 py-0.5 text-gray-600">{d.from || "-"}</td><td className="whitespace-pre-line px-1.5 py-0.5">{d.to}</td></tr>
                                ))}
                              </tbody>
                            </table>
                          </details>
                        )}
                      </td>
                      <td className="px-2 py-1.5">{v.issued_on ? String(v.issued_on).slice(0, 10).split("-").reverse().join("-") : "-"}</td>
                      <td className="px-2 py-1.5">{v.pdf ? <a href={v.pdf} target="_blank" rel="noreferrer" className="font-medium text-primary-600 hover:underline">Open PDF</a> : <span className="text-gray-400">Not available</span>}</td>
                      <td className="px-2 py-1.5">{v.letterhead ? <a href={v.letterhead} target="_blank" rel="noreferrer" className="font-medium text-primary-600 hover:underline">Open PDF</a> : <span className="text-gray-400">Not available</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

AllVersionsButton.propTypes = { id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired, label: PropTypes.string };
