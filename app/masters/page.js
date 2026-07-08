'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { TRADES, HHM_TRADES, UNIT_TYPES } from '../../lib/constants';
import { downloadSpaceTemplate, exportSpacesToExcel, parseSpaceExcelFile } from '../../lib/spaceExcel';
import SpaceReviewTable, { toReviewRows } from './_components/SpaceReviewTable';

export default function MastersPage() {
  const [section, setSection] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadProjects = useCallback(async () => {
    const { data } = await supabase.from('projects').select('*').order('created_at');
    setProjects(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { loadProjects(); }, [loadProjects]);

  const SECTIONS = [
    ['projects', 'Projects'],
    ['spaces', 'Space master'],
    ['foremen', 'Foremen'],
    ['subs', 'Subcontractors'],
  ];

  return (
    <div>
      <div className="topbar">
        <h1>Masters</h1>
        <p className="subtitle">Projects, space lists, foremen and subcontractors</p>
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
      ) : section === 'projects' ? (
        <ProjectsSection projects={projects} reload={loadProjects} />
      ) : section === 'spaces' ? (
        <SpacesSection projects={projects} />
      ) : section === 'foremen' ? (
        <ForemenSection projects={projects} />
      ) : (
        <SubsSection projects={projects} />
      )}
    </div>
  );
}

