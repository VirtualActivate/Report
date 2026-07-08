import * as XLSX from 'xlsx';
import { STAGES } from './constants';

// Groups your existing Trade list into estimator-facing discipline sheets.
// Mechanical bundles HVAC/Duct/Ducting/Chilled Water since on most projects
// one mechanical estimator owns all of those, even though Daily Entry
// tracks them as separate trades for site progress purposes.
export const TRADE_SHEETS = {
  "Electrical": ["Electrical"],
  "Plumbing": ["Plumbing"],
  "Mechanical (HVAC / Duct / Chilled Water)": ["HVAC", "Duct", "Ducting", "Chilled Water"],
  "Fire": ["Fire"],
  "Other": ["Store", "Other"],
};

// Short, Excel-tab-safe versions of the labels above (Excel sheet name
// limits: max 31 characters, and \ / ? * [ ] : are not allowed at all).
const SHEET_TAB_NAMES = {
  "Electrical": "Electrical",
  "Plumbing": "Plumbing",
  "Mechanical (HVAC / Duct / Chilled Water)": "Mechanical",
  "Fire": "Fire",
  "Other": "Other",
};

const HEADERS = ["Site Area", "Level", "Zone", "Space ID", "Trade", "Stage", "Material Name", "Unit", "Quantity"];

// Builds one workbook with one sheet per discipline, each pre-filled with
// every space already in the project's Space Master (so the estimator
// doesn't have to retype Floor/Zone/Space ID — they just fill in Trade,
// Stage, Material, Unit, Quantity against rows that already exist for
// every space). If a space needs more than one material for the same
// trade, the estimator duplicates the row.
export function downloadTakeoffTemplate(spaces, projectName) {
  const wb = XLSX.utils.book_new();

  Object.entries(TRADE_SHEETS).forEach(([sheetLabel, trades]) => {
    const primaryTrade = trades[0];
    const rows = [HEADERS];
    spaces.forEach((sp) => {
      rows.push([sp.site_area, sp.level, sp.zone, sp.space_id, primaryTrade, "First Fix", "", "", ""]);
    });
    if (spaces.length === 0) {
      rows.push(["Main Tower", "Level 03", "Zone-A", "Room 301", primaryTrade, "First Fix", "Example material", "pcs", 0]);
    }
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [{ wch: 16 }, { wch: 14 }, { wch: 10 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 26 }, { wch: 10 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws, SHEET_TAB_NAMES[sheetLabel] || sheetLabel.slice(0, 31));
  });

  const notesSheet = XLSX.utils.aoa_to_sheet([
    ["Notes for the estimation team"],
    [""],
    ["Each tab is a separate trade/discipline — Electrical, Plumbing, Mechanical, Fire, Other."],
    ["The Mechanical tab covers HVAC, Duct, Ducting, and Chilled Water items together — set the Trade column per row if you need to be specific about which of those it is."],
    ["Every row already has Site Area / Level / Zone / Space ID filled in from the project's space list — do not change these."],
    ["For each space, fill in:"],
    ["  Trade — should already be correct for that tab, change only if a different sub-trade applies"],
    [`  Stage — one of: ${STAGES.join(", ")}`],
    ["  Material Name — e.g. PVC Conduit 20mm, GI Back Box, Threaded Rod M10, Duct - Rectangular"],
    ["  Unit — e.g. meters, pcs, sq.m, kg"],
    ["  Quantity — the real estimated quantity for THIS specific space (not an average)"],
    [""],
    ["If a space needs more than one material for the same trade (e.g. both First Fix and Second Fix items), duplicate that row and change Stage / Material / Unit / Quantity on the copy."],
    ["Leave Quantity blank or 0 for rows that don't apply to a space — they will be skipped on import."],
  ]);
  notesSheet["!cols"] = [{ wch: 90 }];
  XLSX.utils.book_append_sheet(wb, notesSheet, "Instructions");

  const safeName = (projectName || "project").replace(/[^a-z0-9]+/gi, "_").slice(0, 40);
  XLSX.writeFile(wb, `material_takeoff_template_${safeName}.xlsx`);
}

// Reads an uploaded takeoff workbook. Reads every sheet except
// "Instructions" (so it works whether the user filled in one trade tab or
// all of them), matches Space ID against the project's existing space
// list to resolve space_id (the spaces table id), and returns rows ready
// for the review screen. Rows with no Quantity, no Material Name, or a
// Space ID that doesn't match any known space are skipped (the import
// summary reports how many were skipped and why).
export async function parseTakeoffExcelFile(file, knownSpaces) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });

  const spaceByLabel = {};
  knownSpaces.forEach((sp) => { spaceByLabel[sp.space_id.trim().toLowerCase()] = sp; });

  const results = [];
  let skippedNoQuantity = 0;
  let skippedUnknownSpace = 0;

  wb.SheetNames.forEach((sheetName) => {
    if (sheetName.toLowerCase() === "instructions") return;
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    if (rows.length === 0) return;

    const headerRow = rows[0].map((h) => String(h).trim().toLowerCase());
    const findCol = (names) => {
      for (const n of names) {
        const idx = headerRow.indexOf(n);
        if (idx !== -1) return idx;
      }
      return -1;
    };
    const spaceCol = findCol(["space id", "spaceid", "space_id"]);
    const tradeCol = findCol(["trade"]);
    const stageCol = findCol(["stage"]);
    const nameCol = findCol(["material name", "material", "materialname"]);
    const unitCol = findCol(["unit"]);
    const qtyCol = findCol(["quantity", "qty"]);

    if (spaceCol === -1 || nameCol === -1 || qtyCol === -1) return; // not a recognizable takeoff sheet

    rows.slice(1).forEach((r) => {
      const spaceLabel = String(r[spaceCol] ?? "").trim();
      const materialName = String(r[nameCol] ?? "").trim();
      const rawQty = String(r[qtyCol] ?? "0").replace(/,/g, "").trim();
      const qty = parseFloat(rawQty);

      if (!materialName || !qty || isNaN(qty) || qty <= 0) { skippedNoQuantity++; return; }

      const matchedSpace = spaceByLabel[spaceLabel.toLowerCase()];
      if (!matchedSpace) { skippedUnknownSpace++; return; }

      results.push({
        space_id: matchedSpace.id,
        space_label: matchedSpace.space_id,
        trade: String(r[tradeCol] ?? "").trim(),
        stage: String(r[stageCol] ?? "").trim(),
        material_name: materialName,
        unit: String(r[unitCol] ?? "pcs").trim() || "pcs",
        quantity: qty,
      });
    });
  });

  return { rows: results, skippedNoQuantity, skippedUnknownSpace };
}

export function exportTakeoffToExcel(takeoffRows, spacesById, projectName) {
  const header = ["Site Area", "Level", "Zone", "Space ID", "Trade", "Stage", "Material Name", "Unit", "Quantity"];
  const data = [header];
  takeoffRows.forEach((t) => {
    const sp = spacesById[t.space_id];
    data.push([sp?.site_area || "", sp?.level || "", sp?.zone || "", sp?.space_id || t.space_id, t.trade, t.stage, t.material_name, t.unit, t.quantity]);
  });
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [{ wch: 16 }, { wch: 14 }, { wch: 10 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 26 }, { wch: 10 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Material Takeoff");
  const safeName = (projectName || "project").replace(/[^a-z0-9]+/gi, "_").slice(0, 40);
  XLSX.writeFile(wb, `material_takeoff_${safeName}.xlsx`);
}
