import * as XLSX from 'xlsx';

const HEADERS = ['Site Area', 'Level', 'Zone', 'Space ID', 'Unit Type'];

export function downloadSpaceTemplate() {
  const sample = [
    HEADERS,
    ['Main Tower', 'Ground Floor', 'Zone-A', 'G-1BHK-01', '1 BHK'],
    ['Main Tower', 'Ground Floor', 'Zone-A', 'G-2BHK-01', '2 BHK'],
    ['Main Tower', 'Level 03', 'Zone-A', 'Room 301', '3 BHK'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sample);
  ws['!cols'] = [{ wch: 18 }, { wch: 16 }, { wch: 12 }, { wch: 18 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Space Master');
  XLSX.writeFile(wb, 'space_master_template.xlsx');
}

export function exportSpacesToExcel(spaces, projectName) {
  const rows = [HEADERS, ...spaces.map((s) => [s.site_area, s.level, s.zone, s.space_id, s.unit_type || 'Unspecified'])];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 18 }, { wch: 16 }, { wch: 12 }, { wch: 18 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Space Master');
  const safeName = (projectName || 'project').replace(/[^a-z0-9]+/gi, '_').slice(0, 40);
  XLSX.writeFile(wb, `space_master_${safeName}.xlsx`);
}

// Reads an uploaded .xlsx File object and returns an array of
// { site_area, level, zone, space_id, unit_type } rows. Matches header
// names case-insensitively and tolerates column order changes; falls back
// to positional columns (A, B, C, D, E) if headers aren't recognized.
export async function parseSpaceExcelFile(file) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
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
  let siteCol = findCol(['site area', 'sitearea', 'site_area']);
  let levelCol = findCol(['level']);
  let zoneCol = findCol(['zone']);
  let spaceCol = findCol(['space id', 'spaceid', 'space_id', 'unit no', 'unit number', 'apartment']);
  let typeCol = findCol(['unit type', 'unittype', 'unit_type', 'type', 'apartment type']);

  const looksLikeHeader = siteCol !== -1 || levelCol !== -1 || zoneCol !== -1 || spaceCol !== -1 || typeCol !== -1;
  const dataRows = looksLikeHeader ? rows.slice(1) : rows;
  if (!looksLikeHeader) {
    siteCol = 0; levelCol = 1; zoneCol = 2; spaceCol = 3; typeCol = 4;
  }

  return dataRows
    .filter((r) => r.some((cell) => String(cell).trim() !== ''))
    .map((r) => ({
      site_area: String(r[siteCol] ?? '-').trim() || '-',
      level: String(r[levelCol] ?? '-').trim() || '-',
      zone: String(r[zoneCol] ?? 'N/A').trim() || 'N/A',
      space_id: String(r[spaceCol] ?? '').trim(),
      unit_type: typeCol !== -1 ? String(r[typeCol] ?? '').trim() : '',
    }))
    .filter((r) => r.space_id !== '');
}
