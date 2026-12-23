import React, { useEffect, useRef, useState } from 'react';
import { calculateNeutron } from './api.js';
import PlotSet from './PlotSet.jsx';
import { calculateNeutronSldProfile } from './sldProfile.js';

import CsvDownload from './CsvDownload.jsx';
import { neutronReflectivityColumns, neutronLayerColumns, neutronSldColumns } from './csvColumns.js';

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

export default function Neutron({ layers, wavelength, spin }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [calculating, setCalculating] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    latest.current += 1; // ignore any reply for the old inputs
    setResult(null);
    setError('');
    setCalculating(false);
  }, [layers, wavelength, spin]);

  async function runCalculation() {
    const run = ++latest.current;
    setCalculating(true);
    setError('');
    setResult(null);
    try {
      const response = await calculateNeutron(layers, wavelength, spin);
      if (run === latest.current) setResult(response);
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
              wavelength: result.wavelength_angstrom,
              series: [
                { key: 'reflectivity_spin1', name: 'Spin 1 (up)', color: '#c62828' },
                { key: 'reflectivity_spin2', name: 'Spin 2 (down)', color: '#1d5fc4', dash: '7 5' },
              ],
            }}
            below={[
              { title: 'Real SLD', unit: 'Å⁻²', points: calculateNeutronSldProfile(result.layers), series: [
                { key: 'spin1', name: 'Spin 1 (up)', color: '#c62828' },
                { key: 'spin2', name: 'Spin 2 (down)', color: '#1d5fc4', dash: '7 5' },
              ] },
              { title: 'Imaginary SLD', unit: 'Å⁻²', points: calculateNeutronSldProfile(result.layers), series: [{ key: 'imaginary', color: '#b4532a' }] },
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
            <CsvDownload label="Download all data" filename="neutron_all_data.csv" tables={[
              { title: 'Reflectivity', columns: neutronReflectivityColumns(result.wavelength_angstrom), rows: result.plot },
              { title: 'Layer properties', columns: neutronLayerColumns(result.spin), rows: result.layers },
              { title: 'SLD profile', columns: neutronSldColumns, rows: calculateNeutronSldProfile(result.layers) },
            ]} />
            <CsvDownload label="Download reflectivity CSV" filename="neutron_reflectivity.csv" columns={neutronReflectivityColumns(result.wavelength_angstrom)} rows={result.plot} />
            <CsvDownload label="Download layer properties CSV" filename="neutron_layers.csv" columns={neutronLayerColumns(result.spin)} rows={result.layers} />
            <CsvDownload label="Download SLD profile CSV" filename="neutron_sld_profile.csv" columns={neutronSldColumns} rows={calculateNeutronSldProfile(result.layers)} />
          </section>
        </>
      )}
    </>
  );
}
