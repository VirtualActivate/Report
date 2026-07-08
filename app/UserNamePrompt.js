'use client';

import { useEffect, useState } from 'react';
import { getStoredUserName, setStoredUserName } from '../lib/userName';

// Small banner asking who's using the form. Remembers the name in this
// browser so it's only asked once per device, not once per entry. Returns
// the current name via onChange so the parent page can stamp it on saves.
export default function UserNamePrompt({ onChange }) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const stored = getStoredUserName();
    setName(stored);
    onChange(stored);
    if (!stored) setEditing(true);
  }, [onChange]);

  function save(newName) {
    setStoredUserName(newName);
    setName(newName);
    onChange(newName);
    setEditing(false);
  }

  if (!editing && name) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 12, color: '#6B6A63' }}>
        <span>Entering as <b style={{ color: '#1A1A1A' }}>{name}</b></span>
        <button
          onClick={() => setEditing(true)}
          style={{ border: 'none', background: 'none', color: '#2563EB', cursor: 'pointer', fontSize: 12, padding: 0 }}
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16,
      background: '#EAF1FF', border: '1px solid #C7DBFA', borderRadius: 8, padding: '10px 12px', maxWidth: 420,
    }}>
      <span style={{ fontSize: 12, color: '#1D4ED8', flexShrink: 0 }}>Your name:</span>
      <input
        className="input"
        style={{ height: 30, fontSize: 12 }}
        placeholder="e.g. Ahmed"
        defaultValue={name}
        autoFocus
        onKeyDown={(e) => { if (e.key === 'Enter') save(e.target.value.trim()); }}
        onBlur={(e) => { if (e.target.value.trim()) save(e.target.value.trim()); }}
      />
    </div>
  );
}
