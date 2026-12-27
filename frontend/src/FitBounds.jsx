import React from 'react';

const columns = [
  ['thickness', 'Thickness (Å)'],
  ['density', 'Density (kg/m³)'],
  ['roughness', 'Roughness (Å)'],
  ['magneticMoment', 'Magnetic moment (μB)'],
];

export const fitColumns = mode => columns.filter(([key]) => mode === 'neutron' || key !== 'magneticMoment');

const round = number => String(Number(number.toPrecision(6)));

// What one cell shows: the user's edit if there is one, otherwise value ± percent.
function cell(layer, key, isSubstrate, percent, edits) {
  if (isSubstrate && key === 'thickness') return { min: '0', max: '0', fixed: true, locked: true };
  const edit = edits[`${layer.id}.${key}`] ?? {};
  const value = layer[key] === '' ? NaN : Number(layer[key]);
  if (edit.fixed) {
    const same = Number.isFinite(value) ? String(value) : '';
    return { min: same, max: same, fixed: true };
  }
  // ± percent of zero is still zero, so the user has to type the range
  const usable = Number.isFinite(value) && value !== 0 && percent !== '';
  const spread = usable ? Math.abs(value) * Number(percent) / 100 : 0;
  return {
    min: edit.min ?? (usable ? round(Math.max(0, value - spread)) : ''),
    max: edit.max ?? (usable ? round(value + spread) : ''),
    fixed: false,
  };
}

// One {name: [min, max]} per layer below air. A repeated layer appears only once.
export function getLimits(layers, mode, percent, edits) {
  return layers.slice(1).map((layer, i) => Object.fromEntries(fitColumns(mode).map(([key, label]) => {
    const { min, max } = cell(layer, key, i === layers.length - 2, percent, edits);
    if (min === '' || max === '' || !(Number(min) >= 0 && Number(min) <= Number(max))) {
      throw new Error(`${layer.name || 'Unnamed layer'}: enter 0 ≤ min ≤ max for ${label}.`);
    }
    return [key, [Number(min), Number(max)]];
  })));
}

export default function FitBounds({ layers, groups, mode, percent, setPercent, edits, setEdits }) {
  const change = (id, key, patch) => setEdits(current => (
    { ...current, [`${id}.${key}`]: { ...current[`${id}.${key}`], ...patch } }));

  return (
    <>
      <p className="beam-inputs">
        <label>
          Range around the layer table values (±%){' '}
          <input type="number" min="0" max="100" step="any" value={percent} onChange={event => setPercent(event.target.value)} />
        </label>
        <button type="button" className="pill quiet" onClick={() => setEdits({})}>Reset ranges</button>
      </p>
      <p className="hint">Each pair is min to max. Untick Fit to hold a value fixed. A repeated layer has one set of values, used in every copy.</p>
      <div className="layer-table-wrap">
        <table className="layer-table">
          <thead><tr><th>Layer</th>{fitColumns(mode).map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
          <tbody>{layers.slice(1).map((layer, i) => {
            const group = groups.find(item => item.id === layer.group);
            const name = layer.name || 'Unnamed layer';
            return (
              <tr key={layer.id}>
                <td>{name}{group ? ` (×${group.repeats})` : ''}</td>
                {fitColumns(mode).map(([key, label]) => {
                  const box = cell(layer, key, i === layers.length - 2, percent, edits);
                  return (
                    <td key={key}>
                      <div className="range">
                      {['min', 'max'].map(end => (
                        <input key={end} type="number" step="any" aria-label={`${end} ${label} of ${name}`} placeholder={end}
                          value={box[end]} disabled={box.fixed} onChange={event => change(layer.id, key, { [end]: event.target.value })} />
                      ))}
                      <label>
                        <input type="checkbox" checked={!box.fixed} disabled={box.locked} onChange={event => change(layer.id, key, { fixed: !event.target.checked })} />{' '}
                        Fit
                      </label>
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
