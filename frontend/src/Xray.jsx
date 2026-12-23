import React, { useEffect, useState } from 'react';
import { calculateXray } from './api.js';
import XrayPlot from './XrayPlot.jsx';
import SldPlot from './SldPlot.jsx';
import Temp from './temp.jsx';

export default function Xray({ layers, wavelength }) {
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
  }, [layers, wavelength]);

  async function runCalculation() {
    setCalculating(true);
    setError('');
    setResults(null);
    setPlot(null);
    setRawResult(null);
    try {
      const result = await calculateXray(layers, wavelength);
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
      <XrayPlot points={plot} wavelength={wavelength} />
      <SldPlot points={rawResult?.sld_profile} />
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
      <Temp result={rawResult} />
    </>
  );
}
