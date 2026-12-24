"""Reflectivity with instrument resolution (smearing in q) applied."""
import math

from calculations.neutron import neutronCalculations as neutron
from calculations.qConversion import angle_from_q
from calculations.xray import xrayCalculations as xray


def apply_xray_resolution(layers: list[dict], wavelength: float, q: float,
                          del_q: float) -> float:
    """Return the resolution-averaged X-ray reflectivity at q.

    q and del_q are in 1/angstrom, wavelength is in angstrom.
    """
    if del_q <= 0:
        return xray.calculate_reflectance_at_one_angle(
            layers, wavelength, angle_from_q(q, wavelength))["reflectivity"]

    q_step = del_q / 5
    r_final = 0.0
    r_normal = 0.0
    for k in range(-5, 6):
        i = k * q_step
        q1 = q + i
        factor = math.exp(-4 * i * i * math.log(2) / del_q**2)
        r_final += xray.calculate_reflectance_at_one_angle(
            layers, wavelength, angle_from_q(q1, wavelength))["reflectivity"] * factor
        r_normal += factor

    return r_final / r_normal


def apply_neutron_resolution(layers: list[dict], wavelength: float, spin: int,
                             q: float, del_q: float) -> float:
    """Return the resolution-averaged neutron reflectivity (one spin state) at q.

    q and del_q are in 1/angstrom, wavelength is in angstrom.
    """
    if del_q <= 0:
        return neutron.calculate_reflectance_at_one_angle(
            layers, wavelength, spin, angle_from_q(q, wavelength)).real

    q_step = del_q / 5
    r_final = 0.0
    r_normal = 0.0
    for k in range(-5, 6):
        i = k * q_step
        q1 = q + i
        factor = math.exp(-4 * i * i * math.log(2) / del_q**2)
        r_final += neutron.calculate_reflectance_at_one_angle(
            layers, wavelength, spin, angle_from_q(q1, wavelength)).real * factor
        r_normal += factor

    return r_final / r_normal


def _point(q: float, wavelength: float) -> dict:
    return {"angle_deg": math.degrees(angle_from_q(q, wavelength)), "q": q}


def xray_reflectivity_data(layers: list[dict], wavelength: float, rows: list[dict],
                           del_q: float) -> list[dict]:
    """rows are the unsmeared results from calculate_reflectivity_at_all_angles."""
    data = []
    for row in rows:
        value = row["reflectivity"]
        if del_q > 0:
            value = apply_xray_resolution(layers, wavelength, row["q"], del_q)
        data.append({**_point(row["q"], wavelength), "reflectivity": value})
    return data


def neutron_reflectivity_data(layers: list[dict], wavelength: float, rows: list[list],
                              del_q: float) -> list[dict]:
    """Each row is [q, [spin 1 reflectivity], [spin 2 reflectivity]], unsmeared."""
    data = []
    for q, (spin1,), (spin2,) in rows:
        values = [spin1.real, spin2.real]
        if del_q > 0:
            values = [apply_neutron_resolution(layers, wavelength, spin, q, del_q)
                      for spin in (1, 2)]
        data.append({**_point(q, wavelength),
                     "reflectivity_spin1": values[0], "reflectivity_spin2": values[1]})
    return data
