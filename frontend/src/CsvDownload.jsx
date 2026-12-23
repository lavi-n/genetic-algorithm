import React from 'react';

function cell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// columns: [[header, row => value], ...]
// Pass tables ([{title, columns, rows}]) instead to put several tables in one file.
export default function CsvDownload({ label, filename, columns, rows, tables }) {
  if (!tables && !rows?.length) return null;

  function download() {
    const toLines = table => [table.columns.map(([header]) => header), ...table.rows.map(row => table.columns.map(([, get]) => get(row)))];
    const lines = tables
      ? tables.flatMap((table, i) => [...(i ? [[]] : []), [table.title], ...toLines(table)])
      : toLines({ columns, rows });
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
