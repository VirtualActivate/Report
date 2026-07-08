'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { UNIT_TYPES, TRADES, STAGES, todayStr, fmtDate } from '../../lib/constants';
import { buildMaterialsForecast } from '../../lib/materials';
import { downloadMaterialRateTemplate, exportMaterialRatesToExcel, parseMaterialRateExcelFile } from '../../lib/materialExcel';
import { downloadTakeoffTemplate, parseTakeoffExcelFile, exportTakeoffToExcel } from '../../lib/takeoffExcel';
import MaterialRateReviewTable, { toMaterialReviewRows } from './_components/MaterialRateReviewTable';
import UserNamePrompt from '../UserNamePrompt';

export default function ProcurementPage() {
  const [section, setSection] = useState('forecast');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadProjects = useCallback(async () => {
    const { data } = await supabase.from('projects').select('*').order('created_at');
    setProjects(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { loadProjects(); }, [loadProjects]);

  const SECTIONS = [
    ['forecast', 'Forecast'],
    ['takeoff', 'Material takeoff'],
    ['stock', 'Site stock'],
    ['rates', 'Material rates'],
  ];

  return (
    <div>
      <div className="topbar">
        <h1>Procurement hub</h1>
        <p className="subtitle">Material demand, site stock, and projected delivery dates — by trade and stage, by space</p>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 24, borderBottom: '1px solid #E4E2D9' }}>
        {SECTIONS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSection(key)}
            style={{
              border: 'none', background: 'none', padding: '8px 4px', marginRight: 18,
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
              color: section === key ? '#1A1A1A' : '#9A988E',
              borderBottom: section === key ? '2px solid #2563EB' : '2px solid transparent',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p style={{ color: '#6B6A63' }}>Loading...</p>
      ) : section === 'forecast' ? (
        <ForecastSection projects={projects} />
      ) : section === 'takeoff' ? (
        <TakeoffSection projects={projects} />
      ) : section === 'stock' ? (
        <StockSection projects={projects} />
      ) : (
        <RatesSection projects={projects} />
      )}
    </div>
  );
}

