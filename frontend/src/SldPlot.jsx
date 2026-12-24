import React from 'react';

export default function SldChart({ points, series, title, unit }) {
  const xs = points.map(p => p.depth_angstrom);
  const values = points.flatMap(p => series.map(s => p[s.key]));
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const minX = xs[0], maxX = xs[xs.length - 1];
  const x = v => 90 + (v - minX) / (maxX - minX || 1) * 406;
  const y = v => 282 - (v - low) / (high - low || 1) * 260;
  const ticks = (a, b) => [0, 1, 2, 3, 4, 5].map(i => a + (b - a) * i / 5);
  const line = key => points.map(p => `${x(p.depth_angstrom)},${y(p[key])}`).join(' ');

  return (
    <section>
      <h2>{title}</h2>
      {series.length > 1 && <p className="chart-key">{series.map(s => (
        <span key={s.key} style={{ color: s.color }}>{s.dash ? '┅' : '━'} {s.name}</span>
      ))}</p>}
        <svg viewBox="0 0 520 340" width="100%" role="img" aria-label={`${title} versus depth`}>
          {ticks(low, high).map((t, i) => (
            <g key={i}>
              <line x1="90" x2="496" y1={y(t)} y2={y(t)} stroke="#d9dce1" />
              <text x="82" y={y(t) + 4} textAnchor="end" fontSize="12" fill="currentColor">{t.toExponential(2)}</text>
            </g>
          ))}
          {ticks(minX, maxX).map((t, i) => (
            <text key={i} x={x(t)} y="302" textAnchor="middle" fontSize="12" fill="currentColor">{Math.round(t)}</text>
          ))}
          {series.map(s => (
            <polyline key={s.key} points={line(s.key)} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} />
          ))}
          <text x="293" y="330" textAnchor="middle" fontSize="14" fill="currentColor">Depth (Å)</text>
          <text transform="translate(14 152) rotate(-90)" textAnchor="middle" fontSize="14" fill="currentColor">SLD ({unit})</text>
        </svg>
    </section>
  );
}
