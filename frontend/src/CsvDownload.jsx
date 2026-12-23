import React from 'react';

function cell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// columns: [[header, row => value], ...]
export default function CsvDownload({ label, filename, columns, rows }) {
  if (!rows?.length) return null;

  function download() {
    const lines = [columns.map(([header]) => header), ...rows.map(row => columns.map(([, get]) => get(row)))];
    const csv = lines.map(line => line.map(cell).join(',')).join('\r\n');
    // The leading BOM lets Excel read Å and other symbols correctly.
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <button type="button" className="add-layer" onClick={download}>{label}</button>;
}
