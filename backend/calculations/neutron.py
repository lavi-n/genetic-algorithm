"""Neutron calculations."""
import math
import cmath

import numpy as np

from calculations.common import (
    angle_from_q, calculate_mass, calculate_sld_profile, expand_repeats, parse_formula, q_from_angle,
    reflectivity_point, _sum_element_property,
)
from constants.physicalConstants import (
    avogadro_number, hbar, neutron_mass, vacuum_permittivity, bohr_magneton, neutron_moment, deg_to_rad
)


# --- Scattering lengths ---

def calculate_nf1(composition: dict[str, float]) -> float:
    return _sum_element_property(composition, "nf1") * 1e-15 #convert to m from fm


def calculate_nf2(composition: dict[str, float]) -> float:
    return _sum_element_property(composition, "nf2") * 1e-20 #convert to m from fm*1e-5


def calculate_formula_nf1(formula: str) -> float:
    return calculate_nf1(parse_formula(formula))


def calculate_formula_nf2(formula: str) -> float:
    return calculate_nf2(parse_formula(formula))


# --- Reflectivity ---

def calculate_neutron_layers(layers: list[dict], wavelength: float, spin: int) -> list[dict]:
    """Calculate the neutron potentials for each layer."""
    results = []
    for layer in layers:
        if layer["name"].strip().lower() == "air":
            density = thickness = roughness = magnetic_moment = 0.0
            atomic_weight = 1.0
            nf1 = nf2 = 0.0
        else:
            density = layer["density"] 
            thickness = layer["thickness"] if layer["thickness"] is not None else 0.0
            roughness = layer["roughness"] if layer["roughness"] is not None else 0.0
            magnetic_moment = layer["magnetic_moment"] if layer["magnetic_moment"] is not None else 0.0
            if density is None or density < 0 or thickness < 0 or roughness < 0 or magnetic_moment < 0:
                raise ValueError("Enter a non-negative density, thickness, roughness and magnetic moment.")

            composition = parse_formula(layer["name"])
            atomic_weight = calculate_mass(composition)
            nf1 = calculate_nf1(composition)
            nf2 = calculate_nf2(composition)

        potential = 2*math.pi*hbar*hbar*avogadro_number*1000*nf1/(neutron_mass*atomic_weight)
        imaginary_potential = -2*math.pi*hbar*hbar*avogadro_number*1000*nf2/(neutron_mass*atomic_weight)
        magnetic_potential = -neutron_moment*vacuum_permittivity*bohr_magneton*avogadro_number*1000/atomic_weight
        neutron_sld_real = (avogadro_number/atomic_weight)*nf1*density*1e-17
        neutron_sld_imaginary = (avogadro_number/atomic_weight)*nf2*density*1e-17
        magnetic_sld = magnetic_potential*neutron_mass*density*magnetic_moment/(2*math.pi*hbar*hbar*1e20)
        dr_sld = neutron_sld_real
        di_sld = neutron_sld_imaginary
        if(spin == 1): #spin up
            dr_sld = neutron_sld_real + magnetic_sld
        elif(spin == 2): #spin down
            dr_sld = neutron_sld_real - magnetic_sld
        effective_sld = dr_sld - 1j*di_sld
        
        results.append({
            "id": layer["id"],
            "name": layer["name"],
            "group": layer.get("group"),
            "repeat_count": layer.get("repeat_count", 1),
            "thickness_m": thickness * 1e-10,
            "roughness_m": roughness * 1e-10,
            "density_kg_m3": density,
            "mass_g_mol": atomic_weight,
            "nf1": nf1,
            "nf2": nf2,
            "potential": potential,
            "imaginary_potential": imaginary_potential,
            "magnetic_potential": magnetic_potential,
            "neutron_sld_real": neutron_sld_real,
            "neutron_sld_imaginary": neutron_sld_imaginary,
            "magnetic_sld": magnetic_sld,
            "effective_sld": effective_sld,
            "wavelength_m": wavelength * 1e-10,
        })
    return results

def calculate_reflectance_at_one_angle(layers: list[dict], wavelength: float, spin: int, angle_rad: float) -> complex:
    """Calculate reflectivity components at each angle."""
    calc_layers = expand_repeats(calculate_neutron_layers(layers, wavelength, spin))
    wl = calc_layers[0]["wavelength_m"]
    qz = 4 * math.pi * math.sin(angle_rad) / wl
    dkz2 = qz * qz / 4
    # 1e20 converts Å⁻² to m⁻² (error 1); the minus sign fixes error 2
    kz = [cmath.sqrt(dkz2 - 4 * math.pi * layer["effective_sld"] * 1e20) for layer in calc_layers]
    r = 0j  # start at the substrate and work upwards
    for i in range(len(calc_layers) - 2, -1, -1):
        upper, lower = kz[i], kz[i + 1]
        below = calc_layers[i + 1]
        # roughness is applied to every interface (error 4)
        interface = (upper - lower) / (upper + lower) * cmath.exp(-2 * below["roughness_m"]**2 * upper * lower)
        phase = cmath.exp(2j * below["thickness_m"] * lower)
        # r carries the lower layers forward (error 3)
        r = (interface + r * phase) / (1 + interface * r * phase)
    return r * r.conjugate()

