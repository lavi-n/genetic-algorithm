import React, { useEffect, useRef, useState } from 'react';
import { prepareLayers, runFit, saveFitInput, setFitPaused } from './api.js';
import NumberInput from './NumberInput.jsx';
import FitPlot from './FitPlot.jsx';
import FitBounds, { fitColumns, getLimits } from './FitBounds.jsx';
import { GA_SETTINGS } from './constants/geneticConstants.js';

const fields = Object.entries(GA_SETTINGS);
// Reads Q and reflectivity from each line so the data can be plotted before fitting.
const parseData = text => text.replace(/^\uFEFF/, '').split(/\r?\n/)
  .map(line => line.trim().split(/\s+/).map(Number))
  .filter(cells => cells.length >= 3 && Number.isFinite(cells[0]) && Number.isFinite(cells[1]))
  .map(([q, measured]) => ({ q, measured }));

const defaults = Object.fromEntries(fields.map(([key, setting]) => [key, String(setting.default)]));

function layerLabel(layer) {
  if (layer.copy) return `${layer.name} (copy ${layer.copy})`;
  return layer.repeat_count > 1 ? `${layer.name} (×${layer.repeat_count})` : layer.name;
}

export default function DataFitting({ layers, groups, mode, wavelength, spin, resolution }) {
  const [values, setValues] = useState(defaults);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [percent] = useState({ thickness: '20', density: '20', roughness: '20', magneticMoment: '20' });
  const [measured, setMeasured] = useState([]);
  const [current, setCurrent] = useState(null); // fit of the latest generation
  const [currentLayers, setCurrentLayers] = useState(null); // parameters of the latest generation
  const [bestLayers, setBestLayers] = useState(null);
  const [curve, setCurve] = useState(null); // best curve so far
  const [repeatMode, setRepeatMode] = useState('linked');
  const [edits, setEdits] = useState({}); // boxes the user changed, by "layerId.field"
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const [paused, setPaused] = useState(false);
  const running = useRef(null); // AbortController of the fit in progress

  const groupsKey = JSON.stringify(groups);
  // Changing any input stops a running fit, since its result would be out of date.
  useEffect(() => { running.current?.abort(); setResult(null); setCurve(null); setCurrent(null); setCurrentLayers(null); setBestLayers(null); setError(''); }, [layers, groupsKey, mode, wavelength, spin, resolution, percent, edits, values, file, repeatMode]);

  async function chooseFile(event) {
    const chosen = event.target.files[0] ?? null;
    setFile(chosen);
    setMeasured(chosen ? parseData(await chosen.text()) : []);
  }

  async function togglePause() {
    try {
      await setFitPaused(!paused);
      setPaused(!paused);
    } catch (failure) {
      setError(failure.message);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setResult(null);
    setCurve(null);
    setCurrent(null);
    setCurrentLayers(null); setBestLayers(null);
    setSaving(true);
    setProgress(null);
    setPaused(false);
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
        repeat_mode: repeatMode,
        wavelength_angstrom: Number(wavelength),
        resolution: Number(resolution),
        spin: mode === 'neutron' ? Number(spin) : null,
        layers: prepareLayers(layers),
        groups: groups.map(group => ({ id: group.id, repeats: Number(group.repeats) })),
        limits: getLimits(layers, groups, repeatMode === 'independent', mode, percent, edits),
        ...settings,
      });
      controller.signal.throwIfAborted();
      const onProgress = step => {
        setProgress(step);
        if (step.curve) setCurve(step.curve);
        if (step.current) setCurrent(step.current);
        if (step.current_layers) setCurrentLayers({ generation: step.generation, layers: step.current_layers });
        if (step.best_layers) setBestLayers(step.best_layers);
      };
      setResult(await runFit(onProgress, controller.signal));
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      setSaving(false);
      setCurrent(null); // the current generation is only shown while fitting
      setCurrentLayers(null);
    }
  }

  return (
    <>
      <form onSubmit={submit} noValidate>
        <section>
          <h2>1. Choose your data</h2>
          <input type="file" accept=".dat" aria-label="Experimental data (.dat)" onChange={chooseFile} />
          <p className="hint">Tab-separated columns: Q, reflectivity, error and, optionally, ΔQ.</p>
        </section>
        <section>
          <h2>2. Set the fitting ranges</h2>
          {groups.length > 0 && (
            <fieldset>
              <legend>Repeated layers</legend>
              {[['linked', 'Same values in every copy'], ['independent', 'Fit each copy separately']].map(([value, label]) => (
                <label key={value} style={{ display: 'block' }}>
                  <input type="radio" name="repeat-mode" checked={repeatMode === value} onChange={() => setRepeatMode(value)} />{' '}
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          <FitBounds layers={layers} groups={groups} separate={repeatMode === 'independent'} mode={mode} percent={percent} edits={edits} setEdits={setEdits} />
        </section>
        <section>
          <h2>3. Run the fit</h2>
          <details>
            <summary>Algorithm settings</summary>
            <div className="field-row">
              {fields.map(([key, setting]) => (
                <label key={key} className="field">
                  {setting.label}
                  <NumberInput min={setting.min} max={setting.max} integer={setting.integer}
                    placeholder={setting.default} value={values[key]}
                    onChange={text => setValues(current => ({ ...current, [key]: text }))} />
                  <small>{setting.min} to {setting.max}</small>
                </label>
              ))}
            </div>
          </details>
          <button type="submit" className="add-layer" disabled={saving}>{saving ? (paused ? 'Paused' : 'Fitting…') : 'Run fit'}</button>
          {saving && progress && <button type="button" className="add-layer secondary" onClick={togglePause}>{paused ? 'Continue' : 'Pause'}</button>}
          {saving && <button type="button" className="add-layer secondary" onClick={() => running.current?.abort()}>Stop</button>}
          {saving && (
            <div className="progress">
              <p role="status">{progress ? `${paused ? 'Paused at generation' : 'Generation'} ${progress.generation} of ${progress.max_generations}` : 'Preparing data…'}</p>
              <progress aria-label="Fit progress" max={progress?.max_generations} value={progress?.generation} />
              {progress && <p className="hint">Best fitness {progress.fitness.toFixed(4)}. No improvement for {progress.unchanged} generations.</p>}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {measured.length > 0 && <FitPlot curve={result?.curve ?? curve ?? measured} current={current} />}
          {bestLayers && !result && (
            <div className="layer-table-wrap">
              <p>Best parameters so far</p>
              <table className="layer-table">
                <thead><tr><th>Layer</th>{fitColumns(mode).map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
                <tbody>{bestLayers.map(layer => (
                  <tr key={layer.id}>
                    <td>{layerLabel(layer)}</td>
                    {fitColumns(mode).map(([key]) => <td key={key}>{layer[key].toPrecision(5)}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {currentLayers && (
            <div className="layer-table-wrap">
              <p>Current generation {currentLayers.generation}</p>
              <table className="layer-table">
                <thead><tr><th>Layer</th>{fitColumns(mode).map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
                <tbody>{currentLayers.layers.map(layer => (
                  <tr key={layer.id}>
                    <td>{layerLabel(layer)}</td>
                    {fitColumns(mode).map(([key]) => <td key={key}>{layer[key].toPrecision(5)}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      </form>
      {result && (
        <section>
          <h2>Fit result</h2>
          <p role="status">Best fitness {result.fitness.toFixed(4)} (1 is a perfect match) after {result.generations} generations.</p>
          <div className="layer-table-wrap">
            <table className="layer-table">
              <thead><tr><th>Layer</th>{fitColumns(mode).map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
              <tbody>{result.layers.map(layer => (
                <tr key={layer.id}>
                  <td>{layerLabel(layer)}</td>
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
