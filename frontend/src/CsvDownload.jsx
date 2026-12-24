import React from 'react';
import { csvUrl } from './api.js';

export default function CsvDownload({ label, filename, runId, name }) {
  async function download() {
    const response = await fetch(csvUrl(runId, name));
    if (!response.ok) return window.alert('Could not download the file. Run the calculation again.');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <button type="button" className="add-layer" onClick={download}>{label}</button>;
}
