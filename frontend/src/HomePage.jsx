import React, { useEffect, useState } from 'react';
import './HomePage.css';
import Xray from './Xray.jsx';
import Neutron from './Neutron.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import SampleDiagram from './SampleDiagram.jsx';
import NumberInput from './NumberInput.jsx';
import { INPUT_LIMITS } from './constants/inputLimits.js';
import DataFitting from './DataFitting.jsx';
import { canGroup, dissolveSmallGroups, moveGroup, moveLayer, toBlocks } from './stack.js';

function makeLayer(id) {
  return { id, group: null, name: '', thickness: '', density: '', roughness: '', magneticMoment: '' };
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
  const [repeats, setRepeats] = useState({}); // group id -> number of repeats, as typed
  const [selected, setSelected] = useState([]); // layer ids ticked for grouping
  const [confirmRequest, setConfirmRequest] = useState(null);
  const [page, setPage] = useState(() => (window.location.hash === '#fit' ? 'fit' : 'sample'));
  useEffect(() => {
    const read = () => setPage(window.location.hash === '#fit' ? 'fit' : 'sample');
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const showView = () => requestAnimationFrame(() => document.getElementById('view').scrollIntoView());
  const groups = toBlocks(layers)
    .filter(block => block.group !== null)
    .map(block => ({ id: block.group, repeats: repeats[block.group] }));
  const groupsKey = JSON.stringify(groups); // changes only when the groups do
  const visibleFields = fields.filter(([key]) => mode === 'neutron' || key !== 'magneticMoment');

  function updateLayer(id, field, value) {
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

  const nextId = current => Math.max(...current.map(item => item.id)) + 1;

  function addLayer() {
    setLayers(current => [...current.slice(0, -1), makeLayer(nextId(current)), current[current.length - 1]]);
  }

  function addLayerToGroup(group) {
    setLayers(current => {
      const end = current.findLastIndex(layer => layer.group === group) + 1;
      return [...current.slice(0, end), { ...makeLayer(nextId(current)), group }, ...current.slice(end)];
    });
  }

  function deleteLayer(id) {
    const layer = layers.find(item => item.id === id);
    const lastPair = layer.group !== null && layers.filter(item => item.group === layer.group).length === 2;
    const warning = lastPair ? ' The other layer in this group will no longer repeat.' : '';
    setConfirmRequest({
      title: 'Delete layer?',
      message: `Are you sure you want to delete ${layer.name.trim() || 'this empty layer'}?${warning}`,
      action: 'Delete layer',
      onConfirm: () => {
        setSelected(current => current.filter(item => item !== id));
        setLayers(current => dissolveSmallGroups(current.filter(layer => layer.id !== id || layer.id === 1 || layer.id === 2)));
      },
    });
  }

  function toggleSelected(id, checked) {
    setSelected(current => (checked ? [...current, id] : current.filter(item => item !== id)));
  }

  function groupSelected() {
    const group = Math.max(0, ...layers.map(layer => layer.group ?? 0)) + 1;
    setRepeats(current => ({ ...current, [group]: '2' }));
    setLayers(current => current.map(layer => (selected.includes(layer.id) ? { ...layer, group } : layer)));
    setSelected([]);
  }

  function deleteGroup(group) {
    const ids = layers.filter(layer => layer.group === group).map(layer => layer.id);
    setConfirmRequest({
      title: 'Delete group?',
      message: `Are you sure you want to delete this group and all ${ids.length} of its layers?`,
      action: 'Delete group',
      onConfirm: () => setLayers(current => current.filter(layer => layer.group !== group)),
    });
  }

  function ungroup(group) {
    setConfirmRequest({
      title: 'Ungroup layers?',
      message: 'Are you sure you want to ungroup these layers? They will no longer repeat.',
      action: 'Ungroup',
      onConfirm: () => setLayers(current => current.map(layer => (layer.group === group ? { ...layer, group: null } : layer))),
    });
  }

  const deleteIcon = (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7" />
    </svg>
  );

  function layerRow(layer, block, blockIndex, position, blockCount) {
    const air = layer.name.trim().toLowerCase() === 'air';
    const fixed = layer.id === 1 || layer.id === 2;
    const grouped = block.group !== null;
    // Grouped layers move within their group; others move among the blocks between Air and substrate.
    const noUp = fixed || (grouped ? position === 0 : blockIndex <= 1);
    const noDown = fixed || (grouped ? position === block.layers.length - 1 : blockIndex >= blockCount - 2);
    return (
      <tr key={layer.id} className={grouped ? 'in-group' : undefined}>
        <td className="tick">
          {!fixed && !grouped && <input type="checkbox" aria-label={`Select layer ${layer.id} to repeat`} checked={selected.includes(layer.id)} onChange={event => toggleSelected(layer.id, event.target.checked)} />}
        </td>
        <td><input type="text" className="name-input" placeholder="Formula, e.g. SiO2" aria-label={`Name of layer ${layer.id}`} value={layer.name} disabled={air} onChange={event => updateLayer(layer.id, 'name', event.target.value)} /></td>
        {visibleFields.map(([key, label]) => (
          <td key={key}><input type="number" step="any" aria-label={`${label} of layer ${layer.id}`} value={layer[key]} onFocus={event => event.target.select()} disabled={(air && ['thickness', 'density', 'roughness', 'magneticMoment'].includes(key)) || (layer.id === 2 && key === 'thickness')} onChange={event => updateLayer(layer.id, key, event.target.value)} /></td>
        ))}
        <td>
          <div className="layer-actions">
            <button type="button" aria-label={`Move ${layer.name || 'empty layer'} up`} title="Move up" disabled={noUp} onClick={() => setLayers(current => moveLayer(current, layer.id, -1))}>↑</button>
            <button type="button" aria-label={`Move ${layer.name || 'empty layer'} down`} title="Move down" disabled={noDown} onClick={() => setLayers(current => moveLayer(current, layer.id, 1))}>↓</button>
            {!fixed && <button type="button" className="delete-layer" aria-label={`Delete ${layer.name || 'empty layer'}`} title="Delete layer" onClick={() => deleteLayer(layer.id)}>{deleteIcon}</button>}
          </div>
        </td>
      </tr>
    );
  }

  return (
    <main className="layer-page">
      <header className="masthead">
        <h1>Reflectivity</h1>
        <p>Model X-ray and polarised neutron reflection from a layered film.</p>
      </header>
      <nav className="tabs" aria-label="Pages">
        <a href="#sample" onClick={showView} aria-current={page === 'sample' ? 'page' : undefined}>Sample and simulation</a>
        <a href="#fit" onClick={showView} aria-current={page === 'fit' ? 'page' : undefined}>Fit data</a>
      </nav>
      {/* The sample and beam stay on screen for both views. */}
      <div className="setup" id="setup">
      <div className="setup-inputs">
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
        <div className="field-row">
          <label className="field">
            Wavelength (Å)
            <NumberInput
              {...INPUT_LIMITS.wavelength}
              value={wavelengths[mode]}
              onChange={text => setWavelengths(current => ({ ...current, [mode]: text }))}
            />

          </label>
          {mode === 'neutron' && (
            <label className="field">
              Spin (1 = up, 2 = down)
              <NumberInput {...INPUT_LIMITS.spin} value={spin} onChange={setSpin} />
            </label>
          )}
          
          <label className="field">
            Instrument Resolution (ΔQ/Q)
            <NumberInput {...INPUT_LIMITS.resolution} placeholder="0.0" value={delQ} onChange={setdelQ} />
          </label>
        
        </div>
      </fieldset>
      <section className="panel">
      <h2>Layers</h2>
      <p className="hint">Name each layer with its chemical formula, such as SiO2 or La0.7Sr0.3MnO3. To repeat layers, tick 2 or more neighbours.</p>
      <div className="layer-table-wrap">
        <table className="layer-table">
          <thead>
            <tr>
              <th scope="col" className="tick"><span className="visually-hidden">Select</span></th>
              <th scope="col">Name</th>
              {visibleFields.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {toBlocks(layers).map((block, blockIndex, blocks) => {
              const rows = block.layers.map((layer, position) => layerRow(layer, block, blockIndex, position, blocks.length));
              if (block.group === null) return rows;
              return (
                <React.Fragment key={`group-${block.group}`}>
                  <tr className="group-head">
                    <td colSpan={visibleFields.length + 2}>
                      <div className="group-bar">
                        <label>
                          Repeat ×{' '}
                          <NumberInput {...INPUT_LIMITS.repeats} aria-label="Number of repeats" value={repeats[block.group]} onChange={text => setRepeats(current => ({ ...current, [block.group]: text }))} />
                        </label>
                        <button type="button" className="pill" onClick={() => addLayerToGroup(block.group)}><span aria-hidden="true">+</span>Add layer</button>
                        <button type="button" className="pill quiet" onClick={() => ungroup(block.group)}><span aria-hidden="true">×</span>Ungroup</button>
                      </div>
                    </td>
                    <td>
                        <div className="layer-actions">
                          <button type="button" aria-label="Move group up" title="Move group up" disabled={blockIndex <= 1} onClick={() => setLayers(current => moveGroup(current, block.group, -1))}>↑</button>
                          <button type="button" aria-label="Move group down" title="Move group down" disabled={blockIndex >= blocks.length - 2} onClick={() => setLayers(current => moveGroup(current, block.group, 1))}>↓</button>
                          <button type="button" className="delete-layer" aria-label="Delete group" title="Delete entire group" onClick={() => deleteGroup(block.group)}>{deleteIcon}</button>
                        </div>
                    </td>
                  </tr>
                  {rows}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="add-layer" onClick={addLayer}>+ Add layer</button>
      <button type="button" className="add-layer secondary" disabled={!canGroup(layers, selected)} onClick={groupSelected}>Repeat selected layers</button>
      </section>
      </div>
      <SampleDiagram layers={layers} repeats={repeats} mode={mode} />
      </div>
      {/* Both views stay mounted so inputs, results and a running fit survive switching. */}
      <div className="view" id="view">
      <div hidden={page !== 'sample'}>
      {mode === 'xray'
        ? <Xray layers={layers} groups={groups} groupsKey={groupsKey} wavelength={wavelengths.xray} resolution={delQ} />
        : <Neutron layers={layers} groups={groups} groupsKey={groupsKey} wavelength={wavelengths.neutron} spin={spin} resolution={delQ} />}
      </div>
      <div hidden={page !== 'fit'}>
        <p className="hint">Fitting the {mode === 'xray' ? 'X-ray' : 'neutron'} model at {wavelengths[mode]} Å, starting from your {layers.length} layers. <button type="button" className="text-link" onClick={() => document.getElementById('setup').scrollIntoView()}>Edit the sample or beam</button></p>
        <DataFitting layers={layers} groups={groups} mode={mode} wavelength={wavelengths[mode]} spin={spin} resolution={delQ} />
      </div>
      </div>
      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </main>
  );
}
