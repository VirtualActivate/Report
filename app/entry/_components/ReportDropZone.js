'use client';

import { useState, useRef, useCallback } from 'react';

export default function ReportDropZone({ onExtracted, extracting }) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const handleFile = useCallback(async (file) => {
    if (!file || file.type !== 'application/pdf') {
      alert('Please upload a PDF file.');
      return;
    }
    onExtracted(file);
  }, [onExtracted]);

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  function onDragOver(e) { e.preventDefault(); setDragging(true); }
  function onDragLeave()  { setDragging(false); }
  function onChange(e)    { const file = e.target.files?.[0]; if (file) handleFile(file); e.target.value = ''; }

  return (
    <div
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onClick={() => !extracting && inputRef.current?.click()}
      style={{
        border: `2px dashed ${dragging ? '#2563EB' : extracting ? '#9CA3AF' : '#CBD5E1'}`,
        borderRadius: 12,
        padding: '28px 20px',
        textAlign: 'center',
        cursor: extracting ? 'default' : 'pointer',
        background: dragging ? '#EFF6FF' : extracting ? '#F9FAFB' : '#FAFBFF',
        transition: 'all 0.15s',
        marginBottom: 16,
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        onChange={onChange}
        style={{ display: 'none' }}
        disabled={extracting}
      />

      {extracting ? (
        <>
          <div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#374151', marginBottom: 4 }}>
            Reading daily report...
          </div>
          <div style={{ fontSize: 12, color: '#6B7280' }}>
            Claude is scanning the PDF and extracting crew entries. This takes 10–30 seconds.
          </div>
        </>
      ) : (
        <>
          <div style={{ fontSize: 32, marginBottom: 8 }}>{dragging ? '📋' : '📄'}</div>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#1B2A4A', marginBottom: 4 }}>
            {dragging ? 'Drop the daily report here' : 'Drop daily report PDF here, or click to browse'}
          </div>
          <div style={{ fontSize: 12, color: '#6B7280', lineHeight: 1.6 }}>
            Supports both formats: <b>Daily Site Activities</b> (Mirdif-style) and <b>Daily Attendance Report</b> (Danah Bay hotel-style)<br />
            All crew entries including handwritten manpower numbers will be extracted for your review.
          </div>
          <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 8 }}>PDF max ~4MB · Requires ANTHROPIC_API_KEY to be configured</div>
        </>
      )}
    </div>
  );
}
