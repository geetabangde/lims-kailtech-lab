// Group BIS invoicerows by sample (instid + sample title) so the product name appears once at S. No. 1, with clause rows beneath it.
export function buildBisDisplayGroups(items, bisLines = []) {
  const lineNames = new Set((bisLines || []).map((l) => String(l.name || "").trim()).filter(Boolean));
  const sortedNames = [...lineNames].sort((a, b) => b.length - a.length);
  const groups = [];
  const byKey = new Map();
  (items || []).forEach((item) => {
    const desc = String(item.description || "").trim();
    let sampleTitle = desc;
    let clauseName = null;
    // Prefer an exact match on a saved BIS line name (longest first): the clause / product text itself may contain " - ".
    const exact = sortedNames.find((n) => desc.startsWith(`${n} - `));
    const sep = exact ? exact.length : desc.lastIndexOf(" - ");
    if (exact) {
      clauseName = exact;
      sampleTitle = desc.slice(exact.length + 3).trim();
    } else if (sep > 0) {
      const left = desc.slice(0, sep).trim();
      const right = desc.slice(sep + 3).trim();
      if (lineNames.has(left) || item.pricematrixid == 0) {
        clauseName = left;
        sampleTitle = right;
      }
    }
    const gKey = `${item.instid || "s"}_${sampleTitle}`;
    let g = byKey.get(gKey);
    if (!g) {
      g = { key: gKey, title: sampleTitle, rows: [] };
      byKey.set(gKey, g);
      groups.push(g);
    }
    g.rows.push({ item, clauseName });
  });
  return groups;
}
