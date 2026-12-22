// 2026-12-01: Download Excel in management's "Executive Monthly Plan" layout (Plan + Daily Log sheets) with the
// sheet colours (blue = LIMS, green = YTD, yellow = typed) and grouped customer rows (outline 1 / 2).
// Small self-written .xlsx writer (JSZip) because the bundled SheetJS community build cannot write cell colours.
import JSZip from "jszip";
import dayjs from "dayjs";
import { vsum, zeroV, addV, plannedOf, sheetTitles, SHEET_SECTIONS } from "./sheetUtils";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const FILL = { navy: "FF1F3864", grey: "FFF2F2F2", yellow: "FFFFF2CC", blue: "FFDDEBF7", green: "FFE2EFDA" };
const FMT = { money: 164, pct: 165 };

function makeStyles() {
  const fonts = ['<font><sz val="10"/><name val="Arial"/></font>', '<font><b/><sz val="10"/><name val="Arial"/></font>', '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>', '<font><b/><sz val="14"/><name val="Arial"/></font>', '<font><i/><sz val="9"/><color rgb="FF595959"/><name val="Arial"/></font>'];
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const fillIdx = {};
  Object.entries(FILL).forEach(([k, rgb]) => {
    fillIdx[k] = fills.length;
    fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`);
  });
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const map = {};
  const get = (s = {}) => {
    const font = s.title ? 3 : s.head ? 2 : s.bold ? 1 : s.note ? 4 : 0;
    const fill = s.fill ? fillIdx[s.fill] : 0;
    const fmt = s.fmt ? FMT[s.fmt] : 0;
    const border = s.border ? 1 : 0;
    const wrap = s.wrap ? 1 : 0;
    const key = [font, fill, fmt, border, wrap].join(":");
    if (map[key] === undefined) {
      map[key] = xfs.length;
      xfs.push(
        `<xf numFmtId="${fmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${fmt ? ' applyNumberFormat="1"' : ""}${font ? ' applyFont="1"' : ""}${fill ? ' applyFill="1"' : ""}${border ? ' applyBorder="1"' : ""}${wrap ? ' applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' : "/>"}`,
      );
    }
    return map[key];
  };
  const xml = () =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return { get, xml };
}

