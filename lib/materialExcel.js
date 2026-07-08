import * as XLSX from 'xlsx';
import { UNIT_TYPES, TRADES, STAGES } from './constants';

const HEADERS = ['Apartment Type', 'Trade', 'Stage', 'Material Name', 'Unit', 'Quantity Per Apartment'];

export function downloadMaterialRateTemplate() {
  const sample = [
    HEADERS,
    ['2 BHK', 'Electrical', 'First Fix', 'PVC Conduit 20mm', 'meters', 85],
    ['2 BHK', 'Electrical', 'First Fix', 'GI Back Box', 'pcs', 18],
    ['2 BHK', 'Electrical', 'Second Fix', 'Wire Pulling - Lighting Circuit', 'meters', 120],
    ['2 BHK', 'HVAC', 'First Fix', 'Threaded Rod M10', 'pcs', 24],
    ['2 BHK', 'HVAC', 'First Fix', 'Duct - Rectangular', 'sq.m', 35],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sample);
  ws['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 28 }, { wch: 10 }, { wch: 20 }];

  const notesSheet = XLSX.utils.aoa_to_sheet([
    ['Notes for filling in this sheet'],
    [''],
    ['Apartment Type — must exactly match one of:'],
    ...UNIT_TYPES.map((t) => ['  ' + t]),
    [''],
    ['Trade — must exactly match one of:'],
    ...TRADES.map((t) => ['  ' + t]),
    [''],
    ['Stage — must exactly match one of:'],
    ...STAGES.map((t) => ['  ' + t]),
    [''],
    ['Material Name — free text, e.g. "PVC Conduit 20mm", "GI Back Box", "Duct - Rectangular", "Threaded Rod M10"'],
    ['Unit — free text, e.g. meters, pcs, sq.m, kg'],
    ['Quantity Per Apartment — a number: how much of this material is needed for ONE apartment of that type, at that trade + stage'],
    [''],
    ['One row per material per apartment type per trade per stage. If a material applies to multiple apartment types (e.g. Studio, 1 BHK, 2 BHK, 3 BHK), add one row for each — quantities are usually different per size.'],
  ]);
  notesSheet['!cols'] = [{ wch: 70 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Material Rates');
  XLSX.utils.book_append_sheet(wb, notesSheet, 'Instructions');
  XLSX.writeFile(wb, 'material_rates_template.xlsx');
}

export function exportMaterialRatesToExcel(rates, projectName) {
  const rows = [HEADERS, ...rates.map((r) => [r.apartment_type, r.trade, r.stage, r.material_name, r.unit, r.quantity_per_unit])];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 28 }, { wch: 10 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Material Rates');
  const safeName = (projectName || 'project').replace(/[^a-z0-9]+/gi, '_').slice(0, 40);
  XLSX.writeFile(wb, `material_rates_${safeName}.xlsx`);
}

// Reads an uploaded .xlsx with material rates and returns an array of
// { apartment_type, trade, stage, material_name, unit, quantity_per_unit }.
// Header matching is case-insensitive and tolerant of column order;
// numeric quantity is parsed defensively (commas, stray text stripped).
export async function parseMaterialRateExcelFile(file) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('material') || n.toLowerCase().includes('rate')) || wb.SheetNames[0];
  if (!sheetName) return [];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (rows.length === 0) return [];

  const headerRow = rows[0].map((h) => String(h).trim().toLowerCase());
  const findCol = (names) => {
    for (const n of names) {
      const idx = headerRow.indexOf(n);
      if (idx !== -1) return idx;
    }
    return -1;
  };
  let typeCol = findCol(['apartment type', 'unit type', 'apartmenttype', 'unittype']);
  let tradeCol = findCol(['trade']);
  let stageCol = findCol(['stage']);
  let nameCol = findCol(['material name', 'material', 'materialname', 'item']);
  let unitCol = findCol(['unit']);
  let qtyCol = findCol(['quantity per apartment', 'quantity', 'qty', 'quantityperunit', 'qty per unit', 'qty/unit']);

  const looksLikeHeader = [typeCol, tradeCol, stageCol, nameCol, unitCol, qtyCol].some((c) => c !== -1);
  const dataRows = looksLikeHeader ? rows.slice(1) : rows;
  if (!looksLikeHeader) {
    typeCol = 0; tradeCol = 1; stageCol = 2; nameCol = 3; unitCol = 4; qtyCol = 5;
  }

  return dataRows
    .filter((r) => r.some((cell) => String(cell).trim() !== ''))
    .map((r) => {
      const rawQty = String(r[qtyCol] ?? '0').replace(/,/g, '').trim();
      const qty = parseFloat(rawQty);
      return {
        apartment_type: String(r[typeCol] ?? '').trim(),
        trade: String(r[tradeCol] ?? '').trim(),
        stage: String(r[stageCol] ?? '').trim(),
        material_name: String(r[nameCol] ?? '').trim(),
        unit: String(r[unitCol] ?? 'pcs').trim() || 'pcs',
        quantity_per_unit: isNaN(qty) ? 0 : qty,
      };
    })
    .filter((r) => r.material_name !== '');
}
