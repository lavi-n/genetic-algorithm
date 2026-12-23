import React from 'react';

export default function SldChart({ points, series, title, unit, scale }) {
  const xs = points.map(p => p.depth_angstrom);
  const values = points.flatMap(p => series.map(s => p[s.key]));
  const log = scale === 'log';
  const positive = values.filter(v => v > 0);
  // A log axis spans at most six decades, so the faint tails of rough interfaces don't flatten the plot.
  const top = Math.max(...positive);
  const low = log ? Math.floor(Math.log10(Math.max(Math.min(...positive), top / 1e6))) : Math.min(0, ...values);
  const high = log ? Math.max(low + 1, Math.ceil(Math.log10(top))) : Math.max(0, ...values);
  const empty = log && !positive.length;
  const minX = xs[0], maxX = xs[xs.length - 1];
  const x = v => 90 + (v - minX) / (maxX - minX || 1) * 406;
  const y = v => 282 - ((log ? Math.log10(v) : v) - low) / (high - low || 1) * 260;
  const ticks = (a, b) => [0, 1, 2, 3, 4, 5].map(i => a + (b - a) * i / 5);
  const yTicks = log ? Array.from({ length: high - low + 1 }, (_, i) => 10 ** (low + i)) : ticks(low, high);
  const shown = v => !log || v >= 10 ** low;

  // Break the line wherever a value can't be drawn on a log axis.
  const lines = key => points.reduce((all, p) => {
    if (shown(p[key])) all[all.length - 1].push(`${x(p.depth_angstrom)},${y(p[key])}`);
    else if (all[all.length - 1].length) all.push([]);
    return all;
  }, [[]]);

  return (
    <section>
      <h2>{title}</h2>
      {series.length > 1 && <p className="chart-key">{series.map(s => (
        <span key={s.key} style={{ color: s.color }}>{s.dash ? '┅' : '━'} {s.name}</span>
      ))}</p>}
      {empty ? <p>No positive values to show on a log axis.</p> : (
        <svg viewBox="0 0 520 340" width="100%" role="img" aria-label={`${title} versus depth, ${scale} scale`}>
          {yTicks.map((t, i) => (
            <g key={i}>
              <line x1="90" x2="496" y1={y(t)} y2={y(t)} stroke="#d9dce1" />
              <text x="82" y={y(t) + 4} textAnchor="end" fontSize="12" fill="currentColor">{t.toExponential(log ? 0 : 2)}</text>
            </g>
          ))}
          {ticks(minX, maxX).map((t, i) => (
            <text key={i} x={x(t)} y="302" textAnchor="middle" fontSize="12" fill="currentColor">{Math.round(t)}</text>
          ))}
          {series.map(s => lines(s.key).map((line, i) => (
            <polyline key={`${s.key}-${i}`} points={line.join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} />
          )))}
          <text x="293" y="330" textAnchor="middle" fontSize="14" fill="currentColor">Depth (Å)</text>
          <text transform="translate(14 152) rotate(-90)" textAnchor="middle" fontSize="14" fill="currentColor">SLD ({unit})</text>
        </svg>
      )}
      {log && !empty && values.some(v => !shown(v)) && <p>Zero, negative and very small values are not shown on the log axis.</p>}
    </section>
  );
}
