// Option B: clause-wise "Bill items" rendered as aligned table rows under the main invoice table header (no repeated header).
import PropTypes from "prop-types";

const money = (v) => Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

const sortBisItems = (list) =>
  [...(list || [])].sort((a, b) => {
    const na = parseInt(String(a.srno ?? "").replace(/\D+/g, ""), 10);
    const nb = parseInt(String(b.srno ?? "").replace(/\D+/g, ""), 10);
    if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
    return String(a.srno ?? "").localeCompare(String(b.srno ?? ""), undefined, { numeric: true }) || (a.id - b.id);
  });

export function BisParameterPicker({ info, sel, onChange, hasMeterGlobal }) {
  if (!info) {
    return (
      <tr>
        <td colSpan={hasMeterGlobal ? 5 : 4} className="px-3 py-2 text-xs text-gray-400">
          Loading bill items…
        </td>
      </tr>
    );
  }
  const billItems = sortBisItems(info.bill_items);
  if (!billItems.length) {
    return (
      <tr>
        <td colSpan={hasMeterGlobal ? 5 : 4} className="px-3 py-2 text-xs text-gray-400">
          No bill items configured in Test Packages — billing complete package.
        </td>
      </tr>
    );
  }

  const keepItems = sel?.mode === "items" ? (sel.keepItems || {}) : Object.fromEntries(billItems.map((b) => [b.id, true]));
  const visibleItems = billItems.filter((b) => keepItems[b.id]);

  return (
    <>
      {visibleItems.map((b, idx) => (
        <tr key={b.id} className="dark:hover:bg-dark-700 hover:bg-gray-50">
          <td className="dark:text-dark-400 px-3 py-2 text-center text-xs text-gray-500">
            {idx + 1}
          </td>
          <td className="dark:text-dark-100 px-3 py-2 text-xs text-gray-800">
            {b.name}
          </td>
          {hasMeterGlobal && <td className="px-3 py-2" />}
          <td className="dark:text-dark-100 px-3 py-2 text-xs font-medium text-gray-800">
            Rs {money(b.price)}
          </td>
          <td className="px-3 py-2">
            <button
              type="button"
              onClick={() => onChange({ mode: "items", keep: {}, keepItems: { ...keepItems, [b.id]: false } })}
              title="Remove item"
              className="rounded bg-red-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-600"
            >
              X
            </button>
          </td>
        </tr>
      ))}
    </>
  );
}

BisParameterPicker.propTypes = {
  info: PropTypes.object,
  sel: PropTypes.object,
  onChange: PropTypes.func.isRequired,
  hasMeterGlobal: PropTypes.bool,
};
