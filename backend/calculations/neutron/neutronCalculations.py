import math
import cmath

from calculations.massAndAtomicFormFactors import (
    parse_formula, calculate_mass,calculate_nf1, calculate_nf2
)
from constants.physicalConstants import (
    avogadro_number, hbar, neutron_mass, vacuum_permittivity, bohr_magneton, neutron_moment, deg_to_rad
)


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
        neutron_sld_real = avogadro_number/atomic_weight*nf1*density*1e-17
        neutron_sld_imaginary = avogadro_number/atomic_weight*nf2*density*1e-17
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
            "repeat": layer["repeat"],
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
    calc_layers = calculate_neutron_layers(layers, wavelength, spin)
    wl = calc_layers[0]["wavelength"]
    qz = 4 * math.pi * math.sin(angle_rad) / wl
    dkz2 = qz * qz / 4
    kzbottom = cmath.sqrt(dkz2 - 4 * math.pi * -calc_layers[-1]["effective_sld"])
    kztop = cmath.sqrt(dkz2 - 4 * math.pi * -calc_layers[-2]["effective_sld"])
    roughness = calc_layers[-1]["roughness_m"]
    fr = (kztop - kzbottom) / (kztop + kzbottom)
    crn = fr * cmath.exp(-2 * (roughness**2) * kztop * kzbottom)
    if len(calc_layers) > 2:
        for i in range(len(calc_layers) - 3, -1, -1):
            kzbottom = kztop
            kztop = cmath.sqrt(dkz2 - 4 * math.pi * -calc_layers[i]["effective_sld"])
            fr = (kztop - kzbottom) / (kztop + kzbottom)
            roughness = calc_layers[i + 1]["roughness_m"]
            crn = fr * cmath.exp(-2 * (roughness**2) * kztop * kzbottom)
            thickness = calc_layers[i+1]["thickness_m"]
            carg = cmath.exp(2j*thickness*kzbottom)
            fr = (crn+fr*carg)/(1+fr*crn*carg)
        nreflectivity = fr*fr.conjugate()
    return nreflectivity

def calculate_reflectivity_at_all_angles(layers: list[dict], wavelength: float) -> list[list[complex]]:
    """Calculate reflectivity at all angles."""
    calc_layers_1 = calculate_neutron_layers(layers, wavelength, 1)
    calc_layers_2 = calculate_neutron_layers(layers, wavelength, 2)

    reflectivity_at_all_angles = []
    for angle in range(50, 3001, 10):
        angle_rad = angle * deg_to_rad
        reflectivity_at_all_angles.append([angle_rad, [calculate_reflectance_at_one_angle(layers, wavelength,1,angle_rad)],[calculate_reflectance_at_one_angle(layers, wavelength,2,angle_rad)]])
    return reflectivity_at_all_angles

#Plots: 
#spin 1 and spin 2 both in same plot: reflectivity vs theta and reflectivity vs q (linear and log y)

