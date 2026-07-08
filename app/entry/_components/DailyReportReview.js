'use client';

import { useState, useCallback } from 'react';
import { TRADES } from '../../../lib/constants';

let rowIdCounter = 0;
function newId() { rowIdCounter += 1; return `dr_${rowIdCounter}_${Date.now()}`; }

export function toReviewEntries(extractedEntries, knownSubcontractors) {
  // Try to match company names from extraction against known subcontractors in the system
  const subNames = knownSubcontractors.map(s => ({
    id: s.id,
    name: s.name,
    lower: s.name.toLowerCase().trim(),
  }));

  return extractedEntries.map(e => {
    // Fuzzy match: check if extracted company name contains or is contained by a known sub name
    const lowerExtracted = e.company_name.toLowerCase().trim();
    const matched = subNames.find(s =>
      s.lower === lowerExtracted ||
      s.lower.includes(lowerExtracted) ||
      lowerExtracted.includes(s.lower)
    );

    return {
      _id: newId(),
      included: true,
      company_name: e.company_name,
      company_type: e.company_type,
      matched_sub_id: matched ? matched.id : '',
      trade: e.trade,
      total_manpower: String(e.total_manpower),
      tech_count: e.tech_count != null ? String(e.tech_count) : '',
      helper_count: e.helper_count != null ? String(e.helper_count) : '',
      fm_count: String(e.fm_count || 0),
      activities: e.activities.join('; '),
      locations: e.locations.join('; '),
      trade_section: e.trade_section,
    };
  });
}

