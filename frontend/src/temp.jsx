import React, { useState } from 'react';

const labels = {
  wavelength_angstrom: 'Wavelength (Å)',
  angle_deg: 'Angle (degrees)', angle_rad: 'Angle (radians)',
  thickness_m: 'Thickness (m)', roughness_m: 'Roughness (m)',
  density_kg_m3: 'Density', mass_g_mol: 'Mass (g/mol)',
  formula_units_m3: 'Formula units (1/m³)',
  sld_real_m2: 'Real SLD (1/m²)', sld_absorption_m2: 'Absorption SLD (1/m²)',
  reflectivity_amplitude: 'Reflectivity amplitude',
  reflectivity_phase: 'Reflectivity phase', kzn: 'kzn',
  propagation_factor: 'Propagation factor', roughness_factor: 'Roughness factor',
  interface_amplitude: 'Interface amplitude', combined_amplitude: 'Combined amplitude',
  reflectance_amplitude: 'Reflectance amplitude', from_id: 'From layer ID', to_id: 'To layer ID',
};

function labelFor(key) {
  return labels[key] || key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
}

function numberText(value) {
  return Number.isFinite(value) ? String(Number(value.toPrecision(8))) : String(value);
}

function isComplex(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && typeof value.real === 'number' && typeof value.imag === 'number'
    && Object.keys(value).length === 2;
}

function Value({ value }) {
  if (isComplex(value)) {
    return <>{numberText(value.real)} {value.imag < 0 ? '−' : '+'} {numberText(Math.abs(value.imag))}i</>;
  }
  if (typeof value === 'number') return <>{numberText(value)}</>;
  if (value === null || value === undefined) return <>—</>;
  return <>{String(value)}</>;
}

function itemTitle(key, item, index) {
  if (key === 'angles' && item.angle_deg !== undefined) return `Angle ${numberText(item.angle_deg)}°`;
  if (key === 'layers' && item.name !== undefined) return `Layer ${item.id}: ${item.name}`;
  if (key === 'interfaces' && item.from_id !== undefined) return `Interface ${item.from_id} → ${item.to_id}`;
  return `${labelFor(key)} ${index + 1}`;
}

function Group({ title, children }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={event => setOpen(event.currentTarget.open)}>
      <summary style={{ cursor: 'pointer' }}>{title}</summary>
      {open && <div style={{ paddingLeft: '1rem' }}>{children}</div>}
    </details>
  );
}

function Fields({ value }) {
  return (
    <div>
      {Object.entries(value).map(([key, entry]) => {
        if (Array.isArray(entry)) {
          return (
            <Group key={key} title={`${labelFor(key)} (${entry.length})`}>
              {entry.map((item, index) => item && typeof item === 'object' && !isComplex(item) ? (
                <Group key={index} title={itemTitle(key, item, index)}><Fields value={item} /></Group>
              ) : <div key={index}><Value value={item} /></div>)}
            </Group>
          );
        }
        if (entry && typeof entry === 'object' && !isComplex(entry)) {
          return <Group key={key} title={labelFor(key)}><Fields value={entry} /></Group>;
        }
        return <div key={key}><strong>{labelFor(key)}:</strong> <Value value={entry} /></div>;
      })}
    </div>
  );
}

export default function Temp({ result }) {
  if (!result) return null;
  return (
    <section>
      <h2>Temp section (will be deleted)</h2>
      <Fields value={result} />
    </section>
  );
}
