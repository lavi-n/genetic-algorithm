// Accepted ranges for the input boxes. The algorithm settings are in geneticConstants.js.
export const INPUT_LIMITS = {
  percent: { min: 0, max: 100 },
  fitBound: { min: 0 },
  wavelength: { min: 0 },
  spin: { min: 1, max: 2, integer: true },
  resolution: { min: 0, max: 1 },
  repeats: { min: 1, max: 1000, integer: true },
  totalLayers: { max: 1000 }, // after repeats
};
