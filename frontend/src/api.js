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
  if (layers.some(layer => !layer.name.trim())) throw new Error('Enter a chemical formula for every layer.');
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

function prepareGroups(groups) {
  return groups.map(group => {
    const repeats = Number(group.repeats);
    if (!Number.isInteger(repeats) || repeats < 1 || repeats > 1000) {
      throw new Error('Repeat count must be a whole number from 1 to 1000.');
    }
    return { id: group.id, repeats };
  });
}

export function calculateXray(layers, groups, wavelength, resolution) {
  const payload = prepareLayers(layers);
  return request('/xray/calculate', {
    method: 'POST',
    body: JSON.stringify({ layers: payload, groups: prepareGroups(groups), wavelength_angstrom: Number(wavelength), resolution: Number(resolution) }),
  });
}

export function calculateNeutron(layers, groups, wavelength, spin, resolution) {
  if (!Number.isInteger(Number(spin)) || ![1, 2].includes(Number(spin))) {
    throw new Error('Spin must be a whole number: 1 (up) or 2 (down).');
  }
  return request('/neutron/calculate', {
    method: 'POST',
    body: JSON.stringify({ layers: prepareLayers(layers), groups: prepareGroups(groups), wavelength_angstrom: Number(wavelength), spin: Number(spin), resolution: Number(resolution) }),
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

// The reply is one JSON object per line: progress updates, then the result.
export async function runFit(onProgress, signal) {
  const response = await fetch('/api/fit/run', { method: 'POST', signal });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail ?? `Fit failed (${response.status}).`);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new Error('The fit stopped before finishing. Check the backend.');
    buffer += value;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.type === 'error') throw new Error(event.detail);
      if (event.type === 'result') return event;
      onProgress(event);
    }
  }
}

export function saveFitInput(input) {
  return request('/fit/input', { method: 'POST', body: JSON.stringify(input) });
}
