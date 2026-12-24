"""SLD against depth. Depth 0 is the first interface."""
import math


def calculate_sld_profile(layers: list[dict], substrate_thickness: float = 50) -> list[dict]:
    thickness = [layer["thickness_m"] * 1e10 for layer in layers]  # angstrom
    pad = 30
    thickness[-1] = substrate_thickness  # display depth of the substrate

    interfaces = [0.0]
    for value in thickness[1:-1]:
        interfaces.append(interfaces[-1] + value)
    end = interfaces[-1] + thickness[-1]

    depths = {-pad + i * (end + pad) / 600 for i in range(601)}
    for z in interfaces:
        depths.update((z - 1e-6, z + 1e-6))  # keeps sharp steps vertical

    def profile(z, key):
        value = layers[0][key]
        for i, position in enumerate(interfaces, start=1):
            sigma = layers[i]["roughness_m"] * 1e10
            if sigma > 0:
                fraction = 0.5 * (1 + math.erf((z - position) / (sigma * math.sqrt(2))))
            else:
                fraction = 1 if z >= position else 0
            value += (layers[i][key] - layers[i - 1][key]) * fraction
        return value

    return [{"depth_angstrom": z,
             "sld_real": profile(z, "sld_real_m2"),
             "sld_absorption": profile(z, "sld_absorption_m2")} for z in sorted(depths)]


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