def calculate_reflectivity_at_all_angles(layers: list[dict], wavelength: float) -> list[list[complex]]:
    """Calculate reflectivity at all angles."""
    calc_layers_1 = calculate_neutron_layers(layers, wavelength, 1)
    calc_layers_2 = calculate_neutron_layers(layers, wavelength, 2)

    reflectivity_at_all_angles = []
    for angle in range(50, 3001, 10):
        angle_rad = angle * deg_to_rad * 0.001 # 0.05 to 3 degrees, same as X-ray
        q = q_from_angle(angle_rad, wavelength) # 1/angstrom
        reflectivity_at_all_angles.append([q, [calculate_reflectance_at_one_angle(layers, wavelength,1,angle_rad)],[calculate_reflectance_at_one_angle(layers, wavelength,2,angle_rad)]])
    return reflectivity_at_all_angles


# --- Instrument resolution ---

def apply_neutron_resolution(layers: list[dict], wavelength: float, spin: int,
                             q: float, del_q: float) -> float:
    """Return the resolution-averaged neutron reflectivity (one spin state) at q.

    q and del_q are in 1/angstrom, wavelength is in angstrom.
    """
    del_q = del_q * q #the input is delq/q, so changing it to del q here
    if del_q <= 0:
        return calculate_reflectance_at_one_angle(
            layers, wavelength, spin, angle_from_q(q, wavelength)).real

    q_step = del_q / 5
    r_final = 0.0
    r_normal = 0.0
    for k in range(-5, 6):
        i = k * q_step
        q1 = q + i
        factor = math.exp(-4 * i * i * math.log(2) / del_q**2)
        r_final += calculate_reflectance_at_one_angle(
            layers, wavelength, spin, angle_from_q(q1, wavelength)).real * factor
        r_normal += factor

    return r_final / r_normal


# --- NumPy versions for fitting: all q values at once ---

def reflectivity_array(layers: list[dict], wavelength: float, spin: int, q):
    """Reflectivity of one spin state for an array of q (1/angstrom), any shape."""
    stack = expand_repeats(calculate_neutron_layers(layers, wavelength, spin))
    wl = stack[0]["wavelength_m"]
    angle = np.arcsin(np.asarray(q) * wavelength / (4 * np.pi))
    qz = 4 * np.pi * np.sin(angle) / wl
    dkz2 = qz * qz / 4
    kz = [np.sqrt(dkz2 - 4 * np.pi * layer["effective_sld"] * 1e20) for layer in stack]

    r = np.zeros(angle.shape, dtype=complex)
    for i in range(len(stack) - 2, -1, -1):
        upper, lower = kz[i], kz[i + 1]
        below = stack[i + 1]
        interface = (upper - lower) / (upper + lower) * np.exp(-2 * below["roughness_m"]**2 * upper * lower)
        phase = np.exp(2j * below["thickness_m"] * lower)
        r = (interface + r * phase) / (1 + interface * r * phase)

    result = np.abs(r)**2
    if not np.all(np.isfinite(result)):
        raise ValueError("Non-finite reflectivity.")
    return result


def smeared_reflectivity_array(layers: list[dict], wavelength: float, spin: int, q, ratio):
    """Gaussian resolution average; ratio is dq/q (a number or one per q)."""
    q = np.asarray(q, dtype=float)
    dq = np.broadcast_to(ratio, q.shape) * q
    k = np.arange(-5, 6)
    weights = np.exp(-4 * np.log(2) * (k / 5)**2)
    values = reflectivity_array(layers, wavelength, spin, q[:, None] + dq[:, None] * k / 5)
    return values @ weights / weights.sum()


def neutron_reflectivity_data(layers: list[dict], wavelength: float, rows: list[list],
                              del_q: float) -> list[dict]:
    """Each row is [q, [spin 1 reflectivity], [spin 2 reflectivity]], unsmeared."""
    data = []
    for q, (spin1,), (spin2,) in rows:
        values = smeared = [spin1.real, spin2.real]
        if del_q > 0:
            smeared = [apply_neutron_resolution(layers, wavelength, spin, q, del_q)
                       for spin in (1, 2)]
        data.append({**reflectivity_point(q, wavelength),
                     "reflectivity_spin1": values[0], "reflectivity_spin2": values[1],
                     "reflectivity_spin1_smeared": smeared[0],
                     "reflectivity_spin2_smeared": smeared[1]})
    return data


# --- SLD profile ---

def calculate_neutron_sld_profile(layers: list[dict]) -> list[dict]:
    """Both spins: spin 1 adds the magnetic SLD, spin 2 subtracts it."""
    def for_spin(sign):
        return calculate_sld_profile([{
            **layer,
            "sld_real_m2": layer["neutron_sld_real"] + sign * layer["magnetic_sld"],
            "sld_absorption_m2": layer["neutron_sld_imaginary"],
        } for layer in layers])

    return [{"depth_angstrom": up["depth_angstrom"], "spin1": up["sld_real"],
             "spin2": down["sld_real"], "imaginary": up["sld_absorption"]}
            for up, down in zip(for_spin(1), for_spin(-1))]
