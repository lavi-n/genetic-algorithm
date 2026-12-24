import React, { useState } from 'react';
import './HomePage.css';
import Xray from './Xray.jsx';
import Neutron from './Neutron.jsx';
import SampleDiagram from './SampleDiagram.jsx';

function makeLayer(id) {
  return { id, repeat: false, name: `Layer ${id}`, thickness: '', density: '', roughness: '', magneticMoment: '' };
}

const fields = [
  ['thickness', 'Thickness (Å)'],
  ['density', 'Density (kg/m³)'],
  ['roughness', 'Roughness (Å)'],
  ['magneticMoment', 'Magnetic moment (μB)'],
];

export default function HomePage() {
  const [mode, setMode] = useState('xray');
  const [wavelengths, setWavelengths] = useState({ xray: '1.54', neutron: '2.9' });
  const [spin, setSpin] = useState('1');
  const[delQ, setdelQ] = useState('0.0');
  const [layers, setLayers] = useState(() => [
    { ...makeLayer(1), name: 'Air', thickness: '0', density: '0', roughness: '0', magneticMoment: '0' },
    { ...makeLayer(2), name: 'Si', thickness: '0', density: '0', roughness: '0', magneticMoment: '0' },
  ]);
  const visibleFields = fields.filter(([key]) => mode === 'neutron' || key !== 'magneticMoment');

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
    setLayers(current => {
      const layer = makeLayer(Math.max(...current.map(item => item.id)) + 1);
      return [...current.slice(0, -1), layer, current[current.length - 1]];
    });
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
      <header className="masthead">
        <h1>Reflectivity</h1>
        <p>Model X-ray and polarised neutron reflection from a layered film.</p>
      </header>
      <div className="setup">
      <fieldset className="panel">
        <legend>Beam</legend>
        <div className="segmented">
          {[['xray', 'X-ray'], ['neutron', 'Neutron']].map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <p className="beam-inputs">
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
          {mode === 'neutron' && (
            <label>
              Spin (1 = up, 2 = down){' '}
              <input type="number" min="1" max="2" step="1" value={spin} onChange={event => setSpin(event.target.value)} />
            </label>
          )}
          
          <label>
            Instrument Resolution Δq (Å⁻¹){' '}
            <input type="number" min="0" max="1" step="any" placeholder="0.0" value={delQ} onChange={event => setdelQ(event.target.value)} />
          </label>
        
        </p>
      </fieldset>
      <SampleDiagram layers={layers} mode={mode} />
      </div>
      <section className="panel">
      <h2>Layers</h2>
      <p>Please enter the correct chemical formula for layer name (e.g: SiO2, La0.7Sr0.3MnO3)</p>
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
      </section>
      {mode === 'xray'
        ? <Xray layers={layers} wavelength={wavelengths.xray} resolution={delQ} />
        : <Neutron layers={layers} wavelength={wavelengths.neutron} spin={spin} resolution={delQ} />}
    </main>
  );
}
