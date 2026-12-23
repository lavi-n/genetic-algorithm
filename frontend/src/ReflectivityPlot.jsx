import React, { useState } from 'react';
 
function Toggle({ label, off, on, checked, onChange }) {
  return (
    <label className="toggle">
      <span>{off}</span>
      <input type="checkbox" role="switch" aria-label={label} checked={checked} onChange={event => onChange(event.target.checked)} />
      <span>{on}</span>
    </label>
  );
}

export default function ReflectivityPlot({ title: heading, points, wavelength, series }) {
  const [scale, setScale] = useState('linear');
  const [axis, setAxis] = useState('angle');
  if (!points?.length) return null;
 
  const width = 780;
  const height = 380;
  const left = 74;
  const right = width - 24;
  const top = 22;
  const bottom = height - 58;
  const canUseQ = Number.isFinite(Number(wavelength)) && Number(wavelength) > 0;
  const useQ = axis === 'q' && canUseQ;
  // q = 4 pi sin(theta) / lambda, in inverse angstrom
  const toX = angle => useQ ? 4 * Math.PI * Math.sin(angle * Math.PI / 180) / Number(wavelength) : angle;
  const minX = toX(points[0].angle_deg);
  const maxX = toX(points[points.length - 1].angle_deg);
  const xLabel = useQ ? 'q (Å⁻¹)' : 'Grazing angle (°)';
  const title = `${heading} versus ${useQ ? 'q' : 'grazing angle'}`;
  const values = points.flatMap(p => series.map(s => p[s.key])).filter(Number.isFinite);
  const positive = values.filter(v => v > 0);
  const maxY = Math.max(1, ...values);
  const logMin = positive.length ? Math.floor(Math.log10(Math.min(...positive))) : -1;
  const logMax = positive.length ? Math.max(logMin + 1, Math.ceil(Math.log10(Math.max(...positive)))) : 0;
  const x = value => left + (value - minX) / (maxX - minX || 1) * (right - left);
  const y = value => scale === 'log'
    ? bottom - (Math.log10(value) - logMin) / (logMax - logMin) * (bottom - top)
    : bottom - value / maxY * (bottom - top);
 
  function segmentsFor(key) {
    const segments = [];
    let segment = [];
    for (const point of points) {
      const value = point[key];
      if (!Number.isFinite(value) || (scale === 'log' && value <= 0)) {
        if (segment.length) segments.push(segment.join(' '));
        segment = [];
      } else {
        segment.push(`${x(toX(point.angle_deg))},${y(value)}`);
      }
    }
    if (segment.length) segments.push(segment.join(' '));
    return segments;
  }

  const xTicks = Array.from({ length: 7 }, (_, i) => minX + (maxX - minX) * i / 6);
  const yTicks = scale === 'linear'
    ? Array.from({ length: 6 }, (_, i) => maxY * (i / 5))
    : Array.from({ length: Math.floor((logMax - logMin) / Math.max(1, Math.ceil((logMax - logMin) / 6))) + 1 },
      (_, i) => 10 ** (logMin + i * Math.max(1, Math.ceil((logMax - logMin) / 6))));
 
  return (
    <section>
      <h2>{heading}</h2>
      <div className="plot-controls">
        <Toggle label="Plot against q" off="Angle" on="q" checked={useQ} onChange={checked => setAxis(checked ? 'q' : 'angle')} />
        <Toggle label="Logarithmic y axis" off="Linear" on="Log" checked={scale === 'log'} onChange={checked => setScale(checked ? 'log' : 'linear')} />
        {series.length > 1 && series.map(item => (
          <span key={item.key} className="legend">
            <svg width="28" height="8" aria-hidden="true"><line x1="0" x2="28" y1="4" y2="4" stroke={item.color} strokeWidth="3" strokeDasharray={item.dash} /></svg>
            {item.name}
          </span>
        ))}
      </div>
      {scale === 'log' && !positive.length ? <p>No positive reflectivity values to plot on a log scale.</p> : (
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={`${title}, ${scale} scale`}>
          <title>{title}</title>
          {yTicks.filter(tick => Number.isFinite(tick) && (scale !== 'log' || tick > 0)).map(tick => (
            <g key={tick}>
              <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="#d9dce1" />
              <text x={left - 9} y={y(tick) + 4} textAnchor="end" fontSize="12">{Number(tick.toPrecision(3))}</text>
            </g>
          ))}
          {xTicks.map(tick => (
            <g key={tick}>
              <line x1={x(tick)} x2={x(tick)} y1={top} y2={bottom} stroke="#e5e7eb" />
              <text x={x(tick)} y={bottom + 20} textAnchor="middle" fontSize="12">{Number(tick.toPrecision(3))}</text>
            </g>
          ))}
          <path d={`M ${left} ${top} V ${bottom} H ${right}`} fill="none" stroke="#555" />
          {series.map(item => segmentsFor(item.key).map((line, i) => (
            <polyline key={`${item.key}-${i}`} points={line} fill="none" stroke={item.color} strokeWidth="2" strokeDasharray={item.dash} />
          )))}
          <text x={(left + right) / 2} y={height - 12} textAnchor="middle" fontSize="14">{xLabel}</text>
          <text transform={`translate(18 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle" fontSize="14">Reflectivity</text>
        </svg>
      )}
      {scale === 'log' && positive.length > 0 && positive.length < points.length * series.length && <p>Zero and negative values are omitted on the log scale.</p>}
    </section>
  );
}
