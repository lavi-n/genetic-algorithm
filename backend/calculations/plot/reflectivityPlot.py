import math

from calculations.neutron import neutronCalculations as neutron
from calculations.plot.qConversion import angle_from_q
from calculations.reflectivityPattern import apply_resolution
from calculations.xray import xrayCalculations as xray


def _point(q: float, wavelength: float) -> dict:
    return {"angle_deg": math.degrees(angle_from_q(q, wavelength)), "q": q}


def xray_reflectivity_plot(layers: list[dict], wavelength: float, rows: list[dict],
                           del_q: float) -> list[dict]:
    """rows are the unsmeared results from calculate_reflectivity_at_all_angles."""
    def reflectivity(q):
        return xray.calculate_reflectance_at_one_angle(
            layers, wavelength, angle_from_q(q, wavelength))["reflectivity"]

    plot = []
    for row in rows:
        value = row["reflectivity"]
        if del_q > 0:
            _, value = apply_resolution(row["q"], del_q, wavelength, reflectivity)
        plot.append({**_point(row["q"], wavelength), "reflectivity": value})
    return plot


def neutron_reflectivity_plot(layers: list[dict], wavelength: float, rows: list[list],
                              del_q: float) -> list[dict]:
    """Each row is [q, [spin 1 reflectivity], [spin 2 reflectivity]], unsmeared."""
    def reflectivity(spin):
        return lambda q: neutron.calculate_reflectance_at_one_angle(
            layers, wavelength, spin, angle_from_q(q, wavelength)).real

    plot = []
    for q, (spin1,), (spin2,) in rows:
        values = [spin1.real, spin2.real]
        if del_q > 0:
            values = [apply_resolution(q, del_q, wavelength, reflectivity(spin))[1] for spin in (1, 2)]
        plot.append({**_point(q, wavelength),
                     "reflectivity_spin1": values[0], "reflectivity_spin2": values[1]})
    return plot
