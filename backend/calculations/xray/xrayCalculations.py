import math
import cmath

from calculations.massAndAtomicFormFactors import (
    parse_formula, calculate_mass, calculate_f1, calculate_f2,
)
from constants.physicalConstants import avogadro_number, radius_of_electron, deg_to_rad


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
            reflectivity_amplitude = sld_real + 1j * sld_absorption
            if not all(math.isfinite(value) for value in (
                mass, f1, f2, number_density, sld_real, sld_absorption,
                optical_factor * sld_real, optical_factor * sld_absorption,
                reflectivity_amplitude.real, reflectivity_amplitude.imag,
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

def calculate_reflectivity_phase_for_each_layer(layers: list[dict], wavelength_angstrom: float,angle_rad: float,reflectivity_amplitude: complex) -> list[complex]:
    """Calculate reflectivity phase at each angle."""
    reflectivity_phase_list = []
    for layer in layers:
        reflectivity_phase = cmath.sqrt(math.pow(angle_rad,2)-2*reflectivity_amplitude)
        reflectivity_phase_list.append(reflectivity_phase)
    return reflectivity_phase_list

def calculate_reflectance_at_one_angle(layers: list[dict], wavelength: float, angle_rad: float) -> dict:
    """Calculate reflectivity, and keep the intermediate values, at one grazing angle."""
    calc_layers = calculate_xray_layers(layers, wavelength)
    if len(calc_layers) < 2:
        raise ValueError("At least two layers are required.")
    if any(layer["repeat"] for layer in calc_layers):
        raise ValueError("Repeat counts are not configured for X-ray plots yet.")
    if calc_layers[0]["delta"] != 0 or calc_layers[0]["beta"] != 0:
        raise ValueError("The first layer must have zero density for this X-ray model.")

    wavelength_m = wavelength * 1e-10
    k0 = 2 * math.pi / wavelength_m
    try:
        layer_values = []
        kz = []
        for layer in calc_layers:
            amplitude = complex(layer["delta"], layer["beta"])
            phase = calculate_reflectivity_phase_for_each_layer(
                [layer], wavelength_m, angle_rad, amplitude
            )[0]
            propagation_phase = -phase if phase.imag > 0 else phase
            kz.append(propagation_phase)
            layer_values.append({
                "id": layer["id"], "name": layer["name"],
                "reflectivity_amplitude": amplitude,
                "reflectivity_phase": phase,
                "kzn": k0 * propagation_phase,
                "propagation_factor": cmath.exp(-2j * k0 * propagation_phase * layer["thickness_m"]),
            })

        r = 0j
        interfaces = []
        for i in range(len(calc_layers) - 2, -1, -1):
            total = kz[i] + kz[i + 1]
            interface = (kz[i] - kz[i + 1]) / total if total else 0j
            sigma = calc_layers[i + 1]["roughness_m"]
            roughness_factor = cmath.exp(-2 * k0**2 * kz[i] * kz[i + 1] * sigma**2)
            interface *= roughness_factor
            propagation = layer_values[i + 1]["propagation_factor"]
            r = (interface + r * propagation) / (1 + interface * r * propagation)
            interfaces.append({
                "from_id": calc_layers[i]["id"], "to_id": calc_layers[i + 1]["id"],
                "roughness_factor": roughness_factor,
                "interface_amplitude": interface, "combined_amplitude": r,
            })
        reflectivity = abs(r)**2
        if not math.isfinite(reflectivity):
            raise ValueError("Non-finite reflectivity.")
    except (OverflowError, ZeroDivisionError) as error:
        raise ValueError("Reflectivity calculation exceeded its numerical range.") from error
    return {"angle_rad": angle_rad, "layers": layer_values, "interfaces": interfaces,
            "reflectance_amplitude": r, "reflectivity": reflectivity}

def calculate_reflectivity_at_all_angles(layers: list[dict], wavelength: float) -> list[dict]:
    """Calculate reflectivity at all angles."""
    reflectivity_at_all_angles = []
    for angle in range(50, 3001, 10):
        angle_deg = angle / 1000
        angle_rad = angle_deg * deg_to_rad
        reflectivity_at_all_angles.append(
            {"angle_deg": angle_deg, **calculate_reflectance_at_one_angle(layers, wavelength, angle_rad)})
    return reflectivity_at_all_angles


# Unused by the API. Kept unchanged.
def calculate_kzn_for_each_layer(layers: list[dict], wavelength_m: float,angle_rad: float,reflectivity_amplitude: complex, thickness: float) -> list[complex]:
    """Calculate kzn at each angle."""
    kzn_list = []
    for i in range(1, len(layers)):
        layer_reflectivity_phase = calculate_reflectivity_phase_for_each_layer(layers, wavelength_m, angle_rad, reflectivity_amplitude)[i-1]
        kzn = cmath.exp(-math.pi*1j*layer_reflectivity_phase*thickness/wavelength_m)
        kzn = cmath.sqrt(math.pow(angle_rad,2)-2*reflectivity_amplitude)
        kzn_list.append(kzn)
    return kzn_list

def calculate_reflectance_for_each_layer(layers: list[dict], wavelength_m: float,angle_rad: float,reflectivity_amplitude: complex, roughness: float) -> complex:
    """Calculate reflectance at each angle."""
    reflectance_list = []
    coldr = 0j
    crr = 0j
    for i in range(len(layers)-1, 1, -1):
        roughness_squared = layers[i]["roughness"] * layers[i]["roughness"]
        layer_reflectivity_phase = calculate_reflectivity_phase_for_each_layer(layers, wavelength_m, angle_rad, reflectivity_amplitude)[i]
        layer_reflectivity_phase_prev = calculate_reflectivity_phase_for_each_layer(layers, wavelength_m, angle_rad, reflectivity_amplitude)[i-1]
        qqc = 4*math.pi*math.pi/(wavelength_m*wavelength_m)*roughness_squared*layer_reflectivity_phase*layer_reflectivity_phase_prev
        qqc = cmath.exp(-qqc)
        cff = qqc*(layer_reflectivity_phase_prev-layer_reflectivity_phase)/(layer_reflectivity_phase+layer_reflectivity_phase_prev)
        cfnu = coldr+cff
        crr = pow(calculate_kzn_for_each_layer(layers, wavelength_m, angle_rad, reflectivity_amplitude, layers[i]["thickness"])[i-1],4)*cfnu/(coldr*cff+1)
        coldr = crr
    crcon = crr.conjugate()
    reflectivity = (crr*crcon).real

    return reflectivity

    

#edit once all angles are calculated, then calculate reflectivity phase for all angles and return a list of lists
def calculate_reflectivity_phase_all_angles(layers: list[dict], wavelength_m: float,angle_rad: float,reflectivity_amplitude: complex) -> list[list[complex]]:
    """Calculate reflectivity phase at all angles."""
    reflectivity_phase_all_angles = []
    for angle in range(50, 3001, 10):
        angle_rad = angle * deg_to_rad * 0.001 # 0.05 to 3 step of 0.1
        q = 4*math.pi*math.sin(angle_rad)/(wavelength_m)
        reflectivity_phase_all_angles.append([q, [calculate_reflectivity_phase_for_each_layer(layers, wavelength_m, angle_rad, reflectivity_amplitude)]])
    return reflectivity_phase_all_angles
