// Clause / parameter lines of a BIS bill on the Edit page (24-Dec-2026): change a rate, remove a line or add one back.
import PropTypes from "prop-types";

const input =
  "w-28 rounded-md border border-gray-300 px-2 py-1 text-xs focus:border-blue-500 focus:outline-none dark:border-dark-500 dark:bg-dark-800";

export function BisEditLines({ lines, catalog, colSpan, hasMeterGlobal, onChange }) {
  const listed = (line) => !catalog || catalog.some((c) => c.kind === line.kind && c.id === line.id);
  const unused = (catalog || []).filter(
    (c) => !lines.some((l) => l.kind === c.kind && l.id === c.id),
  );

  return (
    <>
      {lines.map((line, idx) => (
        <tr key={`${line.kind}-${line.id}`} className="border-b border-gray-100 dark:border-dark-700">
          <td className="px-3 py-1 text-right text-xs text-gray-400">{idx + 1}</td>
          <td className="px-3 py-1 text-xs text-gray-700 dark:text-dark-100">
            {line.name}
            {!listed(line) && (
              <span className="ml-2 text-red-600">(no longer in Test Packages - remove it)</span>
            )}
          </td>
          {hasMeterGlobal && <td />}
          <td className="px-3 py-1">
            <input
              type="number"
              min={0}
              value={line.rate}
              onChange={(e) =>
                onChange(lines.map((l, i) => (i === idx ? { ...l, rate: e.target.value } : l)))
              }
              className={input}
            />
          </td>
          <td className="px-3 py-1 text-center">
            <button
              type="button"
              title="Remove line"
              onClick={() => onChange(lines.filter((_, i) => i !== idx))}
              className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-600 hover:bg-red-200"
            >
              ✕
            </button>
          </td>
        </tr>
      ))}
      {unused.length > 0 && (
        <tr className="border-b border-gray-100 dark:border-dark-700">
          <td />
          <td className="px-3 py-1" colSpan={colSpan - 1}>
            <select
              value=""
              onChange={(e) => {
                const add = unused[Number(e.target.value)];
                if (add) onChange([...lines, { ...add }]);
              }}
              className="max-w-xl rounded-md border border-gray-300 px-2 py-1 text-xs dark:border-dark-500 dark:bg-dark-800"
            >
              <option value="">+ Add a clause ({unused.length} not billed)</option>
              {unused.map((c, i) => (
                <option key={`${c.kind}-${c.id}`} value={i}>
                  {c.name} - Rs {c.rate}
                </option>
              ))}
            </select>
          </td>
        </tr>
      )}
    </>
  );
}

BisEditLines.propTypes = {
  lines: PropTypes.array.isRequired,
  catalog: PropTypes.array,
  colSpan: PropTypes.number.isRequired,
  hasMeterGlobal: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
};
