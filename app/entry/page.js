'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { TRADES, STAGES, fmtDate, todayStr } from '../../lib/constants';
import UserNamePrompt from '../UserNamePrompt';
import ReportDropZone from './_components/ReportDropZone';
import DailyReportReview, { toReviewEntries } from './_components/DailyReportReview';

export default function EntryPage() {
  const [projects, setProjects] = useState([]);
  const [subcontractors, setSubcontractors] = useState([]);
  const [foremen, setForemen] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [todaysEntries, setTodaysEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userName, setUserName] = useState('');
  const [entryMode, setEntryMode] = useState('pdf'); // 'pdf' | 'manual'

  // PDF import state
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [reviewRows, setReviewRows] = useState(null);
  const [reviewMeta, setReviewMeta] = useState(null);
  const [submittingPdf, setSubmittingPdf] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);

  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState(todayStr());
  const [companyType, setCompanyType] = useState('');
  const [subId, setSubId] = useState('');
  const [trade, setTrade] = useState('');
  const [foremanId, setForemanId] = useState('');
  const [selectedSpaceIds, setSelectedSpaceIds] = useState([]);
  const [perSpace, setPerSpace] = useState({});
  const [activity, setActivity] = useState('');
  const [remarks, setRemarks] = useState('');
  const [copyInfo, setCopyInfo] = useState(null);
  const [copying, setCopying] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);

  const loadBaseData = useCallback(async () => {
    const [{ data: proj }, { data: subs }, { data: frm }] = await Promise.all([
      supabase.from('projects').select('*').order('created_at'),
      supabase.from('subcontractors').select('*'),
      supabase.from('foremen').select('*'),
    ]);
    setProjects(proj || []);
    setSubcontractors(subs || []);
    setForemen(frm || []);
    if (proj && proj.length && !projectId) setProjectId(proj[0].id);
    setLoading(false);
  }, [projectId]);

  useEffect(() => { loadBaseData(); }, [loadBaseData]);

  const loadSpaces = useCallback(async (pid) => {
    if (!pid) { setSpaces([]); return; }
    const { data } = await supabase.from('spaces').select('*').eq('project_id', pid).order('site_area');
    setSpaces(data || []);
  }, []);

  const loadTodaysEntries = useCallback(async (pid, d) => {
    if (!pid || !d) { setTodaysEntries([]); return; }
    const { data } = await supabase
      .from('entries')
      .select('*')
      .eq('project_id', pid)
      .eq('entry_date', d)
      .order('created_at', { ascending: false });
    setTodaysEntries(data || []);
  }, []);

  useEffect(() => { loadSpaces(projectId); }, [projectId, loadSpaces]);
  useEffect(() => { loadTodaysEntries(projectId, date); }, [projectId, date, loadTodaysEntries]);

  function ensurePerSpace(spaceId) {
    setPerSpace((prev) => {
      if (prev[spaceId]) return prev;
      return { ...prev, [spaceId]: { stage: '', manpower: '', completed: 'No' } };
    });
  }

  function toggleSpace(spaceId) {
    setSelectedSpaceIds((prev) => {
      if (prev.includes(spaceId)) {
        const next = prev.filter((x) => x !== spaceId);
        setPerSpace((p) => { const cp = { ...p }; delete cp[spaceId]; return cp; });
        return next;
      }
      ensurePerSpace(spaceId);
      return [...prev, spaceId];
    });
  }

  function updatePerSpace(spaceId, field, value) {
    setPerSpace((prev) => ({ ...prev, [spaceId]: { ...prev[spaceId], [field]: value } }));
  }

  const foremenForTrade = foremen.filter(
    (f) => f.trades.includes(trade) && f.project_ids.includes(projectId)
  );

  function currentCompanyKey() {
    if (companyType === 'HHM') return 'HHM';
    if (companyType === 'SUB' && subId) return subId;
    return '';
  }

  async function handleCopyPrevious() {
    if (!projectId || !trade || !currentCompanyKey()) return;
    setCopying(true);
    setCopyInfo(null);
    try {
      const companyKey = currentCompanyKey();
      const { data } = await supabase
        .from('entries')
        .select('*')
        .eq('project_id', projectId)
        .eq('trade', trade)
        .eq('company_id', companyKey === 'HHM' ? 'HHM' : companyKey)
        .lt('entry_date', date)
        .order('entry_date', { ascending: false })
        .limit(200);

      if (!data || data.length === 0) {
        setCopyInfo({ found: false });
        return;
      }

      const mostRecentDate = data[0].entry_date;
      const rowsForThatDate = data.filter((e) => e.entry_date === mostRecentDate);

      const newSelected = [];
      const newPerSpace = {};
      rowsForThatDate.forEach((e) => {
        if (!newSelected.includes(e.space_id)) newSelected.push(e.space_id);
        newPerSpace[e.space_id] = {
          stage: e.stage || '',
          manpower: e.manpower != null ? String(e.manpower) : '',
          completed: 'No',
        };
      });

      const foreman = foremen.find((f) => f.name === rowsForThatDate[0].foreman_name);
      if (foreman) setForemanId(foreman.id);

      setSelectedSpaceIds(newSelected);
      setPerSpace(newPerSpace);
      setCopyInfo({ found: true, date: mostRecentDate, count: rowsForThatDate.length });
    } finally {
      setCopying(false);
    }
  }

  async function handleSave() {
    if (!trade || selectedSpaceIds.length === 0) {
      alert('Please select a Trade and at least one apartment / space.');
      return;
    }
    if (companyType === 'HHM' && foremenForTrade.length > 0 && !foremanId) {
      alert('Please select the foreman responsible.');
      return;
    }
    if (!companyType) {
      alert('Please select a Company.');
      return;
    }
    for (const sid of selectedSpaceIds) {
      const ps = perSpace[sid];
      if (!ps || !ps.stage || ps.manpower === '') {
        const sp = spaces.find((s) => s.id === sid);
        alert(`Please fill Stage and Manpower for ${sp ? sp.space_id : 'the selected apartment'}.`);
        return;
      }
    }

    setSaving(true);
    let companyName, companyIdValue;
    if (companyType === 'HHM') {
      companyName = 'HHM';
      companyIdValue = 'HHM';
    } else {
      const sub = subcontractors.find((s) => s.id === subId);
      companyName = sub ? sub.name : 'Unknown';
      companyIdValue = subId;
    }
    const foreman = foremen.find((f) => f.id === foremanId);

    const rows = selectedSpaceIds.map((sid) => {
      const ps = perSpace[sid];
      const sp = spaces.find((s) => s.id === sid);
      return {
        project_id: projectId,
        entry_date: date,
        company_type: companyType,
        company_id: companyIdValue,
        company_name: companyName,
        foreman_name: foreman ? foreman.name : '',
        trade,
        space_id: sid,
        space_label: sp ? sp.space_id : '',
        stage: ps.stage,
        manpower: parseInt(ps.manpower, 10) || 0,
        completed: ps.completed,
        activity,
        remarks,
        created_by: userName || '',
      };
    });

    const { error } = await supabase.from('entries').insert(rows);
    setSaving(false);
    if (error) {
      alert('Could not save: ' + error.message);
      return;
    }
    setSelectedSpaceIds([]);
    setPerSpace({});
    setActivity('');
    setRemarks('');
    setCopyInfo(null);
    loadTodaysEntries(projectId, date);
  }

  async function saveEditedEntry(entryId) {
    if (!editDraft.stage || editDraft.manpower === '' || isNaN(parseInt(editDraft.manpower, 10))) {
      alert('Stage and a numeric Manpower are required.');
      return;
    }
    const { error } = await supabase
      .from('entries')
      .update({
        stage: editDraft.stage,
        manpower: parseInt(editDraft.manpower, 10),
        completed: editDraft.completed,
        updated_by: userName || '',
        updated_at: new Date().toISOString(),
      })
      .eq('id', entryId);
    if (error) {
      alert('Could not save edit: ' + error.message);
      return;
    }
    setEditingEntryId(null);
    setEditDraft(null);
    loadTodaysEntries(projectId, date);
  }

  async function handlePdfDrop(file) {
    setExtractError('');
    setReviewRows(null);
    setReviewMeta(null);
    setSubmitResult(null);
    setExtracting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/extract-daily-report', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) { setExtractError(data.error || 'Extraction failed.'); return; }
      if (!data.entries || data.entries.length === 0) {
        setExtractError(data.notes || 'No crew entries found in this PDF. Make sure it is a daily manpower report.');
        return;
      }
      setReviewRows(toReviewEntries(data.entries, subcontractors));
      setReviewMeta({ reportDate: data.report_date, projectName: data.project_name, notes: data.notes, grandTotals: data.grand_totals });
    } catch (err) {
      setExtractError('Could not reach the extraction service. Check your connection and try again.');
    } finally {
      setExtracting(false);
    }
  }

  async function handlePdfSubmit() {
    if (!reviewRows || !projectId) return;
    const included = reviewRows.filter(r => r.included);
    if (included.length === 0) return;
    setSubmittingPdf(true);
    // Each review row becomes a Daily Entry where manpower = total_manpower,
    // space is left blank (PDF reports are per-crew not per-apartment),
    // stage = 'First Fix' as default (user can edit inline after),
    // activity = extracted activities text, remarks = locations text.
    // We need a placeholder space_id — we use the first space of the project,
    // or skip if no spaces exist (the entry stores company/trade/manpower which is the key data).
    const projectSpaces = spaces.filter(s => s.project_id === projectId);
    const placeholderSpaceId = projectSpaces[0]?.id || null;
    const placeholderSpaceLabel = projectSpaces[0]?.space_id || 'General';

    if (!placeholderSpaceId) {
      alert('Add at least one space to this project in Masters before submitting PDF entries — a space is required for each entry record.');
      setSubmittingPdf(false);
      return;
    }

    const payload = included.map(r => ({
      project_id:    projectId,
      entry_date:    reviewMeta?.reportDate || date,
      company_type:  r.company_type,
      company_id:    r.matched_sub_id || r.company_name,
      company_name:  r.company_name,
      foreman_name:  '',
      trade:         r.trade,
      space_id:      placeholderSpaceId,
      space_label:   placeholderSpaceLabel,
      stage:         'First Fix',
      manpower:      parseInt(r.total_manpower, 10) || 0,
      completed:     'No',
      activity:      r.activities,
      remarks:       `${r.locations ? r.locations + ' | ' : ''}PDF import — review for accuracy`,
      created_by:    userName || '',
    }));

    const { error } = await supabase.from('entries').insert(payload);
    setSubmittingPdf(false);
    if (error) { alert('Could not save: ' + error.message); return; }

    const totalWorkers = included.reduce((s, r) => s + (parseInt(r.total_manpower, 10) || 0), 0);
    setSubmitResult({ count: included.length, workers: totalWorkers });
    setReviewRows(null);
    setReviewMeta(null);
    loadTodaysEntries(projectId, reviewMeta?.reportDate || date);
  }

  if (loading) return <p style={{ color: '#6B6A63' }}>Loading...</p>;


  const currentProject = projects.find((p) => p.id === projectId);

  return (
    <div>
      <div className="topbar">
        <h1>Daily entry</h1>
        <p className="subtitle">Log manpower, foreman assignment and stage progress per space</p>
      </div>

      <UserNamePrompt onChange={setUserName} />

      {/* Mode tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid #E4E2D9' }}>
        {[['pdf', '📄 Import from PDF report'], ['manual', '✏️ Manual entry']].map(([mode, label]) => (
          <button key={mode} onClick={() => { setEntryMode(mode); setExtractError(''); setReviewRows(null); setSubmitResult(null); }}
            style={{ border: 'none', background: 'none', padding: '8px 4px', marginRight: 18, fontSize: 13,
              fontWeight: 600, cursor: 'pointer',
              color: entryMode === mode ? '#1A1A1A' : '#9A988E',
              borderBottom: entryMode === mode ? '2px solid #2563EB' : '2px solid transparent' }}>
            {label}
          </button>
        ))}
      </div>

      {/* PDF import section */}
      {entryMode === 'pdf' && (
        <div style={{ maxWidth: 860 }}>
          <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 16 }}>
            Drop your daily site report PDF here. Claude will read all crew entries — company, trade, manpower breakdown, activities, and locations — and present them for your review before anything is saved.
            Works with both the <b>Daily Site Activities</b> format (Mirdif) and the <b>Daily Attendance Report</b> format (Danah Bay hotel/residential).
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16, maxWidth: 560 }}>
            <div className="field">
              <label>Project (select before uploading)</label>
              <select className="select" value={projectId} onChange={e => { setProjectId(e.target.value); setReviewRows(null); setSubmitResult(null); }}>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Date (default from PDF, override if needed)</label>
              <input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
          </div>

          {submitResult && (
            <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 10, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#15803D' }}>
              ✅ <b>{submitResult.count} crew entries saved</b> ({submitResult.workers} total workers) from PDF report.
              <button onClick={() => setSubmitResult(null)} style={{ marginLeft: 12, fontSize: 11, color: '#15803D', border: 'none', background: 'none', cursor: 'pointer', textDecoration: 'underline' }}>Upload another</button>
            </div>
          )}

          {extractError && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 13, color: '#7F1D1D' }}>
              ⚠️ {extractError}
            </div>
          )}

          {!reviewRows && !submitResult && (
            <ReportDropZone onExtracted={handlePdfDrop} extracting={extracting} />
          )}

          {reviewRows && (
            <DailyReportReview
              rows={reviewRows}
              setRows={setReviewRows}
              reportDate={reviewMeta?.reportDate}
              projectName={reviewMeta?.projectName}
              notes={reviewMeta?.notes}
              grandTotals={reviewMeta?.grandTotals}
              knownSubcontractors={subcontractors}
              onConfirm={handlePdfSubmit}
              onCancel={() => { setReviewRows(null); setReviewMeta(null); }}
              confirming={submittingPdf}
            />
          )}
        </div>
      )}

      {/* Manual entry section — existing form */}
      {entryMode === 'manual' && (
        <div>
          {projects.length === 0 ? (
            <p style={{ color: '#6B6A63' }}>No projects yet. Add one in Masters first.</p>
          ) : (
          <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20, maxWidth: 560 }}>
            <div className="field">
              <label>Project</label>
              <select
                className="select"
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setSelectedSpaceIds([]);
                  setPerSpace({});
                  setForemanId('');
                  setSubId('');
                  setCompanyType('');
                  setCopyInfo(null);
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Date</label>
              <input className="input" type="date" value={date} onChange={(e) => { setDate(e.target.value); setCopyInfo(null); }} />
            </div>
          </div>

          {spaces.length === 0 && (
            <div className="warning-box" style={{ marginBottom: 20 }}>
              <span>No spaces set up yet for this project. Go to <b>Masters</b> and add the Site Area / Level / Zone / Space ID list for this project first.</span>
            </div>
          )}

          <div className="card" style={{ maxWidth: 680, marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
              <div className="field">
                <label>Company</label>
                <select
                  className="select"
                  value={companyType === 'HHM' ? 'HHM' : subId ? `SUB:${subId}` : ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'HHM') { setCompanyType('HHM'); setSubId(''); }
                    else { setCompanyType('SUB'); setSubId(v.split(':')[1]); }
                    setForemanId('');
                    setCopyInfo(null);
                  }}
                >
                  <option value="">Select company</option>
                  <option value="HHM">HHM (in-house)</option>
                  {subcontractors.filter((s) => s.project_ids.includes(projectId)).map((s) => (
                    <option key={s.id} value={`SUB:${s.id}`}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Trade</label>
                <select className="select" value={trade} onChange={(e) => { setTrade(e.target.value); setForemanId(''); setCopyInfo(null); }}>
                  <option value="">Select trade</option>
                  {TRADES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            {companyType === 'HHM' && trade && (
              <div style={{ marginBottom: 14, maxWidth: 264 }}>
                {foremenForTrade.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#92600A' }}>No foremen set up for {trade} on this project yet. Add one in Masters.</p>
                ) : (
                  <div className="field">
                    <label>Foreman responsible</label>
                    <select className="select" value={foremanId} onChange={(e) => setForemanId(e.target.value)}>
                      <option value="">Select foreman</option>
                      {foremenForTrade.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  </div>
                )}
              </div>
            )}

            {companyType && trade && (
              <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn" onClick={handleCopyPrevious} disabled={copying}>
                  {copying ? 'Looking...' : 'Copy from previous day'}
                </button>
                {copyInfo && copyInfo.found && (
                  <span style={{ fontSize: 12, color: '#1E6B1A' }}>
                    Copied {copyInfo.count} apartment{copyInfo.count === 1 ? '' : 's'} from {fmtDate(copyInfo.date)} — review and adjust below, then save.
                  </span>
                )}
                {copyInfo && !copyInfo.found && (
                  <span style={{ fontSize: 12, color: '#9A988E' }}>
                    No earlier entries found for this company and trade on this project.
                  </span>
                )}
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, color: '#6B6A63', display: 'block', marginBottom: 6 }}>
                Apartments / spaces assigned today
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {spaces.map((sp) => (
                  <label key={sp.id} className={`chip ${selectedSpaceIds.includes(sp.id) ? 'selected' : ''}`}>
                    <input
                      type="checkbox"
                      style={{ width: 'auto', height: 'auto', margin: 0 }}
                      checked={selectedSpaceIds.includes(sp.id)}
                      onChange={() => toggleSpace(sp.id)}
                    />
                    {sp.space_id}
                  </label>
                ))}
              </div>
            </div>

            {selectedSpaceIds.length > 0 && (
              <>
                <div className="entry-row-head">
                  <span>Space</span><span>Stage</span><span>Manpower</span><span>Status</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                  {selectedSpaceIds.map((sid) => {
                    const sp = spaces.find((x) => x.id === sid);
                    const ps = perSpace[sid] || { stage: '', manpower: '', completed: 'No' };
                    if (!sp) return null;
                    return (
                      <div key={sid} className="entry-row-grid">
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{sp.space_id}</div>
                        <select className="select" value={ps.stage} onChange={(e) => updatePerSpace(sid, 'stage', e.target.value)}>
                          <option value="">Stage</option>
                          {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          max="500"
                          placeholder="0"
                          value={ps.manpower}
                          onChange={(e) => updatePerSpace(sid, 'manpower', e.target.value)}
                        />
                        <select className="select" value={ps.completed} onChange={(e) => updatePerSpace(sid, 'completed', e.target.value)}>
                          <option value="No">Not completed</option>
                          <option value="Yes">Completed</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 4 }}>
              <div className="field">
                <label>Activity / task</label>
                <input className="input" type="text" placeholder="e.g. Wire pulling first fix" value={activity} onChange={(e) => setActivity(e.target.value)} />
              </div>
              <div className="field">
                <label>Remarks</label>
                <input className="input" type="text" placeholder="optional" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
              </div>
            </div>

            <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save entries'}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10, maxWidth: 680 }}>
            <h3>Logged today</h3>
            <span style={{ fontSize: 12, color: '#9A988E' }}>
              {fmtDate(date)} &middot; {currentProject?.name} &middot; {todaysEntries.length} entries
            </span>
          </div>

          {todaysEntries.length === 0 ? (
            <p style={{ color: '#9A988E', fontSize: 14, maxWidth: 680 }}>No entries logged yet for this date.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 680 }}>
              {todaysEntries.map((e) => {
                const isEditing = editingEntryId === e.id;
                if (isEditing) {
                  return (
                    <div key={e.id} style={{ border: '1px solid #2563EB', borderRadius: 8, padding: '10px 12px', background: '#EAF1FF' }}>
                      <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>{e.space_label} &mdash; {e.trade}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                        <select className="select" style={{ height: 30, fontSize: 12 }} value={editDraft.stage} onChange={(ev) => setEditDraft({ ...editDraft, stage: ev.target.value })}>
                          {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <input className="input" type="number" style={{ height: 30, fontSize: 12 }} value={editDraft.manpower} onChange={(ev) => setEditDraft({ ...editDraft, manpower: ev.target.value })} />
                        <select className="select" style={{ height: 30, fontSize: 12 }} value={editDraft.completed} onChange={(ev) => setEditDraft({ ...editDraft, completed: ev.target.value })}>
                          <option value="No">Not completed</option>
                          <option value="Yes">Completed</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <button className="btn" style={{ fontSize: 12, padding: '5px 12px' }} onClick={() => { setEditingEntryId(null); setEditDraft(null); }}>Cancel</button>
                        <button className="btn btn-primary" style={{ fontSize: 12, padding: '5px 12px' }} onClick={() => saveEditedEntry(e.id)}>Save</button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #E4E2D9', borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 13 }}>
                      <div style={{ fontWeight: 600 }}>{e.space_label} &mdash; {e.trade} &middot; {e.stage}</div>
                      <div style={{ color: '#6B6A63', marginTop: 2 }}>
                        {e.company_name}{e.foreman_name ? ` · ${e.foreman_name}` : ''} &middot; {e.manpower} workers
                        {e.activity ? ` &middot; ${e.activity}` : ''}
                      </div>
                      <div style={{ color: '#B5B3A8', marginTop: 2, fontSize: 11 }}>
                        {e.created_by ? `Entered by ${e.created_by}` : 'Entered by (not recorded)'}
                        {e.updated_by ? ` · edited by ${e.updated_by}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`pill ${e.completed === 'Yes' ? 'pill-done' : 'pill-progress'}`}>
                        {e.completed === 'Yes' ? 'Completed' : 'In progress'}
                      </span>
                      <button
                        className="btn"
                        style={{ fontSize: 11, padding: '4px 10px' }}
                        onClick={() => {
                          setEditingEntryId(e.id);
                          setEditDraft({ stage: e.stage, manpower: String(e.manpower), completed: e.completed });
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </>
          )}
        </div>
      )}

    </div>
  );
}
