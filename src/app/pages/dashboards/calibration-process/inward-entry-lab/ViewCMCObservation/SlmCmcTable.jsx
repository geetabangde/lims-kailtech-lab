// Sound Level Meter CMC sheet (23-Dec-2026), same columns as the lab's sheet "CMC Sound Level Meter.XLSX".
const fx = (v, d = 4) => (typeof v === "number" ? v.toFixed(d) : "-");
const cell = "border border-gray-300 px-2 py-2";

export const SlmCmcTable = ({ data }) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-max border-collapse text-[12px] text-gray-700">
      <thead>
        <tr className="bg-gray-200 text-center text-xs font-medium">
          {["Sr no", "Set point (dB)", "1", "2", "3", "4", "5", "Average", "Std deviation", "Type A", "Uncertainty of master", "Least count of UUC", "Accuracy of master", "Drift of master", "Combined uncertainty", "Degree of freedom", "k", "Expanded uncertainty (dB)", "CMC scope (dB)", "CMC taken (dB)"].map((h) => (
            <th key={h} className={cell}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row) => (
          <tr key={row.sr_no} className="text-center hover:bg-gray-50">
            <td className={cell}>{row.sr_no}</td>
            <td className={cell}>{row.set_point}</td>
            {[0, 1, 2, 3, 4].map((i) => (
              <td key={i} className={cell}>{row.readings?.[i] ?? "-"}</td>
            ))}
            <td className={cell}>{fx(row.average, 2)}</td>
            <td className={cell}>{fx(row.std_deviation)}</td>
            <td className={cell}>{fx(row.type_a)}</td>
            <td className={cell}>{fx(row.master_uncertainty, 2)}</td>
            <td className={cell}>{fx(row.least_count, 2)}</td>
            <td className={cell}>{fx(row.master_accuracy, 2)}</td>
            <td className={cell}>{fx(row.drift, 2)}</td>
            <td className={cell}>{fx(row.combined_uncertainty)}</td>
            <td className={cell}>{fx(row.degree_of_freedom, 0)}</td>
            <td className={cell}>{row.coverage_factor}</td>
            <td className={cell}>{fx(row.expanded_uncertainty, 2)}</td>
            <td className={cell}>{fx(row.cmc_scope, 2)}</td>
            <td className={cell}>{fx(row.cmc_taken, 2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {data.some((row) => (row.readings?.length || 0) < 5) && (
      <p className="mt-2 text-xs text-amber-600">Enter 5 readings on UUC for each point in the reading step to complete this sheet.</p>
    )}
  </div>
);

export default SlmCmcTable;
