import React from 'react';
import { calculateSldProfile } from './sldProfile.js';

function Chart({ points, field, title, color }) {
  const xs = points.map(p => p.depth_angstrom);
  const ys = points.map(p => p[field]);
  const minX = xs[0], maxX = xs[xs.length - 1];
  const minY = Math.min(0, ...ys), maxY = Math.max(0, ...ys);
  const x = v => 90 + (v - minX) / (maxX - minX || 1) * 406;
  const y = v => 282 - (v - minY) / (maxY - minY || 1) * 260;
  const ticks = (a, b) => [0, 1, 2, 3, 4, 5].map(i => a + (b - a) * i / 5);

  return (
    <section>
      <h2>{title}</h2>
      <svg viewBox="0 0 520 340" width="100%" role="img" aria-label={`${title} versus depth`}>
        {ticks(minY, maxY).map((t, i) => (
          <g key={i}>
            <line x1="90" x2="496" y1={y(t)} y2={y(t)} stroke="#d9dce1" />
            <text x="82" y={y(t) + 4} textAnchor="end" fontSize="12" fill="currentColor">{t.toExponential(2)}</text>
          </g>
        ))}
        {ticks(minX, maxX).map((t, i) => (
          <text key={i} x={x(t)} y="302" textAnchor="middle" fontSize="12" fill="currentColor">{Math.round(t)}</text>
        ))}
        <polyline points={points.map(p => `${x(p.depth_angstrom)},${y(p[field])}`).join(' ')}
          fill="none" stroke={color} strokeWidth="2" />
        <text x="293" y="330" textAnchor="middle" fontSize="14" fill="currentColor">Thickness / depth (Å)</text>
        <text transform="translate(14 152) rotate(-90)" textAnchor="middle" fontSize="14" fill="currentColor">SLD (m⁻²)</text>
      </svg>
    </section>
  );
}

export default function SldPlot({ layers }) {
  if (!layers?.length) return null;
  const points = calculateSldProfile(layers);
  return (
    <div className="sld-row">
      <Chart points={points} field="sld_real" title="Real SLD" color="#2459a6" />
      <Chart points={points} field="sld_absorption" title="Absorption SLD" color="#b4532a" />
    </div>
  );
}
