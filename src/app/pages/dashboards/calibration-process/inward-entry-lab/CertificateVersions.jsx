// Original and revised certificate copies of one instrument (17-Dec-2026). Read-only list of the files saved on the server; a missing copy says so.
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import axios from "utils/axios";

export default function CertificateVersions({ inwardId, instId, onClose }) {
  const [s, setS] = useState({ loading: true, data: null, error: "" });
  useEffect(() => {
    let alive = true;
    axios
      .get("/calibrationprocess/certificate-versions", { params: { inwardid: inwardId, instid: instId } })
      .then((r) => alive && setS({ loading: false, data: r.data, error: "" }))
      .catch((e) => alive && setS({ loading: false, data: null, error: e?.response?.data?.message || "Could not load the certificate versions" }));
    return () => {
      alive = false;
    };
  }, [inwardId, instId]);
  const link = (url, text) => (url ? <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-600 hover:underline">{text}</a> : <span className="text-gray-400">Not available</span>);
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-lg bg-white p-5 shadow-xl dark:bg-dark-800" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-gray-800 dark:text-dark-50">Certificate versions</h3>
            <p className="text-xs text-gray-500">{s.data?.brn || ""} - the original certificate and every revised copy saved on the server</p>
          </div>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100">Close</button>
        </div>
        {s.loading ? <div className="text-sm text-gray-500">Loading...</div> : s.error ? <div className="text-sm text-red-600">{s.error}</div> : (
          <table className="w-full text-sm">
            <thead className="bg-gray-100 text-left text-xs uppercase text-gray-600 dark:bg-dark-700 dark:text-dark-200">
              <tr><th className="px-3 py-2">Version</th><th className="px-3 py-2">Certificate no</th><th className="px-3 py-2">Certificate</th><th className="px-3 py-2">With letterhead</th></tr>
            </thead>
            <tbody>
              {s.data.versions.map((v) => (
                <tr key={v.rev} className="border-t border-gray-100 align-top dark:border-dark-600">
                  <td className="px-3 py-2 font-medium">{v.label}{v.current ? <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">latest</span> : null}</td>
                  <td className="px-3 py-2">{v.certificate_no}{v.amendment ? <span className="block text-[11px] text-gray-500">Amendment in {v.amendment}</span> : null}</td>
                  <td className="px-3 py-2">{link(v.pdf, "Open PDF")}</td>
                  <td className="px-3 py-2">{link(v.letterhead, "Open PDF")}{!v.letterhead && v.letterhead_note ? <span className="block text-[11px] text-gray-500">{v.letterhead_note}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

CertificateVersions.propTypes = { inwardId: PropTypes.any, instId: PropTypes.any, onClose: PropTypes.func };
