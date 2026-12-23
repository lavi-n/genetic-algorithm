import cmath
import math

from calculations.xray.xrayCalculations import calculate_reflectivity_phase_for_each_layer


def calculate_xray_plot(layers: list[dict], wavelength_angstrom: float) -> list[dict]:
    if len(layers) < 2 or not math.isfinite(wavelength_angstrom) or wavelength_angstrom <= 0:
        raise ValueError("Provide at least two layers and a positive wavelength.")
    if any(layer["repeat"] for layer in layers):
        raise ValueError("Repeat counts are not configured for X-ray plots yet.")
    if layers[0]["delta"] != 0 or layers[0]["beta"] != 0:
        raise ValueError("The first layer must have zero density for this X-ray model.")

    wavelength_m = wavelength_angstrom * 1e-10
    k0 = 2 * math.pi / wavelength_m
    points = []

    try:
        for step in range(50, 3001, 10):
            angle = step / 1000
            kz = []
            for layer in layers:
                amplitude = complex(layer["delta"], layer["beta"])
                phase = calculate_reflectivity_phase_for_each_layer(
                    [layer], wavelength_angstrom, math.radians(angle), amplitude
                )[0]
                kz.append(-phase if phase.imag > 0 else phase)

            r = 0j
            for i in range(len(layers) - 2, -1, -1):
                total = kz[i] + kz[i + 1]
                interface = (kz[i] - kz[i + 1]) / total if total else 0j
                sigma = layers[i + 1]["roughness_m"]
                interface *= cmath.exp(-2 * k0**2 * kz[i] * kz[i + 1] * sigma**2)
                phase = cmath.exp(-2j * k0 * kz[i + 1] * layers[i + 1]["thickness_m"])
                r = (interface + r * phase) / (1 + interface * r * phase)

            reflectivity = abs(r)**2
            if not math.isfinite(reflectivity):
                raise ValueError("Non-finite reflectivity.")
            q = 4 * math.pi * math.sin(math.radians(angle)) / wavelength_angstrom
            points.append({"angle_deg": angle, "q_inv_angstrom": q, "reflectivity": reflectivity})
    except (OverflowError, ZeroDivisionError) as error:
        raise ValueError("Reflectivity calculation exceeded its numerical range.") from error
    return points
