// Import Dependencies

const FIELDS = [
  { name: "lab", label: "Lab name" },
  { name: "user", label: "Alloted user" },
  { name: "master", label: "Alloted Masters" },
];

export function Toolbar({ filters, onChange, onClear, onExportCsv, onExportExcel, canExport }) {
  const button =
    "h-10 rounded border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-dark-500 dark:text-dark-100 dark:hover:bg-dark-600";

  return (
    <div className="px-[var(--margin-x)] pt-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-wide text-gray-800 dark:text-dark-50">
          Environmental Record
        </h2>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {FIELDS.map((field) => (
          <div key={field.name} className="min-w-56 flex-1">
            <label className="dark:text-dark-300 mb-1 block text-sm font-medium text-gray-600">
              {field.label}
            </label>
            <input
              type="text"
              name={field.name}
              value={filters[field.name]}
              onChange={(e) => onChange(field.name, e.target.value)}
              className="h-10 w-full rounded border border-gray-300 px-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 dark:border-dark-500 dark:bg-dark-800"
              placeholder={`Search ${field.label}`}
            />
          </div>
        ))}
        <button type="button" onClick={onClear} className={button}>
          Clear
        </button>
        <button type="button" onClick={onExportCsv} disabled={!canExport} className={button}>
          Export CSV
        </button>
        <button type="button" onClick={onExportExcel} disabled={!canExport} className={button}>
          Export Excel
        </button>
      </div>
    </div>
  );
}
