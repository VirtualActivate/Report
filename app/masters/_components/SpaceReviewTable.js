'use client';

import { UNIT_TYPES } from '../../../lib/constants';

let rowIdCounter = 0;
function newRowId() { rowIdCounter += 1; return `row_${rowIdCounter}_${Date.now()}`; }

export function toReviewRows(rawRows) {
  return rawRows.map((r) => ({
    _id: newRowId(),
    site_area: r.site_area || '-',
    level: r.level || '-',
    zone: r.zone || 'N/A',
    space_id: r.space_id || '',
    unit_type: UNIT_TYPES.includes(r.unit_type) ? r.unit_type : 'Unspecified',
  }));
}

export default function SpaceReviewTable({ rows, setRows, onConfirm, onCancel, confirming, sourceLabel, notes }) {
  function updateRow(id, field, value) {
    setRows(rows.map((r) => (r._id === id ? { ...r, [field]: value } : r)));
  }
  function removeRow(id) {
    setRows(rows.filter((r) => r._id !== id));
  }
  function addRow() {
    setRows([...rows, { _id: newRowId(), site_area: '-', level: '-', zone: 'N/A', space_id: '', unit_type: 'Unspecified' }]);
  }

  const emptyCount = rows.filter((r) => !r.space_id.trim()).length;
  const unspecifiedCount = rows.filter((r) => r.unit_type === 'Unspecified').length;

  return (
    <div className="card" style={{ maxWidth: 860, marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
        <h3>Review before saving{sourceLabel ? ` — from ${sourceLabel}` : ''}</h3>
        <span style={{ fontSize: 12, color: '#9A988E' }}>{rows.length} rows</span>
      </div>

      {notes && (
        <p style={{ fontSize: 12, color: '#92600A', background: '#FDF1D8', borderRadius: 8, padding: '8px 12px', marginBottom: 12 }}>
          {notes}
        </p>
      )}

      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 12 }}>
        Check every row before confirming — fix any Site Area / Level / Zone / Space ID / Unit Type that's wrong,
        delete rows that don't belong, or add missing ones. Unit Type matters for the Materials forecast (it's how
        material quantities per apartment get matched up) — set it for every row if you plan to use that module.
        Nothing is saved until you click Confirm.
      </p>

      <div style={{ overflowX: 'auto', border: '1px solid #E4E2D9', borderRadius: 10, marginBottom: 14, maxHeight: 420, overflowY: 'auto' }}>
        <table className="data-table" style={{ width: '100%' }}>
          <thead>
            <tr><th>Site area</th><th>Level</th><th>Zone</th><th>Space ID</th><th>Unit type</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id}>
                <td><input className="input" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.site_area} onChange={(e) => updateRow(r._id, 'site_area', e.target.value)} /></td>
                <td><input className="input" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.level} onChange={(e) => updateRow(r._id, 'level', e.target.value)} /></td>
                <td><input className="input" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.zone} onChange={(e) => updateRow(r._id, 'zone', e.target.value)} /></td>
                <td>
                  <input
                    className="input"
                    style={{ height: 30, fontSize: 12, width: '100%', borderColor: r.space_id.trim() ? undefined : '#E24B4A' }}
                    value={r.space_id}
                    onChange={(e) => updateRow(r._id, 'space_id', e.target.value)}
                  />
                </td>
                <td>
                  <select
                    className="select"
                    style={{ height: 30, fontSize: 12, width: '100%' }}
                    value={r.unit_type}
                    onChange={(e) => updateRow(r._id, 'unit_type', e.target.value)}
                  >
                    {UNIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn-danger-ghost" onClick={() => removeRow(r._id)}>Remove</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} style={{ textAlign: 'center', color: '#9A988E', padding: 16 }}>No rows. Add one below or go back and try a different file.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn" onClick={addRow}>Add row</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={onCancel} disabled={confirming}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={onConfirm}
            disabled={confirming || rows.length === 0 || emptyCount > 0}
            title={emptyCount > 0 ? 'Every row needs a Space ID before confirming' : undefined}
          >
            {confirming ? 'Saving...' : `Confirm and save ${rows.length} rows`}
          </button>
        </div>
      </div>
      {emptyCount > 0 && (
        <p style={{ fontSize: 11, color: '#A32D2D', marginTop: 8 }}>{emptyCount} row(s) are missing a Space ID — fill them in or remove them before confirming.</p>
      )}
      {unspecifiedCount > 0 && emptyCount === 0 && (
        <p style={{ fontSize: 11, color: '#92600A', marginTop: 8 }}>
          {unspecifiedCount} row(s) have Unit Type set to "Unspecified" — fine to save, but the Materials forecast
          won't be able to count them until you set a real type.
        </p>
      )}
    </div>
  );
}
