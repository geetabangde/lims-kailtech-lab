// Aggregate "Size and Grading" - weight entry (IS 2386 Part 1), as in the lab's SAND-AGGREGATES.xlsx (05-Dec-2026, Sohail).
// The engineer types the sample weight and the weight retained on each sieve (+ one optional extra sieve for coarse aggregate);
// % retained, cumulative % and % passing are worked out here. The % passing of the standard sieves is handed back through
// onPassing(index, value) so the page saves it as the readings exactly as before; the typed weights are saved separately.
import PropTypes from "prop-types";

const th = "border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-600 dark:border-gray-700 dark:text-gray-300";
const td = "border border-gray-300 px-2 py-1 text-sm text-center dark:border-gray-700";
const inp = "w-28 rounded border border-gray-300 px-2 py-1 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200";

const num = (v) => (v === "" || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));

/** Rows coarse -> fine (extra sieve placed by its size) with % retained, cumulative %, % passing. */
export function computeGrading(labels, raw) {
  const w = num(raw?.sample_weight);
  const stack = labels.map((l, i) => ({ key: `s${i}`, index: i, sieve: l, size: Number(l), retained: raw?.retained?.[i] ?? "" }));
  const ex = raw?.extra;
  if (ex && num(ex.sieve) !== null && num(ex.sieve) > 0) {
    stack.push({ key: "extra", index: -1, sieve: String(ex.sieve), size: Number(ex.sieve), retained: ex.retained ?? "", extra: true });
  }
  stack.sort((a, b) => b.size - a.size);
  let cum = 0;
  let total = 0;
  const rows = stack.map((r) => {
    const rv = num(r.retained);
    if (w === null || w <= 0 || rv === null) return { ...r, pct: null, cum: null, passing: null };
    total += rv;
    const pct = (rv / w) * 100;
    cum += pct;
    return { ...r, pct, cum, passing: 100 - cum };
  });
  return { rows, total, weight: w };
}

export function GradingWeightEntry({ labels, raw, onChange, readOnly, allowExtra }) {
  const { rows, total, weight } = computeGrading(labels, raw);
  const set = (patch) => onChange({ ...raw, ...patch });
  const setRetained = (i, v) => {
    const ret = [...(raw?.retained ?? labels.map(() => ""))];
    ret[i] = v;
    set({ retained: ret });
  };
  const f2 = (v) => (v === null ? "—" : v.toFixed(2));
  const over = weight !== null && total > weight + 1e-6;

  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-medium text-gray-700 dark:text-gray-200">Weight of sample (g):</span>
        {readOnly ? (
          <b>{raw?.sample_weight ?? "—"}</b>
        ) : (
          <input type="number" min="0" step="any" className={inp} value={raw?.sample_weight ?? ""} onChange={(e) => set({ sample_weight: e.target.value })} />
        )}
        <span className="text-xs text-gray-500">IS 2386 (Part 1) : 1963 - enter the weight retained on each sieve</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-100 dark:bg-gray-800">
              <th className={th}>IS Sieve (mm)</th>
              <th className={th}>Retained weight (g)</th>
              <th className={th}>% of Retained Wt.</th>
              <th className={th}>Cumulative %</th>
              <th className={th}>% Passing</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className={r.extra ? "bg-amber-50 dark:bg-amber-900/20" : ""}>
                <td className={td}>
                  {r.sieve}
                  {r.extra && <span className="ml-1 text-[10px] text-amber-700">(extra)</span>}
                </td>
                <td className={td}>
                  {readOnly || r.extra ? (
                    r.retained === "" ? "—" : r.retained
                  ) : (
                    <input type="number" min="0" step="any" className={inp} value={r.retained} onChange={(e) => setRetained(r.index, e.target.value)} />
                  )}
                </td>
                <td className={td}>{f2(r.pct)}</td>
                <td className={td}>{f2(r.cum)}</td>
                <td className={`${td} font-semibold`}>{f2(r.passing)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {allowExtra && !readOnly && (
        <div className="flex flex-wrap items-center gap-2 rounded border border-dashed border-amber-300 px-3 py-2 text-sm">
          <span className="text-gray-700 dark:text-gray-200">Extra sieve (only if needed):</span>
          <input type="number" min="0" step="any" placeholder="sieve mm" className={inp} value={raw?.extra?.sieve ?? ""}
            onChange={(e) => set({ extra: { ...(raw?.extra ?? {}), sieve: e.target.value } })} />
          <input type="number" min="0" step="any" placeholder="retained g" className={inp} value={raw?.extra?.retained ?? ""}
            onChange={(e) => set({ extra: { ...(raw?.extra ?? {}), retained: e.target.value } })} />
          {(raw?.extra?.sieve || raw?.extra?.retained) && (
            <button type="button" className="text-xs text-red-600 underline" onClick={() => set({ extra: null })}>remove</button>
          )}
        </div>
      )}
      <div className={`text-xs ${over ? "font-semibold text-red-600" : "text-gray-500"}`}>
        Total retained: {total.toFixed(2)} g{weight !== null ? ` of ${weight} g` : ""}
        {over ? " - more than the sample weight, please check" : ""}
      </div>
    </div>
  );
}

GradingWeightEntry.propTypes = {
  labels: PropTypes.array.isRequired,
  raw: PropTypes.object,
  onChange: PropTypes.func,
  readOnly: PropTypes.bool,
  allowExtra: PropTypes.bool,
};
