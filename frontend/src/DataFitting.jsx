import React, { useEffect, useRef, useState } from 'react';
import { prepareLayers, runFit, saveFitInput } from './api.js';
import FitPlot from './FitPlot.jsx';
import FitBounds, { fitColumns, getLimits } from './FitBounds.jsx';
import { GA_SETTINGS } from './constants/geneticConstants.js';

const fields = Object.entries(GA_SETTINGS);
const defaults = Object.fromEntries(fields.map(([key, setting]) => [key, String(setting.default)]));

export default function DataFitting({ layers, groups, mode, wavelength, spin }) {
  const [values, setValues] = useState(defaults);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [percent, setPercent] = useState('20');
  const [edits, setEdits] = useState({}); // boxes the user changed, by "layerId.field"
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const running = useRef(null); // AbortController of the fit in progress

  const groupsKey = JSON.stringify(groups);
  // Changing any input stops a running fit, since its result would be out of date.
  useEffect(() => { running.current?.abort(); setResult(null); setError(''); }, [layers, groupsKey, mode, wavelength, spin, percent, edits, values, file]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setResult(null);
    setSaving(true);
    setProgress(null);
    const controller = new AbortController();
    running.current = controller;
    try {
      if (!file) throw new Error('Choose a .dat file.');
      // An empty box uses the default.
      const settings = Object.fromEntries(fields.map(([key, setting]) => {
        const value = values[key] === '' ? setting.default : Number(values[key]);
        const whole = !setting.integer || Number.isInteger(value);
        if (!(value >= setting.min && value <= setting.max && whole)) {
          throw new Error(`${setting.label} must be ${setting.integer ? 'a whole number ' : ''}from ${setting.min} to ${setting.max}.`);
        }
        return [key, value];
      }));
      await saveFitInput({
        filename: file.name,
        content: await file.text(),
        fit_type: mode,
        wavelength_angstrom: Number(wavelength),
        spin: mode === 'neutron' ? Number(spin) : null,
        layers: prepareLayers(layers),
        groups: groups.map(group => ({ id: group.id, repeats: Number(group.repeats) })),
        limits: getLimits(layers, mode, percent, edits),
        ...settings,
      });
      controller.signal.throwIfAborted();
      setResult(await runFit(setProgress, controller.signal));
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} noValidate>
        <section>
          <h2>1. Choose your data</h2>
          <input type="file" accept=".dat" aria-label="Experimental data (.dat)" onChange={event => setFile(event.target.files[0] ?? null)} />
          <p className="hint">Tab-separated columns: Q, reflectivity, error and, optionally, ΔQ.</p>
        </section>
        <section>
          <h2>2. Set the fitting ranges</h2>
          <FitBounds layers={layers} groups={groups} mode={mode} percent={percent} setPercent={setPercent} edits={edits} setEdits={setEdits} />
        </section>
        <section>
          <h2>3. Run the fit</h2>
          <details>
            <summary>Algorithm settings</summary>
            <div className="field-row">
              {fields.map(([key, setting]) => (
                <label key={key} className="field">
                  {setting.label}
                  <input type="number" min={setting.min} max={setting.max} step={setting.integer ? '1' : 'any'}
                    placeholder={setting.default} value={values[key]}
                    onChange={event => setValues(current => ({ ...current, [key]: event.target.value }))} />
                  <small>{setting.min} to {setting.max}</small>
                </label>
              ))}
            </div>
          </details>
          <button type="submit" className="add-layer" disabled={saving}>{saving ? 'Fitting…' : 'Run fit'}</button>
          {saving && <button type="button" className="add-layer secondary" onClick={() => running.current?.abort()}>Stop</button>}
          {saving && (
            <div className="progress">
              <p role="status">{progress ? `Generation ${progress.generation} of ${progress.max_generations}` : 'Preparing data…'}</p>
              <progress aria-label="Fit progress" max={progress?.max_generations} value={progress?.generation} />
              {progress && <p className="hint">Best fitness {progress.fitness.toFixed(4)}. No improvement for {progress.unchanged} of {progress.patience} generations; the fit stops early at {progress.patience}.</p>}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
      </form>
      {result && (
        <section>
          <h2>Fit result</h2>
          <p role="status">Best fitness {result.fitness.toFixed(4)} (1 is a perfect match) after {result.generations} generations.</p>
          <FitPlot curve={result.curve} />
          <div className="layer-table-wrap">
            <table className="layer-table">
              <thead><tr><th>Layer</th>{fitColumns(mode).map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
              <tbody>{result.layers.map(layer => (
                <tr key={layer.id}>
                  <td>{layer.name}{layer.repeat_count > 1 ? ` (×${layer.repeat_count})` : ''}</td>
                  {fitColumns(mode).map(([key]) => <td key={key}>{Number(layer[key].toPrecision(5))}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
