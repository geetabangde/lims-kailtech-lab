// Lead Management - "Send mail" re-certification reminder (Pooja). v2 (15-Dec-2026): recipient chips (add / remove, To and CC), up to 10 extra
// documents, tick-boxes for the fixed attachments, confirmation check-boxes (ticked by default, kept in the MIS Email Log), and a window that can be
// dragged by its title bar. "Send test copy to me" sends the same mail only to the signed-in user.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PropTypes from "prop-types";
import axios from "utils/axios";
import { toast } from "sonner";

const FILTER_KEY = "lead-mgmt-filters-v1"; // the due-date window picked on the Lead Managements page
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const splitText = (t) => String(t || "").split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
const MAX_FILES = 10;
const MAX_EACH = 10 * 1024 * 1024;
const MAX_TOTAL = 20 * 1024 * 1024;
const TYPES = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png"];
const mb = (n) => `${(n / 1048576).toFixed(n < 1048576 ? 2 : 1)} MB`;

function Chips({ label, list, setList, placeholder }) {
  const [text, setText] = useState("");
  const commit = (t, final) => {
    const tokens = splitText(t);
    const endsSep = /[\s,;]$/.test(t);
    const take = final || endsSep ? tokens : tokens.slice(0, -1);
    const keep = final || endsSep ? [] : tokens.slice(-1);
    const good = [];
    const bad = [];
    take.forEach((x) => (EMAIL_RE.test(x) ? good.push(x.toLowerCase()) : bad.push(x)));
    if (good.length) setList([...new Set([...list, ...good])]);
    setText([...bad, ...keep].join(" "));
    if (bad.length) toast.error(`Invalid e-mail address: ${bad.join(", ")}`);
  };
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-dark-200">{label}</label>
      <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 rounded border border-gray-300 px-2 py-1.5 dark:border-dark-500 dark:bg-dark-700">
        {list.map((e) => (
          <span key={e} className="inline-flex items-center gap-1 rounded-full bg-primary-100 px-2.5 py-0.5 text-xs font-medium text-primary-800 dark:bg-primary-900/40 dark:text-primary-200">
            {e}
            <button type="button" onClick={() => setList(list.filter((x) => x !== e))} className="font-bold leading-none hover:text-red-600" title="Remove">×</button>
          </span>
        ))}
        <input
          value={text}
          onChange={(e) => { setText(e.target.value); if (/[\s,;]$/.test(e.target.value)) commit(e.target.value, false); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(text, true); } }}
          onBlur={() => text.trim() && commit(text, true)}
          placeholder={list.length ? "Add another..." : placeholder}
          className="min-w-[160px] flex-1 border-0 bg-transparent p-0 text-sm outline-none focus:ring-0"
        />
      </div>
    </div>
  );
}
Chips.propTypes = { label: PropTypes.string, list: PropTypes.array, setList: PropTypes.func, placeholder: PropTypes.string };

