import React, { useState } from 'react';

export default function XrayPlot({ points }) {
  const [scale, setScale] = useState('linear');
  if (!points?.length) return null;

  const width = 780;
  const height = 380;
  const left = 74;
  const right = width - 24;
  const top = 22;
  const bottom = height - 58;
  const minAngle = points[0].angle_deg;
  const maxAngle = points[points.length - 1].angle_deg;
  const positive = points.map(p => p.reflectivity).filter(v => Number.isFinite(v) && v > 0);
  const maxY = Math.max(1, ...points.map(p => p.reflectivity).filter(Number.isFinite));
  const logMin = positive.length ? Math.floor(Math.log10(Math.min(...positive))) : -1;
  const logMax = positive.length ? Math.max(logMin + 1, Math.ceil(Math.log10(Math.max(...positive)))) : 0;
  const x = angle => left + (angle - minAngle) / (maxAngle - minAngle || 1) * (right - left);
  const y = value => scale === 'log'
    ? bottom - (Math.log10(value) - logMin) / (logMax - logMin) * (bottom - top)
    : bottom - value / maxY * (bottom - top);

  const segments = [];
  let segment = [];
  for (const point of points) {
    const value = point.reflectivity;
    if (!Number.isFinite(value) || (scale === 'log' && value <= 0)) {
      if (segment.length) segments.push(segment.join(' '));
      segment = [];
    } else {
      segment.push(`${x(point.angle_deg)},${y(value)}`);
    }
  }
  if (segment.length) segments.push(segment.join(' '));

  const xTicks = [minAngle, 0.5, 1, 1.5, 2, 2.5, maxAngle]
    .filter((v, i, a) => v >= minAngle && v <= maxAngle && a.indexOf(v) === i);
  const yTicks = scale === 'linear'
    ? Array.from({ length: 6 }, (_, i) => maxY * (i / 5))
    : Array.from({ length: Math.floor((logMax - logMin) / Math.max(1, Math.ceil((logMax - logMin) / 6))) + 1 },
      (_, i) => 10 ** (logMin + i * Math.max(1, Math.ceil((logMax - logMin) / 6))));

  return (
    <section>
      <h2>X-ray reflectivity</h2>
      <label>
        Plot scale{' '}
        <select value={scale} onChange={event => setScale(event.target.value)}>
          <option value="linear">Linear</option>
          <option value="log">Log</option>
        </select>
      </label>
      {scale === 'log' && !positive.length ? <p>No positive reflectivity values to plot on a log scale.</p> : (
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={`X-ray reflectivity versus grazing angle, ${scale} scale`}>
          <title>X-ray reflectivity versus grazing angle</title>
          {yTicks.filter(tick => Number.isFinite(tick) && (scale !== 'log' || tick > 0)).map(tick => (
            <g key={tick}>
              <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="#d9dce1" />
              <text x={left - 9} y={y(tick) + 4} textAnchor="end" fontSize="12">{Number(tick.toPrecision(3))}</text>
            </g>
          ))}
          {xTicks.map(tick => (
            <g key={tick}>
              <line x1={x(tick)} x2={x(tick)} y1={top} y2={bottom} stroke="#e5e7eb" />
              <text x={x(tick)} y={bottom + 20} textAnchor="middle" fontSize="12">{tick}</text>
            </g>
          ))}
          <path d={`M ${left} ${top} V ${bottom} H ${right}`} fill="none" stroke="#555" />
          {segments.map((line, i) => <polyline key={i} points={line} fill="none" stroke="#2459a6" strokeWidth="2" />)}
          <text x={(left + right) / 2} y={height - 12} textAnchor="middle" fontSize="14">Grazing angle (°)</text>
          <text transform={`translate(18 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle" fontSize="14">Reflectivity</text>
        </svg>
      )}
      {scale === 'log' && positive.length > 0 && positive.length < points.length && <p>Zero and negative values are omitted on the log scale.</p>}
    </section>
  );
}
