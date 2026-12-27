import React from 'react';
import NumberInput from './NumberInput.jsx';
import { INPUT_LIMITS } from './constants/inputLimits.js';

const columns = [
  ['thickness', 'Thickness (Å)'],
  ['density', 'Density (kg/m³)'],
  ['roughness', 'Roughness (Å)'],
  ['magneticMoment', 'Magnetic moment (μB)'],
];

export const fitColumns = mode => columns.filter(([key]) => mode === 'neutron' || key !== 'magneticMoment');

const round = number => String(Number(number.toPrecision(6)));

// What one cell shows: the user's edit if there is one, otherwise value ± percent.
function cell(layer, rowKey, key, isSubstrate, percent, edits) {
  if (isSubstrate && key === 'thickness') return { min: '0', max: '0', fixed: true, locked: true };
  // a copy without its own edit uses the edit made to its layer
  const edit = edits[`${rowKey}.${key}`] ?? edits[`${layer.id}.${key}`] ?? {};
  const value = layer[key] === '' ? NaN : Number(layer[key]);
  if (edit.fixed) {
    const same = Number.isFinite(value) ? String(value) : '';
    return { min: same, max: same, fixed: true };
  }
  // ± percent of zero is still zero, so the user has to type the range
  const own = edit.percent ?? percent; // this box's ±%, else the column's
  const usable = Number.isFinite(value) && value !== 0 && own !== '';
  const spread = usable ? Math.abs(value) * Number(own) / 100 : 0;
  return {
    min: edit.min ?? (usable ? round(Math.max(0, value - spread)) : ''),
    max: edit.max ?? (usable ? round(value + spread) : ''),
    fixed: false,
    // blank once min or max has been typed by hand
    percent: edit.min === undefined && edit.max === undefined ? own : '',
  };
}

// The rows below air. When copies are fitted separately, every copy gets its own row.
function fitRows(layers, groups, separate) {
  const below = layers.slice(1);
  const rows = [];
  for (let start = 0; start < below.length;) {
    const id = below[start].group;
    let end = start + 1;
    while (id !== null && below[end]?.group === id) end += 1;
    const block = below.slice(start, end);
    const repeats = Number(groups.find(group => group.id === id)?.repeats ?? 1);
    const copies = separate && id !== null ? repeats : 1;
    for (let copy = 1; copy <= copies; copy += 1) {
      for (const layer of block) {
        const split = separate && id !== null;
        const suffix = split ? ` (copy ${copy})` : id !== null ? ` (×${repeats})` : '';
        rows.push({
          layer,
          rowKey: split ? `${layer.id}#${copy}` : String(layer.id),
          name: `${layer.name || 'Unnamed layer'}${suffix}`,
          isSubstrate: layer === layers[layers.length - 1],
          shade: split && copy % 2 === 0, // tells neighbouring copies apart
        });
      }
    }
    start = end;
  }
  return rows;
}

// One {name: [min, max]} per row.
export function getLimits(layers, groups, separate, mode, percent, edits) {
  return fitRows(layers, groups, separate).map(({ layer, rowKey, name, isSubstrate }) => Object.fromEntries(fitColumns(mode).map(([key, label]) => {
    const { min, max } = cell(layer, rowKey, key, isSubstrate, percent[key], edits);
    if (min === '' || max === '' || !(Number(min) >= 0 && Number(min) <= Number(max))) {
      throw new Error(`${name}: enter 0 ≤ min ≤ max for ${label}.`);
    }
    return [key, [Number(min), Number(max)]];
  })));
}

