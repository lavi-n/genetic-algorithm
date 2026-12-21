async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === 'string' ? body.detail : `API request failed (${response.status})`);
  }
  return response.json();
}

export function getHealth() {
  return request('/health');
}

export function validateLayers(layers) {
  const numericFields = ['thickness', 'density', 'roughness', 'magneticMoment'];
  const payload = layers.map(layer => {
    const result = { ...layer };
    for (const field of numericFields) {
      result[field] = layer[field] === '' ? null : Number(layer[field]);
    }
    return result;
  });
  return request('/layers/validate', { method: 'POST', body: JSON.stringify({ layers: payload }) });
}

