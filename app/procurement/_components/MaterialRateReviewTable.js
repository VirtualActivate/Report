'use client';

import { UNIT_TYPES, TRADES, STAGES } from '../../../lib/constants';

let rowIdCounter = 0;
function newRowId() { rowIdCounter += 1; return `mrow_${rowIdCounter}_${Date.now()}`; }

export function toMaterialReviewRows(rawRows) {
  return rawRows.map((r) => ({
    _id: newRowId(),
    apartment_type: UNIT_TYPES.includes(r.apartment_type) ? r.apartment_type : (r.apartment_type || ''),
    trade: TRADES.includes(r.trade) ? r.trade : (r.trade || ''),
    stage: STAGES.includes(r.stage) ? r.stage : (r.stage || ''),
    material_name: r.material_name || '',
    unit: r.unit || 'pcs',
    quantity_per_unit: r.quantity_per_unit != null ? String(r.quantity_per_unit) : '',
  }));
}

export default function MaterialRateReviewTable({ rows, setRows, onConfirm, onCancel, confirming, sourceLabel }) {
  function updateRow(id, field, value) {
    setRows(rows.map((r) => (r._id === id ? { ...r, [field]: value } : r)));
  }
  function removeRow(id) {
    setRows(rows.filter((r) => r._id !== id));
  }
  function addRow() {
    setRows([...rows, { _id: newRowId(), apartment_type: '', trade: '', stage: '', material_name: '', unit: 'pcs', quantity_per_unit: '' }]);
  }

  function rowIsInvalid(r) {
    return !r.apartment_type || !TRADES.includes(r.trade) || !STAGES.includes(r.stage) || !r.material_name.trim() || r.quantity_per_unit === '' || isNaN(parseFloat(r.quantity_per_unit));
  }
  const invalidCount = rows.filter(rowIsInvalid).length;

  return (
    <div className="card" style={{ maxWidth: 920, marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
        <h3>Review before saving{sourceLabel ? ` — from ${sourceLabel}` : ''}</h3>
        <span style={{ fontSize: 12, color: '#9A988E' }}>{rows.length} rows</span>
      </div>

      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 12 }}>
        Check every row — Trade and Stage must match exactly (use the dropdowns to fix anything that didn't match
        automatically). Nothing is saved until you click Confirm.
      </p>

      <div style={{ overflowX: 'auto', border: '1px solid #E4E2D9', borderRadius: 10, marginBottom: 14, maxHeight: 440, overflowY: 'auto' }}>
        <table className="data-table" style={{ width: '100%' }}>
          <thead>
            <tr><th>Apartment type</th><th>Trade</th><th>Stage</th><th>Material name</th><th>Unit</th><th>Qty / apartment</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const invalid = rowIsInvalid(r);
              return (
                <tr key={r._id} style={invalid ? { background: '#FCEBEB' } : undefined}>
                  <td>
                    <select className="select" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.apartment_type} onChange={(e) => updateRow(r._id, 'apartment_type', e.target.value)}>
                      <option value="">Select...</option>
                      {UNIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </td>
                  <td>
                    <select className="select" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.trade} onChange={(e) => updateRow(r._id, 'trade', e.target.value)}>
                      <option value="">Select...</option>
                      {TRADES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </td>
                  <td>
                    <select className="select" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.stage} onChange={(e) => updateRow(r._id, 'stage', e.target.value)}>
                      <option value="">Select...</option>
                      {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td><input className="input" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.material_name} onChange={(e) => updateRow(r._id, 'material_name', e.target.value)} /></td>
                  <td><input className="input" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.unit} onChange={(e) => updateRow(r._id, 'unit', e.target.value)} /></td>
                  <td><input className="input" type="number" style={{ height: 30, fontSize: 12, width: '100%' }} value={r.quantity_per_unit} onChange={(e) => updateRow(r._id, 'quantity_per_unit', e.target.value)} /></td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn-danger-ghost" onClick={() => removeRow(r._id)}>Remove</button>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={7} style={{ textAlign: 'center', color: '#9A988E', padding: 16 }}>No rows. Add one below or go back and try a different file.</td></tr>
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
            disabled={confirming || rows.length === 0 || invalidCount > 0}
            title={invalidCount > 0 ? 'Fix the highlighted rows before confirming' : undefined}
          >
            {confirming ? 'Saving...' : `Confirm and save ${rows.length} rows`}
          </button>
        </div>
      </div>
      {invalidCount > 0 && (
        <p style={{ fontSize: 11, color: '#A32D2D', marginTop: 8 }}>
          {invalidCount} row(s) highlighted need a valid Apartment Type, Trade, Stage, Material Name, and a numeric Quantity before confirming.
        </p>
      )}
    </div>
  );
}