function ProjectsSection({ projects, reload }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [pmEmail, setPmEmail] = useState('');
  const [directorEmail, setDirectorEmail] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editPm, setEditPm] = useState('');
  const [editDirector, setEditDirector] = useState('');

  async function addProject() {
    if (!name.trim()) return;
    await supabase.from('projects').insert({
      name: name.trim(),
      code: code.trim() || 'PRJ',
      pm_email: pmEmail.trim(),
      director_email: directorEmail.trim(),
    });
    setName(''); setCode(''); setPmEmail(''); setDirectorEmail('');
    reload();
  }

  async function removeProject(id) {
    if (!confirm("Remove this project and its space list? Entries already logged will remain but won't show on dashboards.")) return;
    await supabase.from('projects').delete().eq('id', id);
    reload();
  }

  function startEdit(p) {
    setEditingId(p.id);
    setEditPm(p.pm_email || '');
    setEditDirector(p.director_email || '');
  }

  async function saveEdit() {
    await supabase.from('projects').update({ pm_email: editPm.trim(), director_email: editDirector.trim() }).eq('id', editingId);
    setEditingId(null);
    reload();
  }

  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 14 }}>
        PM Email and Director Email are who would be alerted if a daily report is missing for that project past
        10:00 (Dubai time). Email sending isn't wired up yet — these are saved and shown on the Dashboard alert now,
        ready for when email is enabled.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {projects.map((p) => (
          <div key={p.id} style={{ borderBottom: '1px solid #ECEAE2', paddingBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' }}>
              <span style={{ fontSize: 14 }}>{p.name} <span style={{ color: '#9A988E', fontSize: 12 }}>({p.code})</span></span>
              <div style={{ display: 'flex', gap: 6 }}>
                {editingId === p.id ? null : (
                  <button className="btn" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => startEdit(p)}>Edit contacts</button>
                )}
                <button className="btn-danger-ghost" onClick={() => removeProject(p.id)}>Remove</button>
              </div>
            </div>
            {editingId === p.id ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginTop: 8 }}>
                <input className="input" placeholder="PM email" value={editPm} onChange={(e) => setEditPm(e.target.value)} />
                <input className="input" placeholder="Director email" value={editDirector} onChange={(e) => setEditDirector(e.target.value)} />
                <button className="btn btn-primary" onClick={saveEdit}>Save</button>
              </div>
            ) : (
              <div style={{ fontSize: 12, color: '#9A988E', marginTop: 2 }}>
                PM: {p.pm_email || '—'} &middot; Director: {p.director_email || '—'}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr 1fr 1fr auto', gap: 8 }}>
        <input className="input" placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" placeholder="Short code" value={code} onChange={(e) => setCode(e.target.value)} />
        <input className="input" placeholder="PM email" value={pmEmail} onChange={(e) => setPmEmail(e.target.value)} />
        <input className="input" placeholder="Director email" value={directorEmail} onChange={(e) => setDirectorEmail(e.target.value)} />
        <button className="btn" onClick={addProject}>Add project</button>
      </div>
    </div>
  );
}

function SpacesSection({ projects }) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [spaces, setSpaces] = useState([]);
  const [siteArea, setSiteArea] = useState('');
  const [level, setLevel] = useState('');
  const [zone, setZone] = useState('');
  const [spaceId, setSpaceId] = useState('');
  const [unitType, setUnitType] = useState('Unspecified');

  const [reviewRows, setReviewRows] = useState(null);
  const [reviewSource, setReviewSource] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [importError, setImportError] = useState('');

  const loadSpaces = useCallback(async (pid) => {
    if (!pid) { setSpaces([]); return; }
    const { data } = await supabase.from('spaces').select('*').eq('project_id', pid).order('site_area');
    setSpaces(data || []);
  }, []);

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projects, projectId]);

  useEffect(() => { loadSpaces(projectId); }, [projectId, loadSpaces]);

  async function addRow() {
    if (!spaceId.trim()) { alert('Enter a Space ID.'); return; }
    await supabase.from('spaces').insert({
      project_id: projectId,
      site_area: siteArea.trim() || '-',
      level: level.trim() || '-',
      zone: zone.trim() || '-',
      space_id: spaceId.trim(),
      unit_type: unitType,
    });
    setSiteArea(''); setLevel(''); setZone(''); setSpaceId(''); setUnitType('Unspecified');
    loadSpaces(projectId);
  }

  async function removeRow(id) {
    await supabase.from('spaces').delete().eq('id', id);
    loadSpaces(projectId);
  }

  async function handlePdfUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setExtracting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/extract-spaces', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || 'Extraction failed.');
        return;
      }
      if (!data.spaces || data.spaces.length === 0) {
        setImportError(data.notes || 'No space breakdown was found in this PDF. Try Excel import or add rows manually.');
        return;
      }
      setReviewRows(toReviewRows(data.spaces));
      setReviewSource(`PDF: ${file.name}`);
      setReviewNotes(data.notes || '');
    } catch (err) {
      setImportError('Could not reach the extraction service. Check your connection and try again.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleExcelImport(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const rows = await parseSpaceExcelFile(file);
      if (rows.length === 0) {
        setImportError('No rows found in that file. Make sure it matches the template columns.');
        return;
      }
      setReviewRows(toReviewRows(rows));
      setReviewSource(`Excel: ${file.name}`);
      setReviewNotes('');
    } catch (err) {
      setImportError('Could not read that Excel file. Make sure it is a valid .xlsx file.');
    }
  }

  async function confirmReviewRows() {
    if (!reviewRows || reviewRows.length === 0) return;
    setConfirming(true);
    const payload = reviewRows.map((r) => ({
      project_id: projectId,
      site_area: r.site_area.trim() || '-',
      level: r.level.trim() || '-',
      zone: r.zone.trim() || 'N/A',
      space_id: r.space_id.trim(),
      unit_type: r.unit_type || 'Unspecified',
    }));
    const { error } = await supabase.from('spaces').insert(payload);
    setConfirming(false);
    if (error) {
      alert('Could not save: ' + error.message);
      return;
    }
    setReviewRows(null);
    setReviewSource('');
    setReviewNotes('');
    loadSpaces(projectId);
  }

  function cancelReview() {
    setReviewRows(null);
    setReviewSource('');
    setReviewNotes('');
  }

  if (projects.length === 0) {
    return <p style={{ color: '#9A988E', fontSize: 13 }}>Add a project first.</p>;
  }

  const currentProjectName = projects.find((p) => p.id === projectId)?.name;

  return (
    <div className="card" style={{ maxWidth: 780 }}>
      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 14 }}>
        Build the building breakup for each project once here. The Space dropdown on Daily Entry pulls directly from this list.
      </p>

      <div className="field" style={{ marginBottom: 14, maxWidth: 300 }}>
        <label>Project</label>
        <select className="select" value={projectId} onChange={(e) => { setProjectId(e.target.value); setReviewRows(null); setImportError(''); }}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #ECEAE2' }}>
        <label className="btn" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {extracting ? 'Reading PDF...' : 'Upload PDF / drawing'}
          <input type="file" accept="application/pdf" style={{ display: 'none' }} onChange={handlePdfUpload} disabled={extracting} />
        </label>
        <label className="btn" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          Import Excel
          <input type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={handleExcelImport} />
        </label>
        <button className="btn" onClick={downloadSpaceTemplate}>Download Excel template</button>
        <button className="btn" onClick={() => exportSpacesToExcel(spaces, currentProjectName)} disabled={spaces.length === 0}>
          Export current list to Excel
        </button>
      </div>

      {importError && (
        <p style={{ fontSize: 12, color: '#A32D2D', background: '#FCEBEB', borderRadius: 8, padding: '8px 12px', marginBottom: 14 }}>
          {importError}
        </p>
      )}

      {reviewRows && (
        <SpaceReviewTable
          rows={reviewRows}
          setRows={setReviewRows}
          onConfirm={confirmReviewRows}
          onCancel={cancelReview}
          confirming={confirming}
          sourceLabel={reviewSource}
          notes={reviewNotes}
        />
      )}

      <div style={{ overflowX: 'auto', marginBottom: 14, border: '1px solid #E4E2D9', borderRadius: 12 }}>
        <table className="data-table">
          <thead>
            <tr><th>Site area</th><th>Level</th><th>Zone</th><th>Space ID</th><th>Unit type</th><th></th></tr>
          </thead>
          <tbody>
            {spaces.map((sp) => (
              <tr key={sp.id}>
                <td>{sp.site_area}</td>
                <td>{sp.level}</td>
                <td>{sp.zone}</td>
                <td style={{ fontWeight: 600 }}>{sp.space_id}</td>
                <td style={{ color: sp.unit_type === 'Unspecified' || !sp.unit_type ? '#9A988E' : undefined }}>
                  {sp.unit_type || 'Unspecified'}
                </td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn-danger-ghost" onClick={() => removeRow(sp.id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {spaces.length === 0 && <p style={{ fontSize: 13, color: '#9A988E', padding: 10 }}>No spaces added yet for this project.</p>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr auto', gap: 8, borderTop: '1px solid #ECEAE2', paddingTop: 14 }}>
        <input className="input" placeholder="e.g. Main Tower" value={siteArea} onChange={(e) => setSiteArea(e.target.value)} />
        <input className="input" placeholder="e.g. Level 03" value={level} onChange={(e) => setLevel(e.target.value)} />
        <input className="input" placeholder="e.g. Zone-A" value={zone} onChange={(e) => setZone(e.target.value)} />
        <input className="input" placeholder="e.g. Room 301" value={spaceId} onChange={(e) => setSpaceId(e.target.value)} />
        <select className="select" value={unitType} onChange={(e) => setUnitType(e.target.value)}>
          {UNIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button className="btn" onClick={addRow}>Add row</button>
      </div>
      <p style={{ fontSize: 11, color: '#9A988E', marginTop: 10 }}>
        Tip: Site Area and Level usually repeat across many rows &mdash; the fields keep their layout so it is quick to work down a floor.
        Unit Type is used by the Materials forecast to match consumption rates per apartment type.
      </p>
    </div>
  );
}

function ForemenSection({ projects }) {
  const [foremen, setForemen] = useState([]);
  const [name, setName] = useState('');
  const [trades, setTrades] = useState([]);
  const [projIds, setProjIds] = useState([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('foremen').select('*');
    setForemen(data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  function toggle(arr, setArr, value) {
    setArr(arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value]);
  }

  async function addForeman() {
    if (!name.trim()) { alert('Enter a name.'); return; }
    if (trades.length === 0) { alert('Select at least one trade.'); return; }
    if (projIds.length === 0) { alert('Select at least one project.'); return; }
    await supabase.from('foremen').insert({ name: name.trim(), trades, project_ids: projIds });
    setName(''); setTrades([]); setProjIds([]);
    load();
  }

  async function removeForeman(id) {
    await supabase.from('foremen').delete().eq('id', id);
    load();
  }

  return (
    <div className="card" style={{ maxWidth: 620 }}>
      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 14 }}>
        Add each foreman once here. The timekeeper will then pick their name from a dropdown when logging HHM work for that trade and project.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 14 }}>
        {foremen.map((f) => (
          <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid #ECEAE2' }}>
            <div style={{ fontSize: 13 }}>
              <div style={{ fontWeight: 600 }}>{f.name}</div>
              <div style={{ color: '#6B6A63', marginTop: 2 }}>
                {f.trades.join(', ')} &middot; {f.project_ids.map((pid) => projects.find((p) => p.id === pid)?.name).filter(Boolean).join(', ')}
              </div>
            </div>
            <button className="btn-danger-ghost" onClick={() => removeForeman(f.id)}>Remove</button>
          </div>
        ))}
      </div>

      <div style={{ borderTop: '1px solid #ECEAE2', paddingTop: 14 }}>
        <input className="input" style={{ marginBottom: 10, width: '100%' }} placeholder="Foreman name" value={name} onChange={(e) => setName(e.target.value)} />

        <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 6 }}>Trades (select all that apply)</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {HHM_TRADES.map((t) => (
            <label key={t} className={`chip ${trades.includes(t) ? 'selected' : ''}`}>
              <input type="checkbox" style={{ width: 'auto', height: 'auto', margin: 0 }} checked={trades.includes(t)} onChange={() => toggle(trades, setTrades, t)} />
              {t}
            </label>
          ))}
        </div>

        <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 6 }}>Projects (select all that apply)</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {projects.map((p) => (
            <label key={p.id} className={`chip ${projIds.includes(p.id) ? 'selected' : ''}`}>
              <input type="checkbox" style={{ width: 'auto', height: 'auto', margin: 0 }} checked={projIds.includes(p.id)} onChange={() => toggle(projIds, setProjIds, p.id)} />
              {p.name}
            </label>
          ))}
        </div>

        <button className="btn" onClick={addForeman}>Add foreman</button>
      </div>
    </div>
  );
}

