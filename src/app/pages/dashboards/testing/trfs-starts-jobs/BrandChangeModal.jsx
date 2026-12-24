import { useState } from "react";
import axios from "utils/axios";
import { toast } from "sonner";

export default function BrandChangeModal({ item, me, onClose, onSaved }) {
  const [text, setText] = useState(item.brand ?? "");
  const [reason, setReason] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const ready = text.trim() && text.trim() !== String(item.brand ?? "").trim() && reason.trim() && agreed;

  const save = async () => {
    setSaving(true);
    try {
      const r = await axios.post("/testing/brand-change/request", { trfproduct: item.id, new_brand: text.trim(), reason: reason.trim(), declaration: true });
      toast.success(r.data?.message);
      onSaved();
    } catch (e) {
      toast.error(e.response?.data?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg space-y-3 rounded-lg bg-white p-5 text-sm shadow-xl dark:bg-dark-800">
        <h3 className="text-base font-semibold">Edit Brand/Source - {item.product_name}</h3>
        <p className="text-xs text-gray-500">Present: {item.brand || "-"}</p>
        <textarea rows={4} maxLength={400} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded border border-gray-300 p-2 dark:border-dark-500 dark:bg-dark-700" />
        <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for the change (required)" className="w-full rounded border border-gray-300 p-2 dark:border-dark-500 dark:bg-dark-700" />
        <label className="flex gap-2">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>{me.declaration}</span>
        </label>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2">Cancel</button>
          <button type="button" disabled={!ready || saving} onClick={save} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            {saving ? "Saving…" : me.needs_approval ? "Send for approval" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
