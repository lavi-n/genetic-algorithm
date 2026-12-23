import math


def calculate_sld_profile(layers: list[dict], layer2_thickness_angstrom: float = 50.0) -> list[dict]:
    """SLD (real and absorption) against depth. Depth 0 is the first interface."""
    if len(layers) < 2:
        raise ValueError("Provide at least two layers.")
    if any(layer["repeat"] for layer in layers):
        raise ValueError("Repeat counts are not configured for SLD plots yet.")

    thickness = [layer["thickness_m"] * 1e10 for layer in layers]  # angstrom
    thickness[1] = layer2_thickness_angstrom
    pad = 30.0
    if len(layers) > 2:
        thickness[-1] = 50.0  # display depth of the substrate

    interfaces = [0.0]
    for value in thickness[1:-1]:
        interfaces.append(interfaces[-1] + value)
    end = interfaces[-1] + thickness[-1]

    depths = {-pad + i * (end + pad) / 600 for i in range(601)}
    for z in interfaces:
        depths.update((z - 1e-6, z + 1e-6))  # keeps sharp steps vertical

    def profile(z: float, key: str) -> float:
        value = layers[0][key]
        for i, position in enumerate(interfaces, start=1):
            sigma = layers[i]["roughness_m"] * 1e10
            if sigma > 0:
                fraction = 0.5 * (1 + math.erf((z - position) / (sigma * math.sqrt(2))))
            else:
                fraction = 1.0 if z >= position else 0.0
            value += (layers[i][key] - layers[i - 1][key]) * fraction
        return value

    return [{"depth_angstrom": z,
             "sld_real": profile(z, "sld_real_m2"),
             "sld_absorption": profile(z, "sld_absorption_m2")} for z in sorted(depths)]
