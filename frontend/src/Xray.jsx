import React, { useEffect, useState } from 'react';
import { calculateXray } from './api.js';
import PlotSet from './PlotSet.jsx';
import CsvDownload from './CsvDownload.jsx';
import { xrayReflectivityColumns, xrayLayerColumns, sldColumns } from './csvColumns.js';
import Temp from './temp.jsx';

export default function Xray({ layers, wavelength, resolution }) {
  const [results, setResults] = useState(null);
  const [plot, setPlot] = useState(null);
  const [rawResult, setRawResult] = useState(null);
  const [error, setError] = useState('');
  const [calculating, setCalculating] = useState(false);

  useEffect(() => {
    setResults(null);
    setPlot(null);
    setRawResult(null);
    setError('');
  }, [layers, wavelength, resolution]);

  async function runCalculation() {
    setCalculating(true);
    setError('');
    setResults(null);
    setPlot(null);
    setRawResult(null);
    try {
      const result = await calculateXray(layers, wavelength, resolution);
      setResults(result.layers);
      setPlot(result.plot);
      setRawResult(result);
    } catch (error) {
      setError(error.message);
    } finally {
      setCalculating(false);
    }
  }

  return (
    <>
      <button type="button" className="add-layer" disabled={calculating} onClick={runCalculation}>
        {calculating ? 'Calculating…' : 'Calculate X-ray properties'}
      </button>
      {error && <p role="alert">{error}</p>}
      {rawResult && (
        <PlotSet
          reflectivity={{
            title: 'X-ray reflectivity',
            points: plot,
            series: [{ key: 'reflectivity', name: 'X-ray', color: '#2459a6' }],
          }}
          below={[
            { title: 'Real SLD', unit: 'm⁻²', points: rawResult.sld_profile, series: [{ key: 'sld_real', color: '#2459a6' }] },
            { title: 'Absorption SLD', unit: 'm⁻²', points: rawResult.sld_profile, series: [{ key: 'sld_absorption', color: '#b4532a' }] },
          ]}
        />
      )}
      {results && (
        <section>
          <h2>X-ray properties</h2>
          <p>Scattering factors use the values in the element table for all wavelengths.</p>
          <div className="layer-table-wrap">
            <table className="layer-table">
              <thead><tr>
                <th>Layer</th><th>Mass (g/mol)</th><th>f1</th><th>f2</th><th>δ</th><th>β</th>
              </tr></thead>
              <tbody>{results.map(layer => (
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
      {rawResult && (
        <section>
          <h2>Download data</h2>
          <CsvDownload label="Download all data" filename="xray_all_data.csv" tables={[
            { title: 'Reflectivity', columns: xrayReflectivityColumns, rows: rawResult.plot },
            { title: 'Layer properties', columns: xrayLayerColumns, rows: rawResult.layers },
            { title: 'SLD profile', columns: sldColumns, rows: rawResult.sld_profile },
          ]} />
          <CsvDownload label="Download reflectivity CSV" filename="xray_reflectivity.csv" columns={xrayReflectivityColumns} rows={rawResult.plot} />
          <CsvDownload label="Download layer properties CSV" filename="xray_layers.csv" columns={xrayLayerColumns} rows={rawResult.layers} />
          <CsvDownload label="Download SLD profile CSV" filename="xray_sld_profile.csv" columns={sldColumns} rows={rawResult.sld_profile} />
        </section>
      )}
      <Temp result={rawResult} />
    </>
  );
}
