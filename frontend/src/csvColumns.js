const field = (header, key) => [header, row => row[key]];

const angleColumns = wavelength => [
  field('Grazing angle (deg)', 'angle_deg'),
  ['q (1/Å)', row => 4 * Math.PI * Math.sin(row.angle_deg * Math.PI / 180) / wavelength],
];

const layerColumns = [
  field('Layer ID', 'id'),
  field('Layer', 'name'),
  ['Thickness (Å)', row => row.thickness_m * 1e10],
  ['Roughness (Å)', row => row.roughness_m * 1e10],
  field('Density (kg/m^3)', 'density_kg_m3'),
  field('Mass (g/mol)', 'mass_g_mol'),
];

export const xrayReflectivityColumns = wavelength => [
  ...angleColumns(wavelength),
  field('Reflectivity', 'reflectivity'),
];

export const xrayLayerColumns = [
  ...layerColumns,
  field('f1', 'f1'),
  field('f2', 'f2'),
  field('Real SLD (1/m^2)', 'sld_real_m2'),
  field('Absorption SLD (1/m^2)', 'sld_absorption_m2'),
  field('delta', 'delta'),
  field('beta', 'beta'),
];

export const sldColumns = [
  field('Depth (Å)', 'depth_angstrom'),
  field('Real SLD (1/m^2)', 'sld_real'),
  field('Absorption SLD (1/m^2)', 'sld_absorption'),
];

export const neutronReflectivityColumns = wavelength => [
  ...angleColumns(wavelength),
  field('Reflectivity spin 1 (up)', 'reflectivity_spin1'),
  field('Reflectivity spin 2 (down)', 'reflectivity_spin2'),
];

export const neutronLayerColumns = spin => [
  ...layerColumns,
  ['Spin', () => spin],
  field('nf1 (m)', 'nf1'),
  field('nf2 (m)', 'nf2'),
  field('Potential', 'potential'),
  field('Imaginary potential', 'imaginary_potential'),
  field('Magnetic potential', 'magnetic_potential'),
  field('Real SLD (1/Å^2)', 'neutron_sld_real'),
  field('Imaginary SLD (1/Å^2)', 'neutron_sld_imaginary'),
  field('Magnetic SLD (1/Å^2)', 'magnetic_sld'),
  ['Effective SLD real (1/Å^2)', row => row.effective_sld.real],
  ['Effective SLD imaginary (1/Å^2)', row => row.effective_sld.imag],
];

export const neutronSldColumns = [
  field('Depth (Å)', 'depth_angstrom'),
  field('Real SLD spin 1 (1/Å^2)', 'spin1'),
  field('Real SLD spin 2 (1/Å^2)', 'spin2'),
  field('Imaginary SLD (1/Å^2)', 'imaginary'),
];
