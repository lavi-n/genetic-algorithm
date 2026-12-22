import math

from calculations.massAndAtomicFormFactors import (
    parse_formula, calculate_mass, calculate_f1, calculate_f2,
)
from constants.physicalConstants import avogadro_number, radius_of_electron


def calculate_xray_layers(layers: list[dict], wavelength_angstrom: float) -> list[dict]:
    """Prepare SI layer properties and X-ray optical constants."""
    if not math.isfinite(wavelength_angstrom) or wavelength_angstrom <= 0:
        raise ValueError("Wavelength must be positive and finite.")
    wavelength_m = wavelength_angstrom * 1e-10
    results = []
    for layer in layers:
        try:
            if layer["name"].strip().lower() == "air":
                density = thickness = roughness = 0.0
                mass = 1.0
                f1 = f2 = 0.0
            else:
                density = layer["density"] 
                thickness = layer["thickness"] if layer["thickness"] is not None else 0.0
                roughness = layer["roughness"] if layer["roughness"] is not None else 0.0
                if density is None or density < 0 or thickness < 0 or roughness < 0:
                    raise ValueError("Enter a non-negative density, thickness and roughness.")
                composition = parse_formula(layer["name"])
                mass = calculate_mass(composition)
                f1 = calculate_f1(composition)
                f2 = calculate_f2(composition)
            number_density = density * 1000 * avogadro_number / mass
            sld_real = radius_of_electron * number_density * f1
            sld_absorption = radius_of_electron * number_density * f2
            optical_factor = wavelength_m ** 2 / (2 * math.pi)
            if not all(math.isfinite(value) for value in (
                mass, f1, f2, number_density, sld_real, sld_absorption,
                optical_factor * sld_real, optical_factor * sld_absorption,
            )):
                raise ValueError("Calculated values exceed the supported range.")
            results.append({
                "id": layer["id"],
                "name": layer["name"],
                "repeat": layer["repeat"],
                "thickness_m": thickness * 1e-10,
                "roughness_m": roughness * 1e-10,
                "density_kg_m3": density,
                "mass_g_mol": mass,
                "f1": f1,
                "f2": f2,
                "formula_units_m3": number_density,
                "sld_real_m2": sld_real,
                "sld_absorption_m2": sld_absorption,
                "delta": optical_factor * sld_real,
                "beta": optical_factor * sld_absorption,
            })
        except (ValueError, OverflowError) as error:
            raise ValueError(f"Layer {layer['id']} ({layer['name']}): {error}") from error
    return results