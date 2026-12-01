// 2026-12-01: quotation-only contact persons. The BD can add / edit / remove the persons (name, designation, e-mail,
// mobile) that appear on THIS quotation. Nothing is written to the customer master (that needs management approval).
// `rows` null / untouched in the parent = the quotation keeps its old single contact (nothing is saved).
import { toast } from "sonner";

const cell = "h-9 w-full rounded-md border border-gray-300 px-2 text-sm outline-none focus:ring-1 focus:ring-blue-500 dark:border-dark-500 dark:bg-dark-800";

// first rows shown in the form: the selected master contact, else the typed contact of a non-master customer
export function seedContacts(contacts, cperson, f) {
  const m = (contacts || []).find((c) => String(c.id) === String(cperson));
  if (m) return [{ name: m.name || "", designation: m.designation || "", email: m.email || "", mobile: m.mobile || "" }];
  if (f?.contactpersonname) {
    return [{ name: f.contactpersonname || "", designation: f.concernpersondesignation || "", email: f.concernpersonemail || "", mobile: f.concernpersonmobile || "" }];
  }
  return [];
}

export async function loadQuotationContacts(axios, vertical, id) {
  try {
    const res = await axios.get(`/sales/quotation-contacts/${vertical}/${id}`);
    return (res.data?.data || []).map((r) => ({ name: r.name || "", designation: r.designation || "", email: r.email || "", mobile: r.mobile || "" }));
  } catch {
    return [];
  }
}

// call after the quotation itself was saved; returns true / false (a failure is shown, the quotation stays saved)
export async function saveQuotationContacts(axios, vertical, id, rows) {
  if (!id || !Array.isArray(rows)) return true;
  try {
    const res = await axios.post("/sales/quotation-contacts/save", { vertical, quotation_id: Number(id), contacts: rows });
    if (!res.data?.status) {
      toast.error(res.data?.message || "Quotation saved, but the contact persons could not be saved");
      return false;
    }
    return true;
  } catch (e) {
    toast.error(e?.response?.data?.message || "Quotation saved, but the contact persons could not be saved");
    return false;
  }
}

export default function QuotationContacts({ rows, onChange, disabled }) {
  const list = rows || [];
  const set = (i, k, v) => onChange(list.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="rounded-lg border border-gray-200 p-3 dark:border-dark-500">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-gray-800 dark:text-dark-50">Contact persons on this quotation</div>
          <div className="text-xs text-gray-500">Add, change or remove persons here. They appear on this quotation only and are not saved in the customer master.</div>
        </div>
        {!disabled && (
          <button type="button" onClick={() => onChange([...list, { name: "", designation: "", email: "", mobile: "" }])} className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">
            + Add person
          </button>
        )}
      </div>
      {list.length === 0 && <div className="py-2 text-xs text-gray-500">No person added. Press &quot;+ Add person&quot; to add one.</div>}
      {list.map((r, i) => (
        <div key={i} className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-[1.4fr_1.2fr_1.4fr_1fr_auto]">
          <input className={cell} placeholder="Name" value={r.name} disabled={disabled} onChange={(e) => set(i, "name", e.target.value)} />
          <input className={cell} placeholder="Designation" value={r.designation} disabled={disabled} onChange={(e) => set(i, "designation", e.target.value)} />
          <input className={cell} type="email" placeholder="E-mail" value={r.email} disabled={disabled} onChange={(e) => set(i, "email", e.target.value)} />
          <input className={cell} placeholder="Mobile" value={r.mobile} disabled={disabled} onChange={(e) => set(i, "mobile", e.target.value)} />
          {!disabled && (
            <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} className="h-9 rounded-md border border-red-300 px-3 text-xs font-semibold text-red-600 hover:bg-red-50">
              Remove
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