export default function DailyReportReview({
  rows, setRows, reportDate, projectName, notes, grandTotals,
  knownSubcontractors, onConfirm, onCancel, confirming,
}) {
  const [filterTrade, setFilterTrade] = useState('');

  function updateRow(id, field, value) {
    setRows(prev => prev.map(r => r._id === id ? { ...r, [field]: value } : r));
  }

  function toggleRow(id) {
    setRows(prev => prev.map(r => r._id === id ? { ...r, included: !r.included } : r));
  }

  function toggleAll(included) {
    setRows(prev => prev.map(r => ({ ...r, included })));
  }

  const displayRows = filterTrade
    ? rows.filter(r => r.trade === filterTrade || r.trade_section === filterTrade)
    : rows;

  const includedCount = rows.filter(r => r.included).length;
  const totalManpower = rows.filter(r => r.included).reduce((s, r) => s + (parseInt(r.total_manpower, 10) || 0), 0);
  const invalidRows = rows.filter(r => r.included && (!r.company_name.trim() || !r.total_manpower || isNaN(parseInt(r.total_manpower, 10))));

  const tradeSections = [...new Set(rows.map(r => r.trade_section).filter(Boolean))];
  const tradeColors = {
    'ELECTRICAL': { bg: '#EFF6FF', text: '#1D4ED8' },
    'MECHANICAL': { bg: '#FFF7ED', text: '#C2410C' },
    'PLUMBING':   { bg: '#F0FDF4', text: '#15803D' },
    'FIRE':       { bg: '#FEF2F2', text: '#B91C1C' },
    'HVAC':       { bg: '#FFF7ED', text: '#C2410C' },
  };

  return (
    <div style={{ marginBottom: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <h3 style={{ margin: '0 0 4px' }}>Review extracted entries — verify before submitting</h3>
          <div style={{ fontSize: 12, color: '#6B7280' }}>
            {reportDate && <span>Report date: <b>{reportDate}</b> · </span>}
            {projectName && <span>Project: <b>{projectName}</b> · </span>}
            <span>{rows.length} crews extracted · <b>{includedCount} selected</b> · <b>{totalManpower} total workers</b></span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => toggleAll(true)} style={{ fontSize: 11, padding: '4px 10px', border: '1px solid #E5E7EB', borderRadius: 6, background: '#fff', cursor: 'pointer' }}>Select all</button>
          <button onClick={() => toggleAll(false)} style={{ fontSize: 11, padding: '4px 10px', border: '1px solid #E5E7EB', borderRadius: 6, background: '#fff', cursor: 'pointer' }}>Deselect all</button>
        </div>
      </div>

      {/* Grand total cross-check */}
      {grandTotals && Object.values(grandTotals).some(v => v != null) && (
        <div style={{ background: '#F8FAFF', border: '1px solid #C7D9FA', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12 }}>
          <b>Report grand totals (from PDF)</b> — use these to verify your selection:
          <span style={{ marginLeft: 8 }}>
            {grandTotals.total_sub_electrical != null && <span style={{ marginRight: 12 }}>Sub Electrical: <b>{grandTotals.total_sub_electrical}</b></span>}
            {grandTotals.total_sub_mechanical != null && <span style={{ marginRight: 12 }}>Sub Mechanical: <b>{grandTotals.total_sub_mechanical}</b></span>}
            {grandTotals.total_hhm != null && <span style={{ marginRight: 12 }}>HHM: <b>{grandTotals.total_hhm}</b></span>}
            {grandTotals.total_all != null && <span>Total: <b>{grandTotals.total_all}</b></span>}
          </span>
          <span style={{ marginLeft: 8, color: totalManpower === (grandTotals.total_all || totalManpower) ? '#16A34A' : '#D97706', fontWeight: 600 }}>
            {totalManpower === (grandTotals.total_all || totalManpower) ? '✓ Matches selected total' : `⚠ Your selection: ${totalManpower} — check for mismatches`}
          </span>
        </div>
      )}

      {notes && (
        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#78350F' }}>
          <b>Extraction note:</b> {notes}
        </div>
      )}

      {/* Trade filter */}
      {tradeSections.length > 1 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <button onClick={() => setFilterTrade('')} style={{ fontSize: 11, padding: '4px 10px', border: '1px solid #E5E7EB', borderRadius: 99, background: !filterTrade ? '#1B2A4A' : '#fff', color: !filterTrade ? '#fff' : '#374151', cursor: 'pointer' }}>All</button>
          {tradeSections.map(ts => {
            const c = tradeColors[ts] || {};
            return (
              <button key={ts} onClick={() => setFilterTrade(filterTrade === ts ? '' : ts)} style={{ fontSize: 11, padding: '4px 10px', border: `1px solid ${c.text || '#E5E7EB'}20`, borderRadius: 99, background: filterTrade === ts ? (c.bg || '#fff') : '#fff', color: c.text || '#374151', cursor: 'pointer' }}>{ts}</button>
            );
          })}
        </div>
      )}

      {/* Table */}
      <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: 10, marginBottom: 14, maxHeight: 520, overflowY: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead style={{ position: 'sticky', top: 0 }}>
            <tr style={{ background: '#1B2A4A' }}>
              <th style={{ width: 32, padding: '8px 10px', color: '#fff', textAlign: 'center' }}>✓</th>
              <th style={{ padding: '8px 10px', color: '#fff', textAlign: 'left', whiteSpace: 'nowrap' }}>Company</th>
              <th style={{ padding: '8px 10px', color: '#fff', textAlign: 'left' }}>Type</th>
              <th style={{ padding: '8px 10px', color: '#fff', textAlign: 'left' }}>Trade</th>
              <th style={{ padding: '8px 6px', color: '#fff', textAlign: 'center', whiteSpace: 'nowrap' }}>Tech</th>
              <th style={{ padding: '8px 6px', color: '#fff', textAlign: 'center', whiteSpace: 'nowrap' }}>Help</th>
              <th style={{ padding: '8px 6px', color: '#fff', textAlign: 'center', whiteSpace: 'nowrap' }}>FM</th>
              <th style={{ padding: '8px 6px', color: '#fff', textAlign: 'center', whiteSpace: 'nowrap' }}>Total</th>
              <th style={{ padding: '8px 10px', color: '#fff', textAlign: 'left' }}>Activities</th>
              <th style={{ padding: '8px 10px', color: '#fff', textAlign: 'left' }}>Location</th>
            </tr>
          </thead>
          <tbody>
            {displayRows.map((r, idx) => {
              const tc = tradeColors[r.trade_section] || {};
              const isInvalid = r.included && (!r.company_name.trim() || !r.total_manpower || isNaN(parseInt(r.total_manpower, 10)));
              return (
                <tr key={r._id} style={{
                  background: !r.included ? '#F9FAFB' : isInvalid ? '#FEF2F2' : idx % 2 === 0 ? '#fff' : '#FAFBFF',
                  opacity: r.included ? 1 : 0.5,
                  borderBottom: '1px solid #E2E8F0',
                }}>
                  <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                    <input type="checkbox" checked={r.included} onChange={() => toggleRow(r._id)} style={{ cursor: 'pointer' }} />
                  </td>
                  <td style={{ padding: '6px 8px', minWidth: 120 }}>
                    <input
                      value={r.company_name}
                      onChange={e => updateRow(r._id, 'company_name', e.target.value)}
                      list="known-companies"
                      style={{ width: '100%', fontSize: 12, height: 28, padding: '0 6px', border: `1px solid ${r.company_name.trim() ? '#D1D5DB' : '#FCA5A5'}`, borderRadius: 4 }}
                    />
                  </td>
                  <td style={{ padding: '6px 6px', whiteSpace: 'nowrap' }}>
                    <select
                      value={r.company_type}
                      onChange={e => updateRow(r._id, 'company_type', e.target.value)}
                      style={{ fontSize: 12, height: 28, border: '1px solid #D1D5DB', borderRadius: 4, padding: '0 4px' }}>
                      <option value="HHM">HHM</option>
                      <option value="SUB">Sub</option>
                    </select>
                  </td>
                  <td style={{ padding: '6px 6px' }}>
                    <select
                      value={r.trade}
                      onChange={e => updateRow(r._id, 'trade', e.target.value)}
                      style={{ fontSize: 12, height: 28, border: '1px solid #D1D5DB', borderRadius: 4, padding: '0 4px' }}>
                      {TRADES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <input
                      type="number"
                      value={r.tech_count}
                      onChange={e => updateRow(r._id, 'tech_count', e.target.value)}
                      placeholder="—"
                      style={{ width: 40, fontSize: 12, height: 28, textAlign: 'center', border: '1px solid #D1D5DB', borderRadius: 4 }}
                    />
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <input
                      type="number"
                      value={r.helper_count}
                      onChange={e => updateRow(r._id, 'helper_count', e.target.value)}
                      placeholder="—"
                      style={{ width: 40, fontSize: 12, height: 28, textAlign: 'center', border: '1px solid #D1D5DB', borderRadius: 4 }}
                    />
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <input
                      type="number"
                      value={r.fm_count}
                      onChange={e => updateRow(r._id, 'fm_count', e.target.value)}
                      style={{ width: 36, fontSize: 12, height: 28, textAlign: 'center', border: '1px solid #D1D5DB', borderRadius: 4 }}
                    />
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <input
                      type="number"
                      value={r.total_manpower}
                      onChange={e => updateRow(r._id, 'total_manpower', e.target.value)}
                      style={{ width: 50, fontSize: 12, height: 28, textAlign: 'center', fontWeight: 700, border: `1px solid ${isNaN(parseInt(r.total_manpower,10)) ? '#FCA5A5' : '#D1D5DB'}`, borderRadius: 4 }}
                    />
                  </td>
                  <td style={{ padding: '6px 8px', minWidth: 180 }}>
                    <input
                      value={r.activities}
                      onChange={e => updateRow(r._id, 'activities', e.target.value)}
                      style={{ width: '100%', fontSize: 11, height: 28, padding: '0 6px', border: '1px solid #D1D5DB', borderRadius: 4 }}
                    />
                  </td>
                  <td style={{ padding: '6px 8px', minWidth: 150 }}>
                    <input
                      value={r.locations}
                      onChange={e => updateRow(r._id, 'locations', e.target.value)}
                      style={{ width: '100%', fontSize: 11, height: 28, padding: '0 6px', border: '1px solid #D1D5DB', borderRadius: 4 }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {displayRows.length === 0 && (
          <div style={{ padding: 20, textAlign: 'center', color: '#9CA3AF', fontSize: 13 }}>No entries extracted. Try uploading a different page of the report.</div>
        )}
      </div>

      {/* Datalist for autocomplete */}
      <datalist id="known-companies">
        {knownSubcontractors.map(s => <option key={s.id} value={s.name} />)}
        <option value="HHM" />
      </datalist>

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 12 }}>
          <span style={{ fontWeight: 600 }}>{includedCount} crew entries</span>
          <span style={{ color: '#6B7280' }}> · </span>
          <span style={{ fontWeight: 600 }}>{totalManpower} workers</span>
          <span style={{ color: '#6B7280' }}> selected for submission</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={onCancel} disabled={confirming}
            style={{ padding: '7px 16px', border: '1px solid #E5E7EB', borderRadius: 8, background: '#fff', fontSize: 12, cursor: 'pointer' }}>
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={confirming || includedCount === 0 || invalidRows.length > 0}
            title={invalidRows.length > 0 ? `Fix ${invalidRows.length} invalid row(s) first` : undefined}
            style={{ padding: '7px 16px', border: 'none', borderRadius: 8, fontSize: 12, cursor: 'pointer',
              background: (confirming || includedCount === 0 || invalidRows.length > 0) ? '#9CA3AF' : '#1B2A4A', color: '#fff', fontWeight: 600 }}>
            {confirming ? 'Saving...' : `Submit ${includedCount} entries (${totalManpower} workers)`}
          </button>
        </div>
      </div>
      {invalidRows.length > 0 && (
        <p style={{ fontSize: 11, color: '#DC2626', marginTop: 6 }}>
          {invalidRows.length} row(s) highlighted in red need a company name and valid manpower number before submitting.
        </p>
      )}
    </div>
  );
}
