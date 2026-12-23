// SLD (real and absorption) against depth. Depth 0 is the first interface.

// JavaScript has no built-in erf: series near zero, continued fraction in the tails.
export function erf(x) {
  const a = Math.abs(x);
  if (a >= 6) return Math.sign(x);
  if (a < 2.5) {
    let term = x, sum = x;
    for (let n = 1; n < 60; n++) {
      term *= -x * x / n;
      sum += term / (2 * n + 1);
    }
    return 2 / Math.sqrt(Math.PI) * sum;
  }
  let f = a;
  for (let n = 80; n > 0; n--) f = a + n / 2 / f;
  return Math.sign(x) * (1 - Math.exp(-a * a) / (Math.sqrt(Math.PI) * f));
}

export function calculateSldProfile(layers, substrateThickness = 50) {
  const thickness = layers.map(layer => layer.thickness_m * 1e10); // angstrom
  const pad = 30;
  thickness[thickness.length - 1] = substrateThickness; // display depth of the substrate

  const interfaces = [0];
  for (const value of thickness.slice(1, -1)) interfaces.push(interfaces[interfaces.length - 1] + value);
  const end = interfaces[interfaces.length - 1] + thickness[thickness.length - 1];

  const depths = new Set();
  for (let i = 0; i <= 600; i++) depths.add(-pad + i * (end + pad) / 600);
  for (const z of interfaces) depths.add(z - 1e-6).add(z + 1e-6); // keeps sharp steps vertical

  function profile(z, key) {
    let value = layers[0][key];
    interfaces.forEach((position, index) => {
      const i = index + 1;
      const sigma = layers[i].roughness_m * 1e10;
      const fraction = sigma > 0
        ? 0.5 * (1 + erf((z - position) / (sigma * Math.sqrt(2))))
        : (z >= position ? 1 : 0);
      value += (layers[i][key] - layers[i - 1][key]) * fraction;
    });
    return value;
  }

  return [...depths].sort((a, b) => a - b).map(z => ({
    depth_angstrom: z,
    sld_real: profile(z, 'sld_real_m2'),
    sld_absorption: profile(z, 'sld_absorption_m2'),
  }));
}

// Neutron SLD for both spins, smoothed the same way. Spin 1 adds the magnetic SLD, spin 2 subtracts it.
export function calculateNeutronSldProfile(layers) {
  const forSpin = sign => calculateSldProfile(layers.map(layer => ({
    ...layer,
    sld_real_m2: layer.neutron_sld_real + sign * layer.magnetic_sld,
    sld_absorption_m2: layer.neutron_sld_imaginary,
  })));
  const down = forSpin(-1);
  return forSpin(1).map((point, i) => ({
    depth_angstrom: point.depth_angstrom,
    spin1: point.sld_real,
    spin2: down[i].sld_real,
    imaginary: point.sld_absorption,
  }));
}
