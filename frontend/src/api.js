async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Cannot reach the API. Check that the Python backend is running.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (typeof body?.detail === 'string') throw new Error(body.detail);
    if (Array.isArray(body?.detail)) {
      throw new Error(body.detail.map(item => `${item.loc?.join('.') ?? 'Input'}: ${item.msg}`).join('; '));
    }
    throw new Error(`API request failed (${response.status}). Check the backend and Vite proxy.`);
  }
  return response.json();
}

export function getHealth() {
  return request('/health');
}

export function prepareLayers(layers) {
  const numericFields = ['thickness', 'density', 'roughness', 'magneticMoment'];
  return layers.map(layer => {
    const result = { ...layer };
    for (const field of numericFields) {
      const value = layer[field];
      if (value === '' || value === null || value === undefined) {
        result[field] = null;
      } else {
        const number = Number(value);
        if (!Number.isFinite(number)) throw new Error(`Enter a valid number for ${field} in layer ${layer.id}.`);
        result[field] = number;
      }
    }
    return result;
  });
}

export function calculateXray(layers, wavelength, resolution) {
  const payload = prepareLayers(layers);
  return request('/xray/calculate', {
    method: 'POST',
    body: JSON.stringify({ layers: payload, wavelength_angstrom: Number(wavelength), resolution: Number(resolution) }),
  });
}

export function calculateNeutron(layers, wavelength, spin, resolution) {
  if (!Number.isInteger(Number(spin)) || ![1, 2].includes(Number(spin))) {
    throw new Error('Spin must be a whole number: 1 (up) or 2 (down).');
  }
  return request('/neutron/calculate', {
    method: 'POST',
    body: JSON.stringify({ layers: prepareLayers(layers), wavelength_angstrom: Number(wavelength), spin: Number(spin), resolution: Number(resolution) }),
  });
}

export const csvUrl = (runId, name) => `/api/files/${runId}/${name}.csv`;

// Read a CSV of numbers made by the backend. keys name the columns in order.
export async function loadCsv(runId, name, keys) {
  const response = await fetch(csvUrl(runId, name));
  if (!response.ok) throw new Error(`Could not load ${name}.csv. Run the calculation again.`);
  const lines = (await response.text()).trim().split(/\r?\n/).slice(1);
  return lines.map(line => {
    const cells = line.split(',');
    return Object.fromEntries(keys.map((key, i) => [key, Number(cells[i])]));
  });
}
