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

export function calculateXray(layers, wavelength) {
  const numericFields = ['thickness', 'density', 'roughness'];
  const payload = layers.map(layer => {
    const result = { ...layer };
    for (const field of numericFields) {
      result[field] = layer[field] === '' ? null : Number(layer[field]);
    }
    return result;
  });
  return request('/xray/calculate', {
    method: 'POST',
    body: JSON.stringify({ layers: payload, wavelength_angstrom: Number(wavelength) }),
  });
}