function sheetXml(sh, st) {
  const cols = sh.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const rows = sh.rows
    .map((r, i) => {
      if (!r) return "";
      const n = i + 1;
      const cells = Object.entries(r.c || {})
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([col, cell]) => {
          const ref = `${col}${n}`;
          const s = st.get(cell.s);
          if (cell.v === null || cell.v === undefined || cell.v === "") return `<c r="${ref}" s="${s}"/>`;
          if (typeof cell.v === "number" && isFinite(cell.v)) return `<c r="${ref}" s="${s}"><v>${cell.v}</v></c>`;
          return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(cell.v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${n}"${r.level ? ` outlineLevel="${r.level}"` : ""}>${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><outlinePr summaryBelow="0"/></sheetPr><sheetFormatPr defaultRowHeight="15" outlineLevelRow="1"/><cols>${cols}</cols><sheetData>${rows}</sheetData></worksheet>`;
}

async function writeXlsx(sheets, fileName) {
  const st = makeStyles();
  const zip = new JSZip();
  const sheetXmls = sheets.map((s) => sheetXml(s, st));
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
  );
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
  );
  sheetXmls.forEach((x, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, x));
  zip.file("xl/styles.xml", st.xml());
  const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

/** Build and download the plan in management's sheet layout. */
export async function downloadSheetExcel(data, month) {
  const R = [];
  const add = (c, level) => R.push({ c, level });
  const blank = () => R.push(null);
  const m = (v) => ({ v: Math.round((Number(v) || 0) * 100) / 100, s: { fmt: "money", border: true } });
  const mf = (v, fill, bold) => ({ v: Math.round((Number(v) || 0) * 100) / 100, s: { fmt: "money", fill, bold, border: true } });
  const pc = (a, b) => ({ v: Number(b) ? Number(a) / Number(b) : "", s: { fmt: "pct", border: true } });
  const lab = (v, fill = "grey") => ({ v, s: { bold: true, fill, border: true } });
  const head = (v) => ({ v, s: { head: true, fill: "navy" } });
  const T = sheetTitles(month);
  const s = data.sheet || {};
  const ms = data.money.sales;
  const mp = data.money.payment;
  const sv = s.sales_v || { target: zeroV(), planned: zeroV(), achieved: zeroV() };
  const items = data.items || {};
  const asOn = s.as_on ? dayjs(s.as_on).format("DD/MM/YYYY") : dayjs().format("DD/MM/YYYY");

  add({ B: { v: "Target vs Planning – Executive Monthly Plan", s: { title: true } } });
  add({ B: lab("Executive"), C: { v: data.name }, E: lab("Month"), F: { v: dayjs(`${month}-01`).format("MMMM YYYY") }, G: lab("As on date"), H: { v: asOn } });
  add({ B: lab("Legend"), C: { v: "Blue = from LIMS", s: { fill: "blue" } }, D: { v: "Green = YTD from LIMS (1 Apr to date)", s: { fill: "green" } }, F: { v: "Yellow = type here", s: { fill: "yellow" } }, H: { v: "Outline 1 / 2: hide or show customers", s: { note: true } } });
  add({ B: { v: "Generated from Kailtech LIMS - My Monthly Plan. Plan cells (yellow) are what the salesperson typed; blue / green cells come from LIMS.", s: { note: true } } });
  blank();
  // A1
  add({ B: head("Sales – target vs planning"), C: head(""), D: head("Total"), E: head("Testing"), F: head("Calibration"), G: head("Environment") });
  const vt = (k) => Number(sv.target?.[k]) || 0;
  add({ B: lab("Target"), D: m(ms.target), E: vt("testing") ? m(vt("testing")) : { v: "" }, F: vt("calibration") ? m(vt("calibration")) : { v: "" }, G: vt("environment") ? m(vt("environment")) : { v: "" } });
  add({ B: lab("Planned"), D: m(ms.planned), E: m(sv.planned?.testing), F: m(sv.planned?.calibration), G: m(sv.planned?.environment) });
  add({ B: lab("Achieved"), D: m(ms.achieved), E: m(sv.achieved?.testing), F: m(sv.achieved?.calibration), G: m(sv.achieved?.environment) });
  // 07-Dec-2026: Achieved % = achieved / target when set, else achieved / planned (same as the screen)
  add({ B: lab("Achieved %"), D: pc(ms.achieved, Number(ms.target) || ms.planned), E: pc(sv.achieved?.testing, vt("testing") || sv.planned?.testing), F: pc(sv.achieved?.calibration, vt("calibration") || sv.planned?.calibration), G: pc(sv.achieved?.environment, vt("environment") || sv.planned?.environment) });
  add({ B: lab("Gap: target – planned"), D: m(ms.target - ms.planned), E: vt("testing") ? m(vt("testing") - (sv.planned?.testing || 0)) : { v: "" }, F: vt("calibration") ? m(vt("calibration") - (sv.planned?.calibration || 0)) : { v: "" }, G: vt("environment") ? m(vt("environment") - (sv.planned?.environment || 0)) : { v: "" } });
  add({ B: lab("Gap: target – achieved"), D: m(ms.target - ms.achieved), E: vt("testing") ? m(vt("testing") - (sv.achieved?.testing || 0)) : { v: "" }, F: vt("calibration") ? m(vt("calibration") - (sv.achieved?.calibration || 0)) : { v: "" }, G: vt("environment") ? m(vt("environment") - (sv.achieved?.environment || 0)) : { v: "" } });
  add({ B: lab("Unplanned billing"), D: m(s.unplanned) });
  blank();
  // A2
  add({ B: head("Payment collection – target vs planning"), C: head(""), D: head("Total") });
  add({ B: lab("Target"), D: m(mp.target) });
  add({ B: lab("Planned"), D: m(mp.planned) });
  add({ B: lab("Achieved"), D: m(mp.achieved) });
  add({ B: lab("Achieved %"), D: pc(mp.achieved, mp.target) });
  add({ B: lab("Gap: target – planned"), D: m(mp.target - mp.planned) });
  blank();
  add({ B: { v: "Each section shows its total first, then the customer-wise breakup below it. Use the outline buttons 1 / 2 at the top-left to hide or show the customer rows.", s: { note: true } } });
  blank();
  // A3
  add({ B: head("Summary of sections"), C: head(""), D: head("Planned Total"), E: head("Achieved"), F: head("Achieved in %"), G: head("Gap") });
  const sec = s.sections || {};
  ["B", "C", "D", "UT", "UC", "E", ...(sec.O?.rows ? ["O"] : [])].forEach((x) => {
    const v = sec[x] || { planned: 0, achieved: 0 };
    add({ B: lab(x === "O" ? "Other planned sales" : T[x]), D: m(v.planned), E: m(v.achieved), F: pc(v.achieved, v.planned), G: m((v.planned || 0) - (v.achieved || 0)) });
  });
  blank();
  blank();

  // B / C / D / E (+ Other)
  const repeat = items.repeat || [];
  const groups = [
    ["B", repeat.filter((r) => r.sheet === "B")],
    ["C", repeat.filter((r) => r.sheet !== "B")],
    ["D", items.billing || []],
    ["UT", items.unbilled_t || []],
    ["UC", items.unbilled_c || []],
    ["E", items.new || []],
    ...((items.sales || []).length ? [["O", items.sales]] : []),
  ];
  groups.forEach(([x, rows]) => {
    const cfg = SHEET_SECTIONS[x];
    const blueKey = cfg.blueKey;
    add({ B: head(x === "O" ? T.O : T[x]), C: head(""), D: head("Testing"), E: head("Calibration"), F: head("Environment"), G: head("Total"), H: head("Actual this month (LIMS)") });
    let blue = zeroV();
    let ytd = zeroV();
    let plan = zeroV();
    let planTotal = 0;
    let act = 0;
    rows.forEach((r) => {
      if (blueKey) blue = addV(blue, r.hist?.[blueKey]);
      ytd = addV(ytd, r.hist?.ytd);
      const p = plannedOf(r);
      if (p) plan = addV(plan, p);
      planTotal += Number(r.amount) || 0;
      act += Number(r.actual) || 0;
    });
    const vrow = (label, v, fill, total, h) => ({ C: lab(label), D: mf(v.testing, fill), E: mf(v.calibration, fill), F: mf(v.environment, fill), G: mf(total ?? vsum(v), fill, true), ...(h !== undefined ? { H: mf(h, "blue") } : {}) });
    if (blueKey) add({ B: lab("Section total"), ...vrow(cfg.blueLabel, blue, "blue") });
    add({ ...(blueKey ? {} : { B: lab("Section total") }), ...vrow("Planned", plan, "yellow", planTotal, act) });
    if (!["E", "UT", "UC"].includes(x)) add(vrow("YTD", ytd, "green"));
    rows.forEach((r) => {
      const p = plannedOf(r);
      const pv = p || zeroV();
      add({ B: { v: r.customer_name, s: { bold: true, border: true } }, C: lab("Plan"), D: mf(pv.testing, "yellow"), E: mf(pv.calibration, "yellow"), F: mf(pv.environment, "yellow"), G: mf(r.amount, "yellow", true), H: mf(r.actual, "blue") }, 1);
      if (blueKey) add({ C: lab(cfg.blueLabel), D: mf(r.hist?.[blueKey]?.testing, "blue"), E: mf(r.hist?.[blueKey]?.calibration, "blue"), F: mf(r.hist?.[blueKey]?.environment, "blue"), G: mf(vsum(r.hist?.[blueKey]), "blue", true) }, 1);
      if (!["E", "UT", "UC"].includes(x)) add({ C: lab("YTD"), D: mf(r.hist?.ytd?.testing, "green"), E: mf(r.hist?.ytd?.calibration, "green"), F: mf(r.hist?.ytd?.environment, "green"), G: mf(vsum(r.hist?.ytd), "green", true) }, 1);
    });
    blank();
    blank();
  });

  // F
  const pay = [...(items.payment || [])].sort((a, b) => (Number(b.ref_amount) || 0) - (Number(a.ref_amount) || 0));
  add({ B: head(T.F), C: head(""), D: head("Total outstanding"), E: head("Pending since (invoice date)"), F: head("Age in days"), G: head("Plan to collect"), H: head("Achieved") });
  add({ B: lab("Section total"), D: mf(pay.reduce((t, r) => t + (Number(r.ref_amount) || 0), 0), "blue", true), G: mf(pay.reduce((t, r) => t + (Number(r.amount) || 0), 0), "yellow", true), H: mf(pay.reduce((t, r) => t + (Number(r.actual) || 0), 0), "blue", true) });
  pay.forEach((r) =>
    add(
      {
        B: { v: r.customer_name, s: { border: true } },
        D: mf(r.ref_amount, "blue"),
        E: { v: r.pending_since ? dayjs(r.pending_since).format("DD/MM/YYYY") : "", s: { fill: "blue", border: true } },
        F: { v: r.age_days ?? "", s: { fill: "blue", border: true } },
        G: mf(r.amount, "yellow"),
        H: mf(r.actual, "blue"),
      },
      1,
    ),
  );
  blank();
  blank();
  // activity targets (kept from the earlier plan; not in management's sheet)
  add({ B: head("Activity targets (Nos) - kept from the earlier plan"), C: head(""), D: head("Target"), E: head("Achieved"), F: head("Achieved %") });
  (data.activities || []).forEach((a) => add({ B: { v: a.label, s: { border: true } }, D: { v: a.target, s: { border: true } }, E: { v: a.achieved, s: { border: true } }, F: pc(a.achieved, a.target) }));

  // Daily Log sheet
  const L = [];
  L.push({ c: { A: { v: "Daily Log – achievement by date (from LIMS)", s: { title: true } } } });
  L.push({ c: { A: { v: "Billing (before GST) credited to this salesperson and collection, per date. Totals feed Achieved on the Plan sheet.", s: { note: true } } } });
  L.push({ c: { A: head("Date"), B: head("Testing"), C: head("Calibration"), D: head("Environment"), E: head("Total billing"), F: head("Collection") } });
  const daily = s.daily || [];
  daily.forEach((r) => L.push({ c: { A: { v: dayjs(r.date).format("DD/MM/YYYY"), s: { border: true } }, B: mf(r.testing, "blue"), C: mf(r.calibration, "blue"), D: mf(r.environment, "blue"), E: mf(r.total, "blue", true), F: mf(r.collection, "blue") } }));
  const ds = (k) => daily.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  L.push({ c: { A: lab("Total"), B: mf(ds("testing"), null, true), C: mf(ds("calibration"), null, true), D: mf(ds("environment"), null, true), E: mf(ds("total"), null, true), F: mf(ds("collection"), null, true) } });

  const name = `Executive_Monthly_Plan_${String(data.name || "").replace(/[^A-Za-z0-9]+/g, "_")}_${dayjs(`${month}-01`).format("MMM_YYYY")}.xlsx`;
  await writeXlsx(
    [
      { name: "Plan", cols: [3, 30, 14, 16, 16, 16, 16, 18], rows: R },
      { name: "Daily Log", cols: [14, 14, 14, 14, 16, 14], rows: L },
    ],
    name,
  );
}
