import React, { useEffect, useRef, useState } from 'react';
import './Page1.css';
import { calculateXray } from './api.js';

function makeLayer(id) {
  return { id, repeat: false, name: `Layer ${id}`, thickness: '', density: '', roughness: '', magneticMoment: '' };
}

const fields = [
  ['thickness', 'Thickness (Å)'],
  ['density', 'Density (kg/m³)'],
  ['roughness', 'Roughness (Å)'],
  ['magneticMoment', 'Magnetic moment (μB)'],
];

export default function Page1() {
  const [mode, setMode] = useState('xray');
  const [wavelengths, setWavelengths] = useState({ xray: '1.54', neutron: '2.9' });
  const [layers, setLayers] = useState(() => [
    { ...makeLayer(1), name: 'Air', thickness: '0', density: '0', roughness: '0', magneticMoment: '0' },
    { ...makeLayer(2), name: 'Si', thickness: '0', density: '0', roughness: '0', magneticMoment: '0' },
  ]);
  const nextId = useRef(3);
  const [xrayResults, setXrayResults] = useState(null);
  const [calculationError, setCalculationError] = useState('');
  const [calculating, setCalculating] = useState(false);
  const visibleFields = fields.filter(([key]) => mode === 'neutron' || key !== 'magneticMoment');

  useEffect(() => {
    setXrayResults(null);
    setCalculationError('');
  }, [layers, mode, wavelengths]);

  async function runXrayCalculation() {
    setCalculating(true);
    setCalculationError('');
    setXrayResults(null);
    try {
      const result = await calculateXray(layers, wavelengths.xray);
      setXrayResults(result.layers);
    } catch (error) {
      setCalculationError(error.message);
    } finally {
      setCalculating(false);
    }
  }

  function updateLayer(id, field, value) {
    if (field === 'repeat' && (id === 1 || id === 2)) return;
    setLayers(current => current.map(layer => {
      if (layer.id !== id) return layer;
      if (layer.name.trim().toLowerCase() === 'air' && ['name', 'thickness', 'density', 'roughness', 'magneticMoment'].includes(field)) return layer;
      if (id === 2 && field === 'thickness') return layer;
      if (field === 'name' && value.trim().toLowerCase() === 'air') {
        return { ...layer, name: value, thickness: '0', density: '0', roughness: '0', magneticMoment: '0' };
      }
      return { ...layer, [field]: value };
    }));
  }

  function addLayer() {
    const layer = makeLayer(nextId.current++);
    setLayers(current => [...current.slice(0, -1), layer, current[current.length - 1]]);
  }

  function moveLayer(id, direction) {
    setLayers(current => {
      const index = current.findIndex(layer => layer.id === id);
      const target = index + direction;
      if (index <= 0 || index >= current.length - 1 || target <= 0 || target >= current.length - 1) return current;
      const updated = [...current];
      [updated[index], updated[target]] = [updated[target], updated[index]];
      return updated;
    });
  }

  function deleteLayer(id) {
    setLayers(current => current.filter(layer => layer.id !== id || layer.id === 1 || layer.id === 2));
  }

  return (
    <main className="layer-page">
      <h1>Reflectivity</h1>
      <fieldset>
        <legend>Type</legend>
        <label><input type="checkbox" checked={mode === 'xray'} onChange={() => setMode('xray')} /> X-ray</label>
        {' '}
        <label><input type="checkbox" checked={mode === 'neutron'} onChange={() => setMode('neutron')} /> Neutron</label>
        <p>
          <label>
            Wavelength (Å){' '}
            <input
              type="number"
              min="0"
              step="any"
              value={wavelengths[mode]}
              onChange={event => setWavelengths(current => ({ ...current, [mode]: event.target.value }))}
            />
          </label>
        </p>
      </fieldset>
      <h2>Layers</h2>
      <div className="layer-table-wrap">
        <table className="layer-table">
          <thead>
            <tr>
              <th scope="col">Repeat?</th>
              <th scope="col">Name</th>
              {visibleFields.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {layers.map((layer, index) => (
              <tr key={layer.id}>
                <td><input type="checkbox" aria-label={`Repeat layer ${layer.id}`} checked={layer.repeat} disabled={layer.id === 1 || layer.id === 2} onChange={event => updateLayer(layer.id, 'repeat', event.target.checked)} /></td>
                <td><input type="text" aria-label={`Name of layer ${layer.id}`} value={layer.name} disabled={layer.name.trim().toLowerCase() === 'air'} onChange={event => updateLayer(layer.id, 'name', event.target.value)} /></td>
                {visibleFields.map(([key, label]) => (
                  <td key={key}><input type="number" step="any" aria-label={`${label} of layer ${layer.id}`} value={layer[key]} disabled={(layer.name.trim().toLowerCase() === 'air' && ['thickness', 'density', 'roughness', 'magneticMoment'].includes(key)) || (layer.id === 2 && key === 'thickness')} onChange={event => updateLayer(layer.id, key, event.target.value)} /></td>
                ))}
                <td>
                  <div className="layer-actions">
                    <button type="button" aria-label={`Move ${layer.name} up`} title="Move up" disabled={index <= 1 || index === layers.length - 1} onClick={() => moveLayer(layer.id, -1)}>↑</button>
                    <button type="button" aria-label={`Move ${layer.name} down`} title="Move down" disabled={index === 0 || index >= layers.length - 2} onClick={() => moveLayer(layer.id, 1)}>↓</button>
                      <button type="button" className="delete-layer" aria-label={`Delete ${layer.name}`} title="Delete layer" disabled={layer.id === 1 || layer.id === 2} onClick={() => deleteLayer(layer.id)}>
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                          <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7" />
                        </svg>
                      </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="add-layer" onClick={addLayer}>+ Add layer</button>
      {mode === 'xray' && (
        <button type="button" className="add-layer" disabled={calculating} onClick={runXrayCalculation}>
          {calculating ? 'Calculating…' : 'Calculate X-ray properties'}
        </button>
      )}
      {calculationError && <p role="alert">{calculationError}</p>}
      {mode === 'xray' && xrayResults && (
        <section>
          <h2>X-ray properties</h2>
          <p>Scattering factors use the values in the element table for all wavelengths.</p>
          <div className="layer-table-wrap">
            <table className="layer-table">
              <thead><tr>
                <th>Layer</th><th>Mass (g/mol)</th><th>f1</th><th>f2</th><th>δ</th><th>β</th>
              </tr></thead>
              <tbody>{xrayResults.map(layer => (
                <tr key={layer.id}>
                  <td>{layer.name}</td>
                  {['mass_g_mol', 'f1', 'f2', 'delta', 'beta'].map(key => (
                    <td key={key}>{Number(layer[key]).toPrecision(6)}</td>
                  ))}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