function SubsSection({ projects }) {
  const [subs, setSubs] = useState([]);
  const [name, setName] = useState('');
  const [trades, setTrades] = useState([]);
  const [projIds, setProjIds] = useState([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('subcontractors').select('*');
    setSubs(data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  function toggle(arr, setArr, value) {
    setArr(arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value]);
  }

  async function addSub() {
    if (!name.trim()) { alert('Enter a company name.'); return; }
    if (trades.length === 0) { alert('Select at least one trade.'); return; }
    if (projIds.length === 0) { alert('Select at least one project.'); return; }
    await supabase.from('subcontractors').insert({ name: name.trim(), trades, project_ids: projIds });
    setName(''); setTrades([]); setProjIds([]);
    load();
  }

  async function removeSub(id) {
    await supabase.from('subcontractors').delete().eq('id', id);
    load();
  }

  return (
    <div className="card" style={{ maxWidth: 620 }}>
      <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 14 }}>
        Add each subcontractor company once. They will then appear as a Company option on Daily Entry for their assigned projects.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 14 }}>
        {subs.map((s) => (
          <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid #ECEAE2' }}>
            <div style={{ fontSize: 13 }}>
              <div style={{ fontWeight: 600 }}>{s.name}</div>
              <div style={{ color: '#6B6A63', marginTop: 2 }}>
                {s.trades.join(', ')} &middot; {s.project_ids.map((pid) => projects.find((p) => p.id === pid)?.name).filter(Boolean).join(', ')}
              </div>
            </div>
            <button className="btn-danger-ghost" onClick={() => removeSub(s.id)}>Remove</button>
          </div>
        ))}
      </div>

      <div style={{ borderTop: '1px solid #ECEAE2', paddingTop: 14 }}>
        <input className="input" style={{ marginBottom: 10, width: '100%' }} placeholder="Subcontractor company name" value={name} onChange={(e) => setName(e.target.value)} />

        <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 6 }}>Trades (select all that apply)</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {TRADES.map((t) => (
            <label key={t} className={`chip ${trades.includes(t) ? 'selected' : ''}`}>
              <input type="checkbox" style={{ width: 'auto', height: 'auto', margin: 0 }} checked={trades.includes(t)} onChange={() => toggle(trades, setTrades, t)} />
              {t}
            </label>
          ))}
        </div>

        <p style={{ fontSize: 12, color: '#6B6A63', marginBottom: 6 }}>Projects (select all that apply)</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {projects.map((p) => (
            <label key={p.id} className={`chip ${projIds.includes(p.id) ? 'selected' : ''}`}>
              <input type="checkbox" style={{ width: 'auto', height: 'auto', margin: 0 }} checked={projIds.includes(p.id)} onChange={() => toggle(projIds, setProjIds, p.id)} />
              {p.name}
            </label>
          ))}
        </div>

        <button className="btn" onClick={addSub}>Add subcontractor</button>
      </div>
    </div>
  );
}