export function ReminderMailModal({ customerId, customerName, onClose }) {
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [toList, setToList] = useState([]);
  const [ccList, setCcList] = useState([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [includeList, setIncludeList] = useState(true);
  const [useProfile, setUseProfile] = useState(true);
  const [useScope, setUseScope] = useState(true);
  const [files, setFiles] = useState([]);
  const [okChecked, setOkChecked] = useState(true); // confirmation boxes are ticked by default (lab request); the sender can untick, then Send is disabled
  const [okResp, setOkResp] = useState(true);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef(null);
  const fileRef = useRef(null);

  const win = (() => {
    try {
      const f = JSON.parse(sessionStorage.getItem(FILTER_KEY) || "{}");
      return { from: f.from || undefined, to: f.to || undefined };
    } catch {
      return {};
    }
  })();

  useEffect(() => {
    let alive = true;
    axios
      .get("/calibrationprocess/lead-reminder/preview", { params: { customerid: customerId, ...win } })
      .then((r) => {
        if (!alive) return;
        const d = r.data?.data;
        setData(d);
        setToList(d?.recipients || []);
        setSubject(d?.subject || "");
        setBody(d?.body || "");
        setLoading(false);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e?.response?.data?.message || "Could not prepare the reminder.");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId]);

  // drag the window by its title bar
  const onDown = (e) => {
    if (e.target.closest("button")) return;
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
    const move = (ev) => drag.current && setPos({ x: drag.current.ox + ev.clientX - drag.current.sx, y: drag.current.oy + ev.clientY - drag.current.sy });
    const up = () => {
      drag.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const addFiles = (list) => {
    const next = [...files];
    for (const f of Array.from(list || [])) {
      const ext = (f.name.split(".").pop() || "").toLowerCase();
      if (!TYPES.includes(ext)) { toast.error(`${f.name}: file type not allowed (${TYPES.join(", ")})`); continue; }
      if (f.size > MAX_EACH) { toast.error(`${f.name}: larger than 10 MB`); continue; }
      if (next.length >= MAX_FILES) { toast.error(`Up to ${MAX_FILES} documents can be attached`); break; }
      if (next.some((x) => x.name === f.name && x.size === f.size)) continue;
      next.push(f);
    }
    const total = next.reduce((s, f) => s + f.size, 0);
    if (total > MAX_TOTAL) { toast.error("The documents together are larger than 20 MB"); return; }
    setFiles(next);
    if (fileRef.current) fileRef.current.value = "";
  };

  const send = async (test) => {
    if (!test) {
      if (toList.length === 0) { toast.error("Add at least one recipient."); return; }
      if (!window.confirm(`Send this reminder to ${toList.join(", ")}?`)) return;
    }
    const fd = new FormData();
    fd.append("customerid", customerId);
    if (win.from) fd.append("from", win.from);
    if (win.to) fd.append("to_date", win.to);
    fd.append("subject", subject);
    fd.append("body", body);
    fd.append("test", test ? "1" : "0");
    fd.append("declaration", okChecked && okResp ? "1" : "0");
    fd.append("include_list", includeList ? "1" : "0");
    fd.append("use_profile", useProfile ? "1" : "0");
    fd.append("use_scope", useScope ? "1" : "0");
    toList.forEach((e) => fd.append("to[]", e));
    ccList.forEach((e) => fd.append("cc[]", e));
    files.forEach((f) => fd.append("files[]", f));
    setSending(true);
    try {
      const r = await axios.post("/calibrationprocess/lead-reminder/send", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success(r.data?.message || "Sent.");
      if (!test) onClose();
    } catch (e) {
      toast.error(e?.response?.data?.message || "The e-mail could not be sent.");
    } finally {
      setSending(false);
    }
  };

  const items = data?.items || [];
  const shown = showAll ? items : items.slice(0, 6);
  const att = data?.attachments || {};
  const field = "w-full rounded border border-gray-300 px-2 py-1.5 text-sm dark:border-dark-500 dark:bg-dark-700";
  const canSend = okChecked && okResp && !sending;

  return createPortal(
    <div className="fixed inset-0 z-[1000] bg-black/30">
      <div className="absolute left-1/2 top-[5vh] w-[min(52rem,94vw)]" style={{ transform: `translate(calc(-50% + ${pos.x}px), ${pos.y}px)` }}>
        <div className="flex max-h-[90vh] flex-col overflow-hidden rounded-lg bg-white shadow-2xl dark:bg-dark-800">
          <div onPointerDown={onDown} className="flex cursor-move select-none items-center justify-between border-b border-gray-200 bg-gray-50 px-4 py-2.5 dark:border-dark-600 dark:bg-dark-700" title="Drag to move this window">
            <h3 className="text-base font-semibold text-gray-800 dark:text-dark-50">Reminder mail - {customerName}</h3>
            <button type="button" onClick={onClose} className="rounded px-2 py-1 text-sm font-medium text-gray-600 hover:bg-gray-200 dark:text-dark-200 dark:hover:bg-dark-600">Close ✕</button>
          </div>
          <div className="overflow-y-auto p-5">
            {loading ? (
              <p className="text-sm text-gray-500">Preparing...</p>
            ) : error ? (
              <p className="text-sm text-red-600">{error}</p>
            ) : (
              <div className="space-y-3 text-sm">
                {!data.live ? <div className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">Live sending to customers is switched off: the mail will only reach you / the test mailbox.</div> : null}
                <Chips label="To (customer e-mail) - add or remove addresses" list={toList} setList={setToList} placeholder="Type an address, then comma / space / Enter" />
                <Chips label="CC (optional; info@ is added automatically)" list={ccList} setList={setCcList} placeholder="Add CC addresses" />
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-dark-200">Subject</label>
                  <input value={subject} onChange={(e) => setSubject(e.target.value)} className={field} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-dark-200">Message</label>
                  <textarea rows={10} value={body} onChange={(e) => setBody(e.target.value)} className={field} />
                </div>

                <div className="rounded border border-gray-200 p-3 dark:border-dark-600">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-gray-600 dark:text-dark-200">Attachments</div>
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={files.length >= MAX_FILES} className="rounded border border-primary-500 px-3 py-1 text-xs font-medium text-primary-600 hover:bg-primary-50 disabled:opacity-50 dark:hover:bg-dark-700">+ Attach documents</button>
                    <input ref={fileRef} type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" className="hidden" onChange={(e) => addFiles(e.target.files)} />
                  </div>
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={includeList} onChange={(e) => setIncludeList(e.target.checked)} /> Equipment due list (PDF, {items.length} item{items.length === 1 ? "" : "s"}) - made automatically</label>
                  {Object.entries(att).map(([k, a]) => (
                    <label key={k} className={`mt-1 flex items-center gap-2 text-xs ${a.available ? "" : "text-amber-700"}`}>
                      <input type="checkbox" disabled={!a.available} checked={a.available && (k === "profile" ? useProfile : useScope)} onChange={(e) => (k === "profile" ? setUseProfile(e.target.checked) : setUseScope(e.target.checked))} />
                      {a.label} {a.available ? "(saved copy)" : "- no saved copy yet: attach it with the button above"}
                    </label>
                  ))}
                  {files.length ? (
                    <ul className="mt-2 divide-y divide-gray-100 rounded border border-gray-200 text-xs dark:divide-dark-600 dark:border-dark-600">
                      {files.map((f, i) => (
                        <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 px-2 py-1.5">
                          <span className="truncate">{f.name} <span className="text-gray-500">({mb(f.size)})</span></span>
                          <button type="button" onClick={() => setFiles(files.filter((_, k) => k !== i))} className="font-bold text-red-600 hover:underline" title="Remove">Remove</button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="mt-1 text-[11px] text-gray-500">Up to 10 documents (PDF, Word, Excel, JPG, PNG), 10 MB each, 20 MB together. {files.length}/10 attached.</div>
                </div>

                <details className="rounded border border-gray-200 dark:border-dark-600">
                  <summary className="cursor-pointer px-3 py-1.5 text-xs font-semibold text-gray-600 dark:text-dark-200">Equipment due ({items.length})</summary>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-100 dark:bg-dark-700"><tr>{["Equipment", "Make / Model", "Serial No", "ID No", "Due date"].map((h) => <th key={h} className="px-2 py-1.5 text-left font-semibold">{h}</th>)}</tr></thead>
                      <tbody>
                        {shown.map((i, k) => (
                          <tr key={k} className="border-t border-gray-100 dark:border-dark-600">
                            <td className="px-2 py-1">{i.name}</td><td className="px-2 py-1">{[i.make, i.model].filter(Boolean).join(" / ")}</td><td className="px-2 py-1">{i.serialno}</td><td className="px-2 py-1">{i.idno}</td><td className="px-2 py-1">{i.duedate}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {items.length > 6 ? <button type="button" onClick={() => setShowAll((v) => !v)} className="w-full py-1.5 text-xs text-primary-600 hover:underline">{showAll ? "Show fewer" : `Show all ${items.length}`}</button> : null}
                  </div>
                </details>

                <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-800 dark:bg-indigo-900/20">
                  <p className="text-[11px] text-indigo-900/80 dark:text-indigo-300">By sending this reminder to a customer you confirm the following (recorded in the MIS Email Log with your name, date and time):</p>
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input type="checkbox" checked={okChecked} onChange={(e) => setOkChecked(e.target.checked)} className="mt-0.5 rounded text-indigo-600" />
                    <span className="text-xs font-medium text-gray-800 dark:text-gray-200">I have thoroughly checked the e-mail recipients, the message and every attachment.</span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input type="checkbox" checked={okResp} onChange={(e) => setOkResp(e.target.checked)} className="mt-0.5 rounded text-indigo-600" />
                    <span className="text-xs font-medium text-gray-800 dark:text-gray-200">I take full responsibility for sending this e-mail to the customer.</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {!(okChecked && okResp) ? <span className="mr-auto text-xs text-amber-700">Tick both confirmations to enable Send.</span> : null}
                  <button type="button" disabled={sending} onClick={() => send(true)} className="rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-60 dark:border-dark-500">Send test copy to me</button>
                  <button type="button" disabled={!canSend || (includeList && items.length === 0)} onClick={() => send(false)} className="rounded bg-primary-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-60">{sending ? "Sending..." : "Send to customer"}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

ReminderMailModal.propTypes = { customerId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired, customerName: PropTypes.string, onClose: PropTypes.func.isRequired };
