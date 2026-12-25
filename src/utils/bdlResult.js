// Same rule as the PDF blades: the "BDL - Below detection limit" line belongs on a
// report only when at least one result is actually below the detection limit.
export function hasBdlResult(rows) {
  return (Array.isArray(rows) ? rows : Object.values(rows ?? {})).some((row) => {
    if (row?.nabl_bdl) return true;
    const texts = [row?.result?.display_value, row?.result?.value ?? row?.result, row?.processed_result, row?.remark];
    return texts.some((v) => {
      const s = String(v ?? "").trim();
      return s.toUpperCase().includes("BDL") || s.startsWith("<");
    });
  });
}
