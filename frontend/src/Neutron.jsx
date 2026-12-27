import React, { useEffect, useRef, useState } from 'react';
import { calculateNeutron, loadCsv } from './api.js';
import PlotSet from './PlotSet.jsx';

import CsvDownload from './CsvDownload.jsx';

const columns = [
  ['mass_g_mol', 'Mass (g/mol)'],
  ['nf1', 'nf1 (m)'],
  ['nf2', 'nf2 (m)'],
  ['potential', 'Potential'],
  ['imaginary_potential', 'Imaginary potential'],
  ['magnetic_potential', 'Magnetic potential'],
  ['neutron_sld_real', 'Real SLD (Å⁻²)'],
  ['neutron_sld_imaginary', 'Imaginary SLD (Å⁻²)'],
  ['magnetic_sld', 'Magnetic SLD (Å⁻²)'],
  ['effective_sld', 'Effective SLD (Å⁻²)'],
];

const format = value => typeof value === 'object'
  ? `${value.real.toPrecision(5)} ${value.imag < 0 ? '−' : '+'} ${Math.abs(value.imag).toPrecision(5)}i`
  : value.toPrecision(5);

export default function Neutron({ layers, groups, groupsKey, wavelength, spin, resolution }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [calculating, setCalculating] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    latest.current += 1; // ignore any reply for the old inputs
    setResult(null);
    setError('');
    setCalculating(false);
  }, [layers, groupsKey, wavelength, spin, resolution]);

  async function runCalculation() {
    const run = ++latest.current;
    setCalculating(true);
    setError('');
    setResult(null);
    try {
      const response = await calculateNeutron(layers, groups, wavelength, spin, resolution);
      const [reflectivity, profile] = await Promise.all([
        loadCsv(response.run_id, 'reflectivity', ['angle_deg', 'q', 'reflectivity_spin1', 'reflectivity_spin2',
          'reflectivity_spin1_smeared', 'reflectivity_spin2_smeared']),
        loadCsv(response.run_id, 'sld_profile', ['depth_angstrom', 'spin1', 'spin2', 'imaginary']),
      ]);
      if (run === latest.current) setResult({ ...response, plot: reflectivity, sld_profile: profile });
    } catch (failure) {
      if (run === latest.current) setError(failure.message);
    } finally {
      if (run === latest.current) setCalculating(false);
    }
  }

  return (
    <>
      <button type="button" className="add-layer" disabled={calculating} onClick={runCalculation}>
        {calculating ? 'Calculating…' : 'Calculate neutron properties'}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <PlotSet
            reflectivity={{
              title: 'Neutron reflectivity',
              points: result.plot,
              // with a resolution set, only the smeared curves are drawn
              series: Number(resolution) > 0 ? [
                { key: 'reflectivity_spin1_smeared', name: 'Spin 1 (up), smeared', color: '#c62828' },
                { key: 'reflectivity_spin2_smeared', name: 'Spin 2 (down), smeared', color: '#1d5fc4', dash: '7 5' },
              ] : [
                { key: 'reflectivity_spin1', name: 'Spin 1 (up)', color: '#c62828' },
                { key: 'reflectivity_spin2', name: 'Spin 2 (down)', color: '#1d5fc4' },
              ],
            }}
            below={[
              { title: 'Real SLD', unit: 'Å⁻²', points: result.sld_profile, series: [
                { key: 'spin1', name: 'Spin 1 (up)', color: '#c62828' },
                { key: 'spin2', name: 'Spin 2 (down)', color: '#1d5fc4', dash: '7 5' },
              ] },
              { title: 'Imaginary SLD', unit: 'Å⁻²', points: result.sld_profile, series: [{ key: 'imaginary', color: '#b4532a' }] },
            ]}
          />
          <section>
            <h2>Neutron properties, spin {result.spin} ({result.spin === 1 ? 'up' : 'down'})</h2>
            <div className="layer-table-wrap">
              <table className="layer-table">
                <thead><tr>
                  <th>Layer</th>
                  {columns.map(([key, label]) => <th key={key}>{label}</th>)}
                </tr></thead>
                <tbody>{result.layers.map(layer => (
                  <tr key={layer.id}>
                    <td>{layer.name}</td>
                    {columns.map(([key]) => <td key={key}>{format(layer[key])}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>Download data</h2>
            <CsvDownload label="Download all data" filename="neutron_all_data.csv" runId={result.run_id} name="all_data" />
            <CsvDownload label="Download reflectivity CSV" filename="neutron_reflectivity.csv" runId={result.run_id} name="reflectivity" />
            <CsvDownload label="Download layer properties CSV" filename="neutron_layers.csv" runId={result.run_id} name="layers" />
            <CsvDownload label="Download SLD profile CSV" filename="neutron_sld_profile.csv" runId={result.run_id} name="sld_profile" />
          </section>
        </>
      )}
    </>
  );
}
