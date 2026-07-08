import * as XLSX from 'xlsx';

// ─── RAMM benchmark rates extracted from three quotations ──────────────────
// Quo-RAMM-PRI-EL-059-26 (26/06/2026) — per flat, Electrical inside flat
// Quo-RAMM-PRI-EL-060-26 (27/06/2026) — per metre / per piece, common areas
// Quo-RAMM-PRI-EL-061-26 (27/06/2026) — per room, electrical rooms
//
// These are LABOUR ONLY (no material supply). All prices exclude VAT.
// Use as benchmark ceiling for Mirdif Hills Asayel Avenue electrical subcontract.

export const RAMM_MIRDIF_ELECTRICAL_BENCHMARKS = [
  // ── Inside flat — per flat by apartment type ──────────────────────────
  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'GI back boxes (concealed, blockwork — power/light/data/tel/SMTV)',       unit: 'Per Flat', benchmark_rate: 350,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'GI back boxes (concealed, blockwork — power/light/data/tel/SMTV)',       unit: 'Per Flat', benchmark_rate: 400,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'GI back boxes (concealed, blockwork — power/light/data/tel/SMTV)',       unit: 'Per Flat', benchmark_rate: 500,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'GI back boxes (concealed, blockwork — power/light/data/tel/SMTV)',       unit: 'Per Flat', benchmark_rate: 500,  source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'PVC conduits (concealed, blockwork — power/light/data/tel/SMTV)',        unit: 'Per Flat', benchmark_rate: 500,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'PVC conduits (concealed, blockwork — power/light/data/tel/SMTV)',        unit: 'Per Flat', benchmark_rate: 600,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'PVC conduits (concealed, blockwork — power/light/data/tel/SMTV)',        unit: 'Per Flat', benchmark_rate: 700,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'PVC conduits (concealed, blockwork — power/light/data/tel/SMTV)',        unit: 'Per Flat', benchmark_rate: 800,  source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'DB installation + conduiting + enclosure',                               unit: 'Per Flat', benchmark_rate: 350,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'DB installation + conduiting + enclosure',                               unit: 'Per Flat', benchmark_rate: 350,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'DB installation + conduiting + enclosure',                               unit: 'Per Flat', benchmark_rate: 350,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'DB installation + conduiting + enclosure',                               unit: 'Per Flat', benchmark_rate: 350,  source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'ONU installation + conduiting + enclosure',                              unit: 'Per Flat', benchmark_rate: 300,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'ONU installation + conduiting + enclosure',                              unit: 'Per Flat', benchmark_rate: 300,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'ONU installation + conduiting + enclosure',                              unit: 'Per Flat', benchmark_rate: 300,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'ONU installation + conduiting + enclosure',                              unit: 'Per Flat', benchmark_rate: 300,  source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'Wire pulling — lighting circuits + light switches + power system',       unit: 'Per Flat', benchmark_rate: 600,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'Wire pulling — lighting circuits + light switches + power system',       unit: 'Per Flat', benchmark_rate: 650,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'Wire pulling — lighting circuits + light switches + power system',       unit: 'Per Flat', benchmark_rate: 750,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'Wire pulling — lighting circuits + light switches + power system',       unit: 'Per Flat', benchmark_rate: 850,  source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'PVC conduits in flat floor slabs (if required)',                         unit: 'Per Flat', benchmark_rate: 300,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'PVC conduits in flat floor slabs (if required)',                         unit: 'Per Flat', benchmark_rate: 350,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'PVC conduits in flat floor slabs (if required)',                         unit: 'Per Flat', benchmark_rate: 400,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'PVC conduits in flat floor slabs (if required)',                         unit: 'Per Flat', benchmark_rate: 450,  source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'Flexible PVC pipe + dome cover + junction box cover + blank boxes (above ceiling)', unit: 'Per Flat', benchmark_rate: 150, source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'Flexible PVC pipe + dome cover + junction box cover + blank boxes (above ceiling)', unit: 'Per Flat', benchmark_rate: 180, source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'Flexible PVC pipe + dome cover + junction box cover + blank boxes (above ceiling)', unit: 'Per Flat', benchmark_rate: 200, source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'Flexible PVC pipe + dome cover + junction box cover + blank boxes (above ceiling)', unit: 'Per Flat', benchmark_rate: 220, source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'Heat-resistance cables + spur outlets + water heater + FCU (above ceiling)', unit: 'Per Flat', benchmark_rate: 50, source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'Heat-resistance cables + spur outlets + water heater + FCU (above ceiling)', unit: 'Per Flat', benchmark_rate: 50, source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'Heat-resistance cables + spur outlets + water heater + FCU (above ceiling)', unit: 'Per Flat', benchmark_rate: 80, source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'Heat-resistance cables + spur outlets + water heater + FCU (above ceiling)', unit: 'Per Flat', benchmark_rate: 80, source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'DB dressing',                                                           unit: 'Per Flat', benchmark_rate: 350,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'DB dressing',                                                           unit: 'Per Flat', benchmark_rate: 380,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'DB dressing',                                                           unit: 'Per Flat', benchmark_rate: 380,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'DB dressing',                                                           unit: 'Per Flat', benchmark_rate: 380,  source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'All Flats', scope_item: 'Open conduits (PVC 20/25mm) — blockage/shifting points',                unit: 'Per Running Metre', benchmark_rate: 8, source: 'Quo-RAMM-PRI-EL-059-26' },

  { trade: 'Electrical', space_category: 'Studio',    scope_item: 'Meggering — light circuits + power wiring (if required)',               unit: 'Per Flat', benchmark_rate: 200,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '1 BHK',     scope_item: 'Meggering — light circuits + power wiring (if required)',               unit: 'Per Flat', benchmark_rate: 200,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '2 BHK',     scope_item: 'Meggering — light circuits + power wiring (if required)',               unit: 'Per Flat', benchmark_rate: 250,  source: 'Quo-RAMM-PRI-EL-059-26' },
  { trade: 'Electrical', space_category: '3 BHK',     scope_item: 'Meggering — light circuits + power wiring (if required)',               unit: 'Per Flat', benchmark_rate: 250,  source: 'Quo-RAMM-PRI-EL-059-26' },

  // ── Common areas — cable tray (per metre) ─────────────────────────────
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 100×50mm installation',  unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 150×50mm installation',  unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 200×50mm installation',  unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 225×50mm installation',  unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 300×50mm installation',  unit: 'Per Metre', benchmark_rate: 25, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 400×50mm installation',  unit: 'Per Metre', benchmark_rate: 25, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 450×50mm installation',  unit: 'Per Metre', benchmark_rate: 32, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 600×50mm installation',  unit: 'Per Metre', benchmark_rate: 35, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 700×50mm installation',  unit: 'Per Metre', benchmark_rate: 35, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 750×50mm installation',  unit: 'Per Metre', benchmark_rate: 40, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 900×50mm installation',  unit: 'Per Metre', benchmark_rate: 75, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 100×100mm installation', unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 150×100mm installation', unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'Cable tray 300×100mm installation', unit: 'Per Metre', benchmark_rate: 25, source: 'Quo-RAMM-PRI-EL-060-26' },

  // ── Common areas — GI trunking (per metre) ────────────────────────────
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'GI trunking 50×50mm installation',   unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'GI trunking 100×100mm installation', unit: 'Per Metre', benchmark_rate: 23, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'GI trunking 100×150mm installation', unit: 'Per Metre', benchmark_rate: 28, source: 'Quo-RAMM-PRI-EL-060-26' },

  // ── Common areas — GI conduit exposed (per metre) ─────────────────────
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'GI conduit 20mm exposed installation', unit: 'Per Metre', benchmark_rate: 19, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'GI conduit 25mm exposed installation', unit: 'Per Metre', benchmark_rate: 19, source: 'Quo-RAMM-PRI-EL-060-26' },

  // ── Common areas — PVC conduit exposed (per metre) ────────────────────
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'PVC conduit 20mm exposed installation', unit: 'Per Metre', benchmark_rate: 9, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'PVC conduit 25mm exposed installation', unit: 'Per Metre', benchmark_rate: 9, source: 'Quo-RAMM-PRI-EL-060-26' },

  // ── Common areas — GI back boxes (per piece) ──────────────────────────
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'GI back box 3×3 installation',  unit: 'Per Pcs', benchmark_rate: 10, source: 'Quo-RAMM-PRI-EL-060-26' },
  { trade: 'Electrical', space_category: 'Corridor / Common Area', scope_item: 'GI back box 6×3 installation',  unit: 'Per Pcs', benchmark_rate: 10, source: 'Quo-RAMM-PRI-EL-060-26' },

  // ── Electrical rooms (per room, by configuration) ─────────────────────
  { trade: 'Electrical', space_category: 'Electrical Room', scope_item: '1× SMDB room — GI cable tray/trunking + service DB + conduiting + dressing (excl. cable tray riser)', unit: 'Per Room', benchmark_rate: 5700, source: 'Quo-RAMM-PRI-EL-061-26' },
  { trade: 'Electrical', space_category: 'Electrical Room', scope_item: '2× SMDB room — GI cable tray/trunking + 2 boards + full identification + dressing (excl. cable tray riser)', unit: 'Per Room', benchmark_rate: 7350, source: 'Quo-RAMM-PRI-EL-061-26' },
];

