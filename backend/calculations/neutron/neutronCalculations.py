import math
import cmath

from calculations.massAndAtomicFormFactors import (
    parse_formula, calculate_mass,calculate_nf1, calculate_nf2
)
from constants.physicalConstants import (
    avogadro_number, hbar, neutron_mass, vacuum_permittivity, bohr_magneton, neutron_moment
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
        })
    return results

def calculate_dkz2_for_each_angle(angle_rad: float, wavelength: float) -> float:
    """Calculate qz at each angle."""
    qz = 4*math.pi*math.sin(angle_rad)/wavelength
    dkz2 = qz*qz/4

    return dkz2

def calculate_kzbottom_for_each_angle(layers: list[dict], angle_rad: float, wavelength: float, spin: int)->complex:
    """Calculate kzbottom for each angle"""
    kzbottom = cmath.sqrt(calculate_dkz2_for_each_angle(angle_rad,wavelength)-4*math.pi*-calculate_neutron_layers(layers,wavelength,spin)[1]["effective_sld"])
    return kzbottom



    