function ForecastSection({ projects }) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [spaces, setSpaces] = useState([]);
  const [entries, setEntries] = useState([]);
  const [rates, setRates] = useState([]);
  const [takeoffRows, setTakeoffRows] = useState([]);
  const [stockLog, setStockLog] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projects, projectId]);

  const loadAll = useCallback(async (pid) => {
    if (!pid) return;
    setLoadingData(true);
    const [{ data: sp }, { data: en }, { data: rt }, { data: tk }, { data: st }] = await Promise.all([
      supabase.from('spaces').select('*').eq('project_id', pid),
      supabase.from('entries').select('*').eq('project_id', pid),
      supabase.from('material_rates').select('*').eq('project_id', pid),
      supabase.from('material_takeoff').select('*').eq('project_id', pid),
      supabase.from('material_stock_log').select('*').eq('project_id', pid),
    ]);
    setSpaces(sp || []);
    setEntries(en || []);
    setRates(rt || []);
    setTakeoffRows(tk || []);
    setStockLog(st || []);
    setLoadingData(false);
  }, []);

  useEffect(() => { loadAll(projectId); }, [projectId, loadAll]);

  if (projects.length === 0) {
    return <p style={{ color: '#9A988E', fontSize: 13 }}>Add a project in Masters first.</p>;
  }

  const forecast = buildMaterialsForecast(spaces, entries, rates, takeoffRows, stockLog, todayStr());
  const surging = forecast.filter((f) => f.isSurging && f.shortfall > 0);
  const needsOrdering = forecast.filter((f) => f.baseNeedByDate);
  const coveredByStock = forecast.filter((f) => f.coveredByStock);
  const noData = forecast.filter((f) => !f.baseNeedByDate && !f.coveredByStock);

  const sortedByUrgency = [...needsOrdering].sort((a, b) => {
    const dateA = a.surgeNeedByDate || a.baseNeedByDate;
    const dateB = b.surgeNeedByDate || b.baseNeedByDate;
    return new Date(dateA) - new Date(dateB);
  });

  return (
    <div>
      <div className="field" style={{ marginBottom: 20, maxWidth: 320 }}>
        <label>Project</label>
        <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {loadingData ? (
        <p style={{ color: '#6B6A63' }}>Loading...</p>
      ) : rates.length === 0 ? (
        <p style={{ color: '#9A988E', fontSize: 14 }}>
          No material rates set up for this project yet. Go to <b>Material rates</b> to add a baseline (manual or
          Excel), or <b>Material takeoff</b> to enter real per-space quantities from the estimation team.
        </p>
      ) : (
        <>
          {surging.length > 0 && (
            <div style={{
              display: 'flex', gap: 12, alignItems: 'flex-start',
              background: '#FDF1D8', border: '1px solid #F0DCA8', borderRadius: 10,
              padding: '14px 16px', marginBottom: 20, maxWidth: 860,
            }}>
              <span style={{ fontSize: 18, lineHeight: 1, marginTop: 1 }}>⚡</span>
              <div style={{ fontSize: 13, color: '#5A4108' }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>
                  Manpower surge detected — {surging.length} material{surging.length === 1 ? '' : 's'} need delivery pulled forward
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {surging.map((f) => (
                    <div key={f.rateId}>
                      <b>{f.materialName}</b> ({f.apartmentType}, {f.trade} {f.stage}) — {f.trade} manpower is up {f.surgePctChange}% vs the 30-day average today.
                      Need-by date pulled forward from <b>{fmtDate(f.baseNeedByDate)}</b> to <b>{fmtDate(f.surgeNeedByDate)}</b>.
                    </div>
                  ))}
                </div>
                <p style={{ fontSize: 11, color: '#8A6A1C', marginTop: 8, marginBottom: 0 }}>
                  This assumes completion pace scales with manpower roughly proportionally — a simplifying
                  assumption, not a guarantee. This same alert is also shown on the main Dashboard for PM and
                  procurement visibility.
                </p>
              </div>
            </div>
          )}

          {coveredByStock.length > 0 && (
            <div style={{
              display: 'flex', gap: 12, alignItems: 'flex-start',
              background: '#E3F3E1', border: '1px solid #BFE3BC', borderRadius: 10,
              padding: '14px 16px', marginBottom: 20, maxWidth: 860,
            }}>
              <span style={{ fontSize: 18, lineHeight: 1, marginTop: 1 }}>✅</span>
              <div style={{ fontSize: 13, color: '#1E5A1A' }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>
                  {coveredByStock.length} material{coveredByStock.length === 1 ? '' : 's'} already fully covered by site stock — no order needed yet
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {coveredByStock.map((f) => (
                    <div key={f.rateId}>
                      <b>{f.materialName}</b> ({f.apartmentType}, {f.trade} {f.stage}) — {f.remainingQuantity.toLocaleString()} {f.unit} needed, {f.currentStock.toLocaleString()} {f.unit} in store.
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {sortedByUrgency.length > 0 && (
            <>
              <h3 style={{ marginBottom: 10 }}>Material shortfall, sorted by most urgent first</h3>
              <div style={{ overflowX: 'auto', border: '1px solid #E4E2D9', borderRadius: 12, marginBottom: 24 }}>
                <table className="data-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>Apt type</th>
                      <th>Trade / stage</th>
                      <th>Pending apts</th>
                      <th>Total demand</th>
                      <th>In stock</th>
                      <th>Shortfall</th>
                      <th>Pace (apt/wk)</th>
                      <th>Need by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedByUrgency.map((f) => (
                      <tr key={f.rateId} style={f.isSurging ? { background: '#FDF8EE' } : undefined}>
                        <td style={{ fontWeight: 600 }}>
                          {f.materialName}
                          {f.takeoffCoveredCount > 0 && (
                            <span style={{ fontSize: 10, color: '#9A988E', display: 'block', fontWeight: 400 }}>
                              {f.takeoffCoveredCount} of {f.pendingApartments} from real takeoff
                            </span>
                          )}
                        </td>
                        <td>{f.apartmentType}</td>
                        <td>{f.trade} &middot; {f.stage}</td>
                        <td style={{ textAlign: 'center' }}>{f.pendingApartments} / {f.totalApartmentsOfType}</td>
                        <td style={{ textAlign: 'center' }}>{f.remainingQuantity.toLocaleString()} {f.unit}</td>
                        <td style={{ textAlign: 'center' }}>{f.currentStock.toLocaleString()} {f.unit}</td>
                        <td style={{ textAlign: 'center', fontWeight: 600 }}>{f.shortfall.toLocaleString()} {f.unit}</td>
                        <td style={{ textAlign: 'center' }}>{f.apartmentsPerWeek}</td>
                        <td style={{ textAlign: 'center' }}>
                          {f.isSurging ? (
                            <span>
                              <span style={{ textDecoration: 'line-through', color: '#9A988E', fontSize: 11 }}>{fmtDate(f.baseNeedByDate)}</span>
                              {' '}
                              <span style={{ fontWeight: 600, color: '#92600A' }}>{fmtDate(f.surgeNeedByDate)}</span>
                            </span>
                          ) : (
                            fmtDate(f.baseNeedByDate)
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {noData.length > 0 && (
            <>
              <h3 style={{ marginBottom: 10 }}>Not enough data to project a date yet</h3>
              <p style={{ fontSize: 12, color: '#9A988E', marginBottom: 10 }}>
                These materials have rates/takeoff set up but no completions logged yet for that trade + stage on
                this project, so there's no consumption pace to project a delivery date from.
              </p>
              <div style={{ overflowX: 'auto', border: '1px solid #E4E2D9', borderRadius: 12 }}>
                <table className="data-table" style={{ width: '100%' }}>
                  <thead>
                    <tr><th>Material</th><th>Apt type</th><th>Trade / stage</th><th>Pending apts</th><th>Total demand</th><th>In stock</th><th>Shortfall</th></tr>
                  </thead>
                  <tbody>
                    {noData.map((f) => (
                      <tr key={f.rateId}>
                        <td style={{ fontWeight: 600 }}>{f.materialName}</td>
                        <td>{f.apartmentType}</td>
                        <td>{f.trade} &middot; {f.stage}</td>
                        <td style={{ textAlign: 'center' }}>{f.pendingApartments} / {f.totalApartmentsOfType}</td>
                        <td style={{ textAlign: 'center' }}>{f.remainingQuantity.toLocaleString()} {f.unit}</td>
                        <td style={{ textAlign: 'center' }}>{f.currentStock.toLocaleString()} {f.unit}</td>
                        <td style={{ textAlign: 'center' }}>{f.shortfall.toLocaleString()} {f.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function TakeoffSection({ projects }) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [spaces, setSpaces] = useState([]);
  const [takeoffRows, setTakeoffRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSummary, setImportSummary] = useState(null);
  const [userName, setUserName] = useState('');

  const [spaceId, setSpaceId] = useState('');
  const [trade, setTrade] = useState('');
  const [stage, setStage] = useState('');
  const [materialName, setMaterialName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('');

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projects, projectId]);

  const loadData = useCallback(async (pid) => {
    if (!pid) { setSpaces([]); setTakeoffRows([]); return; }
    const [{ data: sp }, { data: tk }] = await Promise.all([
      supabase.from('spaces').select('*').eq('project_id', pid).order('site_area'),
      supabase.from('material_takeoff').select('*').eq('project_id', pid).order('created_at', { ascending: false }),
    ]);
    setSpaces(sp || []);
    setTakeoffRows(tk || []);
  }, []);

  useEffect(() => { loadData(projectId); }, [projectId, loadData]);

  async function handleDownloadTemplate() {
    if (spaces.length === 0) {
      alert('Set up the Space Master for this project first (Masters > Space master) — the takeoff template is pre-filled from your space list.');
      return;
    }
    const projectName = projects.find((p) => p.id === projectId)?.name;
    downloadTakeoffTemplate(spaces, projectName);
  }

  async function handleImport(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setImportSummary(null);
    setImporting(true);
    try {
      const { rows, skippedNoQuantity, skippedUnknownSpace } = await parseTakeoffExcelFile(file, spaces);
      if (rows.length === 0) {
        setImportError('No usable rows found. Make sure Space IDs match your Space Master exactly, and that Material Name + Quantity are filled in.');
        return;
      }
      const payload = rows.map((r) => ({
        project_id: projectId,
        space_id: r.space_id,
        trade: r.trade,
        stage: r.stage,
        material_name: r.material_name,
        unit: r.unit,
        quantity: r.quantity,
        created_by: userName || '',
      }));
      const { error } = await supabase.from('material_takeoff').insert(payload);
      if (error) { setImportError('Could not save: ' + error.message); return; }
      setImportSummary({ saved: rows.length, skippedNoQuantity, skippedUnknownSpace });
      loadData(projectId);
    } catch (err) {
      setImportError('Could not read that Excel file. Make sure it is a valid .xlsx file built from the template.');
    } finally {
      setImporting(false);
    }
  }

  async function addRow() {
    if (!spaceId || !trade || !stage || !materialName.trim() || quantity === '' || isNaN(parseFloat(quantity))) {
      alert('Fill in Space, Trade, Stage, Material Name, and a numeric Quantity.');
      return;
    }
    await supabase.from('material_takeoff').insert({
      project_id: projectId,
      space_id: spaceId,
      trade,
      stage,
      material_name: materialName.trim(),
      unit: unit.trim() || 'pcs',
      quantity: parseFloat(quantity),
      created_by: userName || '',
    });
    setSpaceId(''); setTrade(''); setStage(''); setMaterialName(''); setUnit('pcs'); setQuantity('');
    loadData(projectId);
  }

  async function removeRow(id) {
    await supabase.from('material_takeoff').delete().eq('id', id);
    loadData(projectId);
  }

  if (projects.length === 0) {
    return <p style={{ color: '#9A988E', fontSize: 13 }}>Add a project in Masters first.</p>;
  }

  const spacesById = {};
  spaces.forEach((sp) => { spacesById[sp.id] = sp; });
  const currentProjectName = projects.find((p) => p.id === projectId)?.name;

  return (
    <div className="card" style={{ maxWidth: 980 }}>
      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 14 }}>
        The estimation team enters the real estimated quantity for each individual space here, separated by trade —
        this is more accurate than the general Material rates table, and overrides it for any space it covers. The
        download below is pre-filled with every space in this project's Space Master, split into one tab per
        discipline (Electrical / Plumbing / Mechanical / Fire / Other) so each estimator only works on their own tab.
      </p>

      <UserNamePrompt onChange={setUserName} />

      <div className="field" style={{ marginBottom: 14, maxWidth: 320 }}>
        <label>Project</label>
        <select className="select" value={projectId} onChange={(e) => { setProjectId(e.target.value); setImportError(''); setImportSummary(null); }}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #ECEAE2' }}>
        <button className="btn" onClick={handleDownloadTemplate}>Download takeoff template (pre-filled from Space Master)</button>
        <label className="btn" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {importing ? 'Importing...' : 'Import filled-in takeoff Excel'}
          <input type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={handleImport} disabled={importing} />
        </label>
        <button className="btn" onClick={() => exportTakeoffToExcel(takeoffRows, spacesById, currentProjectName)} disabled={takeoffRows.length === 0}>
          Export current takeoff to Excel
        </button>
      </div>

      {importError && (
        <p style={{ fontSize: 12, color: '#A32D2D', background: '#FCEBEB', borderRadius: 8, padding: '8px 12px', marginBottom: 14 }}>
          {importError}
        </p>
      )}
      {importSummary && (
        <p style={{ fontSize: 12, color: '#1E6B1A', background: '#E3F3E1', borderRadius: 8, padding: '8px 12px', marginBottom: 14 }}>
          Saved {importSummary.saved} rows.
          {importSummary.skippedNoQuantity > 0 && ` Skipped ${importSummary.skippedNoQuantity} row(s) with no material name or quantity.`}
          {importSummary.skippedUnknownSpace > 0 && ` Skipped ${importSummary.skippedUnknownSpace} row(s) with a Space ID that didn't match the Space Master — check spelling.`}
        </p>
      )}

      <div style={{ overflowX: 'auto', marginBottom: 14, border: '1px solid #E4E2D9', borderRadius: 12, maxHeight: 420, overflowY: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr><th>Space</th><th>Trade</th><th>Stage</th><th>Material</th><th>Unit</th><th>Qty</th><th>Entered by</th><th></th></tr>
          </thead>
          <tbody>
            {takeoffRows.map((t) => (
              <tr key={t.id}>
                <td style={{ fontWeight: 600 }}>{spacesById[t.space_id]?.space_id || '(unknown space)'}</td>
                <td>{t.trade}</td>
                <td>{t.stage}</td>
                <td>{t.material_name}</td>
                <td>{t.unit}</td>
                <td style={{ textAlign: 'center' }}>{t.quantity}</td>
                <td style={{ color: '#9A988E', fontSize: 12 }}>{t.created_by || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn-danger-ghost" onClick={() => removeRow(t.id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {takeoffRows.length === 0 && <p style={{ fontSize: 13, color: '#9A988E', padding: 10 }}>No takeoff entries yet for this project.</p>}
      </div>

      <p style={{ fontSize: 12, fontWeight: 600, margin: '14px 0 8px' }}>Add one manually</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1.4fr 0.8fr 1fr auto', gap: 8 }}>
        <select className="select" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
          <option value="">Space...</option>
          {spaces.map((sp) => <option key={sp.id} value={sp.id}>{sp.space_id}</option>)}
        </select>
        <select className="select" value={trade} onChange={(e) => setTrade(e.target.value)}>
          <option value="">Trade...</option>
          {TRADES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="select" value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">Stage...</option>
          {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input className="input" placeholder="Material name" value={materialName} onChange={(e) => setMaterialName(e.target.value)} />
        <input className="input" placeholder="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
        <input className="input" type="number" placeholder="Qty" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        <button className="btn" onClick={addRow}>Add row</button>
      </div>
    </div>
  );
}

function StockSection({ projects }) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [stockLog, setStockLog] = useState([]);
  const [userName, setUserName] = useState('');

  const [materialName, setMaterialName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [logDate, setLogDate] = useState(todayStr());
  const [quantityChange, setQuantityChange] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projects, projectId]);

  const loadLog = useCallback(async (pid) => {
    if (!pid) { setStockLog([]); return; }
    const { data } = await supabase.from('material_stock_log').select('*').eq('project_id', pid).order('log_date', { ascending: false }).order('created_at', { ascending: false });
    setStockLog(data || []);
  }, []);

  useEffect(() => { loadLog(projectId); }, [projectId, loadLog]);

  async function addEntry() {
    if (!materialName.trim() || quantityChange === '' || isNaN(parseFloat(quantityChange))) {
      alert('Fill in Material Name and a numeric Quantity (use a negative number for stock issued out / consumed).');
      return;
    }
    await supabase.from('material_stock_log').insert({
      project_id: projectId,
      material_name: materialName.trim(),
      unit: unit.trim() || 'pcs',
      log_date: logDate,
      quantity_change: parseFloat(quantityChange),
      reference: reference.trim(),
      notes: notes.trim(),
      created_by: userName || '',
    });
    setMaterialName(''); setUnit('pcs'); setQuantityChange(''); setReference(''); setNotes('');
    loadLog(projectId);
  }

  async function removeEntry(id) {
    await supabase.from('material_stock_log').delete().eq('id', id);
    loadLog(projectId);
  }

  if (projects.length === 0) {
    return <p style={{ color: '#9A988E', fontSize: 13 }}>Add a project in Masters first.</p>;
  }

  const currentByMaterial = {};
  stockLog.forEach((s) => {
    if (!currentByMaterial[s.material_name]) currentByMaterial[s.material_name] = { unit: s.unit, total: 0 };
    currentByMaterial[s.material_name].total += s.quantity_change;
  });

  return (
    <div className="card" style={{ maxWidth: 900 }}>
      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 14 }}>
        Log stock movements as they happen — positive quantity when stock is received (a delivery arrives), negative
        when it's issued to site / consumed / damaged. Current stock for each material is the running total of this
        log, which is what the Forecast tab nets off against demand.
      </p>

      <UserNamePrompt onChange={setUserName} />

      <div className="field" style={{ marginBottom: 14, maxWidth: 320 }}>
        <label>Project</label>
        <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {Object.keys(currentByMaterial).length > 0 && (
        <>
          <p style={{ fontSize: 12, fontWeight: 600, margin: '0 0 8px' }}>Current stock on hand</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 18 }}>
            {Object.entries(currentByMaterial).map(([name, info]) => (
              <div key={name} className="metric-card">
                <p className="label">{name}</p>
                <p className="value" style={{ fontSize: 18 }}>{info.total.toLocaleString()} {info.unit}</p>
              </div>
            ))}
          </div>
        </>
      )}

      <p style={{ fontSize: 12, fontWeight: 600, margin: '0 0 8px' }}>Movement log</p>
      <div style={{ overflowX: 'auto', marginBottom: 14, border: '1px solid #E4E2D9', borderRadius: 12, maxHeight: 360, overflowY: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Material</th><th>Change</th><th>Reference</th><th>Notes</th><th>Entered by</th><th></th></tr>
          </thead>
          <tbody>
            {stockLog.map((s) => (
              <tr key={s.id}>
                <td>{fmtDate(s.log_date)}</td>
                <td style={{ fontWeight: 600 }}>{s.material_name}</td>
                <td style={{ textAlign: 'center', color: s.quantity_change >= 0 ? '#1E6B1A' : '#A32D2D', fontWeight: 600 }}>
                  {s.quantity_change >= 0 ? '+' : ''}{s.quantity_change.toLocaleString()} {s.unit}
                </td>
                <td>{s.reference || '—'}</td>
                <td style={{ color: '#9A988E' }}>{s.notes || '—'}</td>
                <td style={{ color: '#9A988E', fontSize: 12 }}>{s.created_by || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn-danger-ghost" onClick={() => removeEntry(s.id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {stockLog.length === 0 && <p style={{ fontSize: 13, color: '#9A988E', padding: 10 }}>No stock movements logged yet for this project.</p>}
      </div>

      <p style={{ fontSize: 12, fontWeight: 600, margin: '14px 0 8px' }}>Add a movement</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 0.8fr 1fr 1fr 1.2fr auto', gap: 8 }}>
        <input className="input" type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} />
        <input className="input" placeholder="Material name" value={materialName} onChange={(e) => setMaterialName(e.target.value)} />
        <input className="input" placeholder="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
        <input className="input" type="number" placeholder="+/- qty" value={quantityChange} onChange={(e) => setQuantityChange(e.target.value)} />
        <input className="input" placeholder="Reference (PO#, etc)" value={reference} onChange={(e) => setReference(e.target.value)} />
        <input className="input" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button className="btn" onClick={addEntry}>Add</button>
      </div>
    </div>
  );
}

function RatesSection({ projects }) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [rates, setRates] = useState([]);

  const [apartmentType, setApartmentType] = useState('');
  const [trade, setTrade] = useState('');
  const [stage, setStage] = useState('');
  const [materialName, setMaterialName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('');

  const [reviewRows, setReviewRows] = useState(null);
  const [reviewSource, setReviewSource] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projects, projectId]);

  const loadRates = useCallback(async (pid) => {
    if (!pid) { setRates([]); return; }
    const { data } = await supabase.from('material_rates').select('*').eq('project_id', pid).order('trade').order('stage');
    setRates(data || []);
  }, []);

  useEffect(() => { loadRates(projectId); }, [projectId, loadRates]);

  async function addRow() {
    if (!apartmentType || !trade || !stage || !materialName.trim() || quantity === '' || isNaN(parseFloat(quantity))) {
      alert('Fill in Apartment Type, Trade, Stage, Material Name, and a numeric Quantity.');
      return;
    }
    await supabase.from('material_rates').insert({
      project_id: projectId,
      apartment_type: apartmentType,
      trade,
      stage,
      material_name: materialName.trim(),
      unit: unit.trim() || 'pcs',
      quantity_per_unit: parseFloat(quantity),
    });
    setApartmentType(''); setTrade(''); setStage(''); setMaterialName(''); setUnit('pcs'); setQuantity('');
    loadRates(projectId);
  }

  async function removeRow(id) {
    await supabase.from('material_rates').delete().eq('id', id);
    loadRates(projectId);
  }

  async function handleExcelImport(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const rows = await parseMaterialRateExcelFile(file);
      if (rows.length === 0) {
        setImportError('No rows found in that file. Make sure it matches the template columns.');
        return;
      }
      setReviewRows(toMaterialReviewRows(rows));
      setReviewSource(`Excel: ${file.name}`);
    } catch (err) {
      setImportError('Could not read that Excel file. Make sure it is a valid .xlsx file.');
    }
  }

  async function confirmReviewRows() {
    if (!reviewRows || reviewRows.length === 0) return;
    setConfirming(true);
    const payload = reviewRows.map((r) => ({
      project_id: projectId,
      apartment_type: r.apartment_type,
      trade: r.trade,
      stage: r.stage,
      material_name: r.material_name.trim(),
      unit: r.unit.trim() || 'pcs',
      quantity_per_unit: parseFloat(r.quantity_per_unit) || 0,
    }));
    const { error } = await supabase.from('material_rates').insert(payload);
    setConfirming(false);
    if (error) {
      alert('Could not save: ' + error.message);
      return;
    }
    setReviewRows(null);
    setReviewSource('');
    loadRates(projectId);
  }

  function cancelReview() {
    setReviewRows(null);
    setReviewSource('');
  }

  if (projects.length === 0) {
    return <p style={{ color: '#9A988E', fontSize: 13 }}>Add a project in Masters first.</p>;
  }

  const currentProjectName = projects.find((p) => p.id === projectId)?.name;

  return (
    <div className="card" style={{ maxWidth: 920 }}>
      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 14 }}>
        These are general per-apartment-type rates — a quick baseline that works from day one. Where a space has a
        real entry in <b>Material takeoff</b>, that takes priority over the rate below for that specific space.
      </p>

      <div className="field" style={{ marginBottom: 14, maxWidth: 320 }}>
        <label>Project</label>
        <select className="select" value={projectId} onChange={(e) => { setProjectId(e.target.value); setReviewRows(null); setImportError(''); }}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #ECEAE2' }}>
        <label className="btn" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          Import Excel
          <input type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={handleExcelImport} />
        </label>
        <button className="btn" onClick={downloadMaterialRateTemplate}>Download Excel template</button>
        <button className="btn" onClick={() => exportMaterialRatesToExcel(rates, currentProjectName)} disabled={rates.length === 0}>
          Export current rates to Excel
        </button>
      </div>

      {importError && (
        <p style={{ fontSize: 12, color: '#A32D2D', background: '#FCEBEB', borderRadius: 8, padding: '8px 12px', marginBottom: 14 }}>
          {importError}
        </p>
      )}

      {reviewRows && (
        <MaterialRateReviewTable
          rows={reviewRows}
          setRows={setReviewRows}
          onConfirm={confirmReviewRows}
          onCancel={cancelReview}
          confirming={confirming}
          sourceLabel={reviewSource}
        />
      )}

      <div style={{ overflowX: 'auto', marginBottom: 14, border: '1px solid #E4E2D9', borderRadius: 12 }}>
        <table className="data-table">
          <thead>
            <tr><th>Apt type</th><th>Trade</th><th>Stage</th><th>Material</th><th>Unit</th><th>Qty / apartment</th><th></th></tr>
          </thead>
          <tbody>
            {rates.map((r) => (
              <tr key={r.id}>
                <td>{r.apartment_type}</td>
                <td>{r.trade}</td>
                <td>{r.stage}</td>
                <td style={{ fontWeight: 600 }}>{r.material_name}</td>
                <td>{r.unit}</td>
                <td style={{ textAlign: 'center' }}>{r.quantity_per_unit}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn-danger-ghost" onClick={() => removeRow(r.id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rates.length === 0 && <p style={{ fontSize: 13, color: '#9A988E', padding: 10 }}>No material rates added yet for this project.</p>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1.4fr 0.8fr 1fr auto', gap: 8, borderTop: '1px solid #ECEAE2', paddingTop: 14 }}>
        <select className="select" value={apartmentType} onChange={(e) => setApartmentType(e.target.value)}>
          <option value="">Apt type...</option>
          {UNIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="select" value={trade} onChange={(e) => setTrade(e.target.value)}>
          <option value="">Trade...</option>
          {TRADES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="select" value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">Stage...</option>
          {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input className="input" placeholder="Material name" value={materialName} onChange={(e) => setMaterialName(e.target.value)} />
        <input className="input" placeholder="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
        <input className="input" type="number" placeholder="Qty/apt" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        <button className="btn" onClick={addRow}>Add row</button>
      </div>
    </div>
  );
}