const BENCHMARK_HEADERS = ['Trade', 'Space Category', 'Scope Item', 'Unit', 'Benchmark Rate (AED excl. VAT)', 'Source / Quote Ref', 'Notes'];

export function downloadBenchmarkTemplate(projectName, preSeeded = []) {
  const rows = [BENCHMARK_HEADERS];
  if (preSeeded.length > 0) {
    preSeeded.forEach(r => {
      rows.push([r.trade, r.space_category, r.scope_item, r.unit, r.benchmark_rate, r.source || '', r.notes || '']);
    });
  } else {
    // Blank template with example row
    rows.push(['Electrical', '2 BHK', 'GI back boxes (concealed, blockwork)', 'Per Flat', 500, '', '']);
  }
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 14 }, { wch: 22 }, { wch: 55 }, { wch: 20 }, { wch: 26 }, { wch: 30 }, { wch: 30 }];

  const notesSheet = XLSX.utils.aoa_to_sheet([
    ['Benchmark Rate Template — Instructions'],
    [''],
    ['Space Category — use one of these for flats:'],
    ['  Studio, 1 BHK, 2 BHK, 3 BHK, 4 BHK, Penthouse'],
    ['  Or for common areas:'],
    ['  Corridor / Common Area, Electrical Room, Basement, Shaft, Roof, External, All Flats'],
    [''],
    ['Unit — must match what the contractor quotes against:'],
    ['  Per Flat, Per Metre, Per Running Metre, Per Room, Per Pcs, Lump Sum'],
    [''],
    ['Benchmark Rate — the CEILING rate (ex-VAT). Any contractor quote above this triggers an alert.'],
    ['Source — quote reference number or source name (e.g. Quo-RAMM-PRI-EL-059-26)'],
    ['Notes — optional context (e.g. "labour only, no materials" or "includes material supply")'],
    [''],
    ['One row per (Trade, Space Category, Scope Item). Add rows for Plumbing, HVAC, Fire, etc. in the same sheet.'],
  ]);
  notesSheet['!cols'] = [{ wch: 80 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Benchmark Rates');
  XLSX.utils.book_append_sheet(wb, notesSheet, 'Instructions');
  const safeName = (projectName || 'project').replace(/[^a-z0-9]+/gi, '_').slice(0, 40);
  XLSX.writeFile(wb, `benchmark_rates_${safeName}.xlsx`);
}

export function exportBenchmarkRatesToExcel(rates, projectName) {
  const rows = [BENCHMARK_HEADERS, ...rates.map(r => [r.trade, r.space_category, r.scope_item, r.unit, r.benchmark_rate, r.source || '', r.notes || ''])];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 14 }, { wch: 22 }, { wch: 55 }, { wch: 20 }, { wch: 26 }, { wch: 30 }, { wch: 30 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Benchmark Rates');
  const safeName = (projectName || 'project').replace(/[^a-z0-9]+/gi, '_').slice(0, 40);
  XLSX.writeFile(wb, `benchmark_rates_${safeName}.xlsx`);
}

export async function parseBenchmarkRatesExcel(file) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames.find(n => !n.toLowerCase().includes('instruction')) || wb.SheetNames[0];
  if (!sheetName) return [];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (rows.length === 0) return [];

  const headerRow = rows[0].map(h => String(h).trim().toLowerCase());
  const findCol = (names) => { for (const n of names) { const idx = headerRow.indexOf(n); if (idx !== -1) return idx; } return -1; };
  let tradeCol     = findCol(['trade']);
  let catCol       = findCol(['space category', 'spacecategory', 'space_category', 'category']);
  let itemCol      = findCol(['scope item', 'scopeitem', 'scope_item', 'description', 'item']);
  let unitCol      = findCol(['unit']);
  let rateCol      = findCol(['benchmark rate', 'benchmarkrate', 'benchmark_rate', 'rate', 'price']);
  let sourceCol    = findCol(['source', 'quote ref', 'quoteref', 'reference']);
  let notesCol     = findCol(['notes', 'note', 'remarks']);

  const looksLikeHeader = [tradeCol, catCol, itemCol, rateCol].some(c => c !== -1);
  const dataRows = looksLikeHeader ? rows.slice(1) : rows;
  if (!looksLikeHeader) { tradeCol = 0; catCol = 1; itemCol = 2; unitCol = 3; rateCol = 4; sourceCol = 5; notesCol = 6; }

  return dataRows
    .filter(r => r.some(c => String(c).trim() !== ''))
    .map(r => {
      const rawRate = String(r[rateCol] ?? '0').replace(/,/g, '').trim();
      const rate = parseFloat(rawRate);
      return {
        trade:           String(r[tradeCol] ?? '').trim(),
        space_category:  String(r[catCol] ?? '').trim(),
        scope_item:      String(r[itemCol] ?? '').trim(),
        unit:            String(r[unitCol] ?? 'Per Flat').trim() || 'Per Flat',
        benchmark_rate:  isNaN(rate) ? 0 : rate,
        source:          sourceCol !== -1 ? String(r[sourceCol] ?? '').trim() : '',
        notes:           notesCol !== -1 ? String(r[notesCol] ?? '').trim() : '',
      };
    })
    .filter(r => r.scope_item !== '' && r.benchmark_rate > 0);
}