export default function FitBounds({ layers, groups, separate, mode, percent, edits, setEdits }) {
  const change = (layerId, rowKey, key, patch) => setEdits(current => ({
    ...current,
    [`${rowKey}.${key}`]: { ...(current[`${rowKey}.${key}`] ?? current[`${layerId}.${key}`]), ...patch },
  }));

  // An edit made in a column header covers the layer and every copy of it.
  const changeAll = (layerId, key, patch) => setEdits(current => {
    const next = { ...current, [`${layerId}.${key}`]: { ...current[`${layerId}.${key}`], ...patch } };
    for (const name of Object.keys(current)) {
      if (name.startsWith(`${layerId}#`) && name.endsWith(`.${key}`)) next[name] = { ...current[name], ...patch };
    }
    return next;
  });

  // Each layer once, however often it repeats. Layers sharing a name are numbered.
  const below = layers.slice(1);
  const listed = below.map((layer, i) => {
    const name = layer.name || 'Unnamed layer';
    const same = below.filter(other => (other.name || 'Unnamed layer') === name);
    return { layer, name: same.length > 1 ? `${name} ${same.indexOf(layer) + 1}` : name, isSubstrate: i === below.length - 1 };
  });

  // With linked copies the table rows already show one line per layer.
  const showList = separate && groups.length > 0;

  return (
    <>
      <p>
        <button type="button" className="pill quiet" onClick={() => setEdits({})}>Reset ranges</button>
      </p>
      <p className="hint">Each box reads: fit on/off, your layer table value ±%, then min and max. Untick to hold a value fixed.{showList && " The lines under each column heading set a layer's ±%, min and max for all its copies."}</p>
      <div className="layer-table-wrap">
        <table className="layer-table ranges">
          <thead><tr><th>Layer</th>{fitColumns(mode).map(([key, label]) => (
            <th key={key}>
              {label}<br />
              {showList && <div className="column-layers">
                <span /><span>Value</span><span>±%</span><span>Min</span><span>Max</span>
                {listed.filter(item => !(item.isSubstrate && key === 'thickness')).map(({ layer, name, isSubstrate }) => {
                  const box = cell(layer, String(layer.id), key, isSubstrate, percent[key], edits);
                  const backwards = box.min !== '' && box.max !== '' && Number(box.min) > Number(box.max);
                  return (
                    <React.Fragment key={layer.id}>
                      <span>{name}</span>
                      <output>{layer[key] === '' ? '–' : layer[key]}</output>
                      <NumberInput {...INPUT_LIMITS.percent} aria-label={`±% ${label} of ${name}, all copies`} placeholder="–"
                        value={box.percent ?? ''} disabled={box.fixed}
                        onChange={text => changeAll(layer.id, key, { percent: text, min: undefined, max: undefined })} />
                      {['min', 'max'].map(end => (
                        <NumberInput key={end} {...INPUT_LIMITS.fitBound} aria-label={`${end} ${label} of ${name}, all copies`} placeholder={end}
                          aria-invalid={backwards} title={backwards ? 'min is larger than max' : end}
                          value={box[end]} disabled={box.fixed} onChange={text => changeAll(layer.id, key, { [end]: text })} />
                      ))}
                    </React.Fragment>
                  );
                })}
              </div>}
            </th>
          ))}</tr></thead>
          <tbody>{fitRows(layers, groups, separate).map(({ layer, rowKey, name, isSubstrate, shade }) => {
            return (
              <tr key={rowKey} className={shade ? 'shade' : undefined}>
                <td>{name}</td>
                {fitColumns(mode).map(([key, label]) => {
                  const box = cell(layer, rowKey, key, isSubstrate, percent[key], edits);
                  const backwards = box.min !== '' && box.max !== '' && Number(box.min) > Number(box.max);
                  return (
                    <td key={key}>
                      <div className={box.fixed ? 'range fixed' : 'range'}>
                        <input type="checkbox" title="Fit this value" aria-label={`Fit ${label} of ${name}`} checked={!box.fixed}
                          disabled={box.locked} onChange={event => change(layer.id, rowKey, key, { fixed: !event.target.checked })} />
                        <span className="percent">
                          <output className="entered" title="Value from the layer table">{layer[key] === '' ? '–' : layer[key]}</output>
                          ±
                          <NumberInput {...INPUT_LIMITS.percent} aria-label={`±% ${label} of ${name}`} placeholder="–"
                            title="Range as ± percent of the layer table value" value={box.percent ?? ''} disabled={box.fixed}
                            onChange={text => change(layer.id, rowKey, key, { percent: text, min: undefined, max: undefined })} />
                          %
                        </span>
                        <span className="arrow" aria-hidden="true">→</span>
                        {['min', 'max'].map(end => (
                          <NumberInput key={end} {...INPUT_LIMITS.fitBound} aria-label={`${end} ${label} of ${name}`} placeholder={end}
                            aria-invalid={backwards} title={backwards ? 'min is larger than max' : end}
                            value={box[end]} disabled={box.fixed} onChange={text => change(layer.id, rowKey, key, { [end]: text })} />
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}
