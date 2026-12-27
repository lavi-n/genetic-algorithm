import React, { useState } from 'react';
import { Toggle } from './ReflectivityPlot.jsx';

// Measured points with the fitted curve on top, against q.
export default function FitPlot({ curve, current }) {
  const [log, setLog] = useState(true);
  const rows = curve.map((row, i) => ({ ...row, current: current?.[i] })).sort((a, b) => a.q - b.q);
  const usable = v => Number.isFinite(v) && (!log || v > 0);
  const scale = v => (log ? Math.log10(v) : v);
  const values = rows.flatMap(r => [r.measured, r.fitted]).filter(usable).map(scale);
  if (!values.length) return <p>No values to plot.</p>;
  const low = log ? Math.floor(Math.min(...values)) : Math.min(0, ...values);
  const high = log ? Math.max(low + 1, Math.ceil(Math.max(...values))) : Math.max(...values);
  const minX = rows[0].q;
  const maxX = rows[rows.length - 1].q;
  const x = q => 74 + (q - minX) / (maxX - minX || 1) * 682;
  const y = v => 322 - (scale(v) - low) / (high - low || 1) * 300;
  const step = log ? Math.max(1, Math.ceil((high - low) / 6)) : (high - low) / 5 || 1;
  const yTicks = Array.from({ length: Math.floor((high - low) / step + 1e-9) + 1 }, (_, i) => low + i * step);
  const xTicks = Array.from({ length: 6 }, (_, i) => minX + (maxX - minX) * i / 5);

  return (
    <>
      <div className="plot-controls">
        <Toggle label="Logarithmic y axis on the fit plot" off="Linear" on="Log" checked={log} onChange={setLog} />
        <span className="legend"><span className="dot" />Measured</span>
        <span className="legend"><span className="stroke" />Best fit</span>
        {current && <span className="legend"><span className="stroke current" />Current generation</span>}
      </div>
      <svg viewBox="0 0 780 380" width="100%" role="img" aria-label="Measured and fitted reflectivity against Q">
        {yTicks.map(t => {
          const value = log ? 10 ** t : t;
          return (
            <g key={t}>
              <line x1="74" x2="756" y1={y(value)} y2={y(value)} stroke="#d9dce1" />
              <text x="65" y={y(value) + 4} textAnchor="end" fontSize="12">{log ? value.toExponential(0) : Number(value.toPrecision(3))}</text>
            </g>
          );
        })}
        {xTicks.map(t => <text key={t} x={x(t)} y="342" textAnchor="middle" fontSize="12">{Number(t.toPrecision(3))}</text>)}
        <path d="M74 22V322H756" fill="none" stroke="#555" />
        {rows.filter(r => usable(r.measured)).map((r, i) => <circle key={i} cx={x(r.q)} cy={y(r.measured)} r="2.6" fill="#14233b" fillOpacity="0.65" />)}
        <clipPath id="fit-area"><rect x="74" y="22" width="682" height="300" /></clipPath>
        <polyline points={rows.filter(r => usable(r.fitted)).map(r => `${x(r.q)},${y(r.fitted)}`).join(' ')} fill="none" stroke="#e07b00" strokeWidth="2" />
        <polyline clipPath="url(#fit-area)" points={rows.filter(r => usable(r.current)).map(r => `${x(r.q)},${y(r.current)}`).join(' ')} fill="none" stroke="#2f80ed" strokeWidth="1.8" strokeDasharray="6 5" />
        <text x="415" y="368" textAnchor="middle" fontSize="14">Q (Å⁻¹)</text>
        <text transform="translate(16 172) rotate(-90)" textAnchor="middle" fontSize="14">Reflectivity</text>
      </svg>
    </>
  );
}
